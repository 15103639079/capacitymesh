import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { operations } from './operations.mjs';

test('仅官方可授权，福利与任务奖励按账本一次性入账', async t => {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  for (const file of ['0001_platform.sql','0004_official_designation.sql','0007_operations.sql','0009_operations_budget.sql']) {
    sql.exec(readFileSync(new URL('./migrations/'+file,import.meta.url),'utf8'));
  }
  const owner = {id:'owner',email:'1355714980@qq.com',uid:'OWNER'};
  const manager = {id:'manager',email:'manager@example.test',uid:'MANAGER'};
  const member = {id:'member',email:'member@example.test',uid:'MEMBER'};
  for (const user of [owner,manager,member]) {
    sql.prepare('INSERT INTO users(id,email,public_uid,password_hash,created_at) VALUES (?,?,?,?,0)')
      .run(user.id,user.email,user.uid,'test');
  }
  sql.exec(`UPDATE official_designations SET user_id='owner',status='active';
    INSERT INTO ledger_entries VALUES ('seed','owner','acu/universal','credit',100,NULL,NULL,0);`);
  const db = {prepare: statement => {
    const bind = (...args) => ({
      first: async () => sql.prepare(statement).get(...args),
      all: async () => ({results:sql.prepare(statement).all(...args)}),
      run: async () => sql.prepare(statement).run(...args),
    });
    return {...bind(),bind};
  }};
  const call = (user, action, body, key = crypto.randomUUID(), origin = 'https://example.test') => operations(
    new Request('https://example.test/api/operations'+action, body ? {
      method:'POST', headers:{Origin:origin,'Idempotency-Key':key}, body:JSON.stringify(body)
    } : {}), db,user,(payload,status=200)=>({payload,status}),(status,code)=>({status,code})
  );
  const budget = {amount:50,memo:'官方活动'};
  const budgetKey = crypto.randomUUID();
  assert.equal((await call(member,'/budget',budget,budgetKey)).status,403);
  const funded = await call(owner,'/budget',budget,budgetKey);
  assert.equal(funded.status,201);
  assert.deepEqual(await call(owner,'/budget',budget,budgetKey),funded);
  assert.equal((await call(owner,'/budget',{...budget,amount:60},budgetKey)).status,409);
  const role = {recipient:manager.email,active:true};
  const gift = {recipient:member.uid,amount:35,memo:'活动福利'};
  assert.equal((await call(member,'/managers',role)).status,403);
  assert.equal((await call(owner,'/managers',role,undefined,'https://foreign.test')).status,403);
  assert.equal((await call(owner,'/managers',role)).status,200);
  const key = crypto.randomUUID();
  const grant = await call(manager,'/grant',gift,key);
  assert.equal(grant.status,201);
  assert.deepEqual(await call(manager,'/grant',gift,key),grant);
  assert.equal((await call(manager,'/grant',{...gift,amount:36},key)).code,'KEY_CONFLICT');
  assert.equal((await call(manager,'/grant',{...gift,amount:116})).code,'TREASURY_INSUFFICIENT');
  const task = await call(manager,'/tasks',{...gift,rule:'profile',amount:20});
  assert.equal(task.status,201);
  const claim = {task:task.payload.id};
  assert.equal((await call(manager,'/claim',claim)).status,404);
  assert.equal((await call(member,'/claim',claim)).code,'TASK_INCOMPLETE');
  sql.exec("UPDATE users SET display_name='新昵称',avatar_data='头像' WHERE id='member'");
  const reward = await call(member,'/claim',claim);
  assert.equal(reward.status,201);
  assert.deepEqual(await call(member,'/claim',claim),reward);
  const review = await call(manager,'/tasks',{...gift,rule:'review',amount:10});
  assert.equal((await call(member,'/claim',{task:review.payload.id})).code,'TASK_INCOMPLETE');
  assert.equal((await call(manager,'/approve',{task:review.payload.id})).status,201);
  assert.equal((await call(owner,'/managers',{...role,active:false})).status,200);
  assert.equal((await call(manager,'/grant',gift)).status,403);
  assert.equal((await call(owner,'')).payload.balance,85);
  assert.equal(sql.prepare("SELECT SUM(credits) AS n FROM ledger_entries WHERE user_id='member'").get().n,65);
  assert.equal(sql.prepare('SELECT SUM(credits) AS n FROM ledger_entries').get().n,150);
});
