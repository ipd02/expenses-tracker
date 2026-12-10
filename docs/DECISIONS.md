# Decisions

Decisions that supplement [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md).

## Phase 0

1. **Terraform state is local and gitignored.** The repository is public and state files can contain sensitive values and account details. No remote backend; `*.tfstate*`, `.terraform/` and `*.tfvars` are ignored. CI never touches state: it runs `terraform init -backend=false` and `validate` only.
2. **CI is GitHub Actions** on the public repo, with `contents: read` permissions, running on pull requests and pushes to `main`. Three jobs: `python` (ruff check, ruff format --check, mypy, pytest), `terraform` (fmt -check, init -backend=false, validate) and `secrets` (gitleaks, full history via `fetch-depth: 0`).
3. **Actions are pinned by major tag** (`actions/checkout@v7`, `actions/setup-python@v7`, `hashicorp/setup-terraform@v4`, `gitleaks/gitleaks-action@v3`). Pinning to commit SHAs is a possible later hardening step (see supply chain in the threat model).
4. **Secret scanning in two layers:** the local `.githooks/pre-commit` hook (fast regex check) and gitleaks with default rules (`.gitleaks.toml`, allowlist only for the hook file, which contains the patterns).
5. **Python tooling:** setuptools, Python >= 3.12, ruff (lint and format, including the `S` security rules), mypy strict on `core/`, pytest with coverage. Dev dependencies are pinned exactly in `requirements-dev.txt`. A test statically enforces that `core/` has no AWS imports.
6. **`make check`** runs everything CI runs, plus the local gitleaks scan.

## Phase 3

7. **Unattended history is limited to under 90 days.** A 365-day request fails with `WRONG_TRANSACTIONS_PERIOD`; long history is only available right after the user authenticates. Manual backfill is capped at 89 days and the scheduled pull looks back 14 days.
8. **The pull runs 3 times a day** (`rate(8 hours)`), under the roughly 4 unattended refreshes per account per day. Lambda retries are off; the next tick is the retry.
9. **Bank error codes are logged as tokens, bodies never.** `BankError.code` holds only a plain `[A-Z_]` token.

## Phase 4

10. **Starting a consent is not a public endpoint.** Only `GET /callback` is public. Starting is a direct Lambda invoke (`make connect-bank`), authenticated by the owner's AWS credentials. An open start route would let anyone link their own bank account to this app and poison the data. Phase 5 adds an authenticated (Cognito) start route for the UI.
11. **`state` is stored in DynamoDB and consumed with a conditional delete**, so it is single use even under concurrent callbacks. It expires after 15 minutes (checked explicitly, because DynamoDB TTL cleanup is lazy). A malformed code does not burn the state; a failed bank exchange does.
12. **The callback never echoes input**, returns fixed pages with `no-store`, CSP `default-src 'none'`, `nosniff`, `no-referrer` and frame denial, is throttled to 2 requests per second (burst 5), and has no access logs because the query string carries the one-time code.
13. **The pull prefers the newest active session in the table.** The SSM `session` parameter is now only a bootstrap for the first session. Sessions carry `gsi1pk = SESSIONS#<provider>` so lookups are a query, not a scan.
14. **Expiry reminders come from the pull.** After a successful run it logs `consent_expiring` (14 days or fewer left) and `consent_expiring_soon` (3 days or fewer); one-day-period alarms email once per threshold. Expired or revoked consent still raises the existing `consent_invalid` alarm.
15. **Consent runs in its own Lambda and role.** It reads only the app id and key (not the session parameter) and writes only consent state and sessions.

## Account identity

16. **Accounts are keyed on a stable hash, not the bank's account uid.** Enable Banking issues new account uids with every consent session, so keying on the uid duplicated every transaction after the first reconnect (found on the first real reconnect, 2026-11-11). The key is `sha256(identification_hash)[:32]` from `GET /accounts/{uid}/details`, which was verified to be identical across two sessions. It is resolved once per session and stored on the session (`account_keys`). The bank's own hash is hashed again so it never appears in a partition key or a log. `scripts/migrate_account_ids.py` moved the existing rows; a previous session's uid can no longer be resolved by the bank, so the script takes the hash from the local spike file as a fallback.

## Phase 5

17. **The passkey is the second factor, on the Cognito Essentials plan.** Checked 2026-11-18: passkeys need Essentials or Plus, Essentials includes 10,000 monthly active users free (no expiry), so one user costs nothing. Fallback would have been TOTP on the Lite plan. A passkey is bound to a domain, so it is registered once the web domain exists (phase 6).
18. **The read API has its own Lambda and role, with no SSM access.** Starting a consent and pulling are invokes of the consent and pull functions, so the bank key stays in the roles that already own it. A compromised API function cannot read the key.
19. **Deny by default inside the handler as well as at the gateway.** Besides the JWT authorizer, the handler requires `token_use=access` and a `sub` equal to the configured owner; anything else is 401 or 403 before any route logic runs. Unknown query parameters are a 400, and errors carry a code only, never detail.
20. **Expense ids are opaque** (base64url of the source key). Responses omit the raw bank payload and the account identifier. Amounts are decimal strings.
21. **Manual refresh is limited to one per 15 minutes**, enforced by a conditional write in DynamoDB (not in memory, because Lambda instances are many), to stay under the bank's unattended allowance.
22. **Filtering and aggregation live in `core/query.py`**, used by both the in-memory and DynamoDB repositories, with tests asserting identical results. DynamoDB narrows reads by account (sort-key range) or by month (gsi1) and falls back to a filtered scan only when a query has no date bounds.
23. **The API role is narrowed by key prefix and attribute.** Reads only `ACCOUNT#`, `MONTH#`, `SESSIONS#` and `RATE#` keys; writes only the `RATE#refresh` item and the `category` attribute (plus the key attributes DynamoDB requires in that condition list) of `ACCOUNT#` items; no `Scan`; no SSM. Because it cannot scan, list and monthly routes are always bounded (last 12 months and current year by default). It can read session items (for connection status), including the session id; that id is useless without the bank key, which this role cannot read.
24. **Sign-in is Cognito managed login on the free prefix domain.** MFA is on: the passkey is a first factor that already satisfies it, and the password path requires TOTP. Access tokens last 30 minutes, refresh tokens 7 days. The single user is created by Terraform and its `sub` becomes `OWNER_SUB` for the handler.
25. **Throttling is per route** (reads 5 to 10 per second, category 5, start-connection and refresh 1) with a stage default of 5 per second. Access logs record route key, status, source IP and authorizer error only.26. **Passkey as MFA needs one manual CLI call.** The AWS provider (6.71) cannot set the passkey `FactorConfiguration`, and Cognito refuses required MFA while it is `SINGLE_FACTOR`. It was set once with `set-user-pool-mfa-config` (see the bootstrap notes in `infra/cognito.tf`); Terraform shows no drift afterwards. A passkey with user verification satisfies MFA; the password path requires a TOTP app.27. **Writes to `category` need the key attributes in the IAM attribute list.** The first live test returned 500 because `dynamodb:Attributes` must include the table's and index's key attributes. The list is `category, pk, sk, gsi1pk, gsi1sk`. Primary keys cannot be modified; the index keys can, so a compromised API role could move an expense between months in `gsi1`, but could not change amounts, counterparties or descriptions. Found by the live test, not by the moto tests (moto does not enforce IAM).


## Phase 6

28. **No auth SDK.** The app does the code flow with PKCE itself (`web/src/auth.ts`). The access token stays in memory; the refresh token is in `sessionStorage`, so a reload stays signed in and closing the tab does not. The hosting content security policy (6b) is the control against script injection.
29. **No charting library.** Monthly totals use the native `<meter>` element. Amounts are added as scaled integers, and currencies are never added together.
30. **The web config is generated, not committed.** `npm run config` writes `web/public/config.json` from the Terraform outputs. It holds public identifiers only, but they are specific to the account.
31. **CloudFront serves the app and proxies the API under `/api`.** One origin means a strict policy (`connect-src` is self and the sign-in domain) and no CORS in production. It also avoids a Terraform cycle between the distribution and the API's CORS list. The API's own URL stays reachable and JWT-protected; its access logs show CloudFront addresses for proxied calls. The default CloudFront certificate cannot enforce a minimum above TLS 1.0 for viewers; a custom domain would allow it.
