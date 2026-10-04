import { motion } from "motion/react";
import type { HandResult } from "../../../src/engine/gamestate";
import { tileLabel } from "../../../src/domain/tiles";
import { localizePlayerName, type T, type Lang } from "../i18n";
import type { SeatView } from "../game";

export function ResultOverlay({
  result, seats, onNext, lang, t,
}: {
  result: HandResult; seats: SeatView[]; onNext: () => void; lang: Lang; t: T;
}) {
  const nameOf = (id: string) => {
    const s = seats.find((x) => x.id === id);
    return s ? (id === "you" ? t.you : localizePlayerName(s.name, lang)) : id;
  };
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="rounded-3xl px-8 py-6 border border-gold-500/40 max-h-[80%] overflow-auto scroll-thin"
        style={{ background: "var(--color-panel)" }}
      >
        <h2 className="text-center text-2xl font-black text-gold-300 mb-4">
          {result.draw ? t.draw : t.wins}
        </h2>

        {result.wins.map((w, i) => (
          <div key={i} className="mb-4 rounded-2xl border border-white/10 p-3" style={{ background: "rgb(0 0 0 / 0.25)" }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-base font-black text-white">{nameOf(w.playerId)}</span>
              {w.fromId ? (
                <span className="text-xs text-emerald-200/70">← {nameOf(w.fromId)}</span>
              ) : (
                <span className="text-xs text-emerald-300">{t.zimo}</span>
              )}
              {w.baoId && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-orange-500/40 text-orange-100 font-bold">
                  {t.bao} ← {nameOf(w.baoId)}
                </span>
              )}
              <span className="text-xs text-emerald-200/60">{tileLabel(w.tile, lang)}</span>
              <span className="ml-auto text-sm font-black text-gold-300">{w.fan} {t.fan}</span>
              <span className="text-sm font-black text-emerald-300">+{w.points} {t.points}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {w.hits.map((h, j) => (
                <span key={j} className="px-2 py-0.5 rounded-full bg-gold-500/20 text-gold-200 text-[11px]">
                  {h.name[lang]} ×{h.fan}
                </span>
              ))}
            </div>
          </div>
        ))}

        {result.draw && (
          <div className="text-sm text-emerald-200/80 mb-3 text-center">
            {t.tenpai}: {result.tenpai.map(nameOf).join(", ") || "—"}
          </div>
        )}

        {result.payments.length > 0 && (
          <div className="mb-4 text-xs text-emerald-200/60 flex flex-wrap gap-2 justify-center">
            {result.payments.map((p, i) => (
              <span key={i}>{nameOf(p.from)} → {nameOf(p.to)} {p.amount}</span>
            ))}
          </div>
        )}

        <div className="flex justify-center">
          <motion.button
            className="px-8 py-3 rounded-2xl text-lg font-black bg-gold-500 hover:bg-gold-400 text-slate-900 glow-gold"
            whileTap={{ scale: 0.95 }}
            onClick={onNext}
          >
            {t.next}
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
