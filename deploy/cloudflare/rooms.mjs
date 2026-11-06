import { DurableObject } from 'cloudflare:workers';
import { randomBytes, randomInt } from 'node:crypto';

const games = { mahjong:[0,1,2,3], guandan:[0,2,1,3], poker:[0,1,2,3,4,5] };
const token = () => randomBytes(32).toString('base64url');
const info = room => ({
  code:room.code, game:room.game, host:room.host, minPlayers:room.minPlayers,
  conditions:room.conditions, started:room.started,
  players:room.players.map(({id,name,uid,ready,offlineAt}) => ({id,name,uid,ready,online:!offlineAt})),
});
const seats = room => room.players.map(({id,name},i) => ({id,name,seat:games[room.game][i]}));
const send = (ws, value) => { if (ws?.readyState === 1) ws.send(JSON.stringify(value)); };

export class Rooms extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, state TEXT NOT NULL)');
  }

  fetch(request) {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', {status:426});
    if (this.ctx.getWebSockets().length >= 300) return new Response('Rooms busy', {status:503});
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({uid:request.headers.get('X-Verified-Uid') || '', name:decodeURIComponent(request.headers.get('X-Verified-Name') || ''), minute:0, count:0});
    return new Response(null,{status:101,webSocket:pair[0]});
  }

  get(code) {
    const row = this.sql.exec('SELECT state FROM rooms WHERE code=?',code).toArray()[0];
    return row ? JSON.parse(row.state) : null;
  }
  save(room) {
    this.sql.exec('INSERT OR REPLACE INTO rooms VALUES (?,?)',room.code,JSON.stringify(room));
  }
  socket(id) {
    return this.ctx.getWebSockets().find(ws => ws.readyState === 1 && ws.deserializeAttachment()?.id === id);
  }
  broadcast(room, value = {t:'room', ...info(room)}) {
    for (const p of room.players) send(this.socket(p.id),value);
  }
  activate(ws, room, player, extra = {}) {
    const a = ws.deserializeAttachment();
    delete a.queue;
    ws.serializeAttachment({...a, code:room.code,id:player.id});
    send(ws,{t:'room',...info(room),you:player.id,resumeToken:player.resumeToken,nextSeq:player.lastSeq,...extra});
  }
  code() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code;
    do code = Array.from({length:6},()=>chars[randomInt(chars.length)]).join('');
    while(this.get(code));
    return code;
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 65536) return;
    const a = ws.deserializeAttachment();
    const second = Math.floor(Date.now()/1000);
    a.count = a.minute === second ? a.count+1 : 1;
    a.minute = second;
    ws.serializeAttachment(a);
    const fail = (msg, extra = {}) => send(ws,{t:'error',msg,...extra});
    if (a.count > 30) return fail('rate-limited');
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!a.code) {
      if (m.t === 'cancelMatch') {
        const key = a.queue?.key;
        delete a.queue;
        ws.serializeAttachment(a);
        send(ws,{t:'matchCancelled'});
        if (key) this.queueStatus(key);
        return;
      }
      if (a.queue) return;
      if (m.t === 'resume') {
        const room = this.get(String(m.code || '').toUpperCase().trim());
        const p = room?.players.find(p=>p.resumeToken===m.token && p.uid===a.uid && p.offlineAt > Date.now()-45000);
        if (!p) return fail('resume-expired',{clearResume:true});
        p.offlineAt = 0;
        this.save(room);
        this.activate(ws,room,p,{resumed:true});
        this.broadcast(room);
        if (room.started) {
          send(ws,{t:'start',...info(room),seats:seats(room)});
          if (room.snaps?.[p.id]) send(ws,{t:'snap',revision:room.revision,snap:room.snaps[p.id]});
        }
        return;
      }
      if (!['create','join','match'].includes(m.t)) return;
      const name = a.uid ? (a.name || a.uid) : String(m.name || '玩家').replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,12) || '玩家';
      const player = { id:crypto.randomUUID(), name, uid:a.uid, ready:m.t!=='join', resumeToken:token(), lastSeq:0, offlineAt:0 };
      if (m.t === 'join') {
        const room = this.get(String(m.code || '').toUpperCase().trim());
        if (!room) return fail('room-not-found');
        if (room.started) return fail('already-started');
        if (room.players.length >= games[room.game].length) return fail('room-full');
        if (room.conditions.requireLogin && !a.uid) return fail('login-required');
        if (a.uid && room.players.some(p=>p.uid===a.uid)) return fail('duplicate-account');
        room.players.push(player);
        this.save(room);
        this.activate(ws,room,player);
        this.broadcast(room);
        return;
      }
      if (Number(m.conditions?.stakeAcu || 0) !== 0) return fail('secure-stakes-unavailable');
      const game = Object.hasOwn(games,m.game) ? m.game : 'guandan';
      const chipTier = m.conditions?.chipTier ?? 100000;
      if (!Number.isSafeInteger(chipTier) || chipTier<100000 || !Number.isSafeInteger(chipTier*6)) return fail('invalid-chips');
      const requireLogin = Boolean(m.conditions?.requireLogin);
      if (requireLogin && !a.uid) return fail('login-required');
      const minPlayers = games[game].length;
      let group = [[ws,player]];
      if (m.t === 'match') {
        if (a.uid && this.ctx.getWebSockets().some(s=>s.deserializeAttachment()?.queue?.player.uid===a.uid)) return fail('duplicate-account');
        const key = JSON.stringify([game,chipTier,requireLogin]);
        ws.serializeAttachment({...a,queue:{key,player,needed:minPlayers,at:Date.now()}});
        group = this.queueStatus(key);
        if (group.length < minPlayers) return;
      }
      const room = {code:this.code(),game,host:group[0][1].id,minPlayers,started:false,revision:0,
        conditions:{chipTier,requireLogin,stakeAcu:0,fairPlay:true}, players:group.map(([,p])=>p)};
      this.save(room);
      for (const [socket,p] of group) this.activate(socket,room,p,{matched:m.t==='match'});
      if (m.t==='match') {
        room.started=true;
        this.save(room);
        this.broadcast(room,{t:'start',...info(room),seats:seats(room)});
      }
      return;
    }
    const room = this.get(a.code);
    const p = room?.players.find(p=>p.id===a.id);
    if (!p) return fail('room-not-found');
    const host = room.host===p.id;
    if (m.t==='leave') { await this.disconnect(ws,true); ws.close(); return; }
    if (m.t==='ready' && !room.started) p.ready=Boolean(m.ready);
    else if (m.t==='start' && host && !room.started) {
      if (room.players.length!==games[room.game].length) return fail('not-enough');
      if (room.players.some(p=>!p.ready || p.offlineAt)) return fail('not-ready');
      room.started=true;
      this.save(room);
      return this.broadcast(room,{t:'start',...info(room),seats:seats(room)});
    } else if (m.t==='act' && room.started) {
      if (!Number.isSafeInteger(m.seq) || m.seq<=p.lastSeq) return fail('replayed-action',{soft:true});
      p.lastSeq=m.seq;
      this.save(room);
      return send(this.socket(room.host),{t:'act',from:p.id,seq:m.seq,act:m.act});
    } else if (m.t==='sync' && host && room.started && Number.isSafeInteger(m.revision) && m.revision>room.revision) {
      room.revision=m.revision;
      room.snaps=Object.fromEntries(room.players.filter(p=>m.snaps?.[p.id]).map(p=>[p.id,m.snaps[p.id]]));
      this.save(room);
      for (const p of room.players) if (room.snaps[p.id]) send(this.socket(p.id),{t:'snap',revision:room.revision,snap:room.snaps[p.id]});
      return;
    } else if (m.t==='gameover' && host) room.started=false;
    else if (m.t==='err' && host && room.players.some(p=>p.id===m.to)) return send(this.socket(m.to),{t:'error',msg:m.msg,soft:true});
    else return;
    this.save(room);
    this.broadcast(room);
  }

  queueStatus(key) {
    const queued = this.ctx.getWebSockets().filter(ws=>ws.readyState===1).map(ws=>[ws,ws.deserializeAttachment()?.queue]).filter(([,q])=>q?.key===key).sort(([,a],[,b])=>a.at-b.at);
    for (const [ws,q] of queued) send(ws,{t:'matching',position:queued.length,needed:q.needed});
    return queued.map(([ws,q])=>[ws,q.player]);
  }

  async disconnect(ws, explicit = false) {
    const a=ws.deserializeAttachment();
    if (!a) return;
    ws.serializeAttachment({});
    if (a.queue) this.queueStatus(a.queue.key);
    const room=a.code && this.get(a.code);
    const p=room?.players.find(p=>p.id===a.id);
    if (!p) return;
    if (explicit || (room.started && room.host===p.id)) this.remove(room,p);
    else {
      p.offlineAt=Date.now();
      this.save(room);
      this.broadcast(room);
      const next=await this.ctx.storage.getAlarm();
      if (next===null || next>p.offlineAt+45000) await this.ctx.storage.setAlarm(p.offlineAt+45000);
    }
  }
  remove(room,p) {
    if (room.host===p.id) {
      this.broadcast(room,{t:'closed',reason:'host-disconnected'});
      for (const player of room.players) {
        const ws=this.socket(player.id);
        if (ws) ws.serializeAttachment({uid:player.uid, name:player.name});
      }
      this.sql.exec('DELETE FROM rooms WHERE code=?',room.code);
    } else {
      room.players=room.players.filter(player=>player.id!==p.id);
      delete room.snaps?.[p.id];
      this.save(room);
      this.broadcast(room);
    }
  }
  webSocketClose(ws) { return this.disconnect(ws); }
  webSocketError(ws) { return this.disconnect(ws); }
  async alarm() {
    let next=Infinity;
    for (const row of this.sql.exec('SELECT state FROM rooms').toArray()) {
      const room=JSON.parse(row.state);
      for (const p of [...room.players]) if (p.offlineAt) {
        if (p.offlineAt+45000>Date.now()) next=Math.min(next,p.offlineAt+45000);
        else { this.remove(room,p); if (room.host===p.id) break; }
      }
    }
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
  }
}
