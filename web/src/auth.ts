// Cognito managed login: authorization code flow with PKCE, no SDK.
// The access token lives in memory only. The refresh token is kept in sessionStorage so a reload
// does not sign the owner out; the content security policy is what limits script injection.
import type { Config } from "./config";

const REFRESH = "refresh_token";
const PENDING = "pkce";

interface Tokens {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
}

let access: { token: string; expiresAt: number } | null = null;

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const random = () => base64url(crypto.getRandomValues(new Uint8Array(48)));

export async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

const redirectUri = () => `${location.origin}/`;

export async function signIn(config: Config): Promise<void> {
  const verifier = random();
  const state = random();
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state }));
  const query = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    scope: "openid email",
    redirect_uri: redirectUri(),
    state,
    code_challenge: await challengeFor(verifier),
    code_challenge_method: "S256",
  });
  location.assign(`https://${config.cognitoDomain}/oauth2/authorize?${query}`);
}

async function tokenRequest(config: Config, params: Record<string, string>): Promise<boolean> {
  const res = await fetch(`https://${config.cognitoDomain}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, ...params }),
  });
  if (!res.ok) {
    // Only a rejected grant ends the session; a server error can be retried.
    if (res.status === 400) sessionStorage.removeItem(REFRESH);
    return false;
  }
  const tokens = (await res.json()) as Tokens;
  access = { token: tokens.access_token, expiresAt: Date.now() + tokens.expires_in * 1000 };
  if (tokens.refresh_token) sessionStorage.setItem(REFRESH, tokens.refresh_token);
  return true;
}

/** Finish a redirect from the sign-in page, or resume with the refresh token. */
export async function restoreSession(config: Config): Promise<boolean> {
  const query = new URLSearchParams(location.search);
  const code = query.get("code");
  const pending = sessionStorage.getItem(PENDING);
  if (query.has("code") || query.has("error")) history.replaceState(null, "", "/");
  if (code && pending) {
    sessionStorage.removeItem(PENDING);
    const { verifier, state } = JSON.parse(pending) as { verifier: string; state: string };
    if (query.get("state") !== state) return false;
    return tokenRequest(config, {
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri(),
    });
  }
  return (await accessToken(config)) !== null;
}

export async function accessToken(config: Config): Promise<string | null> {
  if (access && access.expiresAt - Date.now() > 60_000) return access.token;
  access = null;
  const refresh = sessionStorage.getItem(REFRESH);
  if (!refresh) return null;
  const ok = await tokenRequest(config, { grant_type: "refresh_token", refresh_token: refresh });
  return ok ? (access as { token: string } | null)?.token ?? null : null;
}

export async function signOut(config: Config): Promise<void> {
  const refresh = sessionStorage.getItem(REFRESH);
  sessionStorage.removeItem(REFRESH);
  access = null;
  if (refresh) {
    await fetch(`https://${config.cognitoDomain}/oauth2/revoke`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: config.clientId, token: refresh }),
    }).catch(() => undefined);
  }
  const query = new URLSearchParams({ client_id: config.clientId, logout_uri: redirectUri() });
  location.assign(`https://${config.cognitoDomain}/logout?${query}`);
}

export function addPasskeyUrl(config: Config): string {
  const query = new URLSearchParams({ client_id: config.clientId, redirect_uri: redirectUri() });
  return `https://${config.cognitoDomain}/passkeys/add?${query}`;
}
