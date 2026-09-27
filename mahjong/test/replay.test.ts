// record/replay determinism: seed + action tape rebuilds the identical hand state.

import { createGame, GameState, PlayerSpec, seatWindOf } from "../src/engine/gamestate";
import { runHand, Action, Prompt } from "../src/engine/hand";
import { makeBot } from "../src/engine/bots";
import { presetById } from "../src/engine/rules";
import { seededRandom } from "../src/domain/tiles";

function table(): { gs: GameState; specs: PlayerSpec[] } {
  const bot = makeBot();
  const specs: PlayerSpec[] = [
    { id: "you", name: "You" },
    { id: "b", name: "Bob", bot },
    { id: "c", name: "Carol", bot },
    { id: "d", name: "Dave", bot },
  ];
  return { gs: createGame(specs, presetById("casual")), specs };
}

function viewOf(gs: GameState, prompt: Prompt) {
  const i = gs.players.findIndex((p) => p.id === prompt.playerId)!;
  return {
    prompt,
    rules: gs.rules,
    wildKind: gs.wildKind,
    doraKind: gs.doraKind,
    hand: gs.players[i]!.hand.slice(),
    seatWind: seatWindOf(gs, i),
    roundWind: gs.roundWind,
    openSets: gs.players[i]!.melds.length,
    dingque: gs.players[i]!.dingque,
  };
}

function stateOf(gs: GameState) {
  return JSON.stringify({
    hands: gs.players.map((p) => [p.hand, p.melds, p.discards, p.flowers, p.dingque, p.won]),
    wall: gs.wall,
    wild: gs.wildKind,
    dora: gs.doraKind,
    winners: gs.winners.map((w) => [w.playerId, w.fromId, w.tile, w.fan]),
    scores: gs.players.map((p) => p.score),
  });
}

/** play a full hand with bots for everyone; returns tape + final state */
function playThrough(seed: number) {
  const { gs } = table();
  const tape: Action[] = [];
  const gen = runHand(gs, seededRandom(seed));
  let step = gen.next();
  const bot = makeBot();
  while (!step.done) {
    const prompt = step.value;
    const action = bot(viewOf(gs, prompt));
    tape.push(action);
    step = gen.next(action);
  }
  return { gs, tape, result: step.value };
}

describe("record/replay", () => {
  test("同 seed + 同 tape ⇒ 完全一致的状态", () => {
    for (const seed of [1, 42, 777, 20260923]) {
      const first = playThrough(seed);
      // replay
      const { gs } = table();
      const gen = runHand(gs, seededRandom(seed));
      let step = gen.next();
      for (const a of first.tape) {
        if (step.done) break;
        step = gen.next(a);
      }
      expect(stateOf(gs)).toBe(stateOf(first.gs));
    }
  });

  test("部分 tape 落在同一暂停点", () => {
    const seed = 123;
    const first = playThrough(seed);
    const n = Math.min(3, first.tape.length);
    // fresh run, feed only n actions, compare prompt identity
    const runPartial = () => {
      const { gs } = table();
      const gen = runHand(gs, seededRandom(seed));
      let step = gen.next();
      for (let i = 0; i < n && !step.done; i++) step = gen.next(first.tape[i]!);
      return { gs, prompt: step.done ? null : step.value };
    };
    const a = runPartial();
    const b = runPartial();
    expect(JSON.stringify(a.prompt)).toBe(JSON.stringify(b.prompt));
    expect(stateOf(a.gs)).toBe(stateOf(b.gs));
  });

  test("不同 seed 不同牌", () => {
    const a = playThrough(1);
    const b = playThrough(2);
    expect(JSON.stringify(a.gs.wall)).not.toBe(JSON.stringify(b.gs.wall));
  });

  test("bot 能完整打完一手不出错", () => {
    const { result } = playThrough(99);
    expect(result.wins.length + (result.draw ? 1 : 0)).toBeGreaterThan(0);
    // 分数守恒
    const { gs } = playThrough(99);
    expect(gs.players.reduce((s, p) => s + p.score, 0)).toBe(0);
  });
});
