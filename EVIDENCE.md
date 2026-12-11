# Codex Evidence Pack — CapacityMesh

Project: CapacityMesh (WeaveToken) — AI Capacity Clearing Network
Repository: https://github.com/15103639079/capacitymesh
Live URL: https://wtosi.com/
Built with: Codex (specific model version not recorded by the owner)

## Problem
Idle AI API capacity expires unused every cycle, while other users need capacity now. CapacityMesh routes real requests to authorized idle capacity before it expires, verifies actual token usage from provider receipts, and settles it into a persistent ACU ledger that survives the original provider cycle.

## Lifecycle stages
1. Understand — Problem and product boundaries are documented in `README.md` and `CONTEXT.md`: only authorized, provider-allowed capacity; ACU non-transferable, not withdrawable, not resalable.
2. Plan — Architecture split across `server/` (platform API), `deploy/cloudflare/` (Worker, D1, hosted routing), `agent/`, and `games/` sharing one ACU ledger. Production planning in `docs/PRODUCTION-RUNBOOK.md`.
3. Build — 112+ commits from September 2026 onward: email registration/login, encrypted API key storage (AES-GCM), OpenAI-compatible interface, ACU clearing, model routing, multilingual UI, and a three-game hall (mahjong, guandan, Texas hold'em) reusing the same session and ledger.
4. Test — Test suites in repo: `server/test_app.py`, `deploy/cloudflare/*.test.mjs` (auth, access, worker, game escrow, operations, hosted routing, model trial), and smoke tests (`auth.smoke.mjs`, `transfers.smoke.mjs`).
5. Review — Security boundaries reviewed in code and docs: provider keys encrypted and never echoed, append-only ledger, receipt-based settlement, no bypassing provider limits.
6. Document — `README.md`, `CONTEXT.md`, `docs/PRODUCTION-RUNBOOK.md`, `本地运行说明.md`, and this evidence pack.
7. Ship — Deployed on Cloudflare; live at https://wtosi.com/ . Local run: `npm --prefix games/mahjong/web ci` then `./scripts/start-local.sh`, preview at http://127.0.0.1:4173/ .
8. Automate — `scripts/start-local.sh` for local startup, `deploy/cloudflare/prepare-assets.sh` for building Cloudflare release assets, D1 migrations under `deploy/cloudflare/migrations/`.

## Codex capabilities used
Code generation and refactoring across Python, JavaScript/TypeScript, HTML/CSS and Shell; test writing; documentation; deployment scripting. Model discipline: the owner confirms the project was built with Codex; the specific model version was not recorded, so none is claimed here.
