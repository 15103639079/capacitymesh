// 好友房服务器：静态托管 dist/ + WebSocket 房间中继（主机权威）。
// 用法：node server/rooms.mjs   （PORT 环境变量可改端口，默认 8790）
// 注意：默认 8790 是为避开 CapacityMesh API 的 8787（同机 nginx 反代部署时不冲突）。
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { randomBytes, randomInt } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 8790);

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
const queues = new Map(); // game:stake:minPlayers -> waiting sockets
const RECONNECT_GRACE_MS = 45_000;
const MAX_ROOMS = 1_000;
const MAX_QUEUE_ENTRIES = 2_000;

// 每个游戏独立好友房：房间按游戏分型（人数上限 / 座位顺序不同）
const GAMES = {
  guandan: { max: 4, order: [0, 2, 1, 3] }, // 先加入的两人同队
  mahjong: { max: 4, order: [0, 1, 2, 3] },
  poker: { max: 6, order: [0, 1, 2, 3, 4, 5] },
};

function id() {
  return randomBytes(8).toString('hex');
}
function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join('');
  while (rooms.has(code));
  return code;
}
function safeName(value, fallback) {
  const name = String(value || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 12);
  return name || fallback;
}
function safeUid(value) {
  return String(value || '').trim().slice(0, 64);
}
function send(ws, obj) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(obj));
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
    conditions: room.conditions,
    players: room.players.map((p) => ({ id: p.id, name: p.name, uid: p.uid || "", ready: p.ready, online: Boolean(p.ws) })),
  };
}

function playerPayload(player, extra = {}) {
  return {
    t: 'room',
    you: player.id,
    resumeToken: player.resumeToken,
    nextSeq: player.lastSeq,
    ...extra,
    ...roomView(player.room),
  };
}

function seatsFor(room) {
  const order = GAMES[room.game].order;
  return room.players.map((p, i) => ({ id: p.id, name: p.name, seat: order[i] }));
}

function conditions(input = {}) {
  if (!input || typeof input !== 'object') input = {};
  const stakeAcu = [0, 100, 500, 1000].includes(Number(input.stakeAcu)) ? Number(input.stakeAcu) : 0;
  const chipTier = input.chipTier ?? 100000;
  return { chipTier, stakeAcu, requireLogin: Boolean(input.requireLogin || stakeAcu > 0), fairPlay: true };
}

function rateAllowed(state) {
  const stamp = Date.now();
  if (stamp - state.started > 1000) { state.started = stamp; state.count = 0; }
  state.count += 1;
  return state.count <= 30;
}

// 静态托管 dist/
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size, queued: [...queues.values()].reduce((n, q) => n + q.length, 0) }));
      return;
    }
    const staticPath = url.pathname === '/game' || url.pathname === '/game/'
      ? '/index.html'
      : url.pathname.startsWith('/game/') ? url.pathname.slice(5) : url.pathname;
    let file = path.normalize(path.join(DIST, decodeURIComponent(staticPath)));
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

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

wss.on('connection', (ws, request) => {
  // 浏览器只能从本站发起联机，防止第三方页面携带会话建立连接。
  if (request.headers.origin) {
    try {
      if (new URL(request.headers.origin).host !== request.headers.host) { ws.close(1008, 'origin-denied'); return; }
    } catch { ws.close(1008, 'origin-denied'); return; }
  }
  // 账户身份只从平台会话读取，客户端 uid 不作为登录凭证。
  const identity = (async () => {
    if (!request.headers.cookie) return null;
    try {
      const response = await fetch(`http://${process.env.CAPACITYMESH_API_HOST || "127.0.0.1"}:${Number(process.env.CAPACITYMESH_PORT || 8787)}/api/auth/me`, {
        headers: { cookie: request.headers.cookie }, signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) return null;
      const payload = await response.json();
      return {uid: safeUid(payload.user?.uid), name: Array.from(String(payload.user?.display_name || "").trim()).slice(0,40).join("")};
    } catch { return null; }
  })();
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  let me = null; // { room, id, name }
  let queuedKey = '';
  let explicitLeave = false;
  let detached = false;
  const rate = { started: Date.now(), count: 0 };

  const leaveQueue = () => {
    if (!queuedKey) return;
    const next = (queues.get(queuedKey) || []).filter((entry) => entry.ws !== ws);
    if (next.length) {
      queues.set(queuedKey, next);
      next.forEach(player => send(player.ws, { t: 'matching', position: next.length, needed: player.needed }));
    } else queues.delete(queuedKey);
    queuedKey = '';
  };

  const removePlayer = (player, reason = 'timeout') => {
    const { room } = player;
    clearTimeout(player.removeTimer);
    room.players = room.players.filter((p) => p.id !== player.id);
    if (room.players.length === 0) {
      rooms.delete(room.code);
    } else if (room.host === player.id) {
      broadcast(room, { t: 'closed', reason: reason === 'left' ? 'host-left' : 'host-disconnected' });
      rooms.delete(room.code);
    } else {
      broadcast(room, { t: 'room', ...roomView(room) });
    }
  };

  const leave = () => {
    if (detached) return;
    detached = true;
    leaveQueue();
    if (!me) return;
    const player = me;
    me = null;
    if (explicitLeave || (player.room.started && player.room.host === player.id)) {
      removePlayer(player, explicitLeave ? 'left' : 'host-disconnected');
      return;
    }
    player.ws = null;
    player.disconnectedAt = Date.now();
    player.removeTimer = setTimeout(() => removePlayer(player), RECONNECT_GRACE_MS);
    broadcast(player.room, { t: 'room', ...roomView(player.room) });
  };

  ws.on('close', leave);
  ws.on('error', leave);

  ws.on('message', async (raw) => {
    if (!rateAllowed(rate)) return send(ws, { t: 'error', msg: 'rate-limited' });
    let m;
    try { m = JSON.parse(raw.toString()); } catch { return; }

    if (!m || typeof m !== 'object' || Array.isArray(m)) return;

    if (m.t === 'resume') {
      if (me || queuedKey) return;
      const room = rooms.get(String(m.code || '').toUpperCase().trim());
      const token = String(m.token || '');
      const player = room?.players.find((p) => p.resumeToken === token);
      if (!room || !player || player.ws) return send(ws, { t: 'error', msg: 'resume-expired', clearResume: true });
      clearTimeout(player.removeTimer);
      player.removeTimer = null;
      player.disconnectedAt = 0;
      player.ws = ws;
      player.room = room;
      me = player;
      send(ws, playerPayload(player, { resumed: true }));
      broadcast(room, { t: 'room', ...roomView(room) });
      if (room.started) {
        send(ws, { t: 'start', seats: room.seats || seatsFor(room), minPlayers: room.minPlayers, ...roomView(room) });
        const snap = room.lastSnaps?.[player.id];
        if (snap) send(ws, { t: 'snap', revision: room.revision, snap });
      }
      return;
    }

    const verified = ['create', 'join', 'match'].includes(m.t) ? await identity : null;
    const verifiedUid = verified?.uid || '';
    const roomName = fallback => verifiedUid ? (verified.name || verifiedUid) : safeName(m.name, fallback);
    if (ws.readyState !== 1) return;

    if (m.t === 'create') {
      if (me || queuedKey) return;
      const game = GAMES[m.game] ? m.game : 'guandan';
      const rule = conditions(m.conditions);
      if (!Number.isSafeInteger(rule.chipTier) || rule.chipTier < 100000 || !Number.isSafeInteger(rule.chipTier * 6)) return send(ws, { t: "error", msg: "invalid-chips" });
      const uid = verifiedUid;
      if (rule.requireLogin && !uid) return send(ws, { t: 'error', msg: 'login-required' });
      if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', msg: 'server-busy' });
      const code = makeCode();
      const room = {
        code,
        game,
        host: id(),
        minPlayers: GAMES[game].max,
        started: false,
        revision: 0,
        conditions: rule,
        players: [],
      };
      rooms.set(code, room);
      me = { room, id: room.host, name: roomName('房主'), uid, ready: true, lastSeq: 0, resumeToken: randomBytes(32).toString('base64url'), ws };
      room.players.push(me);
      send(ws, playerPayload(me));
      return;
    }

    if (m.t === 'join') {
      if (me || queuedKey) return;
      const room = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!room) return send(ws, { t: 'error', msg: 'room-not-found' });
      if (room.started) return send(ws, { t: 'error', msg: 'already-started' });
      if (room.players.length >= GAMES[room.game].max) return send(ws, { t: 'error', msg: 'room-full' });
      const uid = verifiedUid;
      if (room.conditions.requireLogin && !uid) return send(ws, { t: 'error', msg: 'login-required' });
      if (uid && room.players.some((p) => p.uid === uid)) return send(ws, { t: 'error', msg: 'duplicate-account' });
      me = { room, id: id(), name: roomName('玩家'), uid, ready: false, lastSeq: 0, resumeToken: randomBytes(32).toString('base64url'), ws };
      room.players.push(me);
      broadcast(room, { t: 'room', ...roomView(room) });
      send(ws, playerPayload(me));
      return;
    }

    if (m.t === 'match') {
      if (me || queuedKey) return;
      if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', msg: 'server-busy' });
      const game = GAMES[m.game] ? m.game : 'guandan';
      const rule = conditions(m.conditions);
      if (!Number.isSafeInteger(rule.chipTier) || rule.chipTier < 100000 || !Number.isSafeInteger(rule.chipTier * 6)) return send(ws, { t: "error", msg: "invalid-chips" });
      const uid = verifiedUid;
      if (rule.requireLogin && !uid) return send(ws, { t: 'error', msg: 'login-required' });
      const minPlayers = GAMES[game].max;
      queuedKey = `${game}:${rule.chipTier}:${rule.stakeAcu}:${minPlayers}:${rule.requireLogin ? 'login' : 'guest'}`;
      const queueSize = [...queues.values()].reduce((total, entries) => total + entries.length, 0);
      if (queueSize >= MAX_QUEUE_ENTRIES) { queuedKey = ''; return send(ws, { t: 'error', msg: 'server-busy' }); }
      const entry = { ws, needed: minPlayers, id: id(), name: roomName('玩家'), uid, ready: true, lastSeq: 0, resumeToken: randomBytes(32).toString('base64url') };
      entry.activate = (room) => { entry.room = room; me = entry; queuedKey = ''; };
      const queue = queues.get(queuedKey) || [];
      if (entry.uid && [...queues.values()].some((entries) => entries.some((x) => x.uid === entry.uid))) { queuedKey = ''; return send(ws, { t: 'error', msg: 'duplicate-account' }); }
      queue.push(entry);
      queues.set(queuedKey, queue);
      queue.forEach((player) => send(player.ws, { t: 'matching', position: queue.length, needed: minPlayers, chipTier: rule.chipTier }));
      if (queue.length >= minPlayers) {
        const matched = queue.splice(0, minPlayers);
        if (queue.length) queues.set(queuedKey, queue); else queues.delete(queuedKey);
        if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', msg: 'server-busy' });
        const code = makeCode();
        const room = { code, game, host: matched[0].id, minPlayers, started: false, revision: 0, conditions: rule, players: [] };
        rooms.set(code, room);
        matched.forEach((player) => {
          player.activate(room);
          player.room = room;
          room.players.push(player);
        });
        matched.forEach((player) => {
          send(player.ws, playerPayload(player, { matched: true }));
        });
        if (rule.stakeAcu === 0) {
          room.started = true;
          room.seats = seatsFor(room);
          broadcast(room, { t: 'start', seats: room.seats, ...roomView(room) });
        }
      }
      return;
    }
    if (m.t === 'cancelMatch') { leaveQueue(); send(ws, { t: 'matchCancelled' }); return; }

    if (!me) return;
    const { room } = me;

    if (m.t === 'ready') {
      if (room.started) return;
      const player = room.players.find((p) => p.id === me.id);
      if (player) player.ready = Boolean(m.ready);
      broadcast(room, { t: 'room', ...roomView(room) });
      return;
    }

    if (m.t === 'leave') {
      explicitLeave = true;
      leave();
      ws.close();
      return;
    }

    if (m.t === 'start') {
      if (room.host !== me.id || room.started) return;
      if (room.players.length !== GAMES[room.game].max) return send(ws, { t: 'error', msg: 'not-enough' });
      if (room.players.some((p) => !p.ready || !p.ws)) return send(ws, { t: 'error', msg: 'not-ready' });
      if (room.conditions.stakeAcu > 0) return send(ws, { t: 'error', msg: 'secure-stakes-unavailable' });
      room.started = true;
      // 座位顺序按游戏：掼蛋 [0,2,1,3]（先加入的两人同队），其余按加入顺序
      const seats = seatsFor(room);
      room.seats = seats;
      broadcast(room, { t: 'start', seats, minPlayers: room.minPlayers, ...roomView(room) });
      return;
    }

    // 游戏消息：动作 → 主机；快照分发 → 各客户端
    if (m.t === 'act') {
      const seq = Number(m.seq);
      if (!Number.isSafeInteger(seq) || seq <= me.lastSeq) return send(ws, { t: 'error', msg: 'replayed-action', soft: true });
      me.lastSeq = seq;
      const host = room.players.find((p) => p.id === room.host);
      if (host) send(host.ws, { t: 'act', from: me.id, seq, act: m.act });
      return;
    }
    if (m.t === 'sync') {
      if (room.host !== me.id) return;
      const revision = Number(m.revision);
      if (!Number.isSafeInteger(revision) || revision <= room.revision) return;
      room.revision = revision;
      const snaps = m.snaps || {};
      room.lastSnaps = snaps;
      for (const p of room.players) {
        if (snaps[p.id]) send(p.ws, { t: 'snap', revision, snap: snaps[p.id] });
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

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);
heartbeat.unref();

server.listen(PORT, process.env.HOST || '127.0.0.1', () => {
  console.log(`[rooms] http://localhost:${PORT}  (ws path /ws)`);
});
