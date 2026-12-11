// Interactive driver over the shared engine generator (rules live in ../src — zero duplication).
//
// Mid-hand persistence via record/replay (refresh = exact resume, not restart):
//   - checkpoint (stacks / handNumber / button) saved at each hand boundary
//   - the deal seed + every action fed to the generator are taped
//   - reload → seeded shuffle + tape replay rebuilds the identical hand state

import { useCallback, useRef, useState } from "react";
import {
  createGame, rebuyBusted, GameState, DEFAULT_SETTINGS, GameSettings, Bot,
} from "../../src/engine/gamestate";
import { runHand, ActionPrompt, HandResult } from "../../src/engine/hand";
import { Card, seededRandom } from "../../src/domain/cards";
import { callingStation, rock, randomBot } from "../../examples/bots";

export type Phase = "idle" | "acting" | "done";

export interface UIState {
  phase: Phase;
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
    cards: Card[];
  }[];
  log: string[];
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

function snapshot(gs: GameState, prompt: ActionPrompt | null, result: HandResult | null, phase: Phase): UIState {
  return {
    phase,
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
      cards: p.id === HUMAN || phase === "done" ? p.cards.slice() : [],
    })),
    log: gs.log.slice(-12),
  };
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
  store(b.checkpoint);
  return snapshot(b.gs, null, result, "done");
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
    if (prompt.playerId === HUMAN) {
      store({ ...b.checkpoint, hand: { seed: b.seed, tape: b.tape } });
      return snapshot(b.gs, prompt, null, "acting");
    }
    const bot = b.gs.bots.get(prompt.playerId)!;
    const req = bot(botView(b, prompt));
    b.tape.push(req);
    const step = b.gen!.next(req);
    if (step.done) return finish(b, step.value);
    prompt = step.value;
  }
}

function boot(): Boot {
  const save = loadSave();
  const specs: PlayerSpec[] = save
    ? save.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, chips: p.chips }))
    : TABLE.map((t) => ({ ...t, chips: DEFAULT_SETTINGS.buyIn }));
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
    ui: snapshot(gs, null, null, "idle"),
  };

  if (!save?.hand) {
    store(b.checkpoint);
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
    store(b.checkpoint);
    b.ui = snapshot(gs, null, null, "idle");
  }
  return b;
}

export function useHoldem() {
  const bootRef = useRef<Boot | null>(null);
  if (!bootRef.current) bootRef.current = boot();
  const [ui, setUi] = useState<UIState>(() => bootRef.current!.ui);

  const startHand = useCallback(() => {
    const b = bootRef.current!;
    rebuyBusted(b.gs);
    b.seed = (Math.random() * 0x7fffffff) | 0;
    b.tape = [];
    b.checkpoint = buildCheckpoint(b.gs, b.specs);
    b.gen = runHand(b.gs, seededRandom(b.seed));
    store({ ...b.checkpoint, hand: { seed: b.seed, tape: b.tape } });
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
    bootRef.current = boot();
    setUi(bootRef.current.ui);
  }, []);

  return { ui, startHand, act, newGame };
}
