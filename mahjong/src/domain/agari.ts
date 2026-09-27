// 胡牌判定 — decomposition engine (xiyoufang/Python style) with 财神/癞子 wild fill.
// Produces ALL decompositions so scoring can take the max-yaku one
// (e.g. 22334455667788 is both 七对 and 一气/平胡 candidates).

import { Kind, NUM_KINDS, isHonor, rankOf } from "./tiles";

export type SetType = "chi" | "peng" | "gang" | "angang";

export interface TileSet {
  type: SetType;
  tiles: [Kind, Kind, Kind] | [Kind, Kind, Kind, Kind]; // concrete kinds (wild-filled)
  wilds: number; // how many slots were filled by 财神
  open: boolean; // claimed from another player (吃/碰/明杠)
}

export interface Decomposition {
  sets: TileSet[]; // open melds first, then concealed sets
  pair: [Kind, Kind];
  pairWilds: number;
  wildUsed: number;
  isSevenPairs: boolean;
  isThirteenOrphans: boolean;
}

export interface MeldSpec {
  type: SetType;
  tiles: Kind[];
}

export interface WinRules {
  sevenPairs: boolean;
  thirteenOrphans: boolean;
  quadAsTwoPairs: boolean; // 七对中四张算两对 (国标) vs 必须七种 (日麻)
}

export interface WinCheckInput {
  /** concealed counts INCLUDING the winning tile (14 - 3*openMelds - kongAdj) */
  counts: number[];
  wildKind: Kind | null;
  openMelds: MeldSpec[];
  rules: WinRules;
}

export interface WinCheck {
  win: boolean;
  decompositions: Decomposition[];
  isSevenPairs: boolean;
  isThirteenOrphans: boolean;
}

const KOKUSHI = new Set([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]);

function meldToSets(melds: MeldSpec[]): TileSet[] {
  return melds.map((m) => ({
    type: m.type,
    tiles: m.tiles.slice() as TileSet["tiles"],
    wilds: 0,
    open: m.type !== "angang",
  }));
}

// ---------- 国士无双 ----------
function checkKokushi(counts: number[], wilds: number): boolean {
  let s = 0, p = 0;
  for (let k = 0; k < NUM_KINDS; k++) {
    const c = counts[k]!;
    if (!KOKUSHI.has(k)) {
      if (c > 0) return false;
      continue;
    }
    if (c > 2) return false;
    if (c === 2) p++;
    else if (c === 1) s++;
  }
  if (p > 1) return false;
  // 13 base slots + 1 pair slot: wilds fill the rest
  return wilds === 14 - s - 2 * p && wilds >= 0;
}

// ---------- 七对子 ----------
function checkChiitoi(counts: number[], wilds: number, quadAsTwoPairs: boolean): boolean {
  let tiles = wilds, pairs = 0, halves = 0;
  for (let k = 0; k < NUM_KINDS; k++) {
    const c = counts[k]!;
    tiles += c;
    if (quadAsTwoPairs) {
      pairs += c >> 1;
      if (c & 1) halves++;
    } else {
      if (c >= 3) return false; // 日麻七对必须七种，三/四张不可入
      if (c === 2) pairs++;
      else if (c === 1) halves++;
    }
  }
  if (tiles !== 14) return false;
  // greedy: wilds complete half pairs first (1 each), then pure pairs (2 each)
  const filledHalves = Math.min(halves, wilds);
  const rest = wilds - filledHalves;
  return pairs + filledHalves + (rest >> 1) === 7 && (rest & 1) === 0;
}

// ---------- 一般型：对子 + 面子 全分解枚举 ----------
interface Partial {
  sets: TileSet[];
  wildUsed: number;
}

function solveSets(avail: number[], wilds: number, setsLeft: number, acc: TileSet[], used: number, out: Partial[], limit: number, anchor: Kind): void {
  if (out.length >= limit) return;
  if (setsLeft === 0) {
    if (wilds === 0 && avail.every((c) => c === 0)) out.push({ sets: acc, wildUsed: used });
    return;
  }
  const i = avail.findIndex((c) => c > 0);
  if (i < 0) {
    // only wilds left — must form exact sets (3 each), anchored at wildKind (rare corner)
    if (wilds !== setsLeft * 3) return;
    const sets = acc.slice();
    for (let n = 0; n < setsLeft; n++) sets.push({ type: "peng", tiles: [anchor, anchor, anchor], wilds: 3, open: false });
    out.push({ sets, wildUsed: used + wilds });
    return;
  }
  // peel one real tile of kind i and try its roles
  // role 1: 刻子 (i,i,i) — 0..2 more reals + wilds
  {
    const a = avail.slice();
    a[i] = a[i]! - 1;
    for (let r = 0; r <= Math.min(2, a[i]!); r++) {
      const w = 2 - r;
      if (w > wilds) continue;
      const b = a.slice();
      b[i] = b[i]! - r;
      solveSets(b, wilds - w, setsLeft - 1,
        [...acc, { type: "peng", tiles: [i, i, i], wilds: w, open: false }], used + w, out, limit, anchor);
      if (out.length >= limit) return;
    }
  }
  // role 2: 顺子 (i,i+1,i+2) — each of the 2 later slots takes real-or-wild
  if (!isHonor(i) && rankOf(i) <= 7) {
    const a = avail.slice();
    a[i] = a[i]! - 1;
    for (const r1 of a[i + 1]! > 0 ? [1, 0] : [0]) {
      for (const r2 of a[i + 2]! > 0 ? [1, 0] : [0]) {
        const w = 2 - r1 - r2;
        if (w > wilds) continue;
        const b = a.slice();
        b[i + 1] = b[i + 1]! - r1;
        b[i + 2] = b[i + 2]! - r2;
        solveSets(b, wilds - w, setsLeft - 1,
          [...acc, { type: "chi", tiles: [i, i + 1, i + 2], wilds: w, open: false }], used + w, out, limit, anchor);
        if (out.length >= limit) return;
      }
    }
  }
}

function enumerateStandard(counts: number[], wilds: number, needSets: number, openSets: TileSet[], limit: number, wildKind: Kind): Decomposition[] {
  const out: Decomposition[] = [];
  for (let pk = 0; pk < NUM_KINDS; pk++) {
    for (let t = 0; t <= Math.min(2, counts[pk]!); t++) {
      const pairWilds = 2 - t;
      if (pairWilds > wilds) continue;
      const a = counts.slice();
      a[pk] = a[pk]! - t;
      const partials: Partial[] = [];
      solveSets(a, wilds - pairWilds, needSets, [], 0, partials, limit - out.length, wildKind);
      for (const part of partials) {
        out.push({
          sets: [...openSets, ...part.sets],
          pair: [pk, pk],
          pairWilds,
          wildUsed: pairWilds + part.wildUsed,
          isSevenPairs: false,
          isThirteenOrphans: false,
        });
      }
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/** Full win check. `limit` caps decomposition explosion for win-only probes. */
export function checkWin(input: WinCheckInput, limit = 200): WinCheck {
  const counts = input.counts.slice();
  let wilds = 0;
  if (input.wildKind !== null) {
    wilds = counts[input.wildKind] ?? 0;
    counts[input.wildKind] = 0;
  }
  const openSets = meldToSets(input.openMelds);
  const needSets = 4 - openSets.length;

  // 1. 国士无双 / 七对子 / 一般型 全部收集 — 计番时取最高
  const decompositions: Decomposition[] = [];
  let isThirteenOrphans = false;
  let isSevenPairs = false;

  if (input.rules.thirteenOrphans && openSets.length === 0 && checkKokushi(counts, wilds)) {
    isThirteenOrphans = true;
    decompositions.push({
      sets: [], pair: [0, 0], pairWilds: 0, wildUsed: wilds,
      isSevenPairs: false, isThirteenOrphans: true,
    });
    if (decompositions.length >= limit) {
      return { win: true, decompositions, isSevenPairs, isThirteenOrphans };
    }
  }

  if (input.rules.sevenPairs && openSets.length === 0 && checkChiitoi(counts, wilds, input.rules.quadAsTwoPairs)) {
    isSevenPairs = true;
    decompositions.push({
      sets: [], pair: [0, 0], pairWilds: 0, wildUsed: wilds,
      isSevenPairs: true, isThirteenOrphans: false,
    });
    if (decompositions.length >= limit) {
      return { win: true, decompositions, isSevenPairs, isThirteenOrphans };
    }
  }

  decompositions.push(...enumerateStandard(counts, wilds, needSets, openSets, limit - decompositions.length, input.wildKind ?? 0));
  return {
    win: decompositions.length > 0,
    decompositions,
    isSevenPairs,
    isThirteenOrphans,
  };
}

/** Fast boolean win probe (early-exits on first decomposition). */
export function isWin(input: WinCheckInput): boolean {
  return checkWin(input, 1).win;
}

/** Counts of every kind in a decomposition's final (wild-filled) tiles — for yaku. */
export function decompCounts(d: Decomposition): number[] {
  const c = new Array<number>(NUM_KINDS).fill(0);
  for (const s of d.sets) for (const t of s.tiles) c[t]!++;
  c[d.pair[0]]!++;
  c[d.pair[1]]!++;
  return c;
}
