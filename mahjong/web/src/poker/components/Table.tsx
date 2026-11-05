import { AnimatePresence } from "motion/react";
import type { ReactNode } from "react";
import type { Card as TCard } from "../../../../../texas-holdem/src/domain/cards";
import { PlayingCard } from "./Card";
import { ChipStack } from "./ChipStack";
import type { T } from "../i18n";
import { useNarrow } from "../../useNarrow";

export function Table({
  board, pot, street, t, children,
}: {
  board: TCard[]; pot: number; street: string; t: T; children: ReactNode;
}) {
  const narrow = useNarrow();
  return (
    <div
      className="cm-poker-table relative aspect-[16/10] mx-auto"
      style={{ width: "min(100%, 56rem, calc((100dvh - 300px) * 1.6))" }}
    >
      {/* felt oval */}
      <div className="felt-ring absolute inset-x-[8%] inset-y-[12%] rounded-[50%]" />

      {/* center: board + pot */}
      <div className="absolute inset-0 grid place-items-center pointer-events-none">
        <div className="flex flex-col items-center gap-3 -translate-y-2">
          <div className="flex gap-2 min-h-[95px] items-center">
            <AnimatePresence>
              {board.map((c, i) => (
                <PlayingCard key={`${c.rank}${c.suit}`} card={c} size={narrow ? "sm" : "lg"} delay={i * 0.1} />
              ))}
            </AnimatePresence>
            {board.length === 0 && (
              <div className="text-sm text-emerald-200/40 tracking-widest">{t.waiting}</div>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-full px-4 py-1.5 pot-pulse" style={{ background: "rgb(0 0 0 / 0.35)" }}>
            <ChipStack amount={pot} size="sm" />
            <span className="text-gold-300 font-black text-lg">{pot}</span>
            <span className="text-[10px] text-emerald-200/70 uppercase tracking-wider">
              {t.streets[street] ?? street}
            </span>
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}
