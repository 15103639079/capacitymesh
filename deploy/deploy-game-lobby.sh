#!/bin/bash
# 将 CapacityMesh 与游戏大厅部署到明确指定的新服务器。
# 用法: GAME_WEB=/本机/game-lounge/mahjong/web ./deploy/deploy-game-lobby.sh root@新服务器 正式域名
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "用法: GAME_WEB=/本机/game-lounge/mahjong/web $0 <ssh目标> <正式域名>" >&2
  exit 64
fi

SSH_TARGET="$1"
PUBLIC_HOST="$2"
if [[ ! "$PUBLIC_HOST" =~ ^[A-Za-z0-9.-]+$ ]]; then
  echo "正式域名格式无效: $PUBLIC_HOST" >&2
  exit 64
fi

HERE="$(cd "$(dirname "$0")" && pwd)"
CM="$(dirname "$HERE")"
GAME_WEB="${GAME_WEB:-"$CM/games/mahjong/web"}"
if [[ -z "$GAME_WEB" || ! -d "$GAME_WEB/dist" || ! -f "$GAME_WEB/server/rooms.mjs" ]]; then
  echo "请先构建游戏，并用 GAME_WEB 指定包含 dist/ 与 server/ 的 mahjong/web 目录。" >&2
  exit 64
fi

RENDERED_NGINX="$(mktemp)"
trap 'rm -f "$RENDERED_NGINX"' EXIT
sed "s/__PUBLIC_HOST__/$PUBLIC_HOST/g" "$CM/deploy/nginx.conf" > "$RENDERED_NGINX"

echo "==> 1/5 平台静态资源（含游戏大厅入口）"
rsync -az "$CM/index.html" "$CM/app.js" "$CM/styles.css" "$CM/responsive-polish.css" "$CM/atelier.css" "$SSH_TARGET:/var/www/capacitymesh/"

rsync -az "$CM/assets/" "$SSH_TARGET:/var/www/capacitymesh/assets/"

echo "==> 2/5 nginx 同源反代（/game/ + /ws → 8790）"
scp -q "$RENDERED_NGINX" "$SSH_TARGET:/tmp/capacitymesh.conf"
ssh "$SSH_TARGET" 'mv /tmp/capacitymesh.conf /etc/nginx/conf.d/capacitymesh.conf && nginx -t && systemctl reload nginx'

echo "==> 3/5 游戏前端 dist → /opt/game-lounge/dist"
ssh "$SSH_TARGET" 'mkdir -p /opt/game-lounge/dist /opt/game-lounge/server'
rsync -az --delete "$GAME_WEB/dist/" "$SSH_TARGET:/opt/game-lounge/dist/"

echo "==> 4/5 房间服务（8790，systemd 保活）"
scp -q "$GAME_WEB/server/rooms.mjs" "$SSH_TARGET:/opt/game-lounge/server/rooms.mjs"
ssh "$SSH_TARGET" 'cd /opt/game-lounge && { [ -d node_modules/ws ] || npm install ws --silent; }'
scp -q "$CM/deploy/game-lounge.service" "$SSH_TARGET:/etc/systemd/system/game-lounge.service"
ssh "$SSH_TARGET" 'systemctl daemon-reload && systemctl enable game-lounge && systemctl restart game-lounge && sleep 1 && systemctl is-active game-lounge'

echo "==> 5/5 健康检查"
ssh "$SSH_TARGET" "curl -fsS http://127.0.0.1:8790/healthz && curl -fsSI --resolve '$PUBLIC_HOST:443:127.0.0.1' https://$PUBLIC_HOST/game/"

echo "完成 → 打开 https://$PUBLIC_HOST/ 侧边栏『游戏大厅』"
