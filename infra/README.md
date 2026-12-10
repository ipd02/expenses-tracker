# Infrastructure

Terraform, local state, region eu-west-1, AWS profile `expenses`. Everything here was destroyed on 2026-12-10.

## Deploying again from nothing

1. `cp infra/terraform.tfvars.example infra/terraform.tfvars` and set the email addresses (gitignored).
2. Create the Cognito pool in stages, following the notes at the top of `cognito.tf` (`make tf-plan`, `make tf-apply`). Confirm the alert subscription email.
3. Create an Enable Banking application, register the `consent_redirect_url` output as its redirect URL, and load its ID and private key (below).
4. `make connect-bank` and approve at the bank.
5. Run the app locally (`web/README.md`), or `make deploy-web` for the hosted version. CloudFront may first require AWS Support to verify the account.

## Loading secrets

```
aws ssm put-parameter --profile expenses --region eu-west-1 --overwrite --type SecureString \
  --name /expenses-tracker/enablebanking/private-key --value file://key.pem
```

Same for `app-id` and `session`.

**The values still reach Terraform state.** `ignore_changes` prevents overwrites, not refresh reads. Treat `terraform.tfstate*` as secret.

## Destroying

Set `deletion_protection = "INACTIVE"` on the user pool, apply that change, then `make tf-destroy`. Revoke the bank sessions first, while the key still exists. DynamoDB keeps a system backup of a deleted table with point-in-time recovery for 35 days.
