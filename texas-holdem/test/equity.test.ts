import { cardFromString, seededRandom } from "../src/domain/cards";
import { estimateEquity } from "../src/domain/equity";

const c = cardFromString;

describe("estimateEquity", () => {
  test("no opponents → 100%", () => {
    const r = estimateEquity([c("As"), c("Ad")], [], 0, 50, seededRandom(1));
    expect(r.equity).toBe(1);
    expect(r.win).toBe(1);
    expect(r.lose).toBe(0);
  });

  test("AA head-up vs random hand ≈ 85%", () => {
    const r = estimateEquity([c("As"), c("Ad")], [], 1, 4000, seededRandom(7));
    expect(r.equity).toBeGreaterThan(0.78);
    expect(r.equity).toBeLessThan(0.92);
    expect(r.win + r.tie + r.lose).toBeCloseTo(1, 5);
  });

  test("board quads plays the board → always split vs 1", () => {
    const board = [c("As"), c("Ah"), c("Ad"), c("Ac"), c("Ks")];
    const r = estimateEquity([c("2c"), c("3c")], board, 1, 500, seededRandom(3));
    expect(r.tie).toBe(1);
    expect(r.equity).toBe(0.5);
  });

  test("royal flush on river → 100% vs 3", () => {
    const board = [c("Qs"), c("Js"), c("2s"), c("7d"), c("9c")];
    const r = estimateEquity([c("As"), c("Ks")], board, 3, 500, seededRandom(5));
    expect(r.win).toBe(1);
    expect(r.equity).toBe(1);
  });

  test("AA equity > 72o equity vs 3 opponents", () => {
    const aa = estimateEquity([c("As"), c("Ad")], [], 3, 3000, seededRandom(11));
    const trash = estimateEquity([c("7h"), c("2c")], [], 3, 3000, seededRandom(11));
    expect(aa.equity).toBeGreaterThan(trash.equity);
  });

  test("dead cards are excluded from rollouts", () => {
    // hero holds the other two aces → board-quad case cannot be beaten by trips
    const board = [c("As"), c("Ah"), c("Ad"), c("2c"), c("3c")];
    const r = estimateEquity([c("Ac"), c("Kc")], board, 1, 500, seededRandom(9));
    // hero has quad aces — unbeatable (board plays AAA + A in hand)
    expect(r.win).toBe(1);
  });

  test("rejects negative opponents", () => {
    expect(() => estimateEquity([c("As"), c("Ad")], [], -1, 10)).toThrow();
  });
});
