import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {lockGameEscrow,resolveGameEscrow} from './game-escrow.mjs';

function setup(t) {
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  for(const file of ['0001_platform.sql','0006_game_escrow.sql']) sqlite.exec(readFileSync(new URL('./migrations/'+file,import.meta.url),'utf8'));
  const players=['a','b','c','d'];
  for(const id of players) {
    sqlite.prepare('INSERT INTO users(id,email,password_hash,created_at) VALUES (?,?,?,0)').run(id,id+'@test.invalid','test');
    sqlite.prepare("INSERT INTO ledger_entries(id,user_id,pool,kind,credits,created_at) VALUES (?,?,'acu/universal','credit',100,0)").run('seed-'+id,id);
  }
  const db={prepare:sql=>({bind:(...args)=>({first:async()=>sqlite.prepare(sql).get(...args),all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:()=>sqlite.prepare(sql).run(...args)})}),
    async batch(statements){
      sqlite.exec('BEGIN');
      try {for(const s of statements)s.run();sqlite.exec('COMMIT');}
      catch(error){sqlite.exec('ROLLBACK');throw error;}
    }};
  const balances=()=>players.map(id=>sqlite.prepare('SELECT SUM(credits) AS n FROM ledger_entries WHERE user_id=?').get(id).n);
  return {db,players,balances,sqlite};
}

test('全桌余额满足才预占，余额不足整桌回滚',async t=>{
  const {db,players,balances,sqlite}=setup(t);
  sqlite.prepare("UPDATE ledger_entries SET credits=10 WHERE id='seed-d'").run();
  await assert.rejects(lockGameEscrow(db,{id:'table-1',game:'mahjong',stake:40,players}),/INSUFFICIENT_BALANCE/);
  assert.deepEqual(balances(),[100,100,100,10]);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM game_escrows').get().n,0);
});

test('净输赢守恒，超额扣款与重复结算拒绝',async t=>{
  const {db,players,balances}=setup(t);
  await lockGameEscrow(db,{id:'table-1',game:'guandan',stake:40,players});
  assert.deepEqual(balances(),[60,60,60,60]);
  await assert.rejects(resolveGameEscrow(db,'table-1',{a:-41,b:-39,c:40,d:40}),/INVALID_RESULT/);
  await assert.rejects(resolveGameEscrow(db,'table-1',{a:-40,b:-40,c:40,d:41}),/INVALID_RESULT/);
  const result={a:-40,b:-40,c:40,d:40};
  const [first,repeat]=await Promise.all([resolveGameEscrow(db,'table-1',result),resolveGameEscrow(db,'table-1',result)]);
  assert.deepEqual(first,repeat);
  assert.deepEqual(balances(),[60,60,140,140]);
  await assert.rejects(resolveGameEscrow(db,'table-1'),/ESCROW_RESOLUTION_CONFLICT/);
});

test('取消只解锁原额度，退款与结算竞态最多一个成功',async t=>{
  const {db,players,balances}=setup(t);
  await lockGameEscrow(db,{id:'table-2',game:'mahjong',stake:25,players});
  const r=await Promise.allSettled([resolveGameEscrow(db,'table-2'),resolveGameEscrow(db,'table-2',{a:75,b:-25,c:-25,d:-25})]);
  assert.equal(r.filter(item=>item.status==='fulfilled').length,1);
  const refunded=r[0].status==='fulfilled';
  assert.deepEqual(balances(),refunded?[100,100,100,100]:[175,75,75,75]);
});
