// 对局结束后的 ACU 结算入口：净输赢 → SettlementPanel（玩家互转，方案 B）。
// 三个游戏共用：各自算出净输赢 deltas + 房间花名册（引擎 id → CapacityMesh uid）即可。
// AI / 未登录游客没有 uid → 伪 uid 只记账不转账（见 settlement.NON_SETTLED_PREFIX）。

import { useState } from "react";
import { motion } from "motion/react";
import { useAcu } from "./store";
import SettlementPanel from "./SettlementPanel";
import { NON_SETTLED_PREFIX, type PlayerNet, type RosterPlayer, type SettlementReceipt } from "./settlement";

/** 一名玩家在本局/本场的净输赢（引擎 id 口径，零和） */
export interface SettleNet {
  id: string;
  name: string;
  delta: number;
}

interface Props {
  /** 各玩家净输赢（引擎 id 口径，总和为 0） */
  nets: SettleNet[];
  /** 房间花名册：引擎 id → CapacityMesh uid（无 uid = AI/游客） */
  roster: RosterPlayer[];
  /** 幂等种子，如 "poker-room-ABCD-hand3" */
  seed: string;
  memo: string;
  lang: "zh" | "en";
  onDone?: (receipts: SettlementReceipt[]) => void;
}

export default function MatchSettle({ nets, roster, seed, memo, lang, onDone }: Props) {
  const { user } = useAcu();
  const [open, setOpen] = useState(false);

  // 至少要有两名真人（有 uid）才有互转意义
  const realCount = roster.filter((r) => r.uid).length;
  if (realCount < 2) return null;

  const players: PlayerNet[] = nets.map((n) => {
    const uid = roster.find((r) => r.id === n.id)?.uid || `${NON_SETTLED_PREFIX}${n.id}`;
    return { uid, name: n.name, delta: Math.round(n.delta), isSelf: !!user && uid === user.uid };
  });

  return (
    <>
      <motion.button
        className="cm-settle-trigger"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(true)}
      >
        <span className="cm-settle-trigger-mark">A</span>
        <span>{lang === "zh" ? "ACU 审计结算" : "Audit ACU settlement"}</span>
      </motion.button>

      {open && (
        <div className="cm-modal-backdrop">
          <SettlementPanel
            players={players}
            seed={seed}
            memo={memo}
            lang={lang}
            onDone={onDone}
            onClose={() => setOpen(false)}
          />
        </div>
      )}
    </>
  );
}
