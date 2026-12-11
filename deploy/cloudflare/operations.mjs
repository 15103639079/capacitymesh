const ownerEmail = '1355714980@qq.com';
const amountValid = amount => Number.isSafeInteger(amount) && amount >= 1 && amount <= 1e9;

export async function operations(request, db, user, respond, error) {
  const url = new URL(request.url);
  const action = url.pathname.split('/').at(-1);
  const treasury = await db.prepare(`SELECT user_id FROM official_designations
    WHERE email=? AND status='active'`).bind(ownerEmail).first();
  const owner = treasury?.user_id === user.id && user.email === ownerEmail;
  const manager = owner || (!!treasury && !!await db.prepare('SELECT 1 FROM operations_managers WHERE user_id=? AND active=1').bind(user.id).first());

  if (request.method === 'GET' && action === 'operations') {
    const tasks = await db.prepare(`SELECT t.id,t.title,t.rule,t.amount,u.public_uid AS uid,r.id AS reward_id
      FROM operations_tasks t JOIN users u ON u.id=t.recipient_id LEFT JOIN operations_rewards r ON r.task_id=t.id
      WHERE t.recipient_id=? OR ? ORDER BY t.created_at DESC LIMIT 100`).bind(user.id, Number(manager)).all();
    const result = { owner, manager, uid: user.uid, tasks: tasks.results };
    if (owner) result.managers = (await db.prepare(`SELECT u.public_uid AS uid,u.email FROM operations_managers m
      JOIN users u ON u.id=m.user_id WHERE m.active=1 ORDER BY m.updated_at DESC`).all()).results;
    if (owner) result.budgets = (await db.prepare(`SELECT id,amount,memo,created_at FROM operations_budgets
      WHERE owner_id=? ORDER BY created_at DESC LIMIT 30`).bind(user.id).all()).results;
    if (manager && treasury) {
      result.balance = (await db.prepare(`SELECT COALESCE(SUM(credits),0) AS balance FROM ledger_entries
        WHERE user_id=? AND pool='acu/universal'`).bind(treasury.user_id).first()).balance;
      result.rewards = (await db.prepare(`SELECT r.id,r.memo,r.amount,r.created_at,u.public_uid AS uid,a.public_uid AS actor
        FROM operations_rewards r JOIN users u ON u.id=r.recipient_id JOIN users a ON a.id=r.actor_id
        ORDER BY r.created_at DESC LIMIT 30`).all()).results;
    }
    return respond(result);
  }
  if (request.method !== 'POST') return error(405,'METHOD_DENIED','请求方式不支持');
  if (request.headers.get('Origin') !== url.origin) return error(403,'ORIGIN_DENIED','仅允许本站请求');
  if (['managers','budget'].includes(action) ? !owner : action !== 'claim' && !manager) {
    return error(403,'OPERATIONS_DENIED','当前账号没有此权限');
  }
  if (!treasury) return error(503,'TREASURY_UNAVAILABLE','官方账户尚未启用');
  const key = request.headers.get('Idempotency-Key') || '';
  if (!/^[a-f0-9-]{36}$/i.test(key)) return error(400,'INVALID_KEY','请提供有效操作编号');
  let input;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return error(413,'BODY_TOO_LARGE','请求过大');
    input = JSON.parse(raw);
  } catch { return error(400,'INVALID_JSON','请求格式不正确'); }
  const now = Math.floor(Date.now()/1000);
  if (action === 'budget') {
    const amount = input?.amount;
    const memo = typeof input?.memo === 'string' ? input.memo.trim() : '';
    if (!Number.isSafeInteger(amount) || amount<1 || amount>1e12 || !memo || memo.length>160) return error(400,'INVALID_BUDGET','请填写有效 ACU 数量及 1–160 字用途');
    await db.prepare('INSERT INTO operations_budgets VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .bind(key,user.id,amount,memo,now).run();
    const row = await db.prepare('SELECT * FROM operations_budgets WHERE id=?').bind(key).first();
    if (row.owner_id!==user.id || row.amount!==amount || row.memo!==memo) {
      return error(409,'KEY_CONFLICT','操作编号已用于其他预算');
    }
    return respond({id:key,amount},201);
  }
  let recipient, amount, memo, taskId = null;
  if (action === 'claim' || action === 'approve') {
    const task = await db.prepare(`SELECT t.*,u.display_name,u.email,u.avatar_data FROM operations_tasks t
      JOIN users u ON u.id=t.recipient_id WHERE t.id=?`).bind(String(input?.task || '')).first();
    if (!task || (action === 'claim' && task.recipient_id !== user.id)) return error(404,'TASK_MISSING','找不到任务');
    if (action === 'claim' && (task.rule !== 'profile' || !task.avatar_data ||
      !task.display_name.trim() || task.display_name === task.email.split('@')[0])) {
      return error(409,'TASK_INCOMPLETE','请设置自定义昵称和头像后再领取，人工任务由管理员审核');
    }
    if (action === 'approve' && task.rule !== 'review') return error(409,'RULE_MISMATCH','此任务由系统核验');
    ({recipient_id: recipient, amount, title: memo, id: taskId} = task);
  } else {
    const identifier = String(input?.recipient || '').trim();
    const target = await db.prepare('SELECT id FROM users WHERE email=? OR public_uid=?')
      .bind(identifier.toLowerCase(),identifier.toUpperCase()).first();
    if (!target) return error(404,'ACCOUNT_MISSING','请填写已注册账号的邮箱或 UID');
    recipient = target.id;
    if (recipient === treasury.user_id) return error(400,'SELF_REWARD','官方资金账户不能收取活动奖励');
    if (action === 'managers') {
      if (typeof input.active !== 'boolean') return error(400,'INVALID_ROLE','请选择授权或撤销');
      await db.prepare(`INSERT INTO operations_managers VALUES (?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET active=excluded.active,updated_at=excluded.updated_at`)
        .bind(recipient,user.id,Number(input.active),now).run();
      return respond({ok:true});
    }
    amount = input.amount;
    memo = typeof input.memo === 'string' ? input.memo.trim() : '';
    if (!amountValid(amount) || !memo || memo.length > 160) return error(400,'INVALID_REWARD','请输入有效 ACU 数量和 1–160 字说明');
    if (action === 'tasks') {
      if (!['profile','review'].includes(input.rule)) return error(400,'INVALID_RULE','请选择任务规则');
      await db.prepare('INSERT INTO operations_tasks VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
        .bind(key,user.id,recipient,memo,input.rule,amount,now).run();
      const task = await db.prepare('SELECT * FROM operations_tasks WHERE id=?').bind(key).first();
      if (task.actor_id !== user.id || task.recipient_id !== recipient || task.title !== memo ||
        task.rule !== input.rule || task.amount !== amount) return error(409,'KEY_CONFLICT','操作编号已用于其他任务');
      return respond({id:key},201);
    }
    if (action !== 'grant') return error(404,'UNKNOWN_ACTION','找不到操作');
  }

  if (action !== 'claim' && recipient === user.id) return error(403,'SELF_REWARD','不能给自己的账户直接发放或审核奖励');
  const lookup = () => db.prepare('SELECT * FROM operations_rewards WHERE id=? OR task_id=? ORDER BY id=? DESC LIMIT 1')
    .bind(key,taskId,key).first();
  let row = await lookup();
  try {
    if (!row) await db.prepare(`INSERT INTO operations_rewards VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`)
      .bind(key,user.id,treasury.user_id,recipient,taskId,amount,memo,now).run();
  } catch (cause) {
    if (String(cause).includes('TREASURY_INSUFFICIENT')) return error(409,'TREASURY_INSUFFICIENT','官方账户通用 ACU 余额不足');
    if (String(cause).includes('OPERATIONS_DENIED')) return error(403,'OPERATIONS_DENIED','权限或任务条件已变化，请刷新后重试');
    throw cause;
  }
  row ??= await lookup();
  if (row.recipient_id !== recipient || row.amount !== amount || row.memo !== memo || row.task_id !== taskId ||
    (!taskId && row.actor_id !== user.id)) return error(409,'KEY_CONFLICT','操作编号已用于其他奖励');
  return respond({id:row.id,amount},201);
}
