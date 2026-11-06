import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import WebSocket from 'ws';
import http from 'node:http';

const port = 18800 + Math.floor(Math.random() * 800);
let server;
let identityServer;
let identityPort;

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

async function connect(cookie = "") {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, {headers: {cookie}});
  await once(ws, 'open');
  return { ws, next: inbox(ws) };
}

test.before(async () => {
  identityServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.headers.cookie === 'cm_session=verified-test') res.end(JSON.stringify({user: {uid: 'CMVERIFIED', display_name: '平台昵称 🀄'}}));
    else { res.statusCode = 401; res.end('{}'); }
  });
  identityServer.listen(0, '127.0.0.1');
  await once(identityServer, 'listening');
  identityPort = identityServer.address().port;
  server = spawn(process.execPath, ['server/rooms.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(port), CAPACITYMESH_PORT: String(identityPort) },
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
  identityServer.close();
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

test('伪造账户 ID 无法绕过匹配登录条件，并清理昵称控制字符', async () => {
  const restricted = await connect();
  restricted.ws.send(JSON.stringify({t: 'match', game: 'mahjong', uid: 'CMFAKE', conditions: {requireLogin: true}}));
  const error = await restricted.next(m => m.t === 'error');
  assert.equal(error.msg, 'login-required');
  restricted.ws.close();

  const host = await connect();
  host.ws.send(JSON.stringify({ t: 'create', game: 'mahjong', name: '\u0000  房主\n', minPlayers: 2, conditions: { stakeAcu: 0 } }));
  const room = await host.next((m) => m.t === 'room' && m.you);
  assert.equal(room.players[0].name, '房主');
  host.ws.send(JSON.stringify({ t: 'leave' }));
});


test('自定义筹码精确匹配，等真人满桌才开局', async () => {
  const group = await Promise.all(Array.from({length:4},connect));
  const other = await connect();
  const match = (client, chipTier) => client.ws.send(JSON.stringify({t:'match',game:'mahjong',minPlayers:2,conditions:{chipTier}}));
  try {
    match(other, 99999);
    assert.equal((await other.next(m=>m.t==='error')).msg,'invalid-chips');
    match(other, Number.MAX_SAFE_INTEGER);
    assert.equal((await other.next(m=>m.t==='error')).msg,'invalid-chips');
    match(other, 1000002);
    assert.equal((await other.next(m=>m.t==='matching')).position,1);
    for (const [i,client] of group.entries()) {
      match(client,1000001);
      const update=await client.next(m=>m.t==='matching');
      assert.equal(update.position,i+1);
      assert.equal(update.needed,4);
    }
    const rooms=await Promise.all(group.map(client=>client.next(m=>m.matched)));
    assert.ok(rooms.every(room=>room.code===rooms[0].code && room.conditions.chipTier===1000001));
    const started=await Promise.all(group.map(client=>client.next(m=>m.t==='start')));
    assert.ok(started.every(message=>message.seats.length===4 && message.started));
    other.ws.send(JSON.stringify({t:'cancelMatch'}));
    await other.next(m=>m.t==='matchCancelled');
  } finally { for (const client of [...group,other]) client.ws.close(); }
});

test('好友房不能用旧客户端调低开局人数', async () => {
  const host=await connect();
  try {
    host.ws.send(JSON.stringify({t:'create',game:'poker',minPlayers:2,conditions:{chipTier:12345678}}));
    const room=await host.next(m=>m.you);
    assert.equal(room.minPlayers,6);
    assert.equal(room.conditions.chipTier,12345678);
    host.ws.send(JSON.stringify({t:'minPlayers',n:2}));
    host.ws.send(JSON.stringify({t:'start'}));
    assert.equal((await host.next(m=>m.t==='error')).msg,'not-enough');
  } finally { host.ws.close(); }
});


test('平台会话决定账户身份，不能用客户端 uid 替换', async () => {
  const client = await connect('cm_session=verified-test');
  client.ws.send(JSON.stringify({t:'create', game:'poker', uid:'CMFORGED', name:'冒用昵称', conditions:{requireLogin:true}}));
  const room = await client.next(m => m.t === 'room' && m.you);
  assert.equal(room.players[0].uid, 'CMVERIFIED');
  assert.equal(room.players[0].name, '平台昵称 🀄');
  const duplicate = await connect('cm_session=verified-test');
  duplicate.ws.send(JSON.stringify({t:'join',code:room.code,uid:'CMOTHER'}));
  assert.equal((await duplicate.next(m => m.t === 'error')).msg, 'duplicate-account');
  client.ws.send(JSON.stringify({t:'leave'})); client.ws.close(); duplicate.ws.close();
});
