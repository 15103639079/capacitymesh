import { consumeLoginCode, sendLoginCode } from './login-code.mjs';
import { allowedEmail, normalizePhone } from './access.mjs';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const rounds = 100000;
const signupReward = 80_000_000;
const ttl = 30 * 86400;
const hash = value => createHash('sha256').update(value).digest('hex');
const cookie = (token, age) => `cm_session=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const digest = async (password, salt, pepper) => {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', createHmac('sha256', pepper).update(password).digest(), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', iterations:rounds, salt:text.encode(salt)}, key, 256);
  return Buffer.from(bits);
};
const invalid = ['INVALID_CREDENTIALS', '邮箱或密码错误'];

export async function auth(request, db, respond, error, pepper, env = {}) {
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin) return error(403, 'ORIGIN_DENIED', '仅允许本站请求');
  const action = url.pathname.split('/').at(-1);
  const previous = request.headers.get('Cookie')?.match(/(?:^|;\s*)cm_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
  if (action === 'logout') {
    if (previous) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash(previous)).run();
    return respond({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
  }
  if (!pepper || pepper.length < 32) return error(503, 'AUTH_UNAVAILABLE', '账户服务暂不可用');
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return error(415, 'JSON_REQUIRED', '请发送 JSON');
  const body = await request.text();
  if (body.length > 4096) return error(413, 'BODY_TOO_LARGE', '请求过大');
  let input;
  try { input = JSON.parse(body); } catch { return error(400, 'INVALID_JSON', '请求格式不正确'); }
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return error(400, 'INVALID_EMAIL', '邮箱格式不正确');
  if (password.length < 10 || password.length > 128) return error(400, 'WEAK_PASSWORD', '密码需要 10–128 位');

  if (!allowedEmail(email, env)) return error(403, 'BETA_ACCESS_REQUIRED', '当前为邀请内测，仅开放指定账号');
  let phone = '';
  if (action === 'register') {
    try { phone = normalizePhone(input.phone); } catch { return error(400,'INVALID_PHONE','请填写国际区号，例如 +1、+44、+86'); }
  }
  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  // 每分钟按来源限制密码计算次数；用单条原子更新避免并发绕过。
  const limit = await db.prepare(`INSERT INTO auth_limits (ip, minute, attempts) VALUES (?, ?, 1)
    ON CONFLICT(ip) DO UPDATE SET attempts = CASE WHEN minute = excluded.minute THEN attempts+1 ELSE 1 END,
    minute = excluded.minute RETURNING attempts`).bind(ip, Math.floor(now/60)).first();
  if (limit.attempts > 10) return error(429, 'RATE_LIMITED', '操作太频繁，请稍后重试');

  let user = await db.prepare(`SELECT id, public_uid AS uid, email, COALESCE(phone,'') AS phone,
    role, display_name, avatar_color, avatar_data, password_hash FROM users WHERE email=?`).bind(email).first();
  const statements = [];
  if (action === 'register') {
    if (user) return error(409, 'EMAIL_EXISTS', '该邮箱已注册');
    const treasury = await db.prepare(`SELECT user_id FROM official_designations
      WHERE email='1355714980@qq.com' AND status='active' AND user_id IS NOT NULL`).first();
    if (!treasury) return error(503,'SIGNUP_REWARD_UNAVAILABLE','注册福利资金账户暂不可用');
    if (!input.challenge) return sendLoginCode(db,env,{email},now,pepper,respond,error);
    if (!await consumeLoginCode(db,{email},input,now,pepper)) {
      return error(401,'INVALID_LOGIN_CODE','验证码错误、已使用或已过期');
    }
    const salt = randomBytes(16).toString('hex');
    const encoded = `${rounds}$${salt}$${(await digest(password, salt, pepper)).toString('hex')}`;
    user = { id: 'usr_'+randomBytes(16).toString('hex'), uid: 'CM'+randomBytes(5).toString('hex').toUpperCase(),
      email, phone, role: 'member', display_name: email.split('@')[0], avatar_color: '', avatar_data: '' };
    statements.push(db.prepare('INSERT INTO users(id,public_uid,email,phone,display_name,password_hash,created_at) VALUES (?,?,?,?,?,?,?)')
      .bind(user.id,user.uid,email,phone || null,user.display_name,encoded,now));
    statements.push(db.prepare(`INSERT INTO operations_rewards
      (id,actor_id,treasury_id,recipient_id,task_id,amount,memo,created_at)
      VALUES (?,?,?,?,NULL,?,?,?)`)
      .bind(crypto.randomUUID(),treasury.user_id,treasury.user_id,user.id,signupReward,'新用户注册福利',now));
  } else {
    const parts = user?.password_hash?.match(/^100000\$([a-f0-9]{32})\$([a-f0-9]{64})$/);
    const actual = await digest(password, parts?.[1] || '00000000000000000000000000000000', pepper);
    if (!parts || !timingSafeEqual(actual, Buffer.from(parts[2],'hex'))) return error(401, ...invalid);
    delete user.password_hash;
    if (env.LOGIN_EMAIL_OTP === 'enabled') {
      if (!input.challenge) return sendLoginCode(db,env,user,now,pepper,respond,error);
      if (!await consumeLoginCode(db,user,input,now,pepper)) {
        return error(401,'INVALID_LOGIN_CODE','验证码错误、已使用或已过期');
      }
    }
  }
  const token = randomBytes(32).toString('base64url');
  if (previous) statements.push(db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(hash(previous)));
  statements.push(db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(hash(token),user.id,now+ttl));
  try {
    await db.batch(statements);
  } catch (cause) {
    if (action === 'register' && /UNIQUE constraint failed: users.email/.test(String(cause))) {
      return error(409,'EMAIL_EXISTS','该邮箱已注册');
    }
    if (action === 'register' && /TREASURY_INSUFFICIENT|TREASURY_UNAVAILABLE/.test(String(cause))) {
      return error(503,'SIGNUP_REWARD_UNAVAILABLE','注册福利余额不足，请稍后再试');
    }
    throw cause;
  }
  return respond({ user }, action === 'register' ? 201 : 200, { 'Set-Cookie': cookie(token, ttl) });
}
