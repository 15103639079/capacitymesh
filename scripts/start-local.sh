#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ ! -x .local/venv/bin/python ]; then
  python3 -m venv .local/venv
fi
.local/venv/bin/python -c "import cryptography, dateutil" 2>/dev/null || .local/venv/bin/python -m pip install -q -r server/requirements.txt
GAME_WEB=${GAME_WEB:-"$HOME/Desktop/game-lounge/mahjong/web"}
export GAME_WEB
(cd "$GAME_WEB" && npm run build)
export PYTHON_BIN="$PWD/.local/venv/bin/python"
exec node scripts/local-stack.mjs
