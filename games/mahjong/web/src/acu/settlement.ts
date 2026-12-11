// 玩家对玩家 ACU 结算（方案 B）—— 赢输在真人玩家之间以真实 ACU 出入。
//
// 约束（零改动 CapacityMesh）：
//   POST /api/transfers 的 sender = 当前登录用户，所以「谁输谁从自己账户发起转账」。
//   收款方用 public_uid（CapacityMesh user.uid）作为 recipient。
//   转账带 Idempotency-Key，重试不会重复扣款；tx_hash 哈希链留痕可审计。
//
// 本模块只负责：① 把各玩家净输赢换算成「最少笔数」的互转计划
//               ② 当前玩家执行自己那几笔出账（各付各的）
//               ③ 生成结算回执。单机对 AI 不走这里（用本地积分）。

import { transfer, AcuError, type AcuTransfer } from "./client";

/** 房间座位身份：引擎玩家 id ↔ CapacityMesh uid（无 uid = AI/游客，不参与结算） */
export interface RosterPlayer {
  id: string;
  name: string;
  uid?: string;
}

/** 伪 uid 前缀：AI / 未登录游客的流水只记账，不发起真实转账 */
export const NON_SETTLED_PREFIX = "ai:";

/** 一名玩家在一局/一场结束后的净输赢（ACU，整数）。正=赢，负=输 */
export interface PlayerNet {
  /** CapacityMesh 公开 UID（转账收款标识）。真人对局必填 */
  uid: string;
  name: string;
  /** 净变化 ACU，整数。总和必须为 0（零和） */
  delta: number;
  /** 是否为本机玩家（只负责自己那几笔出账） */
  isSelf?: boolean;
}

/** 一笔计划中的互转 */
export interface TransferLine {
  fromUid: string;
  toUid: string;
  amount: number; // 正整数
}

export interface SettlementReceipt {
  line: TransferLine;
  status: "paid" | "skipped" | "failed" | "not-self";
  /** CapacityMesh 返回的哈希链凭证 */
  txHash?: string;
  previousHash?: string;
  transferId?: string;
  error?: string;
  /** 结算后本人余额（CapacityMesh 返回） */
  balanceAfter?: number;
}

/**
 * 把各玩家净输赢换算成「最少笔数」的互转计划。
 * 贪心匹配最大债务人 × 最大债权人，经典债务简化，笔数接近最优。
 * 不变量：计划金额总和 = 所有正 delta 之和 = 所有负 delta 之和的绝对值。
 */
export function planTransfers(players: PlayerNet[]): TransferLine[] {
  // 零和校验（四舍五入误差用整数规避）
  const sum = players.reduce((a, p) => a + Math.trunc(p.delta), 0);
  if (sum !== 0) {
    throw new Error(`结算必须零和，当前净差 ${sum} ACU`);
  }

  const debtors = players
    .filter((p) => p.delta < 0)
    .map((p) => ({ uid: p.uid, amt: -Math.trunc(p.delta) }));
  const creditors = players
    .filter((p) => p.delta > 0)
    .map((p) => ({ uid: p.uid, amt: Math.trunc(p.delta) }));

  debtors.sort((a, b) => b.amt - a.amt);
  creditors.sort((a, b) => b.amt - a.amt);

  const lines: TransferLine[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amt, creditors[j].amt);
    if (amount > 0) {
      lines.push({ fromUid: debtors[i].uid, toUid: creditors[j].uid, amount });
    }
    debtors[i].amt -= amount;
    creditors[j].amt -= amount;
    if (debtors[i].amt === 0) i++;
    if (creditors[j].amt === 0) j++;
  }
  return lines;
}

/** 我（本机玩家）该付的那几笔 */
export function myOutbound(lines: TransferLine[], myUid: string): TransferLine[] {
  return lines.filter((l) => l.fromUid === myUid && l.amount > 0);
}

/** 我（本机玩家）该收的那几笔（展示用） */
export function myInbound(lines: TransferLine[], myUid: string): TransferLine[] {
  return lines.filter((l) => l.toUid === myUid && l.amount > 0);
}

export interface ExecuteOptions {
  /** 结算备注前缀，如 "poker room ABCD" */
  memo: string;
  /** 幂等种子：同一次结算重试复用，防止重复扣款。建议用 roomId + handNo */
  idempotencySeed: string;
}

/**
 * 当前玩家执行自己的出账（谁输谁发起转账给赢家）。
 * 只移动当前登录用户自己的 ACU —— 符合 CapacityMesh 转账语义，零改动其代码。
 * 逐笔独立：某笔失败不影响其余，回执里逐笔标注状态。
 */
export async function executeMySettlement(
  myUid: string,
  lines: TransferLine[],
  opts: ExecuteOptions
): Promise<SettlementReceipt[]> {
  const mine = myOutbound(lines, myUid);
  const receipts: SettlementReceipt[] = [];

  for (const line of mine) {
    // 收款方是 AI / 未登录游客 → 只记账不转账（对方没有可收款账户）
    if (line.toUid.startsWith(NON_SETTLED_PREFIX)) {
      receipts.push({ line, status: "skipped" });
      continue;
    }
    // 幂等键确定性派生：同 seed + 同出账笔 → 重试返回同一结果，不会重复扣
    const idem = `acu-settle-${opts.idempotencySeed}-${line.toUid}-${line.amount}`;
    try {
      const t: AcuTransfer = await transfer({
        recipient: line.toUid,
        amount: line.amount,
        memo: `${opts.memo} · settle ${myUid}→${line.toUid}`,
        idempotencyKey: idem,
      });
      receipts.push({
        line,
        status: "paid",
        txHash: t.tx_hash,
        previousHash: t.previous_hash,
        transferId: t.id,
        balanceAfter: t.sender_balance,
      });
    } catch (e) {
      receipts.push({
        line,
        status: "failed",
        error: e instanceof AcuError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : "结算失败",
      });
    }
  }

  // 非本人出账的笔 → 标 not-self（对方客户端各付各的，我这里只记账展示）
  for (const line of lines) {
    if (line.fromUid !== myUid) {
      receipts.push({ line, status: "not-self" });
    }
  }
  return receipts;
}

/** 一键：规划 + 执行我的出账。返回计划与我的结算回执 */
export async function settleMatch(
  players: PlayerNet[],
  opts: ExecuteOptions
): Promise<{ plan: TransferLine[]; receipts: SettlementReceipt[] }> {
  const plan = planTransfers(players);
  const me = players.find((p) => p.isSelf)?.uid;
  const receipts = me ? await executeMySettlement(me, plan, opts) : plan.map((l) => ({ line: l, status: "not-self" as const }));
  return { plan, receipts };
}

/** 结算摘要文案（中英） */
export function summarize(
  players: PlayerNet[],
  lang: "zh" | "en" = "zh"
): string {
  const wins = players.filter((p) => p.delta > 0);
  const losses = players.filter((p) => p.delta < 0);
  const fmt = (n: number) => Math.trunc(n).toLocaleString("en-US");
  if (lang === "zh") {
    const w = wins.map((p) => `${p.name} +${fmt(p.delta)}`).join("，");
    const l = losses.map((p) => `${p.name} −${fmt(-p.delta)}`).join("，");
    return `赢家：${w || "无"}　|　输家：${l || "无"}`;
  }
  const w = wins.map((p) => `${p.name} +${fmt(p.delta)}`).join(", ");
  const l = losses.map((p) => `${p.name} −${fmt(-p.delta)}`).join(", ");
  return `Winners: ${w || "none"}　|　Losers: ${l || "none"}`;
}
