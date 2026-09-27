// 好友房服务器：静态托管 dist/ + WebSocket 房间中继（主机权威）。
// 用法：node server/rooms.mjs   （PORT 环境变量可改端口，默认 8787）
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 8787);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const rooms = new Map(); // code -> room

// 每个游戏独立好友房：房间按游戏分型（人数上限 / 座位顺序不同）
const GAMES = {
  guandan: { max: 4, order: [0, 2, 1, 3] }, // 先加入的两人同队
  mahjong: { max: 4, order: [0, 1, 2, 3] },
  poker: { max: 6, order: [0, 1, 2, 3, 4, 5] },
};

function id() {
  return Math.random().toString(36).slice(2, 10);
}
function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (rooms.has(code));
  return code;
}
function send(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}
function broadcast(room, obj) {
  for (const p of room.players) send(p.ws, obj);
}
function roomView(room) {
  return {
    code: room.code,
    game: room.game,
    host: room.host,
    minPlayers: room.minPlayers,
    started: room.started,
    players: room.players.map((p) => ({ id: p.id, name: p.name })),
  };
}

// 静态托管 dist/
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    let file = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
    if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
    if (url.pathname === '/' || url.pathname === '') file = path.join(DIST, 'index.html');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    // SPA 兜底
    try {
      const data = await readFile(path.join(DIST, 'index.html'));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(data);
    } catch {
      res.writeHead(404).end('dist/ not built — run npm run build');
    }
  }
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  let me = null; // { room, id, name }

  const leave = () => {
    if (!me) return;
    const { room } = me;
    room.players = room.players.filter((p) => p.id !== me.id);
    if (room.players.length === 0) {
      rooms.delete(room.code);
    } else if (room.host === me.id) {
      // 房主离开 → 房间解散
      broadcast(room, { t: 'closed', reason: 'host-left' });
      rooms.delete(room.code);
    } else {
      broadcast(room, { t: 'room', ...roomView(room) });
    }
    me = null;
  };

  ws.on('close', leave);
  ws.on('error', leave);

  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw.toString()); } catch { return; }

    if (m.t === 'create') {
      if (me) return;
      const game = GAMES[m.game] ? m.game : 'guandan';
      const code = makeCode();
      const room = {
        code,
        game,
        host: id(),
        minPlayers: Math.min(GAMES[game].max, Math.max(2, Number(m.minPlayers) || 2)),
        started: false,
        players: [],
      };
      rooms.set(code, room);
      me = { room, id: room.host, name: String(m.name || '房主').slice(0, 12) };
      room.players.push({ ...me, ws });
      send(ws, { t: 'room', you: me.id, ...roomView(room) });
      return;
    }

    if (m.t === 'join') {
      if (me) return;
      const room = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!room) return send(ws, { t: 'error', msg: 'room-not-found' });
      if (room.started) return send(ws, { t: 'error', msg: 'already-started' });
      if (room.players.length >= GAMES[room.game].max) return send(ws, { t: 'error', msg: 'room-full' });
      me = { room, id: id(), name: String(m.name || '玩家').slice(0, 12) };
      room.players.push({ ...me, ws });
      broadcast(room, { t: 'room', ...roomView(room) });
      send(ws, { t: 'room', you: me.id, ...roomView(room) });
      return;
    }

    if (!me) return;
    const { room } = me;

    if (m.t === 'minPlayers') {
      if (room.host !== me.id || room.started) return;
      room.minPlayers = Math.min(GAMES[room.game].max, Math.max(2, Number(m.n) || 2));
      broadcast(room, { t: 'room', ...roomView(room) });
      return;
    }

    if (m.t === 'leave') {
      leave();
      ws.close();
      return;
    }

    if (m.t === 'start') {
      if (room.host !== me.id || room.started) return;
      if (room.players.length < room.minPlayers) return send(ws, { t: 'error', msg: 'not-enough' });
      room.started = true;
      // 座位顺序按游戏：掼蛋 [0,2,1,3]（先加入的两人同队），其余按加入顺序
      const order = GAMES[room.game].order;
      const seats = room.players.map((p, i) => ({ id: p.id, name: p.name, seat: order[i] }));
      broadcast(room, { t: 'start', seats, minPlayers: room.minPlayers, ...roomView(room) });
      return;
    }

    // 游戏消息：动作 → 主机；快照分发 → 各客户端
    if (m.t === 'act') {
      const host = room.players.find((p) => p.id === room.host);
      if (host) send(host.ws, { t: 'act', from: me.id, act: m.act });
      return;
    }
    if (m.t === 'sync') {
      if (room.host !== me.id) return;
      const snaps = m.snaps || {};
      for (const p of room.players) {
        if (snaps[p.id]) send(p.ws, { t: 'snap', snap: snaps[p.id] });
      }
      return;
    }
    if (m.t === 'err' && room.host === me.id) {
      const target = room.players.find((p) => p.id === m.to);
      if (target) send(target.ws, { t: 'error', msg: m.msg, soft: true });
      return;
    }
    if (m.t === 'gameover' && room.host === me.id) {
      room.started = false; // 允许再来一局
      return;
    }
  });
});

server.listen(PORT, () => {
  console.log(`[rooms] http://localhost:${PORT}  (ws path /ws)`);
});
