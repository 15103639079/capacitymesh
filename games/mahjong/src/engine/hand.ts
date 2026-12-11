// 牌局生成器 — generator-driven like the poker engine: only randomness is the
// deal-time shuffle (+ wild/dora roll), so seed + action tape = exact mid-hand resume.

import {
  Kind, VoidSuit, isFlower, newDeck, shuffle, toCounts, sortHand, NUM_KINDS, suitOf,
} from "../domain/tiles";
import { checkWin, MeldSpec, WinCheckInput, WinRules } from "../domain/agari";
import { shantenOf } from "../domain/shanten";
import {
  GameState, HandResult, HandWin, Payment, Meld, seatWindOf, nextActive,
  activeCount, logLine, resetHand, PlayerState,
  baoCountFrom, baoQualifiedSources, baoOwnersOf, declareBao, baoWinDuty,
} from "./gamestate";
import { scoreWin, isLegalWin, WinContext, WinScore } from "./yaku";

export type Prompt =
  | { kind: "dingque"; playerId: string; hand: Kind[] }
  | {
      kind: "turn";
      playerId: string;
      drawn: Kind | null;
      drewFlowers: Kind[]; // 本次摸牌补掉的花牌（拿上来亮出）
      hand: Kind[];
      canWin: boolean;
      canRiichi: boolean;
      anGang: Kind[];
      buGang: Kind[];
      mustDiscard: boolean;
    }
  | {
      kind: "claim";
      playerId: string;
      tile: Kind;
      fromId: string;
      fromCount: number; // 已从 fromId 拿到的副露道数（包牌第三手警告用）
      chi: [Kind, Kind][];
      peng: boolean;
      gang: boolean;
      hu: boolean;
    }
  | { kind: "baoDeclare"; playerId: string; sourceId: string; count: number };

export type Action =
  | { type: "dingque"; suit: VoidSuit }
  | { type: "discard"; tile: Kind; riichi?: boolean }
  | { type: "zimo" }
  | { type: "angang"; tile: Kind }
  | { type: "bugang"; tile: Kind }
  | { type: "hu" }
  | { type: "peng" }
  | { type: "gang" }
  | { type: "chi"; pair: [Kind, Kind] }
  | { type: "bao-declare"; accept: boolean }
  | { type: "pass" };

function winRules(gs: GameState): WinRules {
  const r = gs.rules;
  return { sevenPairs: r.sevenPairs, thirteenOrphans: r.thirteenOrphans, quadAsTwoPairs: r.quadAsTwoPairs };
}

function openMeldSpecs(p: PlayerState): MeldSpec[] {
  return p.melds
    .map((m) => ({ type: m.type as MeldSpec["type"], tiles: m.tiles }));
}

function removeN(hand: Kind[], tile: Kind, n: number): Kind[] {
  const out = hand.slice();
  for (let i = 0; i < n; i++) {
    const j = out.indexOf(tile);
    if (j < 0) break;
    out.splice(j, 1);
  }
  return out;
}

function buildWinContext(gs: GameState, i: number, selfDraw: boolean, winTile: Kind, robKong: boolean, lastTile: boolean): WinContext {
  const p = gs.players[i]!;
  const hand = selfDraw ? p.hand.slice() : [...p.hand, winTile];
  const counts = toCounts(hand);
  const open = p.melds.length;
  return {
    selfDraw,
    concealed: open === 0,
    riichi: p.riichi,
    ippatsu: p.ippatsu,
    afterKong: gs.afterKong && selfDraw,
    robKong,
    tianHu: selfDraw && i === gs.dealerIndex && gs.drawCount === 1 && gs.callCount === 0,
    diHu: gs.callCount === 0 && gs.drawCount <= 4 && i !== gs.dealerIndex,
    lastTile,
    dora: gs.doraKind === null ? 0
      : [...hand, ...p.melds.flatMap((m) => m.tiles)].filter((t) => t === gs.doraKind).length,
    flowers: p.flowers.length,
    roundWind: gs.roundWind,
    seatWind: seatWindOf(gs, i),
    handCounts: counts,
    openCount: open,
  };
}

/** Legal winning score for player i on winTile (selfDraw ⇒ already in hand), else null. */
function winScoreFor(gs: GameState, i: number, selfDraw: boolean, winTile: Kind, robKong = false, lastTile = false): WinScore | null {
  const p = gs.players[i]!;
  const hand = selfDraw ? p.hand.slice() : [...p.hand, winTile];
  const input: WinCheckInput = {
    counts: toCounts(hand),
    wildKind: gs.wildKind,
    openMelds: openMeldSpecs(p),
    rules: winRules(gs),
  };
  const wc = checkWin(input);
  if (!wc.win) return null;
  const score = scoreWin(wc.decompositions, buildWinContext(gs, i, selfDraw, winTile, robKong, lastTile), gs.rules);
  return isLegalWin(score, gs.rules) ? score : null;
}

function dingqueBlocked(gs: GameState, i: number, tile: Kind): boolean {
  const q = gs.players[i]!.dingque;
  return q !== null && suitOf(tile) === q;
}

function hasDingqueTiles(gs: GameState, i: number): boolean {
  const q = gs.players[i]!.dingque;
  return q !== null && gs.players[i]!.hand.some((t) => suitOf(t) === q);
}

function canWinAtAll(gs: GameState, i: number, selfDraw: boolean, winTile: Kind): boolean {
  if (hasDingqueTiles(gs, i)) return false;
  return winScoreFor(gs, i, selfDraw, winTile) !== null;
}

interface ClaimOpts { chi: [Kind, Kind][]; peng: boolean; gang: boolean; hu: boolean }

function claimOptions(gs: GameState, i: number, tile: Kind, fromIdx: number): ClaimOpts {
  const p = gs.players[i]!;
  const rules = gs.rules;
  const hu = canWinAtAll(gs, i, false, tile);
  if (dingqueBlocked(gs, i, tile)) return { chi: [], peng: false, gang: false, hu };
  const counts = toCounts(p.hand);
  const n = counts[tile]!;
  const peng = rules.canPeng && n >= 2;
  const gang = rules.canGang && n >= 3;
  const chi: [Kind, Kind][] = [];
  const isLeft = i === (fromIdx + 1) % 4;
  if (rules.canChi && (isLeft || !rules.chiFromLeftOnly) && suitOf(tile) !== "honor") {
    const r = (tile % 9) + 1;
    const base = tile - (r - 1);
    for (const [d1, d2] of [[-2, -1], [-1, 1], [1, 2]] as [number, number][]) {
      const a = r + d1, b = r + d2;
      if (a < 1 || a > 9 || b < 1 || b > 9) continue;
      const ka = base + a - 1, kb = base + b - 1;
      if (counts[ka]! > 0 && counts[kb]! > 0) chi.push([ka, kb]);
    }
  }
  return { chi, peng, gang, hu };
}

function makeMeld(type: Meld["type"], tiles: Kind[], from?: string): Meld {
  return { type, tiles: sortHand(tiles), from };
}

function angangOptions(gs: GameState, i: number): Kind[] {
  if (!gs.rules.canAnGang) return [];
  const counts = toCounts(gs.players[i]!.hand);
  const out: Kind[] = [];
  for (let k = 0; k < NUM_KINDS; k++) if (counts[k]! >= 4) out.push(k);
  return out;
}

function bugangOptions(gs: GameState, i: number): Kind[] {
  if (!gs.rules.canBuGang) return [];
  const p = gs.players[i]!;
  const counts = toCounts(p.hand);
  const out: Kind[] = [];
  for (const m of p.melds) {
    if (m.type === "peng" && counts[m.tiles[0]!]! >= 1) out.push(m.tiles[0]!);
  }
  return out;
}

function canRiichiNow(gs: GameState, i: number): boolean {
  const p = gs.players[i]!;
  if (!gs.rules.yaku.riichi || p.riichi) return false;
  if (p.melds.length > 0) return false;
  return p.hand.some((_, j) => {
    const rest = p.hand.filter((_, k) => k !== j);
    return shantenOf(rest, gs.wildKind, winRules(gs)) <= 0;
  });
}

export function payFor(gs: GameState, win: HandWin): Payment[] {
  const rules = gs.rules;
  const wIdx = gs.players.findIndex((p) => p.id === win.playerId);
  const isDealer = wIdx === gs.dealerIndex;
  const mult = rules.dealerBonus && isDealer ? 2 : 1;
  const base = win.points * mult;
  const out: Payment[] = [];
  const each = rules.zimoPays === "each-full" ? base : Math.ceil(base / 2);

  // 包三道承包：三家份额全由包家出，点炮者免付
  if (win.baoId) {
    let total = 0;
    for (const p of gs.players) {
      if (p.id !== win.playerId && !p.won) total += each;
    }
    out.push({ from: win.baoId, to: win.playerId, amount: total });
    return out;
  }
  if (win.fromId) {
    out.push({ from: win.fromId, to: win.playerId, amount: base });
  } else {
    for (const p of gs.players) {
      if (p.id !== win.playerId && !p.won) out.push({ from: p.id, to: win.playerId, amount: each });
    }
  }
  return out;
}

/**
 * 报牌：扫描副露者所有「达标且未报」的来源，逐个要声明。
 * 须报牌关（自动模式）⇒ 直接立包不弹窗；拒绝只影响本次，下次鸣牌会再提醒。
 */
export function* maybeDeclareBao(gs: GameState, callerId: string): Generator<Prompt, void, Action> {
  if (!gs.rules.baoSanDao) return;
  const declared = baoOwnersOf(gs, callerId);
  const srcs = baoQualifiedSources(gs, callerId).filter((s) => !declared.includes(s));
  for (const sourceId of srcs) {
    if (!gs.rules.baoRequireDeclare) {
      declareBao(gs, callerId, sourceId, true);
      continue;
    }
    for (;;) {
      const a = yield {
        kind: "baoDeclare", playerId: callerId, sourceId,
        count: baoCountFrom(gs, callerId, sourceId),
      };
      if (a.type !== "bao-declare") continue;
      declareBao(gs, callerId, sourceId, a.accept);
      break;
    }
  }
}

function baoSuffix(gs: GameState, baoId: string | null): string {
  if (!baoId) return "";
  const owner = gs.players.find((p) => p.id === baoId);
  return ` bao ${owner ? owner.name : baoId}`;
}

function applyPayments(gs: GameState, payments: Payment[]): void {
  for (const pay of payments) {
    const from = gs.players.find((p) => p.id === pay.from)!;
    const to = gs.players.find((p) => p.id === pay.to)!;
    from.score -= pay.amount;
    to.score += pay.amount;
  }
}

function finishHand(gs: GameState): HandResult {
  const payments: Payment[] = [];
  for (const w of gs.winners) payments.push(...payFor(gs, w));
  applyPayments(gs, payments);
  return { wins: gs.winners, draw: gs.winners.length === 0, tenpai: [], payments };
}

function finishDraw(gs: GameState): HandResult {
  const rules = gs.rules;
  const payments: Payment[] = [];
  const tenpai: string[] = [];
  for (let i = 0; i < 4; i++) {
    const p = gs.players[i]!;
    if (p.won) continue;
    if (shantenOf(p.hand, gs.wildKind, winRules(gs)) <= 0) tenpai.push(p.id);
  }
  if (rules.tenpaiPao && tenpai.length > 0 && tenpai.length < 4) {
    for (let i = 0; i < 4; i++) {
      const p = gs.players[i]!;
      if (p.won || tenpai.includes(p.id)) continue;
      for (const tId of tenpai) payments.push({ from: p.id, to: tId, amount: rules.basePoints * 2 });
    }
    applyPayments(gs, payments);
  }
  return { wins: [], draw: true, tenpai, payments };
}

function drawTile(gs: GameState, i: number): { drawn: Kind; flowers: Kind[] } | "exhausted" {
  const p = gs.players[i]!;
  const flowers: Kind[] = [];
  while (true) {
    if (gs.wall.length === 0) return "exhausted";
    const t = gs.wall.pop()!;
    if (isFlower(t)) {
      p.flowers.push(t);
      flowers.push(t);
      logLine(gs, `${p.name} flower`);
      continue;
    }
    p.hand.push(t);
    gs.drawCount++;
    return { drawn: t, flowers };
  }
}

/**
 * Run one hand to completion. Mutates `gs`. All randomness comes from `random`
 * (callers pass seededRandom(seed) for record/replay).
 */
export function* runHand(gs: GameState, random: () => number): Generator<Prompt, HandResult, Action> {
  const rules = gs.rules;
  resetHand(gs);
  gs.handNumber++;
  gs.wall = shuffle(newDeck(rules.flowers), random);

  if (rules.wildMode === "roll") {
    gs.wildKind = Math.floor(random() * NUM_KINDS);
  } else if (rules.wildMode === "fixed") {
    gs.wildKind = rules.wildKind;
  } else {
    gs.wildKind = null;
  }
  gs.doraKind = rules.yaku.dora ? Math.floor(random() * NUM_KINDS) : null;

  for (let i = 0; i < 4; i++) {
    for (let n = 0; n < 13; n++) {
      if (drawTile(gs, i) === "exhausted") return finishDraw(gs);
    }
  }

  if (rules.dingque) {
    for (let i = 0; i < 4; i++) {
      const p = gs.players[i]!;
      const a = yield { kind: "dingque", playerId: p.id, hand: sortHand(p.hand) };
      if (a.type === "dingque") {
        p.dingque = a.suit;
        logLine(gs, `${p.name} void=${a.suit}`);
      }
    }
  }

  let current = gs.dealerIndex;
  let mustDiscardNext = false;

  for (let guard = 0; guard < 2000; guard++) {
    if (rules.xueZhan && activeCount(gs) <= 1) return finishHand(gs);

    const p = gs.players[current]!;
    if (p.won) {
      current = nextActive(gs, current);
      mustDiscardNext = false;
      continue;
    }

    let drawnTile: Kind | null = null;
    let drewFlowers: Kind[] = [];
    if (!mustDiscardNext) {
      p.ippatsu = false;
      const r = drawTile(gs, current);
      if (r === "exhausted") return finishDraw(gs);
      drawnTile = r.drawn;
      drewFlowers = r.flowers;
    }

    const lastTile = gs.wall.length === 0;
    const canWin = drawnTile !== null && canWinAtAll(gs, current, true, drawnTile);
    const aG = angangOptions(gs, current);
    const bG = bugangOptions(gs, current);
    const canRiichi = !mustDiscardNext && canRiichiNow(gs, current);

    // ----- prompt loop: reject illegal actions by re-prompting (no re-draw) -----
    let action: Action;
    for (;;) {
      action = yield {
        kind: "turn",
        playerId: p.id,
        drawn: drawnTile,
        drewFlowers,
        hand: sortHand(p.hand),
        canWin,
        canRiichi,
        anGang: aG,
        buGang: bG,
        mustDiscard: mustDiscardNext,
      };
      if (action.type === "zimo" && !canWin) continue;
      if (action.type === "angang" && !aG.includes(action.tile)) continue;
      if (action.type === "bugang" && !bG.includes(action.tile)) continue;
      if (action.type === "discard") {
        if (!p.hand.includes(action.tile)) continue;
        if (p.riichi && drawnTile !== null && action.tile !== drawnTile) continue; // 摸切强制
        if (hasDingqueTiles(gs, current) && !dingqueBlocked(gs, current, action.tile)) continue; // 先打缺门
        if (action.riichi && !canRiichi) continue;
      }
      if (!["zimo", "angang", "bugang", "discard"].includes(action.type)) continue;
      break;
    }
    mustDiscardNext = false;

    // ---------- 自摸 ----------
    if (action.type === "zimo") {
      const score = winScoreFor(gs, current, true, drawnTile!, false, lastTile);
      if (score) {
        const baoId = baoWinDuty(gs, p.id, null);
        gs.winners.push({
          playerId: p.id, fromId: null, tile: drawnTile!,
          fan: score.fan, points: score.points, hits: score.hits, baoId,
        });
        logLine(gs, `${p.name} tsumo ${score.fan}fan${baoSuffix(gs, baoId)}`);
        if (!rules.xueZhan) return finishHand(gs);
        p.won = true;
        gs.afterKong = false;
        if (activeCount(gs) <= 1) return finishHand(gs);
        current = nextActive(gs, current);
      }
      continue;
    }

    // ---------- 暗杠 ----------
    if (action.type === "angang") {
      const k = action.tile;
      p.hand = removeN(p.hand, k, 4);
      p.melds.push(makeMeld("angang", [k, k, k, k]));
      p.ippatsu = false;
      gs.callCount++;
      gs.afterKong = true;
      logLine(gs, `${p.name} an-gang`);
      mustDiscardNext = false; // 摸补牌
      continue;
    }

    // ---------- 补杠（可抢杠） ----------
    if (action.type === "bugang") {
      const k = action.tile;
      const meld = p.melds.find((m) => m.type === "peng" && m.tiles[0] === k);
      let robbed = false;
      for (let s = 1; s <= 3; s++) {
        const oi = (current + s) % 4;
        const op = gs.players[oi]!;
        if (op.won) continue;
        if (!canWinAtAll(gs, oi, false, k)) continue;
        const a = yield {
          kind: "claim", playerId: op.id, tile: k, fromId: p.id,
          fromCount: baoCountFrom(gs, op.id, p.id),
          chi: [], peng: false, gang: false, hu: true,
        };
        if (a.type === "pass") logLine(gs, `${op.name} pass`);
        if (a.type !== "hu") continue;
        const score = winScoreFor(gs, oi, false, k, true, false);
        if (!score) continue;
        const baoId = baoWinDuty(gs, op.id, p.id);
        gs.winners.push({
          playerId: op.id, fromId: p.id, tile: k,
          fan: score.fan, points: score.points, hits: score.hits, baoId,
        });
        logLine(gs, `${op.name} rob-kong ${score.fan}fan${baoSuffix(gs, baoId)}`);
        robbed = true;
        op.won = true;
      }
      if (robbed) {
        gs.afterKong = false;
        if (!rules.xueZhan || activeCount(gs) <= 1) return finishHand(gs);
        current = nextActive(gs, current);
        continue;
      }
      if (meld) {
        p.hand = removeN(p.hand, k, 1);
        meld.type = "gang";
        meld.tiles = [k, k, k, k];
        p.ippatsu = false;
        gs.callCount++;
        gs.afterKong = true;
        logLine(gs, `${p.name} bu-gang`);
        mustDiscardNext = false;
      }
      continue;
    }

    // ---------- 打牌 ----------
    if (action.type === "discard") {
      let tile = action.tile;
      if (p.riichi && drawnTile !== null) tile = drawnTile;
      const idx = p.hand.indexOf(tile);
      if (idx < 0) continue;
      if (action.riichi && canRiichi) {
        const rest = p.hand.filter((_, j) => j !== idx);
        if (shantenOf(rest, gs.wildKind, winRules(gs)) <= 0) {
          p.riichi = true;
          p.ippatsu = true;
          logLine(gs, `${p.name} riichi`);
        }
      }
      p.hand.splice(idx, 1);
      p.discards.push(tile);
      gs.lastDiscard = { playerId: p.id, tile };
      gs.afterKong = false;
      logLine(gs, `${p.name} discard`);

      // ----- 鸣牌仲裁：逐家收响应，再按 胡 > 杠/碰 > 吃 定案 -----
      interface ClaimResp { idx: number; action: Action; opts: ClaimOpts }
      const responses: ClaimResp[] = [];
      for (let s = 1; s <= 3; s++) {
        const oi = (current + s) % 4;
        const op = gs.players[oi]!;
        if (op.won) continue;
        const opts = claimOptions(gs, oi, tile, current);
        if (!opts.hu && !opts.peng && !opts.gang && opts.chi.length === 0) continue;
        const a = yield {
          kind: "claim", playerId: op.id, tile, fromId: p.id,
          fromCount: baoCountFrom(gs, op.id, p.id),
          chi: opts.chi, peng: opts.peng, gang: opts.gang, hu: opts.hu,
        };
        if (a.type === "hu" && !opts.hu) continue;
        if (a.type === "peng" && !opts.peng) continue;
        if (a.type === "gang" && !opts.gang) continue;
        if (a.type === "chi" && !opts.chi.some((c) => c[0] === a.pair?.[0] && c[1] === a.pair?.[1])) continue;
        if (!["hu", "peng", "gang", "chi", "pass"].includes(a.type)) continue;
        if (a.type === "pass") logLine(gs, `${op.name} pass`);
        responses.push({ idx: oi, action: a, opts });
      }

      const huList = responses.filter((r) => r.action.type === "hu");
      if (huList.length > 0) {
        const winners = rules.yiPaoDuoXiang ? huList : [huList[0]!];
        for (const w of winners) {
          const score = winScoreFor(gs, w.idx, false, tile, false, lastTile);
          if (!score) continue;
          const winnerId = gs.players[w.idx]!.id;
          const baoId = baoWinDuty(gs, winnerId, p.id);
          gs.winners.push({
            playerId: winnerId, fromId: p.id, tile,
            fan: score.fan, points: score.points, hits: score.hits, baoId,
          });
          logLine(gs, `${gs.players[w.idx]!.name} ron ${score.fan}fan${baoSuffix(gs, baoId)}`);
          gs.players[w.idx]!.won = true;
        }
        if (!rules.xueZhan || activeCount(gs) <= 1) return finishHand(gs);
        gs.callCount++;
        current = nextActive(gs, current);
        continue;
      }

      const gangClaim = responses.find((r) => r.action.type === "gang");
      const pengClaim = responses.find((r) => r.action.type === "peng");
      const chiClaim = responses.find((r) => r.action.type === "chi");

      if (gangClaim) {
        const op = gs.players[gangClaim.idx]!;
        op.hand = removeN(op.hand, tile, 3);
        op.melds.push(makeMeld("gang", [tile, tile, tile, tile], p.id));
        op.ippatsu = false;
        gs.callCount++;
        gs.afterKong = true;
        logLine(gs, `${op.name} gang ← ${p.name}`);
        yield* maybeDeclareBao(gs, op.id);
        current = gangClaim.idx;
        continue;
      }
      if (pengClaim) {
        const op = gs.players[pengClaim.idx]!;
        op.hand = removeN(op.hand, tile, 2);
        op.melds.push(makeMeld("peng", [tile, tile, tile], p.id));
        op.ippatsu = false;
        gs.callCount++;
        logLine(gs, `${op.name} peng ← ${p.name}`);
        yield* maybeDeclareBao(gs, op.id);
        current = pengClaim.idx;
        mustDiscardNext = true;
        continue;
      }
      if (chiClaim && chiClaim.action.type === "chi") {
        const op = gs.players[chiClaim.idx]!;
        const pair = (chiClaim.action as Extract<Action, { type: "chi" }>).pair;
        op.hand = removeN(op.hand, pair[0], 1);
        op.hand = removeN(op.hand, pair[1], 1);
        op.melds.push(makeMeld("chi", [tile, pair[0], pair[1]], p.id));
        op.ippatsu = false;
        gs.callCount++;
        logLine(gs, `${op.name} chi ← ${p.name}`);
        yield* maybeDeclareBao(gs, op.id);
        current = chiClaim.idx;
        mustDiscardNext = true;
        continue;
      }

      current = nextActive(gs, current);
      continue;
    }
  }
  return finishDraw(gs);
}
