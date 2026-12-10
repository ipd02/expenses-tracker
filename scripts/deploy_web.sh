#!/usr/bin/env bash
# Build web/ and upload it to the hosting bucket. Run after `terraform apply`.
set -euo pipefail

if [[ "${AWS_PROFILE:-}" != "expenses" || "${AWS_REGION:-}" != "eu-west-1" ]]; then
  echo "refusing: need AWS_PROFILE=expenses AWS_REGION=eu-west-1" >&2
  exit 1
fi

root="$(cd "$(dirname "$0")/.." && pwd)"
output() { terraform -chdir="$root/infra" output -raw "$1"; }
bucket="$(output web_bucket)"
distribution="$(output web_distribution_id)"

(cd "$root/web" && npm ci --ignore-scripts && npm run build)

# config.json is owned by Terraform; the local one copied into dist/ must never be uploaded.
aws s3 sync "$root/web/dist" "s3://$bucket" --delete --exclude config.json --exclude index.html \
  --cache-control "public,max-age=31536000,immutable"
aws s3 cp "$root/web/dist/index.html" "s3://$bucket/index.html" --cache-control no-cache
aws cloudfront create-invalidation --distribution-id "$distribution" --paths "/index.html" "/" >/dev/null
echo "deployed to $(output web_url)"
