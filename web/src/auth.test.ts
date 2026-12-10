import { afterEach, describe, expect, it, vi } from "vitest";
import { challengeFor, restoreSession } from "./auth";

const config = { apiUrl: "https://api.test", cognitoDomain: "auth.test", clientId: "c" };

function browser(search: string, stored: Record<string, string>) {
  const map = new Map(Object.entries(stored));
  const fetch = vi.fn();
  vi.stubGlobal("location", { search, origin: "http://localhost:5173" });
  vi.stubGlobal("history", { replaceState: vi.fn() });
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => map.set(k, v),
    removeItem: (k: string) => map.delete(k),
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("auth", () => {
  it("derives the S256 PKCE challenge", async () => {
    // Expected value computed with Python's hashlib, independently of this code.
    expect(await challengeFor("expenses-tracker-pkce-test-verifier-0123456789")).toBe("J7VY_bzAUVOJoP5Whh0UZNJGmr-h-9m_qiwdIsRPtwA");
  });
  it("does not exchange a code when the state differs", async () => {
    const fetch = browser("?code=abc&state=other", { pkce: JSON.stringify({ verifier: "v", state: "s" }) });
    expect(await restoreSession(config)).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("is signed out with nothing stored", async () => {
    const fetch = browser("", {});
    expect(await restoreSession(config)).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
