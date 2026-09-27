// 役种检测 + 计番 — runs over each Decomposition and takes the best one
// (multi-decomposition aware, e.g. 22334455667788 scores as 七对 or 一气, whichever is higher).

import { Kind, NUM_KINDS, isHonor, isTerminal, rankOf, suitIndex } from "../domain/tiles";
import { Decomposition, TileSet, decompCounts } from "../domain/agari";
import { RuleSet, YAKU_NAMES, fanToPoints, YakuId } from "./rules";

export interface WinContext {
  selfDraw: boolean;        // 自摸
  concealed: boolean;       // 门前清（无吃碰明杠）
  riichi: boolean;
  ippatsu: boolean;
  afterKong: boolean;       // 杠上开花
  robKong: boolean;         // 抢杠胡
  tianHu: boolean;
  diHu: boolean;
  lastTile: boolean;        // 海底捞月
  dora: number;             // 宝牌张数
  flowers: number;          // 花牌张数
  roundWind: Kind;          // 场风 (27..30)
  seatWind: Kind;           // 门风
  handCounts: number[];     // 含和牌的最终手牌计数（判龙七对等）
  openCount: number;        // 副露组数
}

export interface YakuHit { id: string; fan: number; name: { zh: string; en: string } }

export interface WinScore {
  hits: YakuHit[];
  fan: number;
  points: number;
  decomposition: Decomposition;
}

function setsOf(d: Decomposition): TileSet[] {
  return d.sets;
}

/** 牌面组成 — 七对/国士 pseudo-decomp 用手牌计数 */
function compCounts(d: Decomposition, ctx: WinContext): number[] {
  return d.isSevenPairs || d.isThirteenOrphans ? ctx.handCounts : decompCounts(d);
}
function isTriplet(s: TileSet): boolean {
  return s.type !== "chi";
}

function detect(id: string, d: Decomposition, ctx: WinContext, rules: RuleSet): number {
  const fan = rules.yaku[id];
  if (!fan) return 0;
  const sets = setsOf(d);
  const concealedSets = sets.filter((s) => !s.open);

  switch (id) {
    case "pingHu": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      if (sets.some((s) => s.type !== "chi")) return 0;
      const pk = d.pair[0];
      if (isHonor(pk)) return 0;
      return fan;
    }
    case "pengPengHu": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      return sets.length > 0 && sets.every((s) => isTriplet(s)) ? fan : 0;
    }
    case "qingYiSe": {
      const c = compCounts(d, ctx);
      const suits = new Set<number>();
      for (let k = 0; k < NUM_KINDS; k++) if (c[k]) suits.add(suitIndex(k));
      return suits.size === 1 && !suits.has(3) ? fan : 0;
    }
    case "hunYiSe": {
      const c = compCounts(d, ctx);
      let hasSuit = false, hasHonor = false;
      const suits = new Set<number>();
      for (let k = 0; k < NUM_KINDS; k++) {
        if (!c[k]) continue;
        if (isHonor(k)) hasHonor = true;
        else { hasSuit = true; suits.add(suitIndex(k)); }
      }
      return hasSuit && hasHonor && suits.size === 1 ? fan : 0;
    }
    case "ziYiSe": {
      const c = compCounts(d, ctx);
      for (let k = 0; k < 27; k++) if (c[k]) return 0;
      return fan;
    }
    case "qiDui": return d.isSevenPairs ? fan : 0;
    case "longQiDui": {
      if (!d.isSevenPairs) return 0;
      return ctx.handCounts.some((c) => c >= 4) ? fan : 0;
    }
    case "shiSanYao": return d.isThirteenOrphans ? fan : 0;
    case "quanDaiYao": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      const everyHas = sets.every((s) => s.tiles.some((t) => isTerminal(t) || isHonor(t)))
        && (isTerminal(d.pair[0]) || isHonor(d.pair[0]));
      return everyHas ? fan : 0;
    }
    case "qingYaoJiu": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      const allTerm = sets.every((s) => isTriplet(s) && s.tiles.every((t) => isTerminal(t)))
        && isTerminal(d.pair[0]);
      return allTerm ? fan : 0;
    }
    case "hunYaoJiu": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      const ok = sets.every((s) => isTriplet(s) && s.tiles.every((t) => isTerminal(t) || isHonor(t)))
        && (isTerminal(d.pair[0]) || isHonor(d.pair[0]));
      return ok ? fan : 0;
    }
    case "yiQiTongGuan": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      for (let suit = 0; suit < 3; suit++) {
        const has = [false, false, false];
        for (const s of sets) {
          if (s.type !== "chi") continue;
          const r = rankOf(s.tiles[0]);
          if (suitIndex(s.tiles[0]) === suit && r >= 1 && r <= 7) has[(r - 1) / 3 | 0] = true;
        }
        if (has[0] && has[1] && has[2]) return fan;
      }
      return 0;
    }
    case "sanSeTongShun": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      const runs = new Set<string>();
      for (const s of sets) {
        if (s.type !== "chi") continue;
        runs.add(`${suitIndex(s.tiles[0])}:${rankOf(s.tiles[0])}`);
      }
      for (let r = 1; r <= 7; r++) {
        if (runs.has(`0:${r}`) && runs.has(`1:${r}`) && runs.has(`2:${r}`)) return fan;
      }
      return 0;
    }
    case "sanSeTongKe": {
      if (d.isSevenPairs || d.isThirteenOrphans) return 0;
      const trips = new Set<string>();
      for (const s of sets) {
        if (!isTriplet(s)) continue;
        trips.add(`${suitIndex(s.tiles[0])}:${rankOf(s.tiles[0])}`);
      }
      for (let r = 1; r <= 9; r++) {
        if (trips.has(`0:${r}`) && trips.has(`1:${r}`) && trips.has(`2:${r}`)) return fan;
      }
      return 0;
    }
    case "sanAnKe": {
      const n = concealedSets.filter((s) => isTriplet(s)).length;
      return n >= 3 ? fan : 0;
    }
    case "siAnKe": {
      const n = concealedSets.filter((s) => isTriplet(s)).length;
      return n >= 4 ? fan : 0;
    }
    case "daSanYuan": {
      const dragons = [31, 32, 33];
      const got = dragons.filter((k) => sets.some((s) => isTriplet(s) && s.tiles[0] === k));
      return got.length === 3 ? fan : 0;
    }
    case "xiaoSanYuan": {
      const dragons = [31, 32, 33];
      const got = dragons.filter((k) => sets.some((s) => isTriplet(s) && s.tiles[0] === k));
      const pairIsDragon = dragons.includes(d.pair[0]);
      return got.length === 2 && pairIsDragon ? fan : 0;
    }
    case "daSiXi": {
      const winds = [27, 28, 29, 30];
      const got = winds.filter((k) => sets.some((s) => isTriplet(s) && s.tiles[0] === k));
      return got.length === 4 ? fan : 0;
    }
    case "xiaoSiXi": {
      const winds = [27, 28, 29, 30];
      const got = winds.filter((k) => sets.some((s) => isTriplet(s) && s.tiles[0] === k));
      return got.length === 3 && winds.includes(d.pair[0]) ? fan : 0;
    }
    case "jianKe": {
      const dragons = [31, 32, 33];
      const n = dragons.filter((k) => sets.some((s) => isTriplet(s) && s.tiles[0] === k)).length;
      return n >= 1 ? fan * n : 0;
    }
    case "quanFengKe":
      return sets.some((s) => isTriplet(s) && s.tiles[0] === ctx.roundWind) ? fan : 0;
    case "menFengKe":
      return sets.some((s) => isTriplet(s) && s.tiles[0] === ctx.seatWind) ? fan : 0;
    case "menQing": return ctx.concealed ? fan : 0;
    case "ziMo": return ctx.selfDraw ? fan : 0;
    case "quanQiuRen":
      return !ctx.selfDraw && ctx.openCount === 4 && !ctx.concealed ? fan : 0;
    case "qiangGang": return ctx.robKong ? fan : 0;
    case "gangKai": return ctx.afterKong ? fan : 0;
    case "tianHu": return ctx.tianHu ? fan : 0;
    case "diHu": return ctx.diHu ? fan : 0;
    case "haiDi": return ctx.lastTile ? fan : 0;
    case "riichi": return ctx.riichi ? fan : 0;
    case "ippatsu": return ctx.ippatsu ? fan : 0;
    case "dora": return ctx.dora > 0 ? fan * ctx.dora : 0;
    default: return 0;
  }
}

function scoreDecomp(d: Decomposition, ctx: WinContext, rules: RuleSet): { hits: YakuHit[]; fan: number } {
  const hits: YakuHit[] = [];
  let fan = 0;
  for (const id of Object.keys(rules.yaku)) {
    const gained = detect(id, d, ctx, rules);
    if (gained > 0) {
      hits.push({ id, fan: gained, name: YAKU_NAMES[id] ?? { zh: id, en: id } });
      fan += gained;
    }
  }
  if (rules.flowerFan > 0 && ctx.flowers > 0) {
    const f = rules.flowerFan * ctx.flowers;
    hits.push({ id: "flowers", fan: f, name: { zh: `花牌×${ctx.flowers}`, en: `Flowers×${ctx.flowers}` } });
    fan += f;
  }
  return { hits, fan };
}

/**
 * Score a win: try every decomposition, keep the highest-fan one,
 * enforce 起胡 (minFan) / 必须有役 outside via `isLegalWin`.
 */
export function scoreWin(
  decompositions: Decomposition[],
  ctx: WinContext,
  rules: RuleSet,
): WinScore | null {
  let best: WinScore | null = null;
  for (const d of decompositions) {
    const { hits, fan } = scoreDecomp(d, ctx, rules);
    if (!best || fan > best.fan) {
      best = { hits, fan, points: fanToPoints(fan, rules), decomposition: d };
    }
  }
  return best;
}

/** 起胡校验：requireYaku 时至少 1 役，且 fan ≥ minFan */
export function isLegalWin(score: WinScore | null, rules: RuleSet): boolean {
  if (!score) return false;
  if (rules.requireYaku && score.hits.filter((h) => h.id !== "flowers" && h.id !== "dora").length === 0) return false;
  return score.fan >= rules.minFan;
}
