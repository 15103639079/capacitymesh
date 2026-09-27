// Production evaluator: C(n,5) enumeration over a proven-correct 5-card ranker.
// Rule table adapted from: danielpaz6/Poker-Hand-Evaluator Room.cs (categories + edge cases)
// Integer base-14 score encoding (replaces PH's float encoding — no precision traps).

import { Card, assertNoDuplicates, cardToString } from "./cards";

export const CATEGORY = {
  HIGH_CARD: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  THREE_OF_A_KIND: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  FOUR_OF_A_KIND: 7,
  STRAIGHT_FLUSH: 8,
} as const;

export const CATEGORY_NAMES = [
  "High Card", "Pair", "Two Pair", "Three of a Kind", "Straight",
  "Flush", "Full House", "Four of a Kind", "Straight Flush",
] as const;

export interface HandRank {
  category: number;
  score: number;
  name: string;
  /** the 5 cards forming the hand (or best 5 of 6/7) */
  cards: Card[];
}

/**
 * Fold tiebreak values into one comparable integer.
 * FIXED-WIDTH: always 5 tiebreak slots (pad 0) so category always dominates
 * regardless of how many tb values a category uses.
 *   score = cat * 14^5 + tb0 * 14^4 + tb1 * 14^3 + tb2 * 14^2 + tb3 * 14 + tb4
 */
export function encodeScore(category: number, tb: number[]): number {
  let s = category;
  for (let i = 0; i < 5; i++) s = s * 14 + (i < tb.length ? tb[i]! : 0);
  return s;
}

/**
 * Straight high-card (or null). Handles wheel A-2-3-4-5 = 5-high.
 * adapted from: Poker-Hand-Evaluator seqCount / wheel comments
 */
export function straightHigh(ranksSortedDesc: number[]): number | null {
  const uniq = [...new Set(ranksSortedDesc)].sort((a, b) => b - a);
  if (uniq.length < 5) return null;

  // highest consecutive 5-run first (any real straight beats the wheel)
  let run = 1;
  for (let i = 1; i < uniq.length; i++) {
    if (uniq[i - 1]! - uniq[i]! === 1) {
      run++;
      if (run >= 5) return uniq[i - 4]!;
    } else {
      run = 1;
    }
  }
  // wheel A-2-3-4-5 = 5-high, only when no higher straight exists
  if (
    uniq.includes(14) && uniq.includes(5) && uniq.includes(4) &&
    uniq.includes(3) && uniq.includes(2)
  ) {
    return 5;
  }
  return null;
}

interface Groups {
  /** [rank, count] sorted by count desc then rank desc */
  groups: [number, number][];
  ranksDesc: number[];
}

function group(cards: Card[]): Groups {
  const map = new Map<number, number>();
  for (const c of cards) map.set(c.rank, (map.get(c.rank) ?? 0) + 1);
  const groups = [...map.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const ranksDesc = cards.map((c) => c.rank).sort((a, b) => b - a);
  return { groups, ranksDesc };
}

/**
 * Rank exactly 5 cards. This is the source of truth for correctness.
 * adapted from: Poker-Hand-Evaluator GetPlayerHandRank decision tree (5-card case)
 */
export function rank5(cards: Card[]): { category: number; tb: number[]; score: number } {
  if (cards.length !== 5) throw new Error(`rank5 needs 5 cards, got ${cards.length}`);
  assertNoDuplicates(cards);

  const { groups, ranksDesc } = group(cards);
  const isFlush = cards.every((c) => c.suit === cards[0]!.suit);
  const sHigh = straightHigh(ranksDesc);

  if (isFlush && sHigh !== null) {
    return mk(CATEGORY.STRAIGHT_FLUSH, [sHigh]);
  }
  if (groups[0]![1] === 4) {
    const quad = groups[0]![0];
    const kicker = groups.find((g) => g[0] !== quad)![0];
    return mk(CATEGORY.FOUR_OF_A_KIND, [quad, kicker]);
  }
  if (groups[0]![1] === 3 && groups[1]![1] === 2) {
    return mk(CATEGORY.FULL_HOUSE, [groups[0]![0], groups[1]![0]]);
  }
  if (isFlush) {
    return mk(CATEGORY.FLUSH, ranksDesc);
  }
  if (sHigh !== null) {
    return mk(CATEGORY.STRAIGHT, [sHigh]);
  }
  if (groups[0]![1] === 3) {
    const trip = groups[0]![0];
    const kickers = groups.filter((g) => g[0] !== trip).map((g) => g[0]);
    return mk(CATEGORY.THREE_OF_A_KIND, [trip, kickers[0]!, kickers[1]!]);
  }
  if (groups[0]![1] === 2 && groups[1]![1] === 2) {
    // three pairs impossible in 5 cards; two pair + kicker
    const [hi, lo] = [groups[0]![0], groups[1]![0]];
    const kicker = groups.find((g) => g[0] !== hi && g[0] !== lo)![0];
    return mk(CATEGORY.TWO_PAIR, [hi, lo, kicker]);
  }
  if (groups[0]![1] === 2) {
    const pair = groups[0]![0];
    const kickers = groups.filter((g) => g[0] !== pair).map((g) => g[0]);
    return mk(CATEGORY.PAIR, [pair, kickers[0]!, kickers[1]!, kickers[2]!]);
  }
  return mk(CATEGORY.HIGH_CARD, ranksDesc);

  function mk(category: number, tb: number[]) {
    return { category, tb, score: encodeScore(category, tb) };
  }
}

function nameOf(category: number, cards: Card[]): string {
  if (category === CATEGORY.STRAIGHT_FLUSH) {
    const sHigh = straightHigh(cards.map((c) => c.rank).sort((a, b) => b - a));
    return sHigh === 14 ? "Royal Flush" : "Straight Flush";
  }
  return CATEGORY_NAMES[category]!;
}

/**
 * Evaluate 5–7 cards → best hand.
 * 5 cards: direct. 6/7: max over all C(n,5) five-card subsets
 * (exactly 21 subsets for 7 cards — fast and provably correct vs rank5).
 */
export function evaluate(cards: Card[]): HandRank {
  if (cards.length < 5 || cards.length > 7) {
    throw new Error(`evaluate needs 5–7 cards, got ${cards.length}`);
  }
  assertNoDuplicates(cards);

  let best: ReturnType<typeof rank5> & { five: Card[] } | null = null;

  const n = cards.length;
  const idx = [0, 1, 2, 3, 4];
  // iterate all C(n,5) combinations
  const choose = (start: number, depth: number, picked: Card[]): void => {
    if (depth === 5) {
      const r = rank5(picked.slice());
      if (!best || r.score > best.score) best = { ...r, five: picked.slice() };
      return;
    }
    for (let i = start; i <= n - (5 - depth); i++) {
      picked.push(cards[i]!);
      choose(i + 1, depth + 1, picked);
      picked.pop();
    }
  };
  choose(0, 0, []);

  const b = best as unknown as { category: number; tb: number[]; score: number; five: Card[] };
  return {
    category: b.category,
    score: b.score,
    name: nameOf(b.category, b.five),
    cards: b.five,
  };
}

export function compare(a: HandRank, b: HandRank): -1 | 0 | 1 {
  return a.score < b.score ? -1 : a.score > b.score ? 1 : 0;
}

/** display helper */
export function formatHand(h: HandRank): string {
  return `${h.name} [${h.cards.map(cardToString).join(" ")}]`;
}
