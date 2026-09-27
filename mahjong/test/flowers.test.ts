// 花牌 / 补花：摸到花牌即拿上亮出、再补一张；花牌永不进手牌/牌河/副露。

import { createGame, GameState, PlayerSpec, seatWindOf } from "../src/engine/gamestate";
import { runHand, Prompt } from "../src/engine/hand";
import { makeBot } from "../src/engine/bots";
import { presetById, cloneRules, RuleSet } from "../src/engine/rules";
import { isFlower, seededRandom } from "../src/domain/tiles";

function rulesWithFlowers(on: boolean): RuleSet {
  const r = cloneRules(presetById("casual"));
  r.flowers = on;
  return r;
}

/** 花牌守恒：已拿上亮出的 + 牌墙里未摸的 = 全部花牌数 */
function flowerTotal(gs: GameState): number {
  return (
    gs.players.reduce((n, p) => n + p.flowers.length, 0) +
    gs.wall.filter(isFlower).length
  );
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

function playSeed(seed: number, rules: RuleSet) {
  const bot = makeBot();
  const specs: PlayerSpec[] = [
    { id: "you", name: "You", bot },
    { id: "b", name: "Bob", bot },
    { id: "c", name: "Carol", bot },
    { id: "d", name: "Dave", bot },
  ];
  const gs = createGame(specs, rules);
  const gen = runHand(gs, seededRandom(seed));
  let step = gen.next();
  let drewTotal = 0;
  const prevFlowers = new Map<string, number>();
  while (!step.done) {
    const prompt = step.value;
    expect(flowerTotal(gs)).toBe(rules.flowers ? 8 : 0);
    for (const p of gs.players) {
      expect(p.hand.every((t) => !isFlower(t))).toBe(true);
      expect(p.discards.every((t) => !isFlower(t))).toBe(true);
      expect(p.melds.every((m) => m.tiles.every((t) => !isFlower(t)))).toBe(true);
    }
    if (prompt.kind === "turn") {
      const p = gs.players.find((x) => x.id === prompt.playerId)!;
      const n = prompt.drewFlowers.length;
      // 补花上报：全是花牌，且刚被拿上到自家花牌区末尾
      for (const k of prompt.drewFlowers) expect(isFlower(k)).toBe(true);
      expect(n === 0 ? [] : p.flowers.slice(-n)).toEqual(prompt.drewFlowers);
      // 同一玩家两次行动之间花牌区增量 = 本次补花数（首动含发牌花牌，跳过）
      const prev = prevFlowers.get(p.id);
      if (prev !== undefined) expect(p.flowers.length - prev).toBe(n);
      prevFlowers.set(p.id, p.flowers.length);
      drewTotal += n;
    }
    step = gen.next(bot(viewOf(gs, prompt)));
  }
  return { gs, drewTotal };
}

describe("花牌 / 补花", () => {
  test("摸到花牌拿上亮出并补牌，永不进手牌", () => {
    let total = 0;
    for (const seed of [1, 2, 3, 42, 777, 20260923, 555, 88]) {
      total += playSeed(seed, rulesWithFlowers(true)).drewTotal;
    }
    // 不是空跑：确实发生过补花事件
    expect(total).toBeGreaterThan(0);
  });

  test("关闭花牌 ⇒ 无任何花牌事件", () => {
    for (const seed of [3, 42]) {
      const { gs, drewTotal } = playSeed(seed, rulesWithFlowers(false));
      expect(drewTotal).toBe(0);
      for (const p of gs.players) expect(p.flowers).toEqual([]);
    }
  });
});
