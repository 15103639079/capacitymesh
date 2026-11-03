#!/bin/sh
set -eu

base_url=${1:-}
python_bin=${PYTHON_BIN:-python3}
root_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

cd "$root_dir"
echo "[1/6] Python dependencies"
"$python_bin" -c 'import cryptography, dateutil'

echo "[2/6] Syntax"
"$python_bin" -m py_compile server/app.py
node --check app.js
sh -n deploy/backup-capacitymesh.sh

echo "[3/6] Tests"
"$python_bin" -m unittest discover -s server -p 'test_*.py' -q

echo "[4/6] Deployment files"
test -x deploy/backup-capacitymesh.sh
test -s deploy/capacitymesh-api.service
test -s deploy/capacitymesh-backup.service
test -s deploy/capacitymesh-backup.timer
test -s deploy/nginx.conf

echo "[5/6] Git diff hygiene"
git diff --check

if [ -z "$base_url" ]; then
  echo "[6/6] Remote checks skipped (pass an HTTPS base URL to enable)"
  exit 0
fi

case "$base_url" in
  https://*) ;;
  *) echo "Remote URL must use HTTPS" >&2; exit 1 ;;
esac

echo "[6/6] Remote health and security headers"
curl -fsS --connect-timeout 5 --max-time 15 "$base_url/api/health" >/dev/null
headers=$(curl -fsSI --connect-timeout 5 --max-time 15 "$base_url/")
printf '%s\n' "$headers" | grep -qi '^strict-transport-security:'
printf '%s\n' "$headers" | grep -qi '^x-content-type-options:[[:space:]]*nosniff'
printf '%s\n' "$headers" | grep -qi '^x-frame-options:'
echo "Preflight passed"
