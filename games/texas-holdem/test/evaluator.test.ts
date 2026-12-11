// 20 trap cases from blueprint §C — rule sources: Poker-Hand-Evaluator edge comments
import { cardFromString, Card } from "../src/domain/cards";
import { evaluate, compare, CATEGORY, rank5, encodeScore } from "../src/domain/evaluator";
import { scanEvaluate } from "../src/domain/evaluator-scan";

const c = (s: string): Card => cardFromString(s);
const h = (...ss: string[]) => evaluate(ss.map(c));

describe("evaluator: 20 trap cases", () => {
  test("1. wheel straight A2345 = 5-high", () => {
    const r = h("As", "2h", "3d", "4c", "5s", "Kh", "Qd");
    expect(r.category).toBe(CATEGORY.STRAIGHT);
    expect(r.score).toBe(encodeScore(CATEGORY.STRAIGHT, [5]));
  });

  test("2. steel wheel straight flush", () => {
    const r = h("As", "2s", "3s", "4s", "5s", "Kh", "Qd");
    expect(r.category).toBe(CATEGORY.STRAIGHT_FLUSH);
    expect(r.name).toBe("Straight Flush");
    expect(r.score).toBe(encodeScore(CATEGORY.STRAIGHT_FLUSH, [5]));
  });

  test("3. QKA23 is NOT a straight (no wrap)", () => {
    const r = h("Qs", "Ks", "Ah", "2d", "3c", "9s", "8h");
    expect(r.category).toBe(CATEGORY.HIGH_CARD);
  });

  test("4. full house 33322", () => {
    const r = h("3s", "3h", "3d", "2c", "2s", "Ah", "Kd");
    expect(r.category).toBe(CATEGORY.FULL_HOUSE);
    expect(r.score).toBe(encodeScore(CATEGORY.FULL_HOUSE, [3, 2]));
  });

  test("5. quad 3333 + 22 is four of a kind, not full house", () => {
    const r = h("3s", "3h", "3d", "3c", "2s", "2h", "As");
    expect(r.category).toBe(CATEGORY.FOUR_OF_A_KIND);
    expect(r.score).toBe(encodeScore(CATEGORY.FOUR_OF_A_KIND, [3, 14]));
  });

  test("6. two trips AAAKKK+2 → full house AAA+KK", () => {
    const r = h("As", "Ah", "Ad", "Ks", "Kh", "Kd", "2c");
    expect(r.category).toBe(CATEGORY.FULL_HOUSE);
    expect(r.score).toBe(encodeScore(CATEGORY.FULL_HOUSE, [14, 13]));
  });

  test("7. three pairs AAKK99+2 → two pair AAKK kicker 9", () => {
    const r = h("As", "Ah", "Ks", "Kh", "9s", "9h", "2c");
    expect(r.category).toBe(CATEGORY.TWO_PAIR);
    expect(r.score).toBe(encodeScore(CATEGORY.TWO_PAIR, [14, 13, 9]));
  });

  test("8. quads kicker is highest side card", () => {
    const r = h("7s", "7h", "7d", "7c", "2s", "Ah", "Kd");
    expect(r.score).toBe(encodeScore(CATEGORY.FOUR_OF_A_KIND, [7, 14]));
  });

  test("9. flush with 6 suited uses top 5", () => {
    const r = h("As", "Ks", "9s", "5s", "3s", "2s", "Ah");
    expect(r.category).toBe(CATEGORY.FLUSH);
    expect(r.score).toBe(encodeScore(CATEGORY.FLUSH, [14, 13, 9, 5, 3]));
  });

  test("10. 6-straight takes highest 5", () => {
    const r = h("9s", "8h", "7d", "6c", "5s", "4h", "Ad");
    expect(r.category).toBe(CATEGORY.STRAIGHT);
    expect(r.score).toBe(encodeScore(CATEGORY.STRAIGHT, [9]));
  });

  test("11. overlapping straights takes higher", () => {
    const r = h("Jh", "Ts", "9d", "8c", "7h", "6s", "5d");
    expect(r.score).toBe(encodeScore(CATEGORY.STRAIGHT, [11]));
  });

  test("12. board-only two pair plays (0 hole cards used)", () => {
    const r = evaluate(["Ah", "Ad", "Ks", "Kh", "2c", "9s", "3d"].map(c));
    expect(r.category).toBe(CATEGORY.TWO_PAIR);
    expect(r.score).toBe(encodeScore(CATEGORY.TWO_PAIR, [14, 13, 9]));
  });

  test("13. identical board straight → tie", () => {
    const board = ["9h", "8s", "7d", "6c", "5h"].map(c);
    const a = evaluate([...board, c("As"), c("Kd")]);
    const b = evaluate([...board, c("Ah"), c("Kc")]);
    expect(compare(a, b)).toBe(0);
    expect(a.score).toBe(encodeScore(CATEGORY.STRAIGHT, [9]));
  });

  test("14. pair tie broken by first kicker", () => {
    const board = ["As", "Ah", "Ks", "7h", "2c"].map(c);
    const a = evaluate([...board, c("9d"), c("3c")]);
    const b = evaluate([...board, c("8d"), c("3d")]);
    expect(compare(a, b)).toBe(1);
  });

  test("15. second kicker breaks further tie", () => {
    // pair of aces; K1=K shared, K2=9 vs 8 decides
    const board = ["As", "Ah", "2s", "3h", "4c"].map(c);
    const a = evaluate([...board, c("Kd"), c("9c")]);
    const b = evaluate([...board, c("Kh"), c("8d")]);
    expect(compare(a, b)).toBe(1);
  });

  test("15b. third kicker breaks deeper tie", () => {
    // pair of aces; K1=K, K2=Q shared, K3=9 vs 8 decides (board kept below kickers)
    const board = ["As", "Ah", "Qs", "2h", "3c"].map(c);
    const a = evaluate([...board, c("Kd"), c("9c")]);
    const b = evaluate([...board, c("Kh"), c("8d")]);
    expect(compare(a, b)).toBe(1);
  });

  test("16. complete tie on board", () => {
    const board = ["As", "Ah", "Ks", "Kh", "2c"].map(c);
    const a = evaluate([...board, c("9d"), c("3c")]);
    const b = evaluate([...board, c("9h"), c("3d")]);
    expect(compare(a, b)).toBe(0);
  });

  test("17. evaluate works on 5 and 6 cards", () => {
    const r5 = h("As", "Ks", "Qs", "Js", "Ts");
    expect(r5.name).toBe("Royal Flush");
    const r6 = h("As", "Ks", "Qs", "Js", "Ts", "2d");
    expect(r6.name).toBe("Royal Flush");
    expect(r6.score).toBe(r5.score);
  });

  test("18. JQKA2 same suit = flush A-high, not straight flush", () => {
    const r = h("Js", "Qs", "Ks", "As", "2s", "3d", "4h");
    expect(r.category).toBe(CATEGORY.FLUSH);
    expect(r.score).toBe(encodeScore(CATEGORY.FLUSH, [14, 13, 12, 11, 2]));
  });

  test("19. duplicate cards rejected", () => {
    expect(() => h("As", "As", "Ks", "Qs", "Js")).toThrow(/duplicate/i);
  });

  test("20. rank5 and evaluate agree on 5-card input", () => {
    const cards = ["As", "Ah", "Ks", "Kh", "2c"].map(c);
    const r5 = rank5(cards);
    const r = evaluate(cards);
    expect(r.score).toBe(r5.score);
    expect(r.category).toBe(r5.category);
  });
});

describe("evaluator vs scan on hand-picked boards", () => {
  const samples = [
    ["As", "2h", "3d", "4c", "5s", "Kh", "Qd"],
    ["As", "2s", "3s", "4s", "5s", "Kh", "Qd"],
    ["Qs", "Ks", "Ah", "2d", "3c", "9s", "8h"],
    ["3s", "3h", "3d", "2c", "2s", "Ah", "Kd"],
    ["3s", "3h", "3d", "3c", "2s", "2h", "As"],
    ["As", "Ah", "Ad", "Ks", "Kh", "Kd", "2c"],
    ["As", "Ah", "Ks", "Kh", "9s", "9h", "2c"],
    ["7s", "7h", "7d", "7c", "2s", "Ah", "Kd"],
    ["As", "Ks", "9s", "5s", "3s", "2s", "Ah"],
    ["9s", "8h", "7d", "6c", "5s", "4h", "Ad"],
    ["Jh", "Ts", "9d", "8c", "7h", "6s", "5d"],
    ["Ah", "Ad", "Ks", "Kh", "2c", "9s", "3d"],
    ["9h", "8s", "7d", "6c", "5h", "As", "Kd"],
    ["Js", "Qs", "Ks", "As", "2s", "3d", "4h"],
    ["As", "Ks", "Qs", "Js", "Ts", "2d", "3h"],
    ["2s", "2h", "2d", "2c", "3s", "3h", "3d"], // quads full house kickers edge
    ["4s", "4h", "4d", "3s", "3h", "2s", "2h"], // trips + two pairs → FH 44433
  ];
  for (const ss of samples) {
    test(`agree: ${ss.join(" ")}`, () => {
      const cards = ss.map(c);
      const e = evaluate(cards);
      const s = scanEvaluate(cards);
      expect(s.category).toBe(e.category);
      expect(s.score).toBe(e.score);
    });
  }
});

describe("category ordering", () => {
  test("strict ordering high card < ... < royal", () => {
    const ranks = [
      h("As", "Kd", "9c", "7h", "5s", "3d", "2c"),
      h("As", "Ah", "Kd", "9c", "7h", "5s", "3d"),
      h("As", "Ah", "Kd", "Kc", "9h", "5s", "3d"),
      h("As", "Ah", "Ad", "Kc", "9h", "5s", "3d"),
      h("9s", "8d", "7c", "6h", "5s", "3d", "2c"),
      h("As", "Ks", "9s", "5s", "3s", "2d", "2c"),
      h("As", "Ah", "Ad", "Kc", "Kh", "5s", "3d"),
      h("As", "Ah", "Ad", "Ac", "Kh", "5s", "3d"),
      h("As", "Ks", "Qs", "Js", "Ts", "2d", "3c"),
    ];
    for (let i = 0; i < ranks.length - 1; i++) {
      expect(compare(ranks[i]!, ranks[i + 1]!)).toBe(-1);
    }
  });
});
