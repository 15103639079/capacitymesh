import { motion } from "motion/react";
import { PlayingCard } from "./Card";
import { ChipStack } from "./ChipStack";
import type { UIState } from "../game";
import { localizePlayerName, type Lang, type T } from "../i18n";

type P = UIState["players"][number];

/** Seat ring position in % of the table box. Index 0 = you at bottom, going CCW. */
export function seatPos(index: number): { x: number; y: number } {
  const columns = [50, 83, 83, 50, 17, 17];
  return { x: columns[index] ?? 50, y: [0,1,5].includes(index) ? 83 : 17 };
}

export function Seat({
  p, index, acting, winAmount, lang, t,
}: {
  p: P; index: number; acting: boolean; winAmount?: number; lang: Lang; t: T;
}) {
  const isHero = p.isHero;
  const name = isHero ? t.you : localizePlayerName(p.name, lang);

  return (
    <div className={`cm-poker-seat ${isHero ? "is-you" : ""} ${p.folded ? "is-folded" : ""}`} data-seat={index}>
      <motion.div
        className="flex flex-col items-center"
        animate={winAmount ? { scale: [1, 1.08, 1] } : {}}
        transition={{ duration: 0.6 }}
      >
      {/* hole cards */}
      <div className="cm-poker-hole flex gap-1 mb-1">
        {p.cards.length > 0 ? (
          p.cards.map((c, i) => (
            <PlayingCard key={`${c.rank}${c.suit}`} card={c} size="sm" delay={index * 0.05 + i * 0.08} />
          ))
        ) : (
          !p.folded && (
            <>
              <PlayingCard faceDown size="sm" delay={index * 0.05} />
              <PlayingCard faceDown size="sm" delay={index * 0.05 + 0.08} />
            </>
          )
        )}
      </div>

      {/* avatar + name plate */}
      <div
        className={`cm-poker-nameplate flex items-center gap-2 rounded-xl px-2.5 py-1.5 border border-white/10 shadow-lg ${acting ? "glow-gold" : ""}`}
        style={{ background: "var(--color-panel)" }}
      >
        <div
          className={`w-8 h-8 rounded-full grid place-items-center font-black text-sm ${
            acting ? "bg-gold-500 text-slate-900" : "bg-felt-700 text-gold-300"
          }`}
        >
          {name[0]}
        </div>
        <div className="leading-tight">
          <div className="text-xs font-semibold flex items-center gap-1 flex-wrap">
            {name}
            {p.isDealer && (
              <span className="px-1 rounded bg-white text-slate-900 text-[9px] font-black">{t.dealer}</span>
            )}
            {p.isSB && (
              <span className="px-1 rounded bg-sky-500/30 text-sky-200 text-[9px] font-bold">{t.sb}</span>
            )}
            {p.isBB && (
              <span className="px-1 rounded bg-rose-500/30 text-rose-200 text-[9px] font-bold">{t.bb}</span>
            )}
          </div>
          <div className="text-[11px] text-gold-300 font-bold">
            {p.allIn ? t.allInBadge : p.chips}
            {winAmount ? <span className="ml-1 text-emerald-300">+{winAmount}</span> : null}
          </div>
        </div>
      </div>
      <div className="cm-poker-bet">
        {p.bet > 0 && <><ChipStack amount={p.bet} size="sm" /><span>{p.bet}</span></>}
      </div>
      </motion.div>
    </div>
  );
}
