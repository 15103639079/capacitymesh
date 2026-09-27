// Chip conservation fuzz: 1000 random hands — total chips must never change.

import { createGame, GameState, rebuyBusted } from "../src/engine/gamestate";
import { playHand } from "../src/engine/hand";
import { seededRandom } from "../src/domain/cards";
import { randomBot, callingStation, rock } from "../examples/bots";

const totalChips = (gs: GameState) => gs.players.reduce((s, p) => s + p.chips, 0);

describe("chip conservation", () => {
  test("1000 random hands: chips conserved, no negative stacks", () => {
    const rnd = seededRandom(0xbeef);
    const gs = createGame([
      { id: "a", name: "Alice", bot: randomBot(rnd) },
      { id: "b", name: "Bob", bot: callingStation() },
      { id: "c", name: "Carol", bot: rock },
      { id: "d", name: "Dave", bot: randomBot(rnd) },
      { id: "e", name: "Eve", bot: callingStation(500) },
      { id: "f", name: "Frank", bot: randomBot(rnd) },
    ]);

    const startTotal = totalChips(gs);
    let rebuys = 0;
    for (let i = 0; i < 1000; i++) {
      rebuys += rebuyBusted(gs);
      const before = totalChips(gs);
      playHand(gs, rnd);
      const after = totalChips(gs);
      if (after !== before) {
        throw new Error(
          `chips changed on hand ${gs.handNumber}: ${before} → ${after}\n${gs.log.slice(-20).join("\n")}`
        );
      }
      for (const p of gs.players) {
        if (p.chips < 0) throw new Error(`negative stack ${p.name}: ${p.chips}`);
      }
    }
    expect(totalChips(gs)).toBe(startTotal + rebuys);
  });

  test("1000 heads-up random hands: chips conserved", () => {
    const rnd = seededRandom(0xcafe);
    const gs = createGame([
      { id: "a", name: "A", bot: randomBot(rnd) },
      { id: "b", name: "B", bot: randomBot(rnd) },
    ]);
    const startTotal = totalChips(gs);
    let rebuys = 0;
    for (let i = 0; i < 1000; i++) {
      rebuys += rebuyBusted(gs);
      const before = totalChips(gs);
      playHand(gs, rnd);
      expect(totalChips(gs)).toBe(before);
    }
    expect(totalChips(gs)).toBe(startTotal + rebuys);
  });

  test("all-in heavy 4-way: chips conserved", () => {
    const rnd = seededRandom(0xdead);
    const alwaysAllIn = () => 1_000_000; // request huge → clamps to all-in
    const gs = createGame([
      { id: "a", name: "A", bot: alwaysAllIn },
      { id: "b", name: "B", bot: alwaysAllIn },
      { id: "c", name: "C", bot: alwaysAllIn },
      { id: "d", name: "D", bot: alwaysAllIn },
    ]);
    let rebuys = 0;
    for (let i = 0; i < 200; i++) {
      rebuys += rebuyBusted(gs);
      const before = totalChips(gs);
      playHand(gs, rnd);
      expect(totalChips(gs)).toBe(before);
    }
  });
});
