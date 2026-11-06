#!/bin/sh
# Read-only check; do not let Wrangler fall back to another account.
set -eu
account=0b7afe607da9197a08178650aae7a2a4
result=$(WRANGLER_SEND_METRICS=false npm exec --yes --package=wrangler@4.158.0 -- wrangler whoami 2>/dev/null) || {
  echo '未能验证 Cloudflare 授权，请先完成 Wrangler 登录。' >&2
  exit 1
}
if ! printf '%s\n' "$result" | grep -Fq "$account"; then
  echo '当前授权不包含 wtosi.com 所在账户，禁止发布。' >&2
  exit 1
fi
echo '已验证 wtosi.com 所在 Cloudflare 账户。'
