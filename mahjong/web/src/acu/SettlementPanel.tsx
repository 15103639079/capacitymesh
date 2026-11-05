// 真人玩家之间的 ACU 输赢出入面板（方案 B）。
// 一局/一场结束后：列出各玩家净输赢 → 规划最少笔数互转 → 本机玩家执行自己那几笔出账。
// 零改动 weavetoken：只调 POST /api/transfers（谁输谁从自己账户转给赢家，带 tx_hash）。

import { useState } from "react";
import { motion } from "motion/react";
import { useAcu, formatAcu } from "./store";
import {
  planTransfers,
  executeMySettlement,
  summarize,
  type PlayerNet,
  type SettlementReceipt,
} from "./settlement";

interface Props {
  /** 各玩家净输赢（ACU，整数，总和为 0）。真人对局填 uid=public_uid */
  players: PlayerNet[];
  /** 幂等种子，如 "poker-room-ABCD-hand3"。同种子重试不重复扣款 */
  seed: string;
  memo: string;
  lang?: "zh" | "en";
  onDone?: (receipts: SettlementReceipt[]) => void;
  onClose?: () => void;
}

export default function SettlementPanel({ players, seed, memo, lang = "zh", onDone, onClose }: Props) {
  const { user, refresh, applyDelta } = useAcu();
  const [busy, setBusy] = useState(false);
  const [receipts, setReceipts] = useState<SettlementReceipt[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const t =
    lang === "zh"
      ? {
          title: "对局结算 · ACU 输赢出入",
          sub: "与 weavetoken 平台通用，真实 ACU 在玩家之间划转",
          net: "净输赢",
          plan: "互转计划",
          pay: "确认支付我的输局",
          paying: "结算中…",
          done: "完成",
          close: "关闭",
          paid: "已支付",
          failed: "失败",
          wait: "待对方支付",
          from: "从",
          to: "到",
          hash: "凭证",
          previous: "前序哈希",
          audit: "ACU 审计流水",
          auditCopy: "每笔支付直接进入收款方 ACU 账户，并写入 weavetoken 只追加账本。",
          verified: "链上账本已确认",
          pending: "等待付款方确认",
          skipped: "非 ACU 玩家 · 仅记录赛果",
          transfer: "转账编号",
          balance: "付款后余额",
          needLogin: "请先登录 weavetoken 才能结算",
          selfNotFound: "结算表里没有本机玩家",
        }
      : {
          title: "Match Settlement · ACU In/Out",
          sub: "Universal with weavetoken — real ACU moves between players",
          net: "Net",
          plan: "Transfer plan",
          pay: "Pay my losses",
          paying: "Settling…",
          done: "Done",
          close: "Close",
          paid: "Paid",
          failed: "Failed",
          wait: "Awaiting counterparty",
          from: "from",
          to: "to",
          hash: "Receipt",
          previous: "Previous hash",
          audit: "ACU audit trail",
          auditCopy: "Each payment lands in the winner's ACU account and is appended to the weavetoken ledger.",
          verified: "Ledger confirmed",
          pending: "Awaiting payer confirmation",
          skipped: "Guest or AI · result only",
          transfer: "Transfer ID",
          balance: "Balance after",
          needLogin: "Sign in to weavetoken to settle",
          selfNotFound: "No local player in the settlement table",
        };

  const myUid = user?.uid || "";
  const plan = safePlan(players);
  const zeroSum = players.reduce((a, p) => a + p.delta, 0) === 0;

  const pay = async () => {
    if (!myUid) return setErr(t.needLogin);
    setBusy(true);
    setErr(null);
    try {
      const r = await executeMySettlement(myUid, plan, { memo, idempotencySeed: seed });
      setReceipts(r);
      // 我实付的从余额里扣（乐观更新，随后刷新对齐）
      const paid = r.filter((x) => x.status === "paid").reduce((a, x) => a + x.line.amount, 0);
      if (paid > 0) applyDelta(-paid);
      await refresh();
      onDone?.(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "结算失败");
    } finally {
      setBusy(false);
    }
  };

  const panel = "cm-settlement-panel w-[min(94vw,640px)]";
  const row = "flex items-center justify-between gap-4 py-2 text-sm";

  return (
    <div className={panel}>
      <div className="cm-settlement-head">
        <div>
          <div className="cm-settlement-brand"><span><img src="/game/weavetoken-symbol.svg?v=20261014-weave-4" width="28" height="28" alt="" /></span><div className="cm-kicker">weavetoken · {lang === "zh" ? "ACU 结算" : "ACU settlement"}</div></div>
          <div className="cm-settlement-title">{t.title}</div>
          <div className="cm-settlement-sub">{t.sub}</div>
        </div>
        <button className="cm-icon-button" aria-label={t.close} onClick={onClose}>×</button>
      </div>

      <div className="cm-audit-notice">
        <span className="cm-audit-mark">A</span>
        <div><strong>{t.audit}</strong><small>{t.auditCopy}</small></div>
        <span className="cm-live-status"><i /> LIVE</span>
      </div>

      {/* 各玩家净输赢 */}
      <div className="cm-settlement-section">
        <div className="cm-section-label"><span>{t.net}</span><span>ACU</span></div>
        <div className="cm-ledger-block">
          {players.map((p) => (
            <div key={p.uid || p.name} className={row}>
              <span className="cm-player-name">
                {p.name}
                <small>{p.isSelf ? (lang === "zh" ? "当前账户" : "current account") : p.uid.slice(0, 12)}</small>
              </span>
              <span className={`cm-delta ${p.delta > 0 ? "is-positive" : p.delta < 0 ? "is-negative" : ""}`}>
                {p.delta > 0 ? "+" : p.delta < 0 ? "−" : ""}
                {formatAcu(Math.abs(p.delta))}
              </span>
            </div>
          ))}
        </div>
        <div className="cm-settlement-summary">{summarize(players, lang)}</div>
      </div>

      {/* 互转计划 */}
      <div className="cm-settlement-section">
        <div className="cm-section-label"><span>{t.plan}</span><span>{plan.length}</span></div>
        <div className="cm-transfer-plan scroll-thin">
          {plan.map((l, i) => (
            <div key={i} className="cm-transfer-line">
              <span className="cm-transfer-index">{String(i + 1).padStart(2, "0")}</span>
              <span className="cm-transfer-party"><strong>{nameOf(players, l.fromUid)}</strong><small>{l.fromUid}</small></span>
              <span className="cm-transfer-arrow">→</span>
              <span className="cm-transfer-party"><strong>{nameOf(players, l.toUid)}</strong><small>{l.toUid}</small></span>
              <span className="cm-transfer-amount">{formatAcu(l.amount)} <small>ACU</small></span>
            </div>
          ))}
          {plan.length === 0 && <div className="text-emerald-200/40 text-xs">{lang === "zh" ? "无需互转" : "No transfers"}</div>}
        </div>
      </div>

      {/* 结算回执 */}
      {receipts && (
        <div className="cm-settlement-section">
          <div className="cm-section-label"><span>{t.audit}</span><span>{receipts.filter((r) => r.status === "paid").length}/{receipts.length}</span></div>
          <div className="cm-receipt-list scroll-thin">
            {receipts.map((r, i) => (
              <div key={i} className={`cm-receipt is-${r.status}`}>
                <div className="cm-receipt-top">
                  <span>
                    {nameOf(players, r.line.fromUid)} → {nameOf(players, r.line.toUid)} · {formatAcu(r.line.amount)}
                  </span>
                  <span className="cm-receipt-state">
                    {r.status === "paid" ? t.verified : r.status === "failed" ? t.failed : r.status === "not-self" ? t.pending : t.skipped}
                  </span>
                </div>
                {r.transferId && <div className="cm-receipt-meta"><span>{t.transfer}</span><code>{r.transferId}</code></div>}
                {r.previousHash && <div className="cm-receipt-meta"><span>{t.previous}</span><code>{r.previousHash}</code></div>}
                {r.txHash && <div className="cm-receipt-meta"><span>{t.hash}</span><code>{r.txHash}</code></div>}
                {r.balanceAfter != null && <div className="cm-receipt-meta"><span>{t.balance}</span><code>{formatAcu(r.balanceAfter)} ACU</code></div>}
                {r.error && <div className="cm-receipt-error">{r.error}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {!zeroSum && (
        <div className="cm-inline-error">{lang === "zh" ? "输赢不平衡（非零和），无法结算" : "Not zero-sum, cannot settle"}</div>
      )}
      {err && <div className="cm-inline-error">{err}</div>}

      {!receipts && (
        <motion.button
          whileTap={{ scale: 0.96 }}
          className="cm-primary-button mt-5 w-full"
          disabled={busy || !zeroSum || plan.length === 0 || !myUid}
          onClick={pay}
        >
          {busy ? t.paying : t.pay}
        </motion.button>
      )}
      {receipts && (
        <motion.button
          whileTap={{ scale: 0.96 }}
          className="cm-secondary-button mt-5 w-full"
          onClick={onClose}
        >
          {t.close}
        </motion.button>
      )}
    </div>
  );
}

function nameOf(players: PlayerNet[], uid: string): string {
  return players.find((p) => p.uid === uid)?.name || uid.slice(0, 8);
}

function safePlan(players: PlayerNet[]) {
  try {
    return planTransfers(players);
  } catch {
    return [];
  }
}
