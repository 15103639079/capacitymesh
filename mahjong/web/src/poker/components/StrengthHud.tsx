import { useMemo } from "react";
import { motion } from "motion/react";
import type { Card as TCard } from "../../../../../texas-holdem/src/domain/cards";
import { evaluate, CATEGORY_NAMES } from "../../../../../texas-holdem/src/domain/evaluator";
import { estimateEquity } from "../../../../../texas-holdem/src/domain/equity";
import type { T, Lang } from "../i18n";

const ZH_CAT = ["高牌", "对子", "两对", "三条", "顺子", "同花", "葫芦", "四条", "同花顺"];

const RANK_TXT: Record<number, string> = {
  2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8",
  9: "9", 10: "10", 11: "J", 12: "Q", 13: "K", 14: "A",
};

function strengthName(hero: TCard[], board: TCard[], lang: Lang): string {
  if (hero.length + board.length >= 5) {
    const r = evaluate([...hero, ...board]);
    return lang === "zh" ? ZH_CAT[r.category]! : CATEGORY_NAMES[r.category]!;
  }
  // preflop: pocket pair or high-card naming
  const [a, b] = hero as [TCard, TCard];
  if (a.rank === b.rank) {
    const r = RANK_TXT[a.rank]!;
    return lang === "zh" ? `口袋对 ${r}${r}` : `Pocket ${r}${r}`;
  }
  const [hi, lo] = [a.rank, b.rank].sort((x, y) => y - x).map((r) => RANK_TXT[r]!);
  return lang === "zh" ? `高牌 ${hi}-${lo}` : `${hi}-${lo} high`;
}

/** Live hand-strength + Monte Carlo win-rate readout for the hero. */
export function StrengthHud({
  hero, board, opponents, lang, t,
}: {
  hero: TCard[]; board: TCard[]; opponents: number; lang: Lang; t: T;
}) {
  const key = `${hero.map((c) => `${c.rank}${c.suit}`).join(",")}|${board.map((c) => `${c.rank}${c.suit}`).join(",")}|${opponents}`;
  const eq = useMemo(
    () => estimateEquity(hero, board, opponents, 1500),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  );

  return (
    <motion.div
      key={key}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3 rounded-full px-4 py-1.5 border border-gold-500/30"
      style={{ background: "rgb(0 0 0 / 0.4)" }}
    >
      <span className="text-base">🎯</span>
      <span className="text-xs text-emerald-200/70">{t.handStrength}</span>
      <span className="text-sm font-black text-gold-300">{strengthName(hero, board, lang)}</span>
      <span className="w-px h-4 bg-white/15" />
      <span className="text-xs text-emerald-200/70">{t.winRate}</span>
      <span className="text-sm font-black text-emerald-300">{Math.round(eq.equity * 100)}%</span>
    </motion.div>
  );
}
