import { motion } from "motion/react";
import type { HandResult } from "../../../../../texas-holdem/src/engine/hand";
import type { UIState } from "../game";
import { HUMAN } from "../game";
import { seatPos } from "./Seat";
import { ChipStack } from "./ChipStack";
import { localizePlayerName, type Lang, type T } from "../i18n";

export function WinnerOverlay({
  result, players, onNext, lang, t,
}: {
  result: HandResult; players: UIState["players"]; onNext: () => void; lang: Lang; t: T;
}) {
  const winners = result.awards.map((a) => {
    const p = players.find((x) => x.id === a.playerId);
    return {
      ...a,
      name: a.playerId === HUMAN ? t.you : localizePlayerName(p?.name ?? a.playerId, lang),
      pos: seatPos(Math.max(0, players.findIndex((x) => x.id === a.playerId))),
    };
  });

  return (
    <motion.div
      className="absolute inset-0 z-30 grid place-items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{ background: "rgb(0 0 0 / 0.55)" }}
    >
      {/* spotlight */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, rgb(251 191 36 / 0.28) 0%, transparent 55%)",
        }}
      />

      {/* chips flying from center to each winner seat */}
      {winners.map((w) =>
        Array.from({ length: 5 }).map((_, i) => (
          <motion.div
            key={`${w.playerId}-${i}`}
            className="chip absolute w-5 h-5 rounded-full border border-slate-900"
            initial={{ left: "50%", top: "50%", opacity: 0, scale: 0.5 }}
            animate={{
              left: `${w.pos.x}%`,
              top: `${w.pos.y}%`,
              opacity: [0, 1, 1, 0],
              scale: 1,
            }}
            transition={{ duration: 1.5, delay: 0.15 + i * 0.1, ease: "easeInOut" }}
          />
        ))
      )}

      <motion.div
        className="relative z-10 text-center"
        initial={{ scale: 0.8, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 20 }}
      >
        <div className="text-5xl mb-2">🏆</div>
        {winners.map((w) => (
          <div key={w.playerId} className="mb-1">
            <span className="text-2xl font-black text-gold-300">{w.name}</span>
            <span className="text-xl text-emerald-200 ml-2">{t.wins}</span>
            <span className="text-3xl font-black text-gold-400 ml-2">+{w.amount}</span>
          </div>
        ))}
        {result.foldWinner && (
          <div className="text-sm text-emerald-200/70 mt-1">{t.foldWin}</div>
        )}
        <div className="flex justify-center mt-2 mb-5 opacity-70">
          {winners.map((w) => (
            <ChipStack key={w.playerId} amount={w.amount} />
          ))}
        </div>
        <button
          className="px-8 py-3 rounded-xl font-black text-lg bg-gold-500 hover:bg-gold-400 text-slate-900 transition active:scale-95"
          onClick={onNext}
        >
          {t.next}
        </button>
      </motion.div>
    </motion.div>
  );
}
