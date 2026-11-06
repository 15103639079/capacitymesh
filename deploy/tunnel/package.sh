#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
game=${GAME_WEB:-"$HOME/Desktop/game-lounge/mahjong/web"}
test -s "$game/dist/index.html"
bundle=$(mktemp -d /tmp/wtosi-origin.XXXXXX)
mkdir -p "$bundle/site" "$bundle/platform/server" "$bundle/platform/deploy/tunnel" "$bundle/game/server"
cp index.html app.js styles.css responsive-polish.css atelier.css "$bundle/site/"
cp -R assets "$bundle/site/"
cp server/app.py server/requirements.txt "$bundle/platform/server/"
cp deploy/tunnel/nginx.conf "$bundle/platform/deploy/tunnel/"
cp deploy/tunnel/compose.yaml "$bundle/"
cp "$game/package.json" "$game/package-lock.json" "$bundle/game/"
cp "$game/server/rooms.mjs" "$bundle/game/server/"
cp -R "$game/dist" "$bundle/game/"
cat > "$bundle/platform/server/Dockerfile" <<'DOCKER'
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
DOCKER
cat > "$bundle/game/Dockerfile" <<'DOCKER'
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server/ server/
COPY dist/ dist/
USER node
CMD ["node", "server/rooms.mjs"]
DOCKER
docker compose -f "$bundle/compose.yaml" config -q
tar -czf "$bundle.tar.gz" -C "$bundle" site platform game compose.yaml
printf '%s\n' "$bundle.tar.gz"
