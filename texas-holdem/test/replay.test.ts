// Record/replay determinism: same seed + action tape → identical hand state.
// This is the invariant behind the web UI's mid-hand refresh resume.

import { createGame, DEFAULT_SETTINGS, GameState } from "../src/engine/gamestate";
import { runHand, ActionPrompt, HandResult } from "../src/engine/hand";
import { seededRandom, cardToString } from "../src/domain/cards";
import { callingStation, rock } from "../examples/bots";

function setup(): GameState {
  return createGame([
    { id: "you", name: "You" },
    { id: "b", name: "Bob", bot: callingStation(400) },
    { id: "c", name: "Carol", bot: rock },
  ], DEFAULT_SETTINGS);
}

function botView(gs: GameState, prompt: ActionPrompt) {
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

/** play a full hand with "you" always checking/calling; returns the action tape */
function playThrough(gs: GameState, seed: number): { tape: number[]; result: HandResult; stops: ActionPrompt[] } {
  const gen = runHand(gs, seededRandom(seed));
  const tape: number[] = [];
  const stops: ActionPrompt[] = [];
  let step = gen.next();
  while (!step.done) {
    const prompt = step.value;
    stops.push(prompt);
    const req = prompt.playerId === "you"
      ? prompt.toCall
      : gs.bots.get(prompt.playerId)!(botView(gs, prompt));
    tape.push(req);
    step = gen.next(req);
  }
  return { tape, result: step.value, stops };
}

function stateOf(gs: GameState) {
  return {
    board: gs.board.map(cardToString),
    pot: gs.pot,
    handNumber: gs.handNumber,
    players: gs.players.map((p) => ({
      id: p.id, chips: p.chips, bet: p.bet,
      cards: p.cards.map(cardToString).sort(),
      folded: p.folded, allIn: p.allIn,
    })),
  };
}

describe("record/replay determinism (mid-hand resume)", () => {
  test("seed + full tape reproduces the identical hand", () => {
    const seed = 12345;
    const gs1 = setup();
    const { tape, result } = playThrough(gs1, seed);

    const gs2 = setup();
    const gen2 = runHand(gs2, seededRandom(seed));
    let step = gen2.next();
    for (const req of tape) {
      expect(step.done).toBe(false);
      step = gen2.next(req);
    }
    expect(step.done).toBe(true);
    expect(step.value).toEqual(result);
    expect(stateOf(gs2)).toEqual(stateOf(gs1));
  });

  test("partial tape replay lands on the same prompt (mid-hand resume)", () => {
    const seed = 777;
    const gs1 = setup();
    const gen1 = runHand(gs1, seededRandom(seed));
    const tape: number[] = [];

    // play only the first 2 actions, then "reload"
    let step = gen1.next();
    for (let i = 0; i < 2 && !step.done; i++) {
      const prompt = step.value;
      const req = prompt.playerId === "you"
        ? prompt.toCall
        : gs1.bots.get(prompt.playerId)!(botView(gs1, prompt));
      tape.push(req);
      step = gen1.next(req);
    }
    const paused = step.value as ActionPrompt;

    const gs2 = setup();
    const gen2 = runHand(gs2, seededRandom(seed));
    let s2 = gen2.next();
    for (const req of tape) s2 = gen2.next(req);

    expect(s2.done).toBe(false);
    const resumed = s2.value as ActionPrompt;
    expect(resumed.playerId).toBe(paused.playerId);
    expect(resumed.toCall).toBe(paused.toCall);
    expect(resumed.minRaise).toBe(paused.minRaise);
    expect(resumed.pot).toBe(paused.pot);
    expect(resumed.holeCards.map(cardToString)).toEqual(paused.holeCards.map(cardToString));
    expect(resumed.board.map(cardToString)).toEqual(paused.board.map(cardToString));
    expect(stateOf(gs2)).toEqual(stateOf(gs1));
  });

  test("different seeds give different deals (seed actually matters)", () => {
    const gs1 = setup();
    const gs2 = setup();
    const a = playThrough(gs1, 1).stops[0]!.holeCards.map(cardToString).join();
    const b = playThrough(gs2, 2).stops[0]!.holeCards.map(cardToString).join();
    expect(a).not.toBe(b);
  });
});
