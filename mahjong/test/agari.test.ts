import { checkWin, isWin } from "../src/domain/agari";
import { Kind, toCounts, NUM_KINDS } from "../src/domain/tiles";

const RULES = { sevenPairs: true, thirteenOrphans: true, quadAsTwoPairs: false };

function hand(kinds: Kind[]) {
  return { counts: toCounts(kinds), wildKind: null, openMelds: [], rules: RULES };
}
function handW(kinds: Kind[], wild: Kind) {
  return { counts: toCounts(kinds), wildKind: wild, openMelds: [], rules: RULES };
}

const m = (r: number) => 8 + r; // 万 r
const p = (r: number) => r - 1; // 筒 r
const s = (r: number) => 17 + r; // 条 r
const E = 27, S = 28, W = 29, N = 30, Z = 31, F = 32, B = 33; // 东南西北中发白

describe("agari — 一般型", () => {
  test("标准胡牌: 123m 456m 789m 11p 234s", () => {
    expect(isWin(hand([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(2), s(3), s(4)]))).toBe(true);
  });
  test("七小对之外的坏牌", () => {
    expect(isWin(hand([m(1), m(3), m(5), m(7), m(9), p(1), p(3), p(5), p(7), p(9), s(1), s(3), s(5), s(7)]))).toBe(false);
  });
  test("碰碰胡: 111m 222m 333m 444m 55p", () => {
    expect(isWin(hand([m(1), m(1), m(1), m(2), m(2), m(2), m(3), m(3), m(3), m(4), m(4), m(4), p(5), p(5)]))).toBe(true);
  });
  test("一炮牌型 22334455667788 可以多种拆法", () => {
    const wc = checkWin(hand([m(2), m(2), m(3), m(3), m(4), m(4), m(5), m(5), m(6), m(6), m(7), m(7), m(8), m(8)]));
    expect(wc.win).toBe(true);
    // 合并路径: 七对伪分解 + 一般型多种拆法都在列表里, 计分取最高
    expect(wc.decompositions.length).toBeGreaterThan(2);
    expect(wc.isSevenPairs).toBe(true);
    expect(wc.decompositions.some((d) => !d.isSevenPairs)).toBe(true);
  });
  test("带副露: 手牌 5 张 + 3 组吃碰", () => {
    const wc = checkWin({
      counts: toCounts([m(5), m(5), s(1), s(2), s(3)]),
      wildKind: null,
      openMelds: [
        { type: "chi", tiles: [m(1), m(2), m(3)] },
        { type: "peng", tiles: [p(7), p(7), p(7)] },
        { type: "chi", tiles: [s(5), s(6), s(7)] },
      ],
      rules: RULES,
    });
    expect(wc.win).toBe(true);
  });
  test("暗杠也算一组", () => {
    const wc = checkWin({
      counts: toCounts([m(5), m(5), s(1), s(2), s(3)]),
      wildKind: null,
      openMelds: [
        { type: "angang", tiles: [m(1), m(1), m(1), m(1)] },
        { type: "peng", tiles: [p(7), p(7), p(7)] },
        { type: "chi", tiles: [s(5), s(6), s(7)] },
      ],
      rules: RULES,
    });
    expect(wc.win).toBe(true);
  });
});

describe("agari — 七对 / 国士", () => {
  test("七对子", () => {
    const wc = checkWin(hand([m(1), m(1), m(3), m(3), p(2), p(2), p(8), p(8), s(4), s(4), s(9), s(9), Z, Z]));
    expect(wc.win && wc.isSevenPairs).toBe(true);
  });
  test("日麻七对不允许四张", () => {
    const wc = checkWin(hand([m(1), m(1), m(1), m(1), p(2), p(2), p(8), p(8), s(4), s(4), s(9), s(9), Z, Z]));
    expect(wc.isSevenPairs).toBe(false);
  });
  test("国标模式四张算两对", () => {
    const wc = checkWin({
      counts: toCounts([m(1), m(1), m(1), m(1), p(2), p(2), p(8), p(8), s(4), s(4), s(9), s(9), Z, Z]),
      wildKind: null, openMelds: [],
      rules: { sevenPairs: true, thirteenOrphans: true, quadAsTwoPairs: true },
    });
    expect(wc.isSevenPairs).toBe(true);
  });
  test("国士无双", () => {
    const wc = checkWin(hand([m(1), m(9), p(1), p(9), s(1), s(9), E, S, W, N, Z, F, B, m(1)]));
    expect(wc.win && wc.isThirteenOrphans).toBe(true);
  });
  test("国士缺牌不胡", () => {
    expect(isWin(hand([m(1), m(9), p(1), p(9), s(1), s(9), E, S, W, N, Z, F, B, m(2)]))).toBe(false);
  });
});

describe("agari — 财神/癞子", () => {
  test("一张财神补对子", () => {
    // 123m 456m 789m 11p 23s + 财神(=s4)  → 财神当4s
    const wc = checkWin(handW([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(2), s(3), s(4)], s(4)));
    expect(wc.win).toBe(true);
    expect(wc.decompositions[0]!.wildUsed).toBeGreaterThanOrEqual(1);
  });
  test("两张财神补刻子", () => {
    // 111m 456m 789m 55p 2s 2s 但 2s 是财神×2 → 222s 刻子
    const wc = checkWin(handW([m(1), m(1), m(1), m(4), m(5), m(6), m(7), m(8), m(9), p(5), p(5), s(2), s(2), s(3)], s(2)));
    expect(wc.win).toBe(true);
  });
  test("财神当自身也合法（等价于补同种牌）", () => {
    // 555m 刻子全部由财神组成
    const wc = checkWin(handW([m(5), m(5), m(5), m(1), m(2), m(3), m(7), m(8), m(9), p(1), p(1), p(3), p(4), p(5)], m(5)));
    expect(wc.win).toBe(true);
  });
  test("财神不够补", () => {
    const wc = checkWin(handW([m(1), m(3), m(5), m(7), m(9), p(1), p(3), p(5), p(7), p(9), s(1), s(3), s(5), s(2)], s(2)));
    expect(wc.win).toBe(false);
  });
  test("财神七对", () => {
    // 6 个对子 + 2 张财神
    const wc = checkWin(handW([m(1), m(1), m(3), m(3), p(2), p(2), p(8), p(8), s(4), s(4), Z, Z, s(9), s(9)], s(9)));
    // s9 ×2 已是对子 — 换成单张 + 财神
    const wc2 = checkWin(handW([m(1), m(1), m(3), m(3), p(2), p(2), p(8), p(8), s(4), s(4), Z, Z, s(9), B], s(9)));
    expect(wc2.win && wc2.isSevenPairs).toBe(true);
  });
});
