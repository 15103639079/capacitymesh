import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import WebSocket from 'ws';

const port = 18800 + Math.floor(Math.random() * 800);
let server;

function inbox(ws) {
  const queued = [];
  const waiting = [];
  ws.on('message', (raw) => {
    const message = JSON.parse(raw.toString());
    const index = waiting.findIndex(({ predicate }) => predicate(message));
    if (index < 0) queued.push(message);
    else waiting.splice(index, 1)[0].resolve(message);
  });
  return (predicate, timeout = 2_500) => {
    const index = queued.findIndex(predicate);
    if (index >= 0) return Promise.resolve(queued.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const entry = { predicate, resolve };
      waiting.push(entry);
      setTimeout(() => {
        const pendingIndex = waiting.indexOf(entry);
        if (pendingIndex >= 0) waiting.splice(pendingIndex, 1);
        reject(new Error('等待 WebSocket 消息超时'));
      }, timeout).unref();
    });
  };
}

async function connect() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  await once(ws, 'open');
  return { ws, next: inbox(ws) };
}

test.before(async () => {
  server = spawn(process.execPath, ['server/rooms.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await Promise.race([
    new Promise((resolve) => server.stdout.on('data', (chunk) => chunk.toString().includes('[rooms]') && resolve())),
    new Promise((_, reject) => setTimeout(() => reject(new Error('房间服务器启动超时')), 3_000)),
  ]);
});

test.after(async () => {
  server.kill('SIGTERM');
  await once(server, 'exit');
});

test('掉线后保留席位，并以同一身份和动作序号恢复', async () => {
  const host = await connect();
  host.ws.send(JSON.stringify({ t: 'create', game: 'mahjong', name: '房主', minPlayers: 2, conditions: { stakeAcu: 0 } }));
  const room = await host.next((m) => m.t === 'room' && m.you);

  const guest = await connect();
  const hostSawJoin = host.next((m) => m.t === 'room' && m.players?.length === 2);
  guest.ws.send(JSON.stringify({ t: 'join', code: room.code, name: '客人' }));
  const joined = await guest.next((m) => m.t === 'room' && m.you);
  await hostSawJoin;

  guest.ws.send(JSON.stringify({ t: 'act', seq: 1, act: { type: 'noop' } }));
  await host.next((m) => m.t === 'act' && m.seq === 1);
  const hostSawOffline = host.next((m) => m.t === 'room' && m.players?.some((p) => p.id === joined.you && !p.online));
  guest.ws.terminate();
  const offline = await hostSawOffline;
  assert.equal(offline.players.length, 2);

  const resumedSocket = await connect();
  resumedSocket.ws.send(JSON.stringify({ t: 'resume', code: room.code, token: joined.resumeToken }));
  const resumed = await resumedSocket.next((m) => m.t === 'room' && m.resumed);
  assert.equal(resumed.you, joined.you);
  assert.equal(resumed.nextSeq, 1);

  resumedSocket.ws.send(JSON.stringify({ t: 'act', seq: 2, act: { type: 'noop2' } }));
  await host.next((m) => m.t === 'act' && m.seq === 2);
  resumedSocket.ws.send(JSON.stringify({ t: 'leave' }));
  host.ws.send(JSON.stringify({ t: 'leave' }));
});

test('伪造或过期的恢复凭证会被拒绝', async () => {
  const client = await connect();
  client.ws.send(JSON.stringify({ t: 'resume', code: 'ABCDEF', token: 'invalid' }));
  const error = await client.next((m) => m.t === 'error');
  assert.equal(error.msg, 'resume-expired');
  assert.equal(error.clearResume, true);
  client.ws.close();
});

test('自动匹配隔离登录条件，并清理昵称控制字符', async () => {
  const restricted = await connect();
  restricted.ws.send(JSON.stringify({
    t: 'match', game: 'mahjong', name: '\u0000 受限玩家\n', uid: 'CMLOGIN01', minPlayers: 2,
    conditions: { stakeAcu: 0, requireLogin: true },
  }));
  const restrictedQueue = await restricted.next((m) => m.t === 'matching');
  assert.equal(restrictedQueue.position, 1);

  const guest = await connect();
  guest.ws.send(JSON.stringify({
    t: 'match', game: 'mahjong', name: '普通玩家', minPlayers: 2,
    conditions: { stakeAcu: 0, requireLogin: false },
  }));
  const guestQueue = await guest.next((m) => m.t === 'matching');
  assert.equal(guestQueue.position, 1);
  const crossed = await Promise.race([
    restricted.next((m) => m.matched === true, 250).then(() => true).catch(() => false),
    guest.next((m) => m.matched === true, 250).then(() => true).catch(() => false),
  ]);
  assert.equal(crossed, false);
  restricted.ws.send(JSON.stringify({ t: 'cancelMatch' }));
  guest.ws.send(JSON.stringify({ t: 'cancelMatch' }));
  restricted.ws.close();
  guest.ws.close();

  const host = await connect();
  host.ws.send(JSON.stringify({ t: 'create', game: 'mahjong', name: '\u0000  房主\n', minPlayers: 2, conditions: { stakeAcu: 0 } }));
  const room = await host.next((m) => m.t === 'room' && m.you);
  assert.equal(room.players[0].name, '房主');
  host.ws.send(JSON.stringify({ t: 'leave' }));
});
