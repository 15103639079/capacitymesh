import { createHmac, randomInt, randomUUID } from 'node:crypto';

const codeDigest = (pepper, challenge, code) => createHmac('sha256', pepper)
  .update(challenge + ':' + code).digest('hex');

const codeTable = user => user.id ? ['login_codes', 'user_id', user.id] : ['signup_codes', 'email', user.email];

async function sendEmail(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {...options, redirect: 'manual', signal: controller.signal});
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const code = String(detail?.code || detail?.name || '');
      console.warn('Email provider rejected verification request', response.status,
        /^[a-zA-Z0-9_]{1,60}$/.test(code) ? code : '');
      throw new Error('Email rejected');
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function sendLoginCode(db, env, user, now, pepper, respond, error) {
  if ((!env.LOGIN_EMAIL && !env.BREVO_API_KEY && !env.RESEND_API_KEY) || !env.LOGIN_EMAIL_FROM) {
    return error(503,'EMAIL_UNAVAILABLE','登录验证码发信服务尚未配置');
  }
  const [table, key, identity] = codeTable(user);
  const challenge = randomUUID();
  const code = String(randomInt(1000000)).padStart(6,'0');
  const saved = await db.prepare(`INSERT INTO ${table} VALUES (?,?,?,?,?,5)
    ON CONFLICT(${key}) DO UPDATE SET challenge=excluded.challenge,digest=excluded.digest,
      expires_at=excluded.expires_at,resend_after=excluded.resend_after,attempts=5
    WHERE ${table}.resend_after<=? RETURNING challenge`)
    .bind(identity,challenge,codeDigest(pepper,challenge,code),now+600,now+60,now).first();
  if (!saved) return error(429,'CODE_RATE_LIMITED','请等待 60 秒再获取验证码');
  try {
    const purpose = user.id ? '登录' : '注册';
    const email = {from:env.LOGIN_EMAIL_FROM.trim(),to:user.email,subject:`weavetoken ${purpose}验证码`,
      text:`你的${purpose}验证码是 ${code}，10 分钟内有效。请勿向他人透露。`};
    if (env.BREVO_API_KEY) {
      await sendEmail('https://api.brevo.com/v3/smtp/email', {
        method:'POST',
        headers:{'api-key':env.BREVO_API_KEY.trim(),'Content-Type':'application/json'},
        body:JSON.stringify({sender:{email:email.from,name:'weavetoken'},to:[{email:email.to}],
          subject:email.subject,textContent:email.text})
      });
    } else if (env.LOGIN_EMAIL) {
      await env.LOGIN_EMAIL.send(email);
    } else {
      await sendEmail('https://api.resend.com/emails',{
        method:'POST',
        headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({...email,to:[email.to]})
      });
    }
  } catch (cause) {
    console.warn('Verification email failed', cause?.name, cause?.message === 'Email rejected' ? 'provider rejection' : 'transport failure');
    await db.prepare(`DELETE FROM ${table} WHERE ${key}=? AND challenge=?`).bind(identity,challenge).run();
    return error(503,'EMAIL_UNAVAILABLE','验证码发送失败，请稍后重试');
  }
  return respond({verification_required:true,challenge},202);
}

export async function consumeLoginCode(db, user, input, now, pepper) {
  if (typeof input.challenge !== 'string' || input.challenge.length !== 36 ||
      typeof input.code !== 'string' || !/^\d{6}$/.test(input.code)) return false;
  const [table, key, identity] = codeTable(user);
  const consumed = await db.prepare(`DELETE FROM ${table} WHERE ${key}=? AND challenge=?
    AND expires_at>? AND attempts>0 AND digest=? RETURNING ${key}`)
    .bind(identity,input.challenge,now,codeDigest(pepper,input.challenge,input.code)).first();
  if (consumed) return true;
  await db.prepare(`UPDATE ${table} SET attempts=attempts-1
    WHERE ${key}=? AND challenge=? AND expires_at>? AND attempts>0`).bind(identity,input.challenge,now).run();
  return false;
}
