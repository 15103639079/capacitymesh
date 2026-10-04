// Interactive driver over the shared engine generator (rules live in ../../src).
// Mid-hand persistence via record/replay (refresh = exact resume):
//   checkpoint (scores / handNumber / dealer / rules) at hand boundaries,
//   deal seed + every action taped → reload replays to the identical state.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createGame, GameState, seatWindOf, BotView, HandResult,
  baoCountFrom, baoLiableSources,
} from "../../src/engine/gamestate";
import { runHand, Action, Prompt } from "../../src/engine/hand";
import { makeBot } from "../../src/engine/bots";
import {
  Kind, VoidSuit, seededRandom, sortHand,
} from "../../src/domain/tiles";
import { RuleSet, presetById, cloneRules } from "../../src/engine/rules";

export const HUMAN = "you";

export type Phase = "idle" | "dingque" | "acting" | "claim" | "done";

export interface SeatView {
  id: string;
  name: string;
  score: number;
  melds: { type: string; tiles: Kind[]; from?: string; fromName?: string }[];
  discards: Kind[];
  flowers: Kind[];
  dingque: VoidSuit | null;
  won: boolean;
  riichi: boolean;
  isDealer: boolean;
  baoRisk: boolean;   // 包牌：已是「包家」（他点炮/自摸要包赔三家）
  baoWarn: boolean;   // 包牌：已喂出 baoMelds-1 道给同一人，下一副露触发包牌
  baoOwnerName: string | null; // 包牌：本家已成立的包家名（显示「包←Wang」）
  isYou: boolean;
  cards: Kind[];      // concealed hand (bots hidden unless done)
  cardCount: number;
}

export interface UIState {
  phase: Phase;
  myId: string;
  prompt: Prompt | null;
  result: HandResult | null;
  handNumber: number;
  wallLeft: number;
  wildKind: Kind | null;
  doraKind: Kind | null;
  seats: SeatView[];
  log: string[];
  logOffset: number;
  rules: RuleSet;
  currentId: string | null;
}

interface Save {
  rules: RuleSet;
  scores: Record<string, number>;
  handNumber: number;
  dealerIndex: number;
  hand: { seed: number; tape: Action[] } | null;
}

const SAVE_KEY = "mj-save-v1";
const RULES_KEY = "mj-rules-v1";

const TABLE = [
  { id: HUMAN, name: "You" },
  { id: "b", name: "Lin" },
  { id: "c", name: "Chen" },
  { id: "d", name: "Wang" },
];

export function loadDraftRules(): RuleSet {
  try {
    const raw = localStorage.getItem(RULES_KEY);
    if (raw) return cloneRules(JSON.parse(raw) as RuleSet);
  } catch { /* fall through */ }
  return presetById("casual");
}

export function saveDraftRules(rules: RuleSet): void {
  try { localStorage.setItem(RULES_KEY, JSON.stringify(rules)); } catch { /* ignore */ }
}

function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Save;
    if (!s.rules || !s.scores) return null;
    return s;
  } catch {
    return null;
  }
}

function store(save: Save): void {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

function phaseOf(prompt: Prompt): Phase {
  return prompt.kind === "dingque" ? "dingque" : prompt.kind === "claim" ? "claim" : "acting";
}

/** ?qa=full — worst-case layout load (4 melds + 24 river + hand) for visual stress checks. */
const QA_FULL = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "full";

function qaLoad(seats: SeatView[]): SeatView[] {
  const melds = [
    { type: "chi", tiles: [9, 10, 11] as Kind[] },
    { type: "peng", tiles: [31, 31, 31] as Kind[] },
    { type: "gang", tiles: [0, 0, 0, 0] as Kind[] },
    { type: "chi", tiles: [20, 21, 22] as Kind[] },
  ];
  const discards = Array.from({ length: 24 }, (_, j) => ((j * 7 + 3) % 34) as Kind);
  return seats.map((s, i) => ({
    ...s,
    melds,
    discards,
    flowers: [34, 35, 36] as Kind[],
    dingque: "pin" as const,
    cardCount: 13,
    cards: i === 0 ? [0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 31, 33] as Kind[] : s.cards,
  }));
}

function snapshot(gs: GameState, prompt: Prompt | null, result: HandResult | null, phase: Phase, viewerId: string): UIState {
  const nameOf = (id: string) => {
    const q = gs.players.find((x) => x.id === id);
    return q ? q.name : id;
  };
  // 包牌：包家集合 + 慎警告（喂出 baoMelds-1 道的人，下一副露触发包牌）——从副露 from 现算
  const baoOwners = new Set<string>();
  const baoWarnIds = new Set<string>();
  if (gs.rules.baoSanDao) {
    const threshold = Math.max(1, (gs.rules.baoMelds ?? 3) - 1);
    for (const p of gs.players) {
      for (const src of baoLiableSources(gs, p.id)) baoOwners.add(src);
      const srcs = new Set<string>();
      for (const m of p.melds) if (m.from) srcs.add(m.from);
      for (const src of srcs) {
        if (baoCountFrom(gs, p.id, src) >= threshold) baoWarnIds.add(src);
      }
    }
  }
  const snap: UIState = {
    phase,
    myId: viewerId,
    prompt,
    result,
    handNumber: gs.handNumber,
    wallLeft: gs.wall.length,
    wildKind: gs.wildKind,
    doraKind: gs.doraKind,
    seats: gs.players.map((p, i) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      melds: p.melds.map((m) => ({
        type: m.type, tiles: m.tiles.slice(), from: m.from,
        fromName: m.from ? nameOf(m.from) : undefined,
      })),
      discards: p.discards.slice(),
      flowers: p.flowers.slice(),
      dingque: p.dingque,
      won: p.won,
      riichi: p.riichi,
      isDealer: i === gs.dealerIndex,
      baoRisk: baoOwners.has(p.id),
      baoWarn: baoWarnIds.has(p.id),
      baoOwnerName: (() => {
        const liable = baoLiableSources(gs, p.id);
        return liable.length > 0 ? nameOf(liable[0]!) : null;
      })(),
      isYou: p.id === viewerId,
      cards: p.id === viewerId || phase === "done" ? sortHand(p.hand.slice()) : [],
      cardCount: p.hand.length,
    })),
    log: gs.log.slice(-14),
    logOffset: Math.max(0, gs.log.length - 14),
    rules: gs.rules,
    currentId: prompt?.playerId ?? null,
  };
  return QA_FULL ? { ...snap, seats: qaLoad(snap.seats) } : snap;
}

function buildCheckpoint(gs: GameState): Save {
  return {
    rules: gs.rules,
    scores: Object.fromEntries(gs.players.map((p) => [p.id, p.score])),
    handNumber: gs.handNumber,
    dealerIndex: gs.dealerIndex,
    hand: null,
  };
}

interface Boot {
  gs: GameState;
  checkpoint: Save;
  gen: Generator<Prompt, HandResult, Action> | null;
  seed: number;
  tape: Action[];
  ui: UIState;
  persist: boolean;
}

function botView(gs: GameState, prompt: Prompt): BotView {
  const i = gs.players.findIndex((x) => x.id === prompt.playerId);
  const p = gs.players[i]!;
  return {
    prompt,
    rules: gs.rules,
    wildKind: gs.wildKind,
    doraKind: gs.doraKind,
    hand: prompt.kind === "turn" ? prompt.hand : p.hand,
    seatWind: seatWindOf(gs, i),
    roundWind: gs.roundWind,
    openSets: p.melds.length,
    dingque: p.dingque,
  };
}

function finish(b: Boot, result: HandResult): UIState {
  // rotate dealer unless dealer held the button through a win (common rule)
  const dealerId = b.gs.players[b.gs.dealerIndex]!.id;
  const dealerWon = result.wins.some((w) => w.playerId === dealerId);
  if (!dealerWon) b.gs.dealerIndex = (b.gs.dealerIndex + 1) % 4;
  b.checkpoint = buildCheckpoint(b.gs);
  b.tape = [];
  b.seed = 0;
  b.gen = null;
  if (b.persist) store(b.checkpoint);
  return snapshot(b.gs, null, result, "done", b.ui.myId);
}

/**
 * Advance until the human must act (or the hand ends). `requested` is fed as the
 * human's action (taped); `pending` resumes a prompt yielded before a reload.
 */
function pump(b: Boot, requested?: Action, pending?: Prompt | null): UIState {
  let prompt: Prompt | null = pending ?? null;

  if (!prompt) {
    if (requested) b.tape.push(requested);
    const step = requested === undefined ? b.gen!.next() : b.gen!.next(requested);
    if (step.done) return finish(b, step.value);
    prompt = step.value;
  }

  for (let guard = 0;;) {
    if (!prompt) throw new Error("no prompt");
    if (++guard > 600) throw new Error("loop");
    const cur: Prompt = prompt;
    const player = b.gs.players.find((x) => x.id === cur.playerId)!;
    if (!player.bot) {
      // 真人座位（单人模式 = 只有 HUMAN；好友房 = 多个真人）→ 停下等动作
      if (b.persist) store({ ...b.checkpoint, hand: { seed: b.seed, tape: b.tape } });
      return snapshot(b.gs, cur, null, phaseOf(cur), cur.playerId);
    }
    const bot = player.bot;
    const req = bot(botView(b.gs, cur));
    b.tape.push(req);
    const step = b.gen!.next(req);
    if (step.done) return finish(b, step.value);
    prompt = step.value;
  }
}

/** 房间/单人共用启动器。persist=false 时不动 localStorage（好友房主机用）。 */
function boot(rules: RuleSet, persist = true, specs?: { id: string; name: string; bot: boolean }[]): Boot {
  const save = persist ? loadSave() : null;
  const active = save?.rules ?? rules;
  const table = specs ?? TABLE.map((t) => ({ id: t.id, name: t.name, bot: t.id !== HUMAN }));
  const gs = createGame(
    table.map((t) => ({
      id: t.id, name: t.name,
      score: save?.scores[t.id] ?? 0,
      bot: t.bot ? makeBot() : undefined,
    })),
    active
  );
  gs.handNumber = save?.handNumber ?? 0;
  gs.dealerIndex = save?.dealerIndex ?? 0;

  const b: Boot = {
    gs,
    checkpoint: buildCheckpoint(gs),
    gen: null, seed: 0, tape: [],
    ui: snapshot(gs, null, null, "idle", table[0]?.id ?? HUMAN),
    persist,
  };

  if (!save?.hand) {
    if (persist) store(b.checkpoint);
    return b;
  }

  // mid-hand: rebuild exact state by seeded shuffle + action replay
  b.seed = save.hand.seed;
  b.tape = save.hand.tape.slice();
  try {
    b.gen = runHand(gs, seededRandom(b.seed));
    let step = b.gen.next();
    for (const req of b.tape) {
      if (step.done) break;
      step = b.gen.next(req);
    }
    if (step.done) {
      b.ui = finish(b, step.value);
    } else {
      b.ui = pump(b, undefined, step.value);
    }
  } catch {
    // corrupt save — drop the hand, keep checkpoint scores
    b.gen = null;
    b.tape = [];
    b.checkpoint = buildCheckpoint(gs);
    if (persist) store(b.checkpoint);
    b.ui = snapshot(gs, null, null, "idle", table[0]?.id ?? HUMAN);
  }
  return b;
}

/** 好友房/单人共用的动作面（session 模式由房间门面实现） */
export interface MahjongEngineLike {
  act(a: Action): string | null;
  startHand(): void;
  newGame(rules?: RuleSet): void;
}

export function useMahjong(draftRules: RuleSet, active = true) {
  const bootRef = useRef<Boot | null>(null);
  if (!bootRef.current) bootRef.current = boot(draftRules, active);
  const [ui, setUi] = useState<UIState>(() => bootRef.current!.ui);
  const [auto, setAuto] = useState(false);

  const startHand = useCallback(() => {
    const b = bootRef.current!;
    b.seed = (Math.random() * 0x7fffffff) | 0;
    b.tape = [];
    b.checkpoint = buildCheckpoint(b.gs);
    b.gen = runHand(b.gs, seededRandom(b.seed));
    if (b.persist) store({ ...b.checkpoint, hand: { seed: b.seed, tape: b.tape } });
    setUi(pump(b));
  }, []);

  const act = useCallback((a: Action) => {
    setUi(pump(bootRef.current!, a));
  }, []);

  /** wipe the save and start a fresh table with the draft rules */
  const newGame = useCallback((rules: RuleSet) => {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    bootRef.current = boot(rules, active);
    setUi(bootRef.current.ui);
  }, [active]);

  /** 规则设置实时生效：原地改 gs.rules（同引用，运行中的生成器可见） */
  const applyRules = useCallback((r: RuleSet) => {
    const b = bootRef.current!;
    Object.assign(b.gs.rules, cloneRules(r));
    b.checkpoint = buildCheckpoint(b.gs);
    if (b.persist) store({ ...b.checkpoint, hand: b.gen ? { seed: b.seed, tape: b.tape } : null });
    setUi((prev) => snapshot(b.gs, prev.prompt, prev.result, prev.phase, prev.myId));
  }, []);

  // ---- auto play (bot drives the human seat too, paced for watching/testing) ----
  useEffect(() => {
    if (!auto) return;
    if (ui.phase === "idle") {
      const id = setTimeout(startHand, 450);
      return () => clearTimeout(id);
    }
    if (ui.phase === "done") {
      const id = setTimeout(startHand, 1100);
      return () => clearTimeout(id);
    }
    const prompt = ui.prompt;
    if (prompt && prompt.playerId === HUMAN) {
      const id = setTimeout(() => {
        const b = bootRef.current!;
        const bot = makeBot();
        setUi(pump(b, bot(botView(b.gs, prompt))));
      }, 360);
      return () => clearTimeout(id);
    }
  }, [auto, ui, startHand]);

  return { ui, startHand, act, newGame, applyRules, auto, setAuto };
}

// ---------- 好友房主机端：多人牌桌（真人无 bot、空位 AI，不写 localStorage） ----------
export interface RoomSeatSpec {
  id: string;
  name: string;
  bot: boolean;
}

export class MahjongRoomEngine {
  private b: Boot;
  private specs: RoomSeatSpec[];
  private rules: RuleSet;
  private listeners = new Set<() => void>();

  constructor(specs: RoomSeatSpec[], rules?: RuleSet) {
    this.specs = specs;
    this.rules = rules ?? presetById("casual");
    this.b = boot(this.rules, false, specs);
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  /** 按观看者生成掩码快照（只亮自己的手牌） */
  snapshotFor(playerId: string): UIState {
    return snapshot(this.b.gs, this.b.ui.prompt, this.b.ui.result, this.b.ui.phase, playerId);
  }

  startHand(): void {
    const b = this.b;
    b.seed = (Math.random() * 0x7fffffff) | 0;
    b.tape = [];
    b.checkpoint = buildCheckpoint(b.gs);
    b.gen = runHand(b.gs, seededRandom(b.seed));
    b.ui = pump(b);
    this.emit();
  }

  /** 代执行某位真人的动作；不是他该动就报错 */
  act(fromId: string, a: Action): string | null {
    const b = this.b;
    const prompt = b.ui.prompt;
    if (b.ui.phase === "idle") return "牌局还没开始";
    if (b.ui.phase === "done") return "本局已结束";
    if (!prompt || prompt.playerId !== fromId) return "还没到你";
    b.ui = pump(b, a);
    this.emit();
    return null;
  }

  newGame(rules?: RuleSet): void {
    if (rules) this.rules = rules;
    this.b = boot(this.rules, false, this.specs);
    this.emit();
  }
}
