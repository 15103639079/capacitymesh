import { shantenOf } from "../src/domain/shanten";
import { Kind, toCounts } from "../src/domain/tiles";

const RULES = { sevenPairs: true, thirteenOrphans: true };
const m = (r: number) => 8 + r;
const p = (r: number) => r - 1;
const s = (r: number) => 17 + r;
const E = 27, S = 28, W = 29, N = 30, Z = 31, F = 32, B = 33;

const sh = (hand: Kind[], open = 0) => shantenOf(hand, null, RULES, open);

describe("shanten 一般型", () => {
  test("完成牌 = -1", () => {
    expect(sh([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(2), s(3), s(4)])).toBe(-1);
  });
  test("单骑听牌 = 0", () => {
    expect(sh([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), s(2), s(3), s(4), p(9)])).toBe(0);
  });
  test("两面听牌 = 0", () => {
    expect(sh([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(2), s(3)])).toBe(0);
  });
  test("两向听", () => {
    // 2 组面子 + 2 搭子 + 3 单张
    expect(sh([m(1), m(2), m(3), m(4), m(5), m(6), s(2), s(3), p(6), p(7), m(9), p(1), B])).toBe(2);
  });
  test("副露后按剩余组数计", () => {
    // 1 组副露, 手牌 10 张 (13 当量): 2 组面子 + 对子 + 搭子 → 听牌
    expect(sh([m(1), m(2), m(3), m(4), m(5), m(6), p(1), p(1), s(2), s(3)], 1)).toBe(0);
  });
});

describe("shanten 七对 / 国士", () => {
  test("七对听牌", () => {
    expect(sh([m(1), m(1), m(3), m(3), p(2), p(2), p(8), p(8), s(4), s(4), Z, Z, B])).toBe(0);
  });
  test("七对向听", () => {
    expect(sh([m(1), m(1), m(3), m(3), p(2), p(2), p(8), p(8), s(4), s(4), Z, B, W])).toBe(1);
  });
  test("国士听牌", () => {
    expect(sh([m(1), m(9), p(1), p(9), s(1), s(9), E, S, W, N, Z, F, B])).toBe(0);
  });
  test("国士一向听", () => {
    expect(sh([m(1), m(9), p(1), p(9), s(1), s(9), E, S, W, N, Z, F, m(2)])).toBe(1);
  });
});

describe("shanten 财神", () => {
  test("财神降向听", () => {
    // 3 面子 + 对子 + 2 浮牌 = 1 向听; p5 当财神则可与 s2 组成搭子 → 听牌
    const hand = [m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(2), p(5)];
    expect(shantenOf(hand, null, RULES)).toBe(1);
    expect(shantenOf(hand, p(5), RULES)).toBe(0);
  });
});
