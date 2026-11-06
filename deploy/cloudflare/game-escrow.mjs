// Internal only. A trusted server-side referee must call this module; no browser route.
const playersNeeded = {mahjong:4, guandan:4, poker:6};
const pool = 'acu/universal';
const clock = () => Math.floor(Date.now()/1000);
const entry = (db,id,user,kind,credits,now) => db.prepare(
  'INSERT INTO ledger_entries(id,user_id,pool,kind,credits,created_at) VALUES(?,?,?,?,?,?)'
).bind(id,user,pool,kind,credits,now);
const read = (db,id) => db.prepare('SELECT * FROM game_escrows WHERE id=?').bind(id).first();

export async function lockGameEscrow(db, {id, game, stake, players}) {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || !Object.hasOwn(playersNeeded,game) ||
      !Number.isSafeInteger(stake) || stake<1 || stake>1000000 || !Array.isArray(players) ||
      players.length!==playersNeeded[game] || new Set(players).size!==players.length ||
      players.some(player=>typeof player!=='string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(player))) throw new Error('INVALID_ESCROW');
  const now=clock();
  await db.batch([
    db.prepare('INSERT INTO game_escrows(id,game,stake,created_at) VALUES(?,?,?,?)').bind(id,game,stake,now),
    ...players.flatMap(player=>[
      db.prepare('INSERT INTO game_escrow_players VALUES(?,?)').bind(id,player),
      entry(db,'game-hold:'+id+':'+player,player,'hold',-stake,now),
    ]),
  ]);
}

export async function resolveGameEscrow(db, id, netByUser = null) {
  const escrow=await read(db,id);
  if (!escrow) throw new Error('ESCROW_NOT_FOUND');
  const {results}=await db.prepare('SELECT user_id FROM game_escrow_players WHERE escrow_id=? ORDER BY user_id').bind(id).all();
  const players=results.map(row=>row.user_id);
  const settled=netByUser!==null;
  const state=settled?'settled':'refunded';
  if (settled && (typeof netByUser!=='object' || Object.keys(netByUser).length!==players.length ||
      players.some(id=>!Object.hasOwn(netByUser,id) || !Number.isSafeInteger(netByUser[id]) || netByUser[id]<-escrow.stake || netByUser[id]>escrow.stake*(players.length-1)) ||
      players.reduce((sum,id)=>sum+netByUser[id],0)!==0)) throw new Error('INVALID_RESULT');
  const result=JSON.stringify(settled?players.map(user=>[user,netByUser[user]]):[]);
  const prior=record=>{
    if (record?.state===state && record.result===result) return record;
    throw new Error('ESCROW_RESOLUTION_CONFLICT');
  };
  if (escrow.state!=='locked') return prior(escrow);
  const now=clock();
  // 固定释放记录 ID：并发结算/退款最多一笔成功；冲突整批回滚。
  try {
    await db.batch([
      ...players.flatMap(user=>{
        const delta=settled?netByUser[user]:0;
        return [entry(db,'game-release:'+id+':'+user,user,'release',escrow.stake,now),
          ...(delta?[entry(db,'game-net:'+id+':'+user,user,delta>0?'game_win':'game_loss',delta,now)]:[])];
      }),
      db.prepare('UPDATE game_escrows SET state=?,result=?,resolved_at=? WHERE id=? AND state=\'locked\'').bind(state,result,now,id),
    ]);
  } catch (cause) {
    const current=await read(db,id);
    if (current?.state!=='locked') return prior(current);
    throw cause;
  }
  return read(db,id);
}
