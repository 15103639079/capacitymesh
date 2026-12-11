// Interactive driver over the shared engine generator (rules live in ../src — zero duplication).
//
// Mid-hand persistence via record/replay (refresh = exact resume, not restart):
//   - checkpoint (stacks / handNumber / button) saved at each hand boundary
//   - the deal seed + every action fed to the generator are taped
//   - reload → seeded shuffle + tape replay rebuilds the identical hand state

import { useCallback, useRef, useState } from "react";
import {
  createGame, rebuyBusted, GameState, DEFAULT_SETTINGS, GameSettings, Bot,
} from "../../../../texas-holdem/src/engine/gamestate";
import { runHand, ActionPrompt, HandResult } from "../../../../texas-holdem/src/engine/hand";
import { Card, seededRandom } from "../../../../texas-holdem/src/domain/cards";
import { callingStation, rock, randomBot } from "../../../../texas-holdem/examples/bots";

export type Phase = "idle" | "acting" | "done";

export interface UIState {
  phase: Phase;
  myId: string;
  prompt: ActionPrompt | null;
  result: HandResult | null;
  handNumber: number;
  pot: number;
  board: Card[];
  street: string;
  buttonIndex: number;
  players: {
    id: string;
    name: string;
    chips: number;
    bet: number;
    folded: boolean;
    allIn: boolean;
    isDealer: boolean;
    isSB: boolean;
    isBB: boolean;
    isHero: boolean;
    cards: Card[];
  }[];
  log: string[];
  logOffset: number;
  /** 本手净筹码输赢（收局时 chips 差），用于 ACU 结算；收局前为 null */
  handNets: Record<string, number> | null;
}

export const HUMAN = "you";

type BotSpec = { kind: "rock" | "station" | "random"; cap?: number };
interface PlayerSpec { id: string; name: string; bot?: BotSpec; chips: number }

interface Save {
  handNumber: number;
  buttonIndex: number;
  settings: GameSettings;
  players: PlayerSpec[];
  hand: { seed: number; tape: number[] } | null;
}

const SAVE_KEY = "th-save-v2";

const TABLE: { id: string; name: string; bot?: BotSpec }[] = [
  { id: HUMAN, name: "You" },
  { id: "b", name: "Bob", bot: { kind: "station", cap: 400 } },
  { id: "c", name: "Carol", bot: { kind: "rock" } },
  { id: "d", name: "Dave", bot: { kind: "random" } },
  { id: "e", name: "Eve", bot: { kind: "station", cap: 200 } },
  { id: "f", name: "Frank", bot: { kind: "random" } },
];

function botFn(spec: BotSpec): Bot {
  if (spec.kind === "rock") return rock;
  if (spec.kind === "station") return callingStation(spec.cap ?? 1000);
  return randomBot();
}

function snapshot(
  gs: GameState,
  prompt: ActionPrompt | null,
  result: HandResult | null,
  phase: Phase,
  viewerId: string,
  handNets: Record<string, number> | null = null
): UIState {
  return {
    phase,
    myId: viewerId,
    prompt,
    result,
    handNumber: gs.handNumber,
    pot: gs.pot,
    board: gs.board.slice(),
    street: gs.street,
    buttonIndex: gs.buttonIndex,
    players: gs.players.map((p) => ({
      id: p.id,
      name: p.name,
      chips: p.chips,
      bet: p.bet,
      folded: p.folded,
      allIn: p.allIn,
      isDealer: p.isDealer,
      isSB: p.isSmallBlind,
      isBB: p.isBigBlind,
      isHero: p.id === viewerId,
      cards: p.id === viewerId || phase === "done" ? p.cards.slice() : [],
    })),
    log: gs.log.slice(-12),
    logOffset: Math.max(0, gs.log.length - 12),
    handNets,
  };
}

function chipsMap(ps: { id: string; chips: number }[]): Record<string, number> {
  const m: Record<string, number> = {};
  for (const p of ps) m[p.id] = p.chips;
  return m;
}

function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Save;
    if (!Array.isArray(s.players) || s.players.length < 2) return null;
    return s;
  } catch {
    return null;
  }
}

function store(save: Save): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage unavailable — play without persistence */
  }
}

function buildCheckpoint(gs: GameState, specs: PlayerSpec[]): Save {
  return {
    handNumber: gs.handNumber,
    buttonIndex: gs.buttonIndex,
    settings: gs.settings,
    players: gs.players.map((p) => ({
      id: p.id,
      name: p.name,
      bot: specs.find((x) => x.id === p.id)?.bot,
      chips: p.chips,
    })),
    hand: null,
  };
}

interface Boot {
  gs: GameState;
  specs: PlayerSpec[];
  checkpoint: Save;
  gen: Generator<ActionPrompt, HandResult, number> | null;
  seed: number;
  tape: number[];
  ui: UIState;
  persist: boolean;
  /** 本手开始时各玩家筹码（rebuy 后），收局算净输赢用 */
  chipsAtStart: Record<string, number>;
  /** 收局后的本手净输赢（给 snapshotFor 复用） */
  nets: Record<string, number> | null;
}

function botView(b: Boot, prompt: ActionPrompt) {
  const gs = b.gs;
  return {
    player: {
      id: prompt.playerId, name: prompt.name, chips: prompt.chips,
      cards: prompt.holeCards, bet: 0, roundBet: 0, folded: false,
      allIn: false, sittingOut: false, alreadyActed: false,
      isDealer: false, isSmallBlind: false, isBigBlind: false,
    },
    toCall: prompt.toCall,
    minRaise: prompt.minRaise,
    pot: prompt.pot,
    board: prompt.board,
    street: prompt.street,
    currentBet: prompt.currentBet,
    players: gs.players.map((x) => ({
      name: x.name, chips: x.chips, bet: x.bet, folded: x.folded, allIn: x.allIn,
    })),
  };
}

function finish(b: Boot, result: HandResult): UIState {
  b.checkpoint = buildCheckpoint(b.gs, b.specs);
  b.tape = [];
  b.seed = 0;
  b.gen = null;
  // 本手净输赢 = 收局筹码 − 开手筹码（牌局内筹码守恒 → 天然零和）
  const nets: Record<string, number> = {};
  for (const p of b.gs.players) nets[p.id] = p.chips - (b.chipsAtStart[p.id] ?? p.chips);
  b.nets = nets;
  if (b.persist) store(b.checkpoint);
  return snapshot(b.gs, null, result, "done", b.ui.myId, nets);
}

/**
 * Advance the hand generator until the human must act (or the hand ends).
 * `requested` is fed in as the human's action (also taped); `pending` resumes
 * from a prompt already yielded before a reload (generator mid-suspension).
 */
function pump(b: Boot, requested?: number, pending?: ActionPrompt | null): UIState {
  let prompt: ActionPrompt | null = pending ?? null;

  if (!prompt) {
    if (requested !== undefined) b.tape.push(requested);
    const step = requested === undefined ? b.gen!.next() : b.gen!.next(requested);
    if (step.done) return finish(b, step.value);
    prompt = step.value;
  }

  for (let guard = 0;;) {
    if (++guard > 300) throw new Error("loop");
    const bot = b.gs.bots.get(prompt.playerId);
    if (!bot) {
      // 真人座位（单人 = 只有 HUMAN；好友房 = 多个真人）→ 停下等动作
      if (b.persist) store({ ...b.checkpoint, hand: { seed: b.seed, tape: b.tape } });
      return snapshot(b.gs, prompt, null, "acting", prompt.playerId);
    }
    const req = bot(botView(b, prompt));
    b.tape.push(req);
    const step = b.gen!.next(req);
    if (step.done) return finish(b, step.value);
    prompt = step.value;
  }
}

/** 房间/单人共用启动器。persist=false 时不动 localStorage（好友房主机用）。 */
function boot(persist = true, table?: { id: string; name: string; bot?: BotSpec }[], buyIn = DEFAULT_SETTINGS.buyIn): Boot {
  const save = persist ? loadSave() : null;
  const specs: PlayerSpec[] = save
    ? save.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, chips: p.chips }))
    : (table ?? TABLE).map((t) => ({ ...t, chips: buyIn }));
  const gs = createGame(
    specs.map((s) => ({
      id: s.id, name: s.name, chips: s.chips,
      bot: s.bot ? botFn(s.bot) : undefined,
    })),
    save?.settings ?? DEFAULT_SETTINGS
  );
  if (save) {
    gs.handNumber = save.handNumber ?? 0;
    gs.buttonIndex = save.buttonIndex ?? 0;
  }

  const b: Boot = {
    gs, specs,
    checkpoint: buildCheckpoint(gs, specs),
    gen: null, seed: 0, tape: [],
    ui: snapshot(gs, null, null, "idle", specs[0]?.id ?? HUMAN),
    persist,
    // 中途恢复：save.players 的筹码就是本手开始时的（startHand 存 checkpoint 时点）
    chipsAtStart: save?.hand ? chipsMap(save.players) : chipsMap(gs.players),
    nets: null,
  };

  if (!save?.hand) {
    if (persist) store(b.checkpoint);
    return b;
  }

  // mid-hand: rebuild the exact state by seeded shuffle + action replay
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
    // corrupt save — drop the hand, keep the checkpoint stacks
    b.gen = null;
    b.tape = [];
    b.checkpoint = buildCheckpoint(gs, specs);
    if (persist) store(b.checkpoint);
    b.ui = snapshot(gs, null, null, "idle", specs[0]?.id ?? HUMAN);
  }
  return b;
}

/** 好友房/单人共用的动作面（session 模式由房间门面实现） */
export interface PokerEngineLike {
  act(requested: number): string | null;
  startHand(): void;
  newGame(): void;
}

export function useHoldem(active = true) {
  const bootRef = useRef<Boot | null>(null);
  if (!bootRef.current) bootRef.current = boot(active);
  const [ui, setUi] = useState<UIState>(() => bootRef.current!.ui);

  const startHand = useCallback(() => {
    const b = bootRef.current!;
    rebuyBusted(b.gs);
    b.seed = (Math.random() * 0x7fffffff) | 0;
    b.tape = [];
    b.checkpoint = buildCheckpoint(b.gs, b.specs);
    b.chipsAtStart = chipsMap(b.gs.players);
    b.nets = null;
    b.gen = runHand(b.gs, seededRandom(b.seed));
    if (b.persist) store({ ...b.checkpoint, hand: { seed: b.seed, tape: b.tape } });
    setUi(pump(b));
  }, []);

  const act = useCallback((requested: number) => {
    setUi(pump(bootRef.current!, requested));
  }, []);

  /** wipe the save and start a fresh table */
  const newGame = useCallback(() => {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    bootRef.current = boot(active);
    setUi(bootRef.current.ui);
  }, [active]);

  return { ui, startHand, act, newGame };
}

// ---------- 好友房主机端：多人牌桌（真人无 bot、空位 AI，不写 localStorage） ----------
export interface PokerRoomSeatSpec {
  id: string;
  name: string;
  bot?: BotSpec;
}

export class PokerRoomEngine {
  private b: Boot;
  private table: PokerRoomSeatSpec[];
  private listeners = new Set<() => void>();

  constructor(table: PokerRoomSeatSpec[], buyIn = DEFAULT_SETTINGS.buyIn) {
    this.table = table;
    this.b = boot(false, table, buyIn);
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  /** 按观看者生成掩码快照（只亮自己的底牌） */
  snapshotFor(playerId: string): UIState {
    return snapshot(this.b.gs, this.b.ui.prompt, this.b.ui.result, this.b.ui.phase, playerId, this.b.nets);
  }

  startHand(): void {
    const b = this.b;
    rebuyBusted(b.gs);
    b.seed = (Math.random() * 0x7fffffff) | 0;
    b.tape = [];
    b.checkpoint = buildCheckpoint(b.gs, b.specs);
    b.chipsAtStart = chipsMap(b.gs.players);
    b.nets = null;
    b.gen = runHand(b.gs, seededRandom(b.seed));
    b.ui = pump(b);
    this.emit();
  }

  /** 代执行某位真人的动作；不是他该动就报错 */
  act(fromId: string, requested: number): string | null {
    const b = this.b;
    const prompt = b.ui.prompt;
    if (b.ui.phase === "idle") return "牌局还没开始";
    if (b.ui.phase === "done") return "本局已结束";
    if (!prompt || prompt.playerId !== fromId) return "还没到你";
    b.ui = pump(b, requested);
    this.emit();
    return null;
  }

  newGame(): void {
    this.b = boot(false, this.table);
    this.emit();
  }
}
