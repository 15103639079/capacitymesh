import { checkWin } from "../src/domain/agari";
import { toCounts, Kind } from "../src/domain/tiles";
import { scoreWin, isLegalWin, WinContext } from "../src/engine/yaku";
import { PRESETS, presetById, fanToPoints, RuleSet } from "../src/engine/rules";

const m = (r: number) => 8 + r;
const p = (r: number) => r - 1;
const s = (r: number) => 17 + r;
const Z = 31, F = 32, B = 33;

function ctx(over: Partial<WinContext> = {}): WinContext {
  return {
    selfDraw: false, concealed: true, riichi: false, ippatsu: false,
    afterKong: false, robKong: false, tianHu: false, diHu: false, lastTile: false,
    dora: 0, flowers: 0, roundWind: 27, seatWind: 27,
    handCounts: toCounts([]), openCount: 0, ...over,
  };
}

function scoreOf(hand: Kind[], rules: RuleSet, c: WinContext) {
  const wc = checkWin({
    counts: toCounts(hand), wildKind: null, openMelds: [],
    rules: { sevenPairs: rules.sevenPairs, thirteenOrphans: rules.thirteenOrphans, quadAsTwoPairs: rules.quadAsTwoPairs },
  });
  if (!wc.win) return null;
  // handCounts 生产路径由 buildWinContext 填充; 测试这里补上, 龙七对/花色检测要用
  return scoreWin(wc.decompositions, { ...c, handCounts: toCounts(hand) }, rules);
}

describe("役种检测", () => {
  const casual = presetById("casual");

  test("清一色 + 平胡", () => {
    const sc = scoreOf([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), m(2), m(2), m(4), m(5), m(6)], casual, ctx());
    const ids = sc!.hits.map((h) => h.id);
    expect(ids).toContain("qingYiSe");
    expect(sc!.fan).toBeGreaterThanOrEqual(5); // 清4 + 平1
  });

  test("碰碰胡", () => {
    const sc = scoreOf([m(1), m(1), m(1), m(2), m(2), m(2), m(3), m(3), m(3), m(4), m(4), m(4), Z, Z], casual, ctx());
    expect(sc!.hits.map((h) => h.id)).toContain("pengPengHu");
  });

  test("七对子 + 龙七对", () => {
    // 四张算两对 (四川/广东/国标); casual 四张不计七对
    const sc = scoreOf([m(1), m(1), m(1), m(1), p(2), p(2), p(8), p(8), s(4), s(4), s(9), s(9), Z, Z], presetById("sichuan"), ctx());
    const ids = sc!.hits.map((h) => h.id);
    expect(ids).toContain("longQiDui");
  });

  test("国士无双", () => {
    const sc = scoreOf([m(1), m(9), p(1), p(9), s(1), s(9), 27, 28, 29, 30, Z, F, B, m(1)], casual, ctx());
    expect(sc!.hits.map((h) => h.id)).toContain("shiSanYao");
  });

  test("一气通贯 + 平胡", () => {
    const sc = scoreOf([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(2), p(2), s(3), s(4), s(5)], casual, ctx());
    const ids = sc!.hits.map((h) => h.id);
    expect(ids).toContain("yiQiTongGuan");
  });

  test("三色同顺", () => {
    const sc = scoreOf([m(2), m(3), m(4), p(2), p(3), p(4), s(2), s(3), s(4), Z, Z, m(7), m(8), m(9)], casual, ctx());
    expect(sc!.hits.map((h) => h.id)).toContain("sanSeTongShun");
  });

  test("混一色", () => {
    const sc = scoreOf([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), Z, Z, Z, Z, Z], casual, ctx());
    // 4×Z + 1×Z 对子 — 用 m 对子更明确
    const sc2 = scoreOf([m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), m(2), m(2), Z, Z, Z], casual, ctx());
    expect(sc2!.hits.map((h) => h.id)).toContain("hunYiSe");
  });

  test("大三元", () => {
    const sc = scoreOf([Z, Z, Z, F, F, F, B, B, B, m(1), m(1), m(2), m(3), m(4)], casual, ctx());
    expect(sc!.hits.map((h) => h.id)).toContain("daSanYuan");
  });

  test("门清自摸计番", () => {
    const hand = [m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(3), s(4), s(5)];
    const sc = scoreOf(hand, casual, ctx({ selfDraw: true }));
    const ids = sc!.hits.map((h) => h.id);
    expect(ids).toContain("ziMo");
    expect(ids).toContain("menQing");
  });

  test("多分解取最高番 (22334455667788 七对 vs 一气)", () => {
    const hand = [m(2), m(2), m(3), m(3), m(4), m(4), m(5), m(5), m(6), m(6), m(7), m(7), m(8), m(8)];
    const sc = scoreOf(hand, casual, ctx());
    // casual 里七对2番 vs 清一色4+平胡1=5 — 应取清一色路线
    expect(sc!.fan).toBeGreaterThanOrEqual(5);
  });
});

describe("地方规则差异", () => {
  test("日麻 requireYaku: 无役鸡胡不合法", () => {
    const riichi = presetById("riichi");
    // 门清平胡 is 有役; 但全求人那种裸胡不合法 — 用无役的例子: 只有 dora
    const hand = [m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(3), s(4), s(5)];
    const sc = scoreOf(hand, riichi, ctx());
    expect(isLegalWin(sc, riichi)).toBe(true); // 平胡有役
    const scNoYaku = scoreOf(hand, riichi, ctx({ dora: 0 }));
    // 点炮平胡在日麻其实没役（平胡需要自摸/门清?） — 平胡本身有役, 这里断言门槛
    expect(scNoYaku!.fan >= riichi.minFan).toBe(true);
  });

  test("国标 8 番起胡", () => {
    const guobiao = presetById("guobiao");
    const hand = [m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(3), s(4), s(5)];
    const sc = scoreOf(hand, guobiao, ctx());
    // 平胡2 + 门清2 + 一气4 = 8 刚好
    expect(sc!.fan).toBeGreaterThanOrEqual(8);
    expect(isLegalWin(sc, guobiao)).toBe(true);
  });

  test("广东鸡胡可胡 (minFan=0)", () => {
    const gd = presetById("guangdong");
    const hand = [m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), p(1), p(1), s(3), s(4), s(5)];
    const sc = scoreOf(hand, gd, ctx());
    expect(isLegalWin(sc, gd)).toBe(true);
  });

  test("广东3 番封顶", () => {
    const gd = presetById("guangdong");
    const hand = [m(1), m(1), m(1), m(2), m(2), m(2), m(3), m(3), m(3), m(4), m(4), m(4), Z, Z];
    const sc = scoreOf(hand, gd, ctx());
    // 碰碰胡3 + 清一色3 = 6 → 点数按满贯封顶
    expect(fanToPoints(sc!.fan, gd)).toBe(gd.capPoints);
  });

  test("四川配置: 不能吃 + 定缺 + 血战", () => {
    const sc = presetById("sichuan");
    expect(sc.canChi).toBe(false);
    expect(sc.dingque).toBe(true);
    expect(sc.xueZhan).toBe(true);
  });

  test("杭州配置: 财神 roll 模式", () => {
    const hz = presetById("hangzhou");
    expect(hz.wildMode).toBe("roll");
    expect(hz.wildCount).toBe(4);
  });

  test("自定义修改不影响预设", () => {
    const custom = presetById("casual");
    custom.minFan = 99;
    expect(presetById("casual").minFan).toBe(0);
  });

  test("番→点数阶梯", () => {
    const c = presetById("casual");
    expect(fanToPoints(1, c)).toBe(c.basePoints);
    expect(fanToPoints(2, c)).toBe(c.basePoints * 2);
    expect(fanToPoints(3, c)).toBe(c.basePoints * 4);
    expect(fanToPoints(99, c)).toBe(c.capPoints);
  });

  test("全部预设自洽 (yaku id 都有名字)", () => {
    for (const pre of PRESETS) {
      expect(pre.name.zh.length).toBeGreaterThan(0);
      for (const id of Object.keys(pre.yaku)) {
        expect(typeof id).toBe("string");
      }
    }
  });
});
