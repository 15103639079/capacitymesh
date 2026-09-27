// 对局状态 — 4 players, one running score table, one hand at a time.

import { Kind, VoidSuit, NUM_KINDS, toCounts, sortHand } from "../domain/tiles";
import { RuleSet, cloneRules } from "./rules";
import type { Action, Prompt } from "./hand";
import type { YakuHit } from "./yaku";

export type MeldType = "chi" | "peng" | "gang" | "angang";

export interface Meld {
  type: MeldType;
  tiles: Kind[];
  from?: string; // 出牌人 id（明杠/碰/吃）
}

export type Bot = (view: BotView) => Action;

export interface BotView {
  prompt: Prompt;
  rules: RuleSet;
  wildKind: Kind | null;
  doraKind: Kind | null;
  hand: Kind[];          // concealed (incl. drawn if any)
  seatWind: Kind;
  roundWind: Kind;
  openSets: number;      // 副露组数
  dingque: VoidSuit | null;
}

export interface PlayerState {
  id: string;
  name: string;
  hand: Kind[];
  melds: Meld[];
  discards: Kind[];
  flowers: Kind[];
  dingque: VoidSuit | null;
  score: number;
  bot?: Bot;
  won: boolean;      // 血战：本局已胡退场
  riichi: boolean;
  ippatsu: boolean;
}

export interface HandWin {
  playerId: string;
  fromId: string | null; // 点炮者；null = 自摸
  tile: Kind;
  fan: number;
  points: number;
  hits: YakuHit[];
  baoId: string | null; // 包牌承包：放牌者包赔三家；null = 不包
}

/** 包牌追踪：owners[副露者] = 已报牌的包家列表。道数不单独存 —— 直接从副露的 from 统计 */
export interface BaoState {
  owners: Record<string, string[]>;
}

export interface Payment {
  from: string;
  to: string;
  amount: number;
}

export interface HandResult {
  wins: HandWin[];
  draw: boolean;
  tenpai: string[];
  payments: Payment[];
}

export interface GameState {
  rules: RuleSet;
  players: PlayerState[]; // 4 seats; turn order 0→1→2→3
  wall: Kind[];
  wildKind: Kind | null;
  doraKind: Kind | null;
  dealerIndex: number;
  handNumber: number;
  roundWind: Kind;
  // per-hand tracking
  winners: HandWin[];
  afterKong: boolean;   // 杠上开花 flag for next win
  drawCount: number;    // 已发牌数（判天/地胡）
  callCount: number;    // 鸣牌次数（判一发/地胡）
  lastDiscard: { playerId: string; tile: Kind } | null;
  bao: BaoState;
  log: string[];
}

export interface PlayerSpec {
  id: string;
  name: string;
  score?: number;
  bot?: Bot;
}

export function createGame(specs: PlayerSpec[], rules: RuleSet): GameState {
  return {
    rules: cloneRules(rules), // 统一迁移出口：老存档缺字段在这里补全
    players: specs.map((s) => ({
      id: s.id,
      name: s.name,
      hand: [],
      melds: [],
      discards: [],
      flowers: [],
      dingque: null,
      score: s.score ?? 0,
      bot: s.bot,
      won: false,
      riichi: false,
      ippatsu: false,
    })),
    wall: [],
    wildKind: null,
    doraKind: null,
    dealerIndex: 0,
    handNumber: 0,
    roundWind: 27, // 东风圈
    winners: [],
    afterKong: false,
    drawCount: 0,
    callCount: 0,
    lastDiscard: null,
    bao: { owners: {} },
    log: [],
  };
}

/** seat wind of player i: dealer is 东(27), then 南西北 */
export function seatWindOf(gs: GameState, i: number): Kind {
  return 27 + ((i - gs.dealerIndex + 4) % 4);
}

export function nextActive(gs: GameState, from: number): number {
  for (let s = 1; s <= 4; s++) {
    const i = (from + s) % 4;
    if (!gs.players[i]!.won) return i;
  }
  return from;
}

export function activeCount(gs: GameState): number {
  return gs.players.filter((p) => !p.won).length;
}

export function logLine(gs: GameState, line: string): void {
  gs.log.push(line);
  if (gs.log.length > 60) gs.log.shift();
}

/** reset per-hand fields (scores and seat stay) */
export function resetHand(gs: GameState): void {
  gs.wall = [];
  gs.winners = [];
  gs.afterKong = false;
  gs.drawCount = 0;
  gs.callCount = 0;
  gs.lastDiscard = null;
  gs.bao = { owners: {} };
  for (const p of gs.players) {
    p.hand = [];
    p.melds = [];
    p.discards = [];
    p.flowers = [];
    p.dingque = null;
    p.won = false;
    p.riichi = false;
    p.ippatsu = false;
  }
}

export function countsOf(p: PlayerState): number[] {
  return toCounts(p.hand);
}

/**
 * 同源副露道数 —— 直接从副露统计，不另存计数器：
 * 吃/碰/明杠都有 `from`，各算一道；暗杠无 `from` 不计；补杠把原碰原地升级成杠，仍是一道。
 */
export function baoCountFrom(gs: GameState, callerId: string, sourceId: string): number {
  const p = gs.players.find((x) => x.id === callerId);
  return p ? p.melds.filter((m) => m.from === sourceId).length : 0;
}

/** 达标（≥ baoMelds 道）的放牌者们 */
export function baoQualifiedSources(gs: GameState, callerId: string): string[] {
  const p = gs.players.find((x) => x.id === callerId);
  if (!p) return [];
  const need = gs.rules.baoMelds ?? 3;
  const srcs = new Set<string>();
  for (const m of p.melds) if (m.from) srcs.add(m.from);
  return [...srcs].filter((s) => baoCountFrom(gs, callerId, s) >= need);
}

/** 已报牌的包家列表 */
export function baoOwnersOf(gs: GameState, callerId: string): string[] {
  return gs.bao.owners[callerId] ?? [];
}

/**
 * 包牌责任来源：已报牌的包家；须报牌关（自动模式）时按副露临场推定 ——
 * 规则中途打开、存档缺申报也照样认。
 */
export function baoLiableSources(gs: GameState, winnerId: string): string[] {
  if (!gs.rules.baoSanDao) return [];
  const declared = baoOwnersOf(gs, winnerId);
  if (declared.length > 0) return declared;
  if (gs.rules.baoRequireDeclare) return [];
  return baoQualifiedSources(gs, winnerId);
}

/** 报牌：达标后声明包家（accept=false ⇒ 包牌不成立） */
export function declareBao(gs: GameState, callerId: string, sourceId: string, accept: boolean): void {
  if (!gs.rules.baoSanDao) return;
  if (baoCountFrom(gs, callerId, sourceId) < (gs.rules.baoMelds ?? 3)) return;
  const callerName = gs.players.find((p) => p.id === callerId)?.name ?? callerId;
  const ownerName = gs.players.find((p) => p.id === sourceId)?.name ?? sourceId;
  if (!accept) {
    logLine(gs, `${callerName} bao-decline`);
    return;
  }
  const list = gs.bao.owners[callerId] ?? (gs.bao.owners[callerId] = []);
  if (!list.includes(sourceId)) list.push(sourceId);
  logLine(gs, `${callerName} bao ← ${ownerName}`);
}

/**
 * 和牌判包：包家承担赔付时返回其 id。
 * 标准包三道只包「包家点炮」；baoCoversZimo 时自摸也包（四道牌），且只有一个包家时才定责。
 */
export function baoWinDuty(gs: GameState, winnerId: string, fromId: string | null): string | null {
  const liable = baoLiableSources(gs, winnerId);
  if (liable.length === 0) return null;
  if (fromId !== null) return liable.includes(fromId) ? fromId : null;
  return gs.rules.baoCoversZimo && liable.length === 1 ? liable[0]! : null;
}

export function sortAll(gs: GameState): void {
  for (const p of gs.players) p.hand = sortHand(p.hand);
}
