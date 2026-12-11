import { accessAccount, expireHosted, hostedRouting, publicCapacity } from './hosted-routing.mjs';
import { operations } from './operations.mjs';
import { runModelTrial } from './model-trial.mjs';
import { liveCatalog, refreshCatalog } from './live-catalog.mjs';
import { allowedEmail } from './access.mjs';
import { transfer } from './transfers.mjs';
import { auth } from './auth.mjs';

const respond = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
});
const error = (status, code, message) => respond({ error: { code, message } }, status);

async function account(request, db, env) {
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)cm_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
  if (!token) return null;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const hash = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  const user = await db.prepare(`SELECT users.id, public_uid AS uid, email, COALESCE(phone, '') AS phone,
    role, display_name, avatar_color, avatar_data
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE token_hash = ? AND expires_at > ?`).bind(hash, Math.floor(Date.now() / 1000)).first();
  return user && allowedEmail(user.email, env) ? user : null;
}

export default {
  async scheduled(event, env) { await Promise.all([refreshCatalog(env),expireHosted(env.DB)]); },
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (request.method==='GET' && pathname==='/api/capacity-summary') {
      try { return respond(await publicCapacity(env)); }
      catch { return error(503,'CAPACITY_UNAVAILABLE','容量快照暂不可用'); }
    }
    if (request.method === 'GET' && pathname === '/api/rates') return respond(await liveCatalog(env));
    if (request.method === 'POST' && pathname === '/api/models/trial') {
      try {
        if (!await account(request, env.DB, env)) return error(401,'AUTH_REQUIRED','请先登录内测账号');
        return await runModelTrial(request, env, respond, error);
      } catch { return error(503,'MODEL_TRIAL_UNAVAILABLE','模型试跑暂不可用'); }
    }
    if (/^\/api\/operations(?:\/(?:managers|tasks|grant|claim|approve|budget))?$/.test(pathname)) {
      try {
        const user = await account(request, env.DB, env);
        return user ? await operations(request, env.DB, user, respond, error) : error(401,'AUTH_REQUIRED','请先登录');
      } catch (cause) {
        console.error('operations handler failed', cause?.name);
        return error(503,'OPERATIONS_UNAVAILABLE','运营服务暂不可用');
      }
    }
    if (/^\/api\/(?:credentials(?:\/review|\/cred_[\w-]+\/(?:status|approve))?|access-keys(?:\/key_[\w-]+\/revoke)?|pools|reserve-health|inference(?:\/req_[\w-]+)?)$/.test(pathname)
      || ['/v1/models','/v1/chat/completions','/v1/messages'].includes(pathname)) {
      try {
        const user = pathname.startsWith('/v1/') ? await accessAccount(request,env) : await account(request,env.DB,env);
        return user ? await hostedRouting(request,env,user,respond,error) : error(401,'AUTH_REQUIRED','请先登录或提供有效调用密钥');
      } catch (cause) {
        console.error('hosted routing failed',cause?.name);
        return error(503,'ROUTING_UNAVAILABLE','托管调度暂不可用，请稍后重试');
      }
    }
    if (pathname === '/ws') {
      if (request.headers.get('Origin') !== url.origin) return error(403, 'ORIGIN_DENIED', '仅允许本站连接');
      try {
        const user = await account(request, env.DB, env);
        if (!user?.uid) return error(401, 'AUTH_REQUIRED', '请登录后参加联机游戏');
        const headers = new Headers(request.headers);
        headers.delete('Cookie');
        headers.set('X-Verified-Uid',user?.uid || '');
        headers.set('X-Verified-Name',encodeURIComponent(user?.display_name || user?.uid || ''));
        return await env.ROOMS.getByName('lobby').fetch(new Request(request,{headers}));
      } catch { return error(503, 'ROOMS_UNAVAILABLE', '房间服务暂不可用'); }
    }
    if (request.method === 'POST' && ['/api/auth/register', '/api/auth/login', '/api/auth/logout'].includes(pathname)) {
      try { return await auth(request, env.DB, respond, error, env.AUTH_PEPPER, env); }
      catch (cause) {
        console.error('auth handler failed', cause?.name);
        return error(503, 'AUTH_UNAVAILABLE', '账户服务暂不可用');
      }
    }
    if (request.method === 'POST' && pathname === '/api/profile') {
      if (request.headers.get('Origin') !== url.origin) return error(403,'ORIGIN_DENIED','仅允许本站请求');
      try {
        const user = await account(request,env.DB,env);
        if (!user) return error(401,'AUTH_REQUIRED','请先登录');
        const body = await request.text();
        if (body.length > 305000) return error(413,'BODY_TOO_LARGE','资料过大');
        let input;
        try { input = JSON.parse(body); } catch { return error(400,'INVALID_JSON','请求格式不正确'); }
        const display_name = typeof input?.display_name === 'string' ? input.display_name.trim() : '';
        const avatar_color = input?.avatar_color ?? user.avatar_color;
        const avatar_data = input?.avatar_data ?? user.avatar_data;
        if (!display_name || Array.from(display_name).length > 40 || /[\p{Cc}\p{Cf}]/u.test(display_name)) return error(400,'INVALID_DISPLAY_NAME','昵称须为 1–40 个可见字符');
        if (typeof avatar_color !== 'string' || (avatar_color && !/^#[a-f0-9]{6}$/i.test(avatar_color))) return error(400,'INVALID_AVATAR_COLOR','头像颜色格式不正确');
        if (typeof avatar_data !== 'string' || avatar_data.length > 300000 || (avatar_data && !/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(avatar_data))) return error(400,'INVALID_AVATAR','头像格式不正确或过大');
        await env.DB.prepare('UPDATE users SET display_name=?, avatar_color=?, avatar_data=? WHERE id=?').bind(display_name,avatar_color,avatar_data,user.id).run();
        return respond({user:{...user,display_name,avatar_color,avatar_data}});
      } catch { return error(503,'PROFILE_UNAVAILABLE','暂时无法更新资料'); }
    }
    if (request.method === 'POST' && pathname === '/api/transfers') {
      try {
        const user = await account(request, env.DB, env);
        return user ? await transfer(request, env.DB, user, respond, error) : error(401, 'AUTH_REQUIRED', '请先登录');
      } catch { return error(503, 'DATABASE_UNAVAILABLE', '数据库暂不可用'); }
    }
    if (!pathname.startsWith('/api/') && !pathname.startsWith('/v1/') && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'GET' || !['/api/health', '/api/auth/me', '/api/ledger'].includes(pathname)) {
      return error(501, 'MIGRATION_PENDING', '该接口尚未迁移');
    }
    try {
      if (pathname === '/api/health') {
        await env.DB.prepare('SELECT id FROM users LIMIT 1').first();
        return respond({ status: 'ok', service: 'weavetoken-migration' });
      }
      const user = await account(request, env.DB, env);
      if (!user) return error(401, 'AUTH_REQUIRED', '请先登录');
      if (pathname === '/api/auth/me') return respond({ user });
      const [totals, recent] = await env.DB.batch([
        env.DB.prepare(`SELECT
                   COALESCE(SUM(credits), 0) AS balance,
                   COALESCE(SUM(CASE WHEN kind IN ('credit', 'signup_grant', 'pilot_credit') AND credits > 0 THEN credits ELSE 0 END), 0) AS earned,
                   COALESCE(SUM(CASE WHEN kind = 'credit' AND credits > 0 THEN credits ELSE 0 END), 0) AS verified_earned,
                   COALESCE(SUM(CASE WHEN kind IN ('signup_grant', 'pilot_credit','operations_budget') AND credits > 0 THEN credits ELSE 0 END), 0) AS promotional,
                   COALESCE(-SUM(CASE WHEN kind = 'debit' AND credits < 0 THEN credits ELSE 0 END), 0) AS spent,
                   COALESCE(-SUM(CASE WHEN kind IN ('transfer_out','operations_out') AND credits < 0 THEN credits ELSE 0 END), 0) AS transferred_out,
                   COALESCE(SUM(CASE WHEN kind IN ('transfer_in','operations_in') AND credits > 0 THEN credits ELSE 0 END), 0) AS transferred_in,
                   COALESCE(-SUM(CASE WHEN kind IN ('hold', 'release') THEN credits ELSE 0 END), 0) AS reserved
               FROM ledger_entries WHERE user_id = ?`).bind(user.id),
        env.DB.prepare(`SELECT ledger_entries.id, ledger_entries.pool, ledger_entries.kind, ledger_entries.credits,
                   ledger_entries.request_id, ledger_entries.receipt_id, ledger_entries.created_at,
                   COALESCE(receipts.input_tokens, 0) AS input_tokens,
                   COALESCE(receipts.output_tokens, 0) AS output_tokens,
                   COALESCE(receipts.input_tokens + receipts.output_tokens, 0) AS tokens,
                   COALESCE(transfers.id,rewards.id) AS transfer_id,
                   COALESCE(transfers.memo,rewards.memo) AS transfer_memo,
                   transfers.tx_hash AS transfer_hash,
                   transfers.previous_hash AS transfer_previous_hash,
                   sender.public_uid AS transfer_sender_uid,
                   sender.email AS transfer_sender_email,
                   recipient.public_uid AS transfer_recipient_uid,
                   recipient.email AS transfer_recipient_email
            FROM ledger_entries
            LEFT JOIN receipts ON receipts.id = ledger_entries.receipt_id
            LEFT JOIN user_transfers transfers
                ON transfers.sender_entry_id = ledger_entries.id
                OR transfers.recipient_entry_id = ledger_entries.id
            LEFT JOIN operations_rewards rewards ON ledger_entries.kind IN ('operations_in','operations_out')
              AND rewards.id=substr(ledger_entries.id,1,36)
            LEFT JOIN users sender ON sender.id = COALESCE(transfers.sender_id,rewards.treasury_id)
            LEFT JOIN users recipient ON recipient.id = COALESCE(transfers.recipient_id,rewards.recipient_id)
            WHERE ledger_entries.user_id = ?
            ORDER BY ledger_entries.created_at DESC LIMIT 200`).bind(user.id),
      ]);
      const summary = totals.results[0];
      if (!Object.values(summary).every(Number.isSafeInteger)) return error(503, 'BALANCE_RANGE', '账本超出安全整数范围');
      const { balance } = summary;
      return respond({ balance_scope: 'universal', balance, summary, balances: [{ pool: 'acu/universal', balance }], entries: recent.results });
    } catch {
      return error(503, 'DATABASE_UNAVAILABLE', '数据库暂不可用');
    }
  },
};
