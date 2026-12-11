import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from './worker.mjs';

test('仅有效会话可读取本人持久账本，未迁移写操作被拒绝', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(readFileSync(new URL('./migrations/0001_platform.sql', import.meta.url), 'utf8'));
    sqlite.exec(`INSERT INTO users(id, email, password_hash, created_at) VALUES ('a','a@example.test','test',1),('b','b@example.test','test',1);
      INSERT INTO ledger_entries(id,user_id,pool,kind,credits,created_at) VALUES ('1','a','acu/universal','credit',900,1),('2','a','acu/universal','debit',-100,2),('3','b','acu/universal','credit',500,1);`);
    sqlite.exec(readFileSync(new URL('./migrations/0002_auth_limits.sql', import.meta.url), 'utf8'));
    sqlite.exec(readFileSync(new URL('./migrations/0003_transfer_guard.sql', import.meta.url), 'utf8'));
    sqlite.exec(readFileSync(new URL('./migrations/0007_operations.sql', import.meta.url), 'utf8'));
    for (const migration of ['0010_login_codes.sql', '0011_signup_codes.sql']) {
      sqlite.exec(readFileSync(new URL('./migrations/'+migration, import.meta.url), 'utf8'));
    }
    const DB = {
      prepare(sql) {
        const run = (...args) => ({
          first: () => sqlite.prepare(sql).get(...args),
          run: () => sqlite.prepare(sql).run(...args),
          all: () => ({ results: sqlite.prepare(sql).all(...args) }),
        });
        return { ...run(), bind: run };
      },
      batch(statements) {
        sqlite.exec('BEGIN');
        try {
          const result = statements.map(statement => statement.all());
          sqlite.exec('COMMIT');
          return result;
        } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
      },
    };
    const token = randomBytes(32).toString('base64url');
    sqlite.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(createHash('sha256').update(token).digest('hex'), 'a', Math.floor(Date.now()/1000)+60);
    const call = (path, method = 'GET', session = token) => worker.fetch(new Request('https://test.invalid'+path, {method, headers:{Cookie:'cm_session='+session}}), { DB });
    assert.equal((await call('/api/health')).status, 200);
    assert.equal((await call('/api/ledger','GET','invalid')).status, 401);
    const { balance, entries, summary } = await (await call('/api/ledger')).json();
    assert.equal(balance, 800);
    assert.equal(summary.verified_earned, 900);
    assert.equal(summary.spent, 100);
    assert.equal(entries[0].tokens, 0);
    assert.deepEqual(entries.map(entry => entry.id), ['2','1']);
    const send = (amount, key) => worker.fetch(new Request('https://test.invalid/api/transfers', {
      method: 'POST', headers: { Origin: 'https://test.invalid', Cookie: 'cm_session='+token, 'Idempotency-Key': key },
      body: JSON.stringify({recipient:'b@example.test', amount}),
    }), { DB });
    const first = await send(500, 'first');
    assert.equal(first.status, 201);
    const transaction = await first.json();
    assert.equal(transaction.sender_balance, 300);
    assert.equal(transaction.recipient_balance, 1000);
    assert.equal((await (await send(500, 'first')).json()).id, transaction.id);
    assert.equal((await send(499, 'first')).status, 409);
    assert.equal((await send(301, 'too-much')).status, 409);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM ledger_entries').get().n, 5);
    const next = await send(300, 'next');
    assert.equal(next.status, 201);
    assert.equal((await next.json()).previous_hash, transaction.tx_hash);
    sqlite.exec('UPDATE sessions SET expires_at=0');
    assert.equal((await call('/api/auth/me')).status, 401);
    let code;
    const LOGIN_EMAIL = {send: async email => { code = email.text.match(/\d{6}/)[0]; }};
    const auth = (action, data, cookie = '', origin = 'https://test.invalid') => worker.fetch(
      new Request('https://test.invalid/api/auth/'+action, {method:'POST',
        headers:{Origin:origin, 'Content-Type':'application/json', Cookie:cookie}, body:JSON.stringify(data)}), { DB, LOGIN_EMAIL, LOGIN_EMAIL_FROM:'login@example.test', LOGIN_EMAIL_OTP:'enabled', BETA_MODE:'open', AUTH_PEPPER: 'local-test-pepper-not-for-production' });
    const credentials = {email:'new@example.test', password:'test-password-123'};
    assert.equal((await auth('register', credentials, '', 'https://elsewhere.invalid')).status, 403);
    sqlite.exec(readFileSync(new URL('./migrations/0004_official_designation.sql', import.meta.url), 'utf8'));
    sqlite.exec(`INSERT INTO users(id,email,password_hash,created_at) VALUES ('official','1355714980@qq.com','test',1);
      UPDATE official_designations SET user_id='official',status='active';
      INSERT INTO ledger_entries VALUES ('official-budget','official','acu/universal','credit',80000000,NULL,NULL,1);`);
    const start = await auth('register', credentials);
    assert.equal(start.status, 202);
    const {challenge} = await start.json();
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM operations_rewards').get().n, 0);
    assert.equal((await auth('register', {...credentials,challenge,code: code === '000000' ? '000001' : '000000'})).status, 401);
    const registration = await auth('register', {...credentials,challenge,code});
    assert.equal(registration.status, 201);
    const setCookie = registration.headers.get('Set-Cookie');
    assert.match(setCookie, /Secure; HttpOnly; SameSite=Lax/);
    assert.equal((await auth('register', credentials)).status, 409);
    const reward = sqlite.prepare('SELECT amount,treasury_id FROM operations_rewards').all();
    assert.equal(reward.length, 1);
    assert.equal(reward[0].amount, 80000000);
    assert.equal(reward[0].treasury_id, 'official');
    assert.equal(sqlite.prepare("SELECT SUM(credits) AS balance FROM ledger_entries WHERE user_id='official'").get().balance, 0);
    const unfunded = {...credentials,email:'unfunded@example.test'};
    const unfundedStart = await auth('register', unfunded);
    assert.equal(unfundedStart.status, 202);
    assert.equal((await auth('register', {...unfunded,challenge:(await unfundedStart.json()).challenge,code})).status, 503);
    assert.equal(sqlite.prepare("SELECT id FROM users WHERE email='unfunded@example.test'").get(), undefined);
    assert.equal((await auth('login', {...credentials, password:'incorrect-password'})).status, 401);
    const loginStart = await auth('login', credentials);
    assert.equal(loginStart.status, 202);
    const login = await auth('login', {...credentials,challenge:(await loginStart.json()).challenge,code}, setCookie.split(';')[0]);
    assert.equal(login.status, 200);
    const loginCookie = login.headers.get('Set-Cookie').split(';')[0];
    assert.equal((await call('/api/auth/me','GET',setCookie.split(';')[0].slice(11))).status, 401);
    assert.equal((await call('/api/auth/me','GET',loginCookie.slice(11))).status, 200);
    const profile = await worker.fetch(new Request('https://test.invalid/api/profile',{
      method:'POST',headers:{Origin:'https://test.invalid',Cookie:loginCookie},
      body:JSON.stringify({display_name:'平台昵称 🀄'}),
    }),{DB});
    assert.equal(profile.status,200);
    assert.equal((await profile.json()).user.display_name,'平台昵称 🀄');
    const checkRoom = await worker.fetch(new Request('https://test.invalid/ws',{headers:{
      Origin:'https://test.invalid',Cookie:loginCookie,'X-Verified-Name':'forged','X-Verified-Uid':'forged',
    }}),{DB,ROOMS:{getByName:()=>({fetch:req=>{
      assert.equal(decodeURIComponent(req.headers.get('X-Verified-Name')),'平台昵称 🀄');
      assert.notEqual(req.headers.get('X-Verified-Uid'),'forged');
      assert.equal(req.headers.has('Cookie'),false);
      return new Response('ok');
    }})}});
    assert.equal(checkRoom.status,200);
    assert.equal((await auth('logout', {}, loginCookie)).status, 200);
    assert.equal((await call('/api/auth/me','GET',loginCookie.slice(11))).status, 401);
  } finally { sqlite.close(); }
});
