# Progress

Orchestrator log. No secrets, account IDs or real data here.

**Project closed on 2026-12-10.** Phases 0 to 5 were completed, the Phase 6 app (6a) was merged, hosting (6b) was never fully deployed, and phases 7 to 10 were not started. All 61 Terraform resources were destroyed, the bank sessions revoked and the local keys deleted. The sections below are the history, not the current state.

| Phase | Status | PR |
|---|---|---|
| 0 Tooling and guardrails | Merged | #1 |
| 1 Core domain | Merged | #3 |
| 2 Infra foundation | Merged and applied | #2 |
| 3 Pull pipeline | Merged and applied; live test and alarm test passed; schedule enabled | #4, #6 |
| 4 Consent flow | Merged and applied | #8, #9 |
| 5 Auth and read API | Merged and applied | #11 to #14 |
| 6 Frontend | App (6a) in review; hosting (6b) partly applied, blocked on AWS account verification | #15 |
| 7 to 10 | Not started | |

## Phase 2: applied
Applied 2026-11-04 to eu-west-1: budget, DynamoDB table, 3 SSM SecureString placeholders, pull role, role policy, log group (8 added, 0 changed, 0 destroyed).
Open: owner must confirm the budget SNS/email subscription; SSM placeholders still need real values before Phase 3 hits the bank API.

## Phase 3: done
Live checks on 2026-11-05 and 2026-11-09 against the real bank and AWS:
- Real values loaded in SSM; manual run ingested 8 booked transactions, a second run inserted 0.
- Unattended history is limited to under 90 days (`WRONG_TRANSACTIONS_PERIOD` at 365), so manual backfill is capped at 89 days (PR #6). Bank error codes now appear in errors and logs.
- Expired-consent test: a fake session ID made the pull return `consent_invalid` without error or retry; the alarm fired and the owner received the email. The real session was restored.
- Schedule: `rate(8 hours)` (3 runs a day, under the roughly 4 unattended refreshes per account), enabled by default now (`pull_schedule_enabled = true`).
- Terraform state is local and gitignored: run applies from the main checkout.
- BBVA consent expires 2027-01-28. Phase 4 adds the reconnect flow and the early reminder.

## Phase 4: done (applied 2026-11-11)
Consent Lambda, `GET /callback` API and expiry alarms are live; DECISIONS 10 to 16. The owner registered the redirect URL and reconnected the bank: a new session (expires 2027-02-09) is stored and the pull uses it.
The first reconnect exposed duplicate rows (the bank issues new account uids per session). Fixed by keying on a stable account key (DECISIONS 16) and migrating the 12 existing rows to 9 (3 duplicates dropped).
Fix deployed and verified on 2026-11-18: a live pull resolved the stable key, inserted 0 and skipped the stored rows, with one partition of 9 rows. The pull schedule is enabled again. Optional: test an expiry reminder by lowering the thresholds temporarily.

## Phase 5a: read API code (merged, PR #11)
OpenAPI contract, DynamoDB queries, API handler (DECISIONS 17 to 22).

## Phase 5: done (applied 2026-11-18)
Cognito (Essentials, passkey + password with TOTP, MFA on), managed login, HTTP API with JWT authorizer and per-route throttling, API Lambda and role, alarms. DECISIONS 17 to 27. Owner signed in with `scripts/get_token.py`.
Live test with the real token: list (9 rows, safe fields only), monthly summary, connection status (active, 82 days), category set/filter/clear/restore, start-connection (https bank URL), refresh (202 then 429 with Retry-After, pull finished ok), validation 400/404, and 401 for no token, garbage token, tampered signature, tampered payload and `alg: none`.
Not live-tested: 403 for a valid token of another user (covered by handler tests; no second user exists) and an expired token (30-minute lifetime; gateway behaviour). The first apply needed a staged bootstrap and one CLI call (notes in `infra/cognito.tf`).
Passkey: the owner still has to register one on the sign-in page if not done during the first sign-in.

## Phase 6: in progress
6a: the app works locally against the real API (checked by the owner).
6b (2026-12-10): CloudFront creation failed with `AccessDenied: Your account must be verified before you can add new CloudFront resources`. The bucket, its public access block, the access control, headers policy and rewrite function exist. Once AWS Support verifies the account: `make tf-plan`, apply, `make deploy-web`, then check headers, direct bucket access and sign-in.

## Notes
- Ingest raises on non-BOOK transactions; the pull filters them out first (done in phase 3).
- `adapters/lambda/` became `adapters/handlers/` (`lambda` is a Python keyword and cannot be imported normally).
- Remittance with fewer than 3 segments gives counterparty "Unknown"; revisit with real data.
- GitHub Actions pinned by major tag, not SHA (DECISIONS.md).
