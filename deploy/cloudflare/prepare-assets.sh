#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
game=${GAME_WEB:-"$HOME/Desktop/game-lounge/mahjong/web"}
npm --prefix "$game" run build
test -s "$game/dist/index.html"
output=deploy/cloudflare/public
mkdir -p "$output/game"
cp index.html app.js styles.css responsive-polish.css atelier.css "$output/"
cp -R assets "$output/"
cp -R "$game/dist/." "$output/game/"
