import { createHash, randomUUID } from 'node:crypto';

const pool = 'acu/universal';
const receipt = `SELECT t.*, a.public_uid AS sender_uid, a.email AS sender_email,
  b.public_uid AS recipient_uid, b.email AS recipient_email, b.phone AS recipient_phone,
  (SELECT COALESCE(SUM(credits),0) FROM ledger_entries WHERE user_id=t.sender_id) AS sender_balance,
  (SELECT COALESCE(SUM(credits),0) FROM ledger_entries WHERE user_id=t.recipient_id) AS recipient_balance
  FROM user_transfers t JOIN users a ON a.id=t.sender_id JOIN users b ON b.id=t.recipient_id
  WHERE t.sender_id=? AND t.idempotency_key=?`;

function payload(row) {
  return { id: row.id, amount: row.amount, memo: row.memo, created_at: row.created_at,
    sender: { id: row.sender_id, uid: row.sender_uid, email: row.sender_email },
    recipient: { id: row.recipient_id, uid: row.recipient_uid, email: row.recipient_email, phone: row.recipient_phone || '' },
    previous_hash: row.previous_hash, tx_hash: row.tx_hash, sender_balance: row.sender_balance,
    recipient_balance: row.recipient_balance, network: 'capacitymesh_internal_hash_chain' };
}

export async function transfer(request, db, user, respond, error) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return error(403, 'ORIGIN_DENIED', '仅允许本站请求');
  const key = request.headers.get('Idempotency-Key')?.trim();
  if (!key || key.length > 128) return error(400, 'INVALID_IDEMPOTENCY_KEY', '请提供有效的幂等键');
  let input;
  try { input = await request.json(); } catch { return error(400, 'INVALID_JSON', '请求格式不正确'); }
  const amount = input?.amount;
  const memo = typeof input?.memo === 'string' ? input.memo.trim() : '';
  const identifier = String(input?.recipient ?? input?.recipient_id ?? '').trim();
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1e9) return error(400, 'INVALID_AMOUNT', '请输入有效 ACU 数量');
  if (memo.length > 200 || !identifier || identifier.length > 254) return error(400, 'INVALID_TRANSFER', '收款人或备注格式不正确');
  const recipient = await db.prepare('SELECT id FROM users WHERE email=? OR public_uid=? OR phone=? OR id=?')
    .bind(identifier.toLowerCase(), identifier.toUpperCase(), identifier, identifier).first();
  if (!recipient) return error(404, 'RECIPIENT_NOT_FOUND', '收款账户不存在');
  if (recipient.id === user.id) return error(400, 'SELF_TRANSFER', '不能给自己转账');
  const existing = () => db.prepare(receipt).bind(user.id, key).first();
  const replay = row => row.amount === amount && row.recipient_id === recipient.id && row.memo === memo
    ? respond(payload(row), 201) : error(409, 'IDEMPOTENCY_CONFLICT', '幂等键已用于其他转账');
  for (let attempt = 0; attempt < 3; attempt++) {
    const prior = await existing();
    if (prior) return replay(prior);
    const previous_hash = (await db.prepare('SELECT tx_hash FROM user_transfers ORDER BY rowid DESC LIMIT 1').first())?.tx_hash ?? 'GENESIS';
    const id = 'trf_'+randomUUID().replaceAll('-','');
    const debit = 'led_'+randomUUID().replaceAll('-',''), credit = 'led_'+randomUUID().replaceAll('-','');
    const created_at = Math.floor(Date.now()/1000);
    const tx_hash = createHash('sha256').update(JSON.stringify({
      amount, created_at, id, memo, previous_hash, recipient_id:recipient.id, sender_id:user.id
    })).digest('hex');
    const insert = db.prepare('INSERT INTO ledger_entries VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)');
    try {
      const result = await db.batch([
        insert.bind(debit,user.id,pool,'transfer_out',-amount,created_at),
        insert.bind(credit,recipient.id,pool,'transfer_in',amount,created_at),
        db.prepare('INSERT INTO user_transfers VALUES (?,?,?,?,?,?,?,?,?,?,?)')
          .bind(id,user.id,recipient.id,debit,credit,amount,memo,previous_hash,tx_hash,key,created_at),
        db.prepare(receipt).bind(user.id,key),
      ]);
      return respond(payload(result[3].results[0]), 201);
    } catch (cause) {
      const prior = await existing();
      if (prior) return replay(prior);
      if (String(cause).includes('INSUFFICIENT_BALANCE')) return error(409,'INSUFFICIENT_BALANCE','ACU 余额不足');
      if (!String(cause).includes('CHAIN_CONFLICT')) throw cause;
    }
  }
  return error(409, 'CHAIN_CONFLICT', '账本繁忙，请使用原幂等键重试');
}
