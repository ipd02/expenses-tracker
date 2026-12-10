# expenses-tracker

A personal expenses app, built to practise cloud security on AWS. It pulled transactions from my own bank account through open banking (Enable Banking, read-only), stored them in DynamoDB, and showed them in a small web app behind Cognito.

**Status: closed on 2026-12-10.** The AWS resources have been destroyed and the bank sessions revoked. Nothing is running. The code, tests and Terraform remain.

## What was built

```
EventBridge (every 8 h) -> pull Lambda ----> Enable Banking (read-only)
                               |
                            DynamoDB <---- API Lambda <- HTTP API (JWT) <- web app (React)
                               ^                                              |
          consent Lambda <- GET /callback (bank redirect)          Cognito managed login
```

| Part | State when closed |
|---|---|
| Scheduled pull, idempotent writes | Ran against the real account for about five weeks |
| Bank consent, reconnect and expiry alarms | Deployed and used |
| Cognito login (passkey or password with TOTP) and JWT-protected API | Deployed and live-tested |
| Web app (`web/`) | Ran locally against the real API; never hosted |
| S3 and CloudFront hosting (`infra/web.tf`) | Written, **never fully deployed**: AWS required account verification before creating the distribution |
| Receipt upload, hardening, attack and write-up | Not built |

## Security design

- One IAM role per Lambda. The API role cannot read the bank key and can write little more than a transaction's category.
- The API checks the token at the gateway and again in the handler, which allows one owner only.
- The only public route is the bank's consent callback: single-use `state`, nothing echoed back.
- Logs carry event names, counts and error codes, not bank data or tokens.
- The web app renders bank text as text, uses PKCE and keeps the access token in memory.

Details: [decisions](docs/DECISIONS.md), [threat model](docs/THREAT-MODEL.md), [data model](docs/DATA-MODEL.md), [API](docs/openapi.yaml), [original plan](docs/PLAN.md).

## What was and was not verified

- **Live:** the pull and deduplication, the expired-consent alarm, and the API's rejection of missing, tampered and `alg: none` tokens.
- **Unit tests only:** the consent callback's replay and forgery cases (as recorded in the threat model) and the refusal of a non-owner's valid token.
- **Not verified:** the hosted setup and its security headers. No hardening review or attack exercise was done.

## Lessons

- **Terraform state held a real secret.** The SSM parameters used `ignore_changes`, which stops Terraform overwriting a value but not reading it into state on refresh. The local, gitignored state backup contained the bank private key. Next time: write-only arguments, or create the parameters outside Terraform.
- **Account identifiers from the bank change on every consent.** Keying on them duplicated every transaction (decision 16).
- **Mocks do not enforce IAM.** A missing attribute in a policy condition only showed up in the live test (decision 27).
- **Check account limits early.** CloudFront verification blocked the last step.

## Layout

```
core/               business logic (no cloud imports)
adapters/           AWS and bank adapters
adapters/handlers/  thin Lambda handlers
infra/              Terraform
web/                React frontend
scripts/  tests/  docs/
```

## Development

Requires Python 3.12, Terraform, gitleaks and, for `web/`, Node.

```
git config core.hooksPath .githooks   # enable the secret-scan hook
make setup                            # create .venv, install pinned dev deps
make check                            # lint, mypy, tests, terraform fmt/validate, gitleaks
cd web && npm ci && npm test && npm run build
```

To run it again, see [infra/README.md](infra/README.md).

## License

MIT
