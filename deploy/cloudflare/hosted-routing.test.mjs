import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { hostedRouting, accessAccount } from './hosted-routing.mjs';

test('密钥加密、管理员不限额、回执结算、防重与模型不一致退款',async t=>{
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  for (const n of ['0001_platform','0004_official_designation','0007_operations','0008_hosted_routing']) {
    sql.exec(readFileSync(new URL('./migrations/'+n+'.sql',import.meta.url),'utf8'));
  }
  sql.exec(`INSERT INTO users(id,email,password_hash,created_at) VALUES
    ('owner','1355714980@qq.com','test',0),('member','member@example.test','test',0);
    UPDATE official_designations SET status='active',user_id='owner';
    INSERT INTO ledger_entries VALUES ('seed','member','acu/universal','credit',100000,NULL,NULL,0);`);
  const DB={prepare(query){
    const bind=(...args)=>({
      first:async()=>sql.prepare(query).get(...args),
      all:async()=>({results:sql.prepare(query).all(...args)}),
      run:()=>sql.prepare(query).run(...args)
    });
    return {...bind(),bind};
  }, async batch(statements){
    sql.exec('BEGIN');
    try { const results=statements.map(s=>s.run()); sql.exec('COMMIT'); return results; }
    catch(cause) { sql.exec('ROLLBACK'); throw cause; }
  }};
  const env={DB,HOSTED_VAULT_KEY:'a'.repeat(64)};
  const owner={id:'owner'},member={id:'member'};
  const respond=(payload,status=200)=>({payload,status});
  const error=(status,code)=>({status,code});
  const call=(user,path,body,key=crypto.randomUUID())=>hostedRouting(new Request('https://test.invalid'+path,body?{
    method:'POST',headers:{Origin:'https://test.invalid','Idempotency-Key':key},body:JSON.stringify(body)
  }:{}),env,user,respond,error);
  const config={provider:'Alibaba Cloud',model:'Qwen3.8 Flash',plan:'billing',scope:'network',license:'personal-api',
    sharing_mode:'exclusive',window_start:0,window_end:0,daily_cap:1,timezone_name:'Asia/Shanghai',
    api_key:'sk-test-not-real',authorized_sharing:true};
  assert.equal((await call(member,'/api/credentials',{...config,authorized_sharing:false})).status,403);
  assert.equal((await call(member,'/api/credentials',{...config,plan:'free-tier',authorization_reference:'auth-123'})).code,'PRO_REQUIRED');
  assert.equal((await call(member,'/api/credentials',{...config,daily_cap:1000000000})).status,400);
  const large=await call(owner,'/api/credentials',{...config,daily_cap:1000000000,plan:'authorized-plan'});
  assert.equal(large.status,201);
  assert.equal(large.payload.status,'review');
  assert.equal((await call(owner,'/api/credentials')).payload.unlimited,true);
  const created=await call(owner,'/api/credentials',config);
  assert.equal(created.status,201);
  assert.ok(!sql.prepare('SELECT key_ciphertext FROM hosted_credentials').get().key_ciphertext.includes(config.api_key));
  assert.equal((await call(owner,'/api/credentials')).payload.credentials[0].unlimited,1);
  const key=await call(member,'/api/access-keys',{name:'test'});
  const authReq=new Request('https://test.invalid/v1/models',{headers:{Authorization:'Bearer '+key.payload.api_key}});
  assert.equal((await accessAccount(authReq,env)).id,member.id);
  const anthropicAuth=new Request('https://test.invalid/v1/messages',{headers:{'x-api-key':key.payload.api_key}});
  assert.equal((await accessAccount(anthropicAuth,env)).id,member.id);
  await call(member,`/api/access-keys/${key.payload.id}/revoke`,{});
  assert.equal(await accessAccount(authReq,env),null);
  let count=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions');
    assert.equal(options.headers.Authorization,'Bearer '+config.api_key);
    count++;
    return Response.json({id:'up-'+count,model:count===1?'qwen3.8-flash':'wrong',
      choices:[{message:{content:'测试'}}],usage:{prompt_tokens:10,completion_tokens:5}});
  });
  const input={pool:created.payload.pool,prompt:'测试',max_tokens:12};
  const idempotency=crypto.randomUUID();
  const completed=await call(member,'/api/inference',input,idempotency);
  assert.equal(completed.payload.status,'succeeded');
  assert.deepEqual(await call(member,'/api/inference',input,idempotency),completed);
  const anthropic = await call(member,'/v1/messages',{
    model:input.pool,messages:[{role:'user',content:[{type:'text',text:input.prompt}]}],max_tokens:input.max_tokens
  },idempotency);
  assert.equal(anthropic.payload.type,'message');
  assert.equal(anthropic.payload.content[0].text,'测试');
  assert.deepEqual(anthropic.payload.usage,{input_tokens:10,output_tokens:5});
  assert.equal(count,1);
  assert.equal((await call(owner,'/api/inference/'+completed.payload.id)).status,404);
  const failed=await call(member,'/api/inference',input);
  assert.equal(failed.payload.status,'failed');
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM receipts').get().n,1);
  assert.equal(sql.prepare("SELECT SUM(credits) AS n FROM ledger_entries WHERE user_id='member'").get().n,99994);
  assert.equal(sql.prepare('SELECT SUM(credits) AS n FROM ledger_entries').get().n,100000);
  assert.equal(sql.prepare("SELECT status FROM hosted_credentials WHERE status='invalid'").get().status,'invalid');
});
