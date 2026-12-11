# AGENTS.md

## Project
CapacityMesh (WeaveToken) is an AI capacity clearing network. It routes real requests to idle, authorized API capacity before that capacity expires, verifies actual token usage from provider receipts, and settles it into a persistent ACU ledger that does not expire with the original provider cycle.

Live site: https://wtosi.com/

## Repository layout
- `server/` — Python platform API and tests
- `deploy/cloudflare/` — Cloudflare Worker, D1 migrations, hosted routing and login
- `games/` — game hall and mahjong / guandan / Texas hold'em engines sharing the ACU ledger
- `agent/` — capacity agent
- `docs/` — production runbook and design notes
- `scripts/` — local start and build scripts

## Run locally
- Install game web dependencies: `npm --prefix games/mahjong/web ci`
- Start local preview: `./scripts/start-local.sh`
- Local preview: http://127.0.0.1:4173/ (platform API proxied to 8787, game/WebSocket to 8790)
- Build Cloudflare assets: `./deploy/cloudflare/prepare-assets.sh`

## Tests
Run the test suites that exist in the repo before shipping changes, including `server/test_app.py` and the `deploy/cloudflare/*.test.mjs` suites.

## Boundaries for agents
- Never commit secrets, API keys, passwords, `.env` files, private keys, or customer data. Provider API keys are stored encrypted (AES-GCM) and must never be echoed back in plaintext.
- Only route capacity the user is authorized to use and the provider allows. Do not bypass provider account, rate, region, or cycle limits.
- ACU is an internal, append-only ledger credit: non-transferable outside the platform, not withdrawable, not resalable.
- Keep the ledger append-only; balance changes must be auditable from receipts.

## Working with Codex
This project was built with Codex. Keep changes small, run tests, and update README/docs when behavior changes. See `EVIDENCE.md` for the lifecycle evidence pack.
