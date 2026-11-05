import { motion } from "motion/react";
import { PlayingCard } from "./Card";
import { ChipStack } from "./ChipStack";
import type { UIState } from "../game";
import { localizePlayerName, type Lang, type T } from "../i18n";

type P = UIState["players"][number];

/** Seat ring position in % of the table box. Index 0 = you at bottom, going CCW. */
export function seatPos(index: number): { x: number; y: number } {
  const a = ((180 - index * 60) * Math.PI) / 180;
  return { x: 50 + 42 * Math.sin(a), y: 50 - 40 * Math.cos(a) };
}

export function Seat({
  p, index, acting, winAmount, lang, t,
}: {
  p: P; index: number; acting: boolean; winAmount?: number; lang: Lang; t: T;
}) {
  const isHero = p.isHero;
  const pos = seatPos(index);
  const dim = p.folded ? "opacity-40" : "opacity-100";
  const name = isHero ? t.you : localizePlayerName(p.name, lang);

  // hero anchors at the table bottom and grows upward — never spills onto the HUD/action bar
  const style = isHero
    ? { left: "50%", bottom: "0%", transform: "translateX(-50%)" }
    : { left: `${pos.x}%`, top: `${pos.y}%`, transform: "translate(-50%, -50%)" };

  return (
    // positioning (CSS transform) stays on this plain wrapper — Motion must own
    // transform on its own child, otherwise the win-pulse scale wipes the centering
    <div className={`cm-poker-seat ${isHero ? "is-you" : ""} absolute z-10 ${dim}`} style={style}>
      <motion.div
        className="flex flex-col items-center"
        animate={winAmount ? { scale: [1, 1.08, 1] } : {}}
        transition={{ duration: 0.6 }}
      >
      {/* bet in front of seat */}
      {p.bet > 0 && (
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full flex flex-col items-center">
          <ChipStack amount={p.bet} size="sm" />
          <span className="text-[10px] text-gold-300 font-bold mt-0.5">{p.bet}</span>
        </div>
      )}

      {/* hole cards */}
      <div className="flex gap-1 mb-1">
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
        className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border border-white/10 shadow-lg ${acting ? "glow-gold" : ""}`}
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
      </motion.div>
    </div>
  );
}
