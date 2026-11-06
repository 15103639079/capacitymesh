import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const origin = process.env.SMOKE_ORIGIN || 'http://localhost:8798';
const makeSocket = createRequire(import.meta.url)(process.env.SMOKE_WS_MODULE || 'ws');
const clients = [];
function connect() {
  const ws = new makeSocket(origin.replace(/^http/,'ws')+'/ws',{origin});
  clients.push(ws);
  const messages=[];
  let signal;
  ws.on('message',data=>{ messages.push(JSON.parse(data)); signal?.(); });
  const next = async (predicate) => {
    const deadline = Date.now()+3000;
    while (Date.now()<deadline) {
      const i=messages.findIndex(predicate);
      if (i>=0) return messages.splice(i,1)[0];
      await new Promise(resolve=>{const t=setTimeout(resolve,100);signal=()=>{clearTimeout(t);resolve();};});
    }
    throw new Error('等待房间消息超时');
  };
  return new Promise((resolve,reject)=>{
    ws.once('error',reject);
    ws.once('open',()=>resolve({ws,next,send:m=>ws.send(JSON.stringify(m))}));
  });
}
try {
  const a=await connect(), b=await connect(), c=await connect(), d=await connect(), isolated=await connect(), host=await connect();
  host.send({t:'create',game:'poker',minPlayers:2,conditions:{chipTier:12345678}});
  const privateRoom=await host.next(m=>m.you);
  assert.equal(privateRoom.minPlayers,6);
  assert.equal(privateRoom.conditions.chipTier,12345678);
  host.send({t:'minPlayers',n:2});
  host.send({t:'start'});
  await host.next(m=>m.msg==='not-enough');
  isolated.send({t:'match',game:'mahjong',conditions:{chipTier:99999}});
  await isolated.next(m=>m.msg==='invalid-chips');
  const match=(client,chipTier)=>client.send({t:'match',game:'mahjong',conditions:{chipTier}});
  match(a,1000001); await a.next(m=>m.t==='matching' && m.position===1);
  match(isolated,1000002); await isolated.next(m=>m.t==='matching' && m.position===1);
  match(b,1000001); await b.next(m=>m.t==='matching' && m.position===2);
  match(c,1000001); await c.next(m=>m.t==='matching' && m.position===3);
  match(d,1000001);
  const [ra,rb,rc,rd]=await Promise.all([a,b,c,d].map(s=>s.next(m=>m.matched)));
  assert.ok([rb,rc,rd].every(r=>r.code===ra.code));
  assert.equal(ra.conditions.chipTier,1000001);
  const started=await b.next(m=>m.t==='start');
  assert.equal(started.seats.length,4);
  b.send({t:'act',seq:1,act:{type:'test'}});
  await a.next(m=>m.t==='act' && m.from===rb.you);
  a.send({t:'sync',revision:1,snaps:{[rb.you]:{own:true},[rc.you]:{private:true}}});
  assert.deepEqual((await b.next(m=>m.t==='snap')).snap,{own:true});
  b.ws.close();
  await a.next(m=>m.t==='room' && m.players.some(p=>p.id===rb.you && !p.online));
  const reconnect=await connect();
  reconnect.send({t:'resume',code:rb.code,token:rb.resumeToken});
  assert.equal((await reconnect.next(m=>m.resumed)).nextSeq,1);
  assert.deepEqual((await reconnect.next(m=>m.t==='snap')).snap,{own:true});
  reconnect.send({t:'act',seq:1,act:{type:'test'}});
  await reconnect.next(m=>m.msg==='replayed-action');
  isolated.send({t:'cancelMatch'});
  await isolated.next(m=>m.t==='matchCancelled');
  console.log('分档匹配、开局、私有快照、断线续局、动作防重放通过');
} finally {
  for (const ws of clients) ws.terminate();
}
