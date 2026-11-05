import { motion } from "motion/react";
import type { Card as TCard } from "../../../../../texas-holdem/src/domain/cards";

const SUITS: Record<string, { glyph: string; red: boolean }> = {
  s: { glyph: "♠", red: false },
  h: { glyph: "♥", red: true },
  d: { glyph: "♦", red: true },
  c: { glyph: "♣", red: false },
};

const RANKS: Record<number, string> = {
  2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8",
  9: "9", 10: "10", 11: "J", 12: "Q", 13: "K", 14: "A",
};

export function PlayingCard({
  card, faceDown = false, size = "md", delay = 0,
}: {
  card?: TCard; faceDown?: boolean; size?: "md" | "sm" | "lg"; delay?: number;
}) {
  const w = size === "lg" ? 84 : size === "sm" ? 52 : 68;
  const h = Math.round(w * 1.4);

  return (
    <motion.div
      initial={{ opacity: 0, y: -24, rotate: -6 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 260, damping: 22 }}
      style={{ width: w, height: h }}
      className="wt-playing-card relative shrink-0"
    >
      {faceDown || !card ? (
        <div className="card-back w-full h-full" />
      ) : (
        <svg viewBox="0 0 100 140" className="card-face w-full h-full bg-white">
          <text
            x="10" y="26"
            fontSize="22" fontWeight="800"
            fill={SUITS[card.suit]!.red ? "#dc2626" : "#0f172a"}
            fontFamily="Inter, sans-serif"
          >
            {RANKS[card.rank]}
          </text>
          <text
            x="10" y="48" fontSize="20"
            fill={SUITS[card.suit]!.red ? "#dc2626" : "#0f172a"}
          >
            {SUITS[card.suit]!.glyph}
          </text>
          <text
            x="50" y="100" fontSize="52" textAnchor="middle"
            fill={SUITS[card.suit]!.red ? "#dc2626" : "#0f172a"}
          >
            {SUITS[card.suit]!.glyph}
          </text>
          <text
            x="90" y="128" fontSize="18" fontWeight="800" textAnchor="end"
            fill={SUITS[card.suit]!.red ? "#dc2626" : "#0f172a"}
          >
            {RANKS[card.rank]}
          </text>
        </svg>
      )}
    </motion.div>
  );
}
