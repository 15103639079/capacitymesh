import { motion } from "motion/react";
import type { T } from "../i18n";

export interface SeatInfo {
  seat: number;
  name?: string;
  count: number;
  active: boolean;
  finished: boolean;
  pos: number; // -1 = 未完
  team: 0 | 1;
  yours?: boolean;
}

/** 对家/边家名牌：头像 + 队伍色 + 名次徽章 + 剩余张数（三家同一紧凑样式） */
export function Seat({ info, t }: { info: SeatInfo; t: T }) {
  const name = info.name ?? t.seatNames[info.seat]!;
  const yours = info.yours ?? info.team === 0;
  return (
    <motion.div
      animate={info.active ? { scale: [1, 1.04, 1] } : {}}
      transition={{ duration: 1, repeat: info.active ? Infinity : 0 }}
      className={`flex flex-col items-center gap-1 rounded-xl px-2 py-1.5 border shadow-lg ${info.active ? "glow-gold border-gold-500/50" : "border-white/10"} ${info.finished ? "opacity-55" : ""}`}
      style={{ background: "var(--color-panel)" }}
    >
      <div className={`w-8 h-8 rounded-full grid place-items-center font-black text-sm border-2 ${info.active ? "bg-gold-500 text-slate-900 border-gold-300" : "bg-felt-700 border-gold-500/40"} ${info.team === 0 ? "text-sky-300" : "text-rose-300"} ${info.active ? "text-slate-900" : ""}`}>
        {name[0]}
      </div>
      <div className="text-[11px] font-semibold flex items-center gap-1">
        <span>{name}</span>
        {yours && !info.finished && <span className="px-0.5 rounded bg-sky-500/30 text-sky-200 text-[8px] font-bold">{t.yours}</span>}
        {info.finished && info.pos >= 0 && (
          <span className="px-0.5 rounded bg-gold-500/40 text-gold-100 text-[8px] font-black">{t.positions[info.pos]}</span>
        )}
      </div>
      <span className="text-[10px] text-emerald-200/50">{t.cardsLeft(info.count)}</span>
    </motion.div>
  );
}
