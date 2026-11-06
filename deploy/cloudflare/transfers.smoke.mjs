import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
// 只允许固定的本地测试地址与 D1 数据目录，禁止对线上账本注入测试额度。
const origin='http://localhost:8798';
const req=(path,{body,session,key}={})=>fetch(origin+path,{method:body?'POST':'GET',headers:{
  Origin:origin,'Content-Type':'application/json',...(session?{Cookie:session}:{}),...(key?{'Idempotency-Key':key}:{})
},body:body?JSON.stringify(body):undefined});
async function register() {
  const body={email:randomUUID()+'@example.test',password:randomUUID()};
  const res=await req('/api/auth/register',{body});
  assert.equal(res.status,201);
  return {...(await res.json()).user,session:res.headers.get('set-cookie').split(';')[0]};
}
const [a,b,c]=await Promise.all([register(),register(),register()]);
assert.match(a.id,/^usr_[a-f0-9]{32}$/);
execFileSync('npm',['exec','--offline','--yes','--package=wrangler@4.158.0','--','wrangler','d1','execute','weavetoken','--local','--persist-to','/tmp/weavetoken-d1-local','--command',
  `INSERT INTO ledger_entries(id,user_id,pool,kind,credits,created_at) VALUES ('seed_${a.id}','${a.id}','acu/universal','credit',100,1)`
],{cwd:'deploy/cloudflare',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
const send=(recipient,key)=>req('/api/transfers',{body:{recipient:recipient.uid,amount:80},session:a.session,key});
const responses=await Promise.all([send(b,'b'),send(c,'c')]);
assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);
const winner=responses[0].status===201?b:c;
const key=winner===b?'b':'c';
const first=await responses.find(r=>r.status===201).json();
assert.equal((await (await send(winner,key)).json()).id,first.id);
const balances=await Promise.all([a,b,c].map(async u=>(await (await req('/api/ledger',{session:u.session})).json()).balance));
assert.deepEqual(balances,winner===b?[20,80,0]:[20,0,80]);
await Promise.all([a,b,c].map(u=>req('/api/auth/logout',{body:{},session:u.session})));
console.log('D1：并发超额防护、幂等重放、借贷守恒通过');
