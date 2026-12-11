// Independent 5–7 card scanner — executable spec for cross-checking evaluator.ts.
// Algorithm adapted from: danielpaz6/Poker-Hand-Evaluator Room.cs
//   (single sort + duplicate/sequence pass, three-pairs, two-trips, wheel handling)
// MUST agree with evaluator.evaluate() on every input (enforced by fuzz tests).

import { Card, assertNoDuplicates } from "./cards";
import { CATEGORY, encodeScore, straightHigh } from "./evaluator";

export function scanEvaluate(cards: Card[]): { category: number; tb: number[]; score: number } {
  if (cards.length < 5 || cards.length > 7) {
    throw new Error(`scanEvaluate needs 5–7 cards, got ${cards.length}`);
  }
  assertNoDuplicates(cards);

  const byRank = new Map<number, number>();
  for (const c of cards) byRank.set(c.rank, (byRank.get(c.rank) ?? 0) + 1);
  // PH: sort duplicates by count desc (then rank desc)
  const groups = [...byRank.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const ranksDesc = cards.map((c) => c.rank).sort((a, b) => b - a);

  // ---- straight flush / flush ----
  const bySuit = new Map<string, Card[]>();
  for (const c of cards) {
    const arr = bySuit.get(c.suit) ?? [];
    arr.push(c);
    bySuit.set(c.suit, arr);
  }
  let flushCards: Card[] | null = null;
  for (const suited of bySuit.values()) {
    if (suited.length >= 5) {
      flushCards = suited.sort((a, b) => b.rank - a.rank);
      break;
    }
  }

  if (flushCards) {
    const sfHigh = straightHigh(flushCards.map((c) => c.rank));
    if (sfHigh !== null) return mk(CATEGORY.STRAIGHT_FLUSH, [sfHigh]);
  }

  // ---- four of a kind ----
  if (groups[0]![1] === 4) {
    const quad = groups[0]![0];
    const kicker = Math.max(...cards.filter((c) => c.rank !== quad).map((c) => c.rank));
    return mk(CATEGORY.FOUR_OF_A_KIND, [quad, kicker]);
  }

  // ---- full house (incl. two trips → best trip + best remaining pair) ----
  if (groups[0]![1] === 3) {
    const trip = groups[0]![0];
    // pair may be a 2-group OR the best of another trip (PH edge case)
    const pairGroup = groups.find((g) => g[0] !== trip && g[1] >= 2);
    if (pairGroup) return mk(CATEGORY.FULL_HOUSE, [trip, pairGroup[0]]);
  }

  // ---- flush: top 5 of that suit ----
  if (flushCards) {
    return mk(CATEGORY.FLUSH, flushCards.slice(0, 5).map((c) => c.rank));
  }

  // ---- straight ----
  const sHigh = straightHigh(ranksDesc);
  if (sHigh !== null) return mk(CATEGORY.STRAIGHT, [sHigh]);

  // ---- three of a kind ----
  if (groups[0]![1] === 3) {
    const trip = groups[0]![0];
    const kickers = groups.filter((g) => g[0] !== trip).map((g) => g[0]).slice(0, 2);
    return mk(CATEGORY.THREE_OF_A_KIND, [trip, kickers[0]!, kickers[1]!]);
  }

  // ---- two pair (three pairs → top two; PH edge case) ----
  const pairs = groups.filter((g) => g[1] === 2).map((g) => g[0]).sort((a, b) => b - a);
  if (pairs.length >= 2) {
    const [hi, lo] = [pairs[0]!, pairs[1]!];
    const kicker = Math.max(...cards.filter((c) => c.rank !== hi && c.rank !== lo).map((c) => c.rank));
    return mk(CATEGORY.TWO_PAIR, [hi, lo, kicker]);
  }

  // ---- pair ----
  if (pairs.length === 1) {
    const pair = pairs[0]!;
    const kickers = groups.filter((g) => g[0] !== pair).map((g) => g[0]).slice(0, 3);
    return mk(CATEGORY.PAIR, [pair, kickers[0]!, kickers[1]!, kickers[2]!]);
  }

  // ---- high card ----
  return mk(CATEGORY.HIGH_CARD, ranksDesc.slice(0, 5));

  function mk(category: number, tb: number[]) {
    return { category, tb, score: encodeScore(category, tb) };
  }
}
