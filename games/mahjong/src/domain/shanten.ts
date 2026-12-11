// 向听数 — 和了 = -1, 听牌 = 0 (Japanese convention).
// Regular: memoized peel search maximizing blocks under the 8-2m-t-p formula.
// Chiitoi / Kokushi: closed forms with wild-fill enumeration.

import { Kind, NUM_KINDS, isHonor, rankOf } from "./tiles";

export interface ShantenRules {
  sevenPairs: boolean;
  thirteenOrphans: boolean;
}

function shantenFrom(m: number, t: number, p: number): number {
  // m includes open melds; blocks = m + t + p ≤ 5
  let s = 8 - 2 * m - t - p;
  if (p === 0 && m + t + p >= 5) s += 1; // 无眼 penalty
  return s;
}

type Memo = Map<string, number>;

/** returns min shanten of arranging `avail[i..]` + wilds into blocks, given (m,t,p) so far */
function search(i: number, avail: number[], wilds: number, m: number, t: number, p: number, memo: Memo, open: number): number {
  const blocks = open + m + t + p;
  if (blocks > 5) return Infinity;
  if (i >= NUM_KINDS || avail.every((c) => c === 0)) {
    // leftover wilds: best is complete melds (3) then one pair (2); rest wasted
    let best = Infinity;
    for (let w3 = 0; w3 * 3 <= wilds; w3++) {
      for (let w2 = 0; w3 * 3 + w2 * 2 <= wilds; w2++) {
        const mm = m + w3;
        // w2 units: prefer pair if none yet, else partials
        for (let asPair = 0; asPair <= w2; asPair++) {
          const pp = p + asPair;
          const tt = t + (w2 - asPair);
          if (open + mm + tt + pp > 5) continue;
          best = Math.min(best, shantenFrom(mm + open, tt, pp));
        }
      }
    }
    if (wilds === 0) best = Math.min(best, shantenFrom(m + open, t, p));
    return best;
  }
  const key = `${i}|${avail.slice(i).join("")}|${wilds}|${m}|${t}|${p}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;

  let best = Infinity;
  while (i < NUM_KINDS && avail[i] === 0) i++;
  if (i >= NUM_KINDS) return search(i, avail, wilds, m, t, p, memo, open);

  // branch: leave tile i as float (drop one copy)
  {
    const a = avail.slice();
    a[i] = a[i]! - 1;
    best = Math.min(best, search(i, a, wilds, m, t, p, memo, open));
  }
  // branch: 刻子 (complete) — 2 more of kind i from real/wilds
  {
    for (let r = 0; r <= Math.min(2, avail[i]! - 1); r++) {
      const w = 2 - r;
      if (w > wilds) continue;
      const a = avail.slice();
      a[i] = a[i]! - 1 - r;
      best = Math.min(best, search(i, a, wilds - w, m + 1, t, p, memo, open));
    }
  }
  // branch: 顺子 (complete)
  if (!isHonor(i) && rankOf(i) <= 7) {
    for (const r1 of avail[i + 1]! > 0 ? [1, 0] : [0]) {
      for (const r2 of avail[i + 2]! > 0 ? [1, 0] : [0]) {
        const w = 2 - r1 - r2;
        if (w > wilds) continue;
        const a = avail.slice();
        a[i] = a[i]! - 1;
        a[i + 1] = a[i + 1]! - r1;
        a[i + 2] = a[i + 2]! - r2;
        best = Math.min(best, search(i, a, wilds - w, m + 1, t, p, memo, open));
      }
    }
  }
  // branch: 对子 (pair, maybe becomes the eye)
  if (m + t + p < 5) {
    for (let r = 0; r <= Math.min(1, avail[i]! - 1); r++) {
      const w = 1 - r;
      if (w > wilds) continue;
      const a = avail.slice();
      a[i] = a[i]! - 1 - r;
      best = Math.min(best, search(i, a, wilds - w, m, t, p + 1, memo, open));
    }
  }
  // branch: 搭子 (i,i+1) or (i,i+2)
  if (!isHonor(i)) {
    if (rankOf(i) <= 8) {
      for (const r of avail[i + 1]! > 0 ? [1, 0] : [0]) {
        const w = 1 - r;
        if (w > wilds) continue;
        const a = avail.slice();
        a[i] = a[i]! - 1;
        a[i + 1] = a[i + 1]! - r;
        best = Math.min(best, search(i, a, wilds - w, m, t + 1, p, memo, open));
      }
    }
    if (rankOf(i) <= 7) {
      for (const r of avail[i + 2]! > 0 ? [1, 0] : [0]) {
        const w = 1 - r;
        if (w > wilds) continue;
        const a = avail.slice();
        a[i] = a[i]! - 1;
        a[i + 2] = a[i + 2]! - r;
        best = Math.min(best, search(i, a, wilds - w, m, t + 1, p, memo, open));
      }
    }
  }
  memo.set(key, best);
  return best;
}

function shantenRegular(counts: number[], wilds: number, open: number): number {
  return search(0, counts.slice(), wilds, 0, 0, 0, new Map(), open);
}

const KOKUSHI = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

function shantenKokushi(counts: number[], wilds: number): number {
  const kinds = KOKUSHI.filter((k) => counts[k]! > 0).length;
  const hasPair = KOKUSHI.some((k) => counts[k]! >= 2);
  let best = 13;
  for (let w1 = 0; w1 <= Math.min(wilds, 13 - kinds); w1++) {
    const k2 = kinds + w1;
    const pair = hasPair || wilds - w1 >= 1;
    best = Math.min(best, 13 - k2 - (pair ? 1 : 0));
  }
  return best;
}

function shantenChiitoi(counts: number[], wilds: number): number {
  const P = counts.filter((c) => c >= 2).length;
  const K = counts.filter((c) => c >= 1).length;
  const H = counts.filter((c) => c === 1).length;
  let best = 6;
  for (let w1 = 0; w1 <= Math.min(wilds, H); w1++) {
    const left = wilds - w1;
    const pairs = P + w1 + (left >> 1);
    const kinds = K + (left >> 1);
    best = Math.min(best, 6 - pairs + Math.max(0, 7 - kinds));
  }
  return best;
}

/**
 * Min shanten over 一般型 / 七对 / 国士.
 * `counts` covers the concealed tiles (13 or 14); wild-kind copies must be
 * passed via `wilds` with counts[wildKind] zeroed.
 */
export function calculateShanten(counts: number[], wilds: number, rules: ShantenRules, openSets = 0): number {
  let best = shantenRegular(counts, wilds, openSets);
  if (openSets === 0) {
    if (rules.sevenPairs) best = Math.min(best, shantenChiitoi(counts, wilds));
    if (rules.thirteenOrphans) best = Math.min(best, shantenKokushi(counts, wilds));
  }
  return best;
}

export function shantenOf(tiles: Kind[], wildKind: Kind | null, rules: ShantenRules, openSets = 0): number {
  const counts = new Array<number>(NUM_KINDS).fill(0);
  for (const t of tiles) if (t < NUM_KINDS) counts[t]!++;
  let wilds = 0;
  if (wildKind !== null) {
    wilds = counts[wildKind]!;
    counts[wildKind] = 0;
  }
  return calculateShanten(counts, wilds, rules, openSets);
}
