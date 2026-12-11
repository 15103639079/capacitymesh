// End-to-end: full hands with controlled scenarios.

import { createGame } from "../src/engine/gamestate";
import { playHand } from "../src/engine/hand";
import { seededRandom } from "../src/domain/cards";
import { rock, callingStation } from "../examples/bots";

describe("e2e hands", () => {
  test("everyone folds to button → button wins blinds", () => {
    const gs = createGame(
      [
        { id: "a", name: "A", bot: rock },
        { id: "b", name: "B", bot: rock },
        { id: "c", name: "C", bot: rock },
      ],
      { smallBlind: 5, bigBlind: 10, buyIn: 1000 }
    );
    const result = playHand(gs, seededRandom(1));
    expect(result.foldWinner).not.toBeNull();
    const winner = gs.players.find((p) => p.id === result.foldWinner)!;
    expect(winner.chips).toBeGreaterThan(1000); // won at least blinds
    const total = gs.players.reduce((s, p) => s + p.chips, 0);
    expect(total).toBe(3000);
  });

  test("two calling stations reach showdown and chips move", () => {
    const gs = createGame([
      { id: "a", name: "A", bot: callingStation() },
      { id: "b", name: "B", bot: callingStation() },
      { id: "c", name: "C", bot: callingStation() },
    ]);
    const result = playHand(gs, seededRandom(2));
    expect(result.foldWinner).toBeNull(); // went to showdown
    expect(result.awards.length).toBeGreaterThan(0);
    const total = gs.players.reduce((s, p) => s + p.chips, 0);
    expect(total).toBe(3000);
  });

  test("log describes the hand", () => {
    const gs = createGame([
      { id: "a", name: "A", bot: callingStation() },
      { id: "b", name: "B", bot: rock },
    ]);
    playHand(gs, seededRandom(3));
    expect(gs.log.some((l) => l.includes("hand 1"))).toBe(true);
    expect(gs.log.some((l) => l.includes("blinds"))).toBe(true);
  });
});
