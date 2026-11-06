import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const origin = process.env.SMOKE_ORIGIN || 'http://localhost:8798';
const credentials = {email:randomUUID()+'@example.test',password:randomUUID()};
const req = (path,session='',body) => fetch(origin+path,{
  method:body?'POST':'GET',
  headers:{Origin:origin,'Content-Type':'application/json',Cookie:session},
  body:body?JSON.stringify(body):undefined,
  signal:AbortSignal.timeout(20000),
});
const signup=await req('/api/auth/register','',credentials);
assert.equal(signup.status,201,(await signup.clone().text()).slice(0,200));
const session=signup.headers.get('set-cookie').split(';')[0];
assert.equal((await (await req('/api/ledger',session)).json()).balance,0);
assert.equal((await req('/api/auth/logout',session,{})).status,200);
assert.equal((await req('/api/ledger',session)).status,401);
const login=await req('/api/auth/login','',credentials);
assert.equal(login.status,200,(await login.clone().text()).slice(0,200));
await req('/api/auth/logout',login.headers.get('set-cookie').split(';')[0],{});
console.log('邮箱注册、读取账本、退出及重新登录通过');
