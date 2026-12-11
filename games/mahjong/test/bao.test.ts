// 包牌 / 包三道 — 同一放牌者喂出 baoMelds 副露（明杠算、暗杠不算、补杠不重复）
// 且副露者胡牌 ⇒ 报牌后由放牌者包赔三家；标准只包点炮，四道牌（baoMelds=4）可包自摸。

import {
  createGame, GameState, HandWin, PlayerSpec, Meld,
  declareBao, baoOwnersOf, baoCountFrom, baoQualifiedSources, baoLiableSources, baoWinDuty,
} from "../src/engine/gamestate";
import { runHand, payFor, Action, Prompt, maybeDeclareBao } from "../src/engine/hand";
import { presetById, RuleSet, cloneRules } from "../src/engine/rules";
import { seededRandom, Kind } from "../src/domain/tiles";

function rulesWithBao(over: Partial<RuleSet> = {}): RuleSet {
  return {
    ...presetById("casual"),
    baoSanDao: true, baoMelds: 3, baoCoversZimo: false, baoRequireDeclare: true,
    ...over,
  };
}

function table(rules: RuleSet): GameState {
  const specs: PlayerSpec[] = [
    { id: "you", name: "You" },
    { id: "b", name: "Bob" },
    { id: "c", name: "Carol" },
    { id: "d", name: "Dave" },
  ];
  return createGame(specs, rules);
}

function winOf(over: Partial<HandWin> = {}): HandWin {
  return { playerId: "b", fromId: "you", tile: 0, fan: 2, points: 32, hits: [], baoId: null, ...over };
}

/** 往 b 的副露区塞一副「从 you 拿的」牌 */
function feed(gs: GameState, callerId = "b", sourceId = "you"): void {
  const p = gs.players.find((x) => x.id === callerId)!;
  const t = (p.melds.length * 9) as Kind;
  p.melds.push({ type: "peng", tiles: [t, t, t], from: sourceId });
}

describe("包牌 · 计分承包", () => {
  test("不包：点炮者付 base", () => {
    const pays = payFor(table(rulesWithBao()), winOf({ fromId: "you" }));
    expect(pays).toEqual([{ from: "you", to: "b", amount: 32 }]);
  });

  test("不包：自摸每家一份", () => {
    const pays = payFor(table(rulesWithBao()), winOf({ fromId: null }));
    expect(pays).toHaveLength(3);
    for (const p of pays) {
      expect(p.to).toBe("b");
      expect(p.amount).toBe(32);
    }
  });

  test("包：点炮者包三家，付三家输分总和", () => {
    const pays = payFor(table(rulesWithBao()), winOf({ fromId: "you", baoId: "d" }));
    expect(pays).toEqual([{ from: "d", to: "b", amount: 96 }]);
  });

  test("包：自摸也由包家一家出三家的分", () => {
    const pays = payFor(table(rulesWithBao()), winOf({ fromId: null, baoId: "c" }));
    expect(pays).toEqual([{ from: "c", to: "b", amount: 96 }]);
  });

  test("each-half：包家付 3×半额", () => {
    const pays = payFor(table(rulesWithBao({ zimoPays: "each-half" })), winOf({ fromId: "you", baoId: "d" }));
    expect(pays).toEqual([{ from: "d", to: "b", amount: 48 }]);
  });

  test("血战已胡退场者不占份额", () => {
    const gs = table(rulesWithBao());
    gs.players[2]!.won = true;
    const pays = payFor(gs, winOf({ fromId: "you", baoId: "d" }));
    expect(pays).toEqual([{ from: "d", to: "b", amount: 64 }]);
  });
});

describe("包牌 · 同源计道（从副露现算）", () => {
  test("吃/碰/明杠各算一道", () => {
    const gs = table(rulesWithBao());
    const b = gs.players[1]!;
    b.melds.push({ type: "chi", tiles: [0, 1, 2], from: "you" } as Meld);
    expect(baoCountFrom(gs, "b", "you")).toBe(1);
    b.melds.push({ type: "peng", tiles: [9, 9, 9], from: "you" } as Meld);
    expect(baoCountFrom(gs, "b", "you")).toBe(2);
    b.melds.push({ type: "gang", tiles: [18, 18, 18, 18], from: "you" } as Meld);
    expect(baoCountFrom(gs, "b", "you")).toBe(3);
    expect(baoQualifiedSources(gs, "b")).toEqual(["you"]);
  });

  test("暗杠无 from ⇒ 不计道", () => {
    const gs = table(rulesWithBao());
    const b = gs.players[1]!;
    for (let i = 0; i < 4; i++) {
      b.melds.push({ type: "angang", tiles: [i * 9, i * 9, i * 9, i * 9] } as Meld);
    }
    expect(baoCountFrom(gs, "b", "you")).toBe(0);
    expect(baoQualifiedSources(gs, "b")).toEqual([]);
  });

  test("补杠：原碰原地升级成杠，仍是一道", () => {
    const gs = table(rulesWithBao());
    const b = gs.players[1]!;
    const m: Meld = { type: "peng", tiles: [5, 5, 5], from: "you" };
    b.melds.push(m);
    expect(baoCountFrom(gs, "b", "you")).toBe(1);
    // 补杠 = 就地改 type/tiles（hand.ts 的做法），from 不动
    m.type = "gang";
    m.tiles = [5, 5, 5, 5];
    expect(baoCountFrom(gs, "b", "you")).toBe(1);
  });

  test("不同来源分开计：you 喂 2 + c 喂 1 不触发", () => {
    const gs = table(rulesWithBao());
    feed(gs, "b", "you");
    feed(gs, "b", "you");
    feed(gs, "b", "c");
    expect(baoCountFrom(gs, "b", "you")).toBe(2);
    expect(baoCountFrom(gs, "b", "c")).toBe(1);
    declareBao(gs, "b", "you", true); // 2 < 3，不成立
    expect(baoOwnersOf(gs, "b")).toEqual([]);
  });

  test("责任只挂在副露者身上", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    expect(baoOwnersOf(gs, "b")).toEqual(["you"]);
    expect(baoOwnersOf(gs, "c")).toEqual([]);
  });

  test("未达道数不能报牌", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    expect(baoOwnersOf(gs, "b")).toEqual([]);
  });

  test("不报牌 ⇒ 包牌不成立", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", false);
    expect(baoOwnersOf(gs, "b")).toEqual([]);
    expect(baoWinDuty(gs, "b", "you")).toBeNull();
  });
});

describe("包牌 · 判包与赔付", () => {
  test("3 道同源 + 报牌 + 包家点炮 ⇒ 包家付 96", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    const baoId = baoWinDuty(gs, "b", "you");
    expect(baoId).toBe("you");
    expect(payFor(gs, winOf({ fromId: "you", baoId }))).toEqual([{ from: "you", to: "b", amount: 96 }]);
  });

  test("3 道同源 + 他人点炮 ⇒ 不包", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    expect(baoWinDuty(gs, "b", "c")).toBeNull();
  });

  test("3 道 + 自摸（不包自摸）⇒ 不包", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    expect(baoWinDuty(gs, "b", null)).toBeNull();
  });

  test("3 道 + 包自摸开关 + 自摸 ⇒ 包", () => {
    const gs = table(rulesWithBao({ baoCoversZimo: true }));
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    expect(baoWinDuty(gs, "b", null)).toBe("you");
    expect(payFor(gs, winOf({ fromId: null, baoId: "you" }))).toEqual([{ from: "you", to: "b", amount: 96 }]);
  });

  test("四道牌：3 道不包，第 4 道才包；自摸也包", () => {
    const gs = table(rulesWithBao({ baoMelds: 4, baoCoversZimo: true }));
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true); // 3 < 4 不成立
    expect(baoOwnersOf(gs, "b")).toEqual([]);
    feed(gs);
    declareBao(gs, "b", "you", true);
    expect(baoOwnersOf(gs, "b")).toEqual(["you"]);
    expect(baoWinDuty(gs, "b", null)).toBe("you"); // 四道：自摸也包
    expect(baoWinDuty(gs, "b", "you")).toBe("you");
  });

  test("报牌只立责不扣分（未胡牌无赔付）", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    expect(gs.players.map((p) => p.score)).toEqual([0, 0, 0, 0]);
  });
});

describe("包牌 · 自动模式 / 严格模式推定", () => {
  test("自动模式（须报牌关）：没报牌也能从副露推定立包", () => {
    const gs = table(rulesWithBao({ baoRequireDeclare: false }));
    feed(gs); feed(gs); feed(gs);
    // 不调 declareBao —— 存档缺申报 / 规则中途打开
    expect(baoOwnersOf(gs, "b")).toEqual([]);
    expect(baoLiableSources(gs, "b")).toEqual(["you"]);
    expect(baoWinDuty(gs, "b", "you")).toBe("you");
  });

  test("严格模式（须报牌开）：没报牌 ⇒ 不包", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    expect(baoLiableSources(gs, "b")).toEqual([]);
    expect(baoWinDuty(gs, "b", "you")).toBeNull();
  });

  test("规则中途打开（baoSanDao=false 时的副露照样算道）", () => {
    const gs = table(rulesWithBao({ baoSanDao: false }));
    feed(gs); feed(gs); feed(gs);
    expect(baoCountFrom(gs, "b", "you")).toBe(3); // 道数照算
    expect(baoWinDuty(gs, "b", "you")).toBeNull(); // 但规则关着不包
    gs.rules.baoSanDao = true;                     // 中途打开
    gs.rules.baoRequireDeclare = false;
    expect(baoWinDuty(gs, "b", "you")).toBe("you"); // 立刻按副露推定
  });
});

describe("包牌 · 报牌流程 (maybeDeclareBao)", () => {
  function drain(gen: Generator<Prompt, void, Action>, a: Action) {
    return gen.next(a);
  }

  test("达道数未报 ⇒ 弹报牌，接受后立包", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    const gen = maybeDeclareBao(gs, "b");
    const step = gen.next();
    expect(step.done).toBe(false);
    expect(step.value).toEqual({ kind: "baoDeclare", playerId: "b", sourceId: "you", count: 3 });
    expect(drain(gen, { type: "bao-declare", accept: true }).done).toBe(true);
    expect(baoOwnersOf(gs, "b")).toEqual(["you"]);
  });

  test("已报牌 ⇒ 不再弹", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    declareBao(gs, "b", "you", true);
    expect(maybeDeclareBao(gs, "b").next().done).toBe(true);
  });

  test("拒绝报牌 ⇒ 不包", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    const gen = maybeDeclareBao(gs, "b");
    gen.next();
    expect(drain(gen, { type: "bao-declare", accept: false }).done).toBe(true);
    expect(baoOwnersOf(gs, "b")).toEqual([]);
  });

  test("非法动作会被重新询问", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    const gen = maybeDeclareBao(gs, "b");
    gen.next();
    const again = drain(gen, { type: "pass" });
    expect(again.done).toBe(false);
    expect(again.value?.kind).toBe("baoDeclare");
    expect(drain(gen, { type: "bao-declare", accept: true }).done).toBe(true);
  });

  test("须报牌关闭 ⇒ 自动报牌，不弹 prompt", () => {
    const gs = table(rulesWithBao({ baoRequireDeclare: false }));
    feed(gs); feed(gs); feed(gs);
    const gen = maybeDeclareBao(gs, "b");
    expect(gen.next().done).toBe(true);
    expect(baoOwnersOf(gs, "b")).toEqual(["you"]);
  });

  test("未达道数 ⇒ 不弹 prompt", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs);
    expect(maybeDeclareBao(gs, "b").next().done).toBe(true);
    expect(baoOwnersOf(gs, "b")).toEqual([]);
  });

  test("道数已过（4 道后补弹）也扫得到：多源各弹一次", () => {
    const gs = table(rulesWithBao());
    feed(gs); feed(gs); feed(gs);
    feed(gs, "b", "c"); feed(gs, "b", "c"); feed(gs, "b", "c");
    const gen = maybeDeclareBao(gs, "b");
    const a = gen.next();
    expect(a.done).toBe(false);
    expect(a.value).toEqual({ kind: "baoDeclare", playerId: "b", sourceId: "you", count: 3 });
    // 接受 you 后生成器直接弹第二个源（c）的报牌
    const b = gen.next({ type: "bao-declare", accept: true });
    expect(b.done).toBe(false);
    expect(b.value).toEqual({ kind: "baoDeclare", playerId: "b", sourceId: "c", count: 3 });
    expect(gen.next({ type: "bao-declare", accept: true }).done).toBe(true);
    expect(baoOwnersOf(gs, "b")).toEqual(["you", "c"]);
  });
});

describe("包牌 · 存档迁移", () => {
  test("老存档缺 bao 字段 ⇒ createGame 补全", () => {
    const old = { ...presetById("casual") } as Record<string, unknown>;
    delete old.baoSanDao; delete old.baoMelds; delete old.baoCoversZimo; delete old.baoRequireDeclare;
    const gs = createGame([{ id: "you", name: "You" }], old as unknown as RuleSet);
    expect(gs.rules.baoMelds).toBe(3);
    expect(gs.rules.baoCoversZimo).toBe(false);
    expect(gs.rules.baoRequireDeclare).toBe(true);
  });

  test("cloneRules 补缺字段", () => {
    const old = { ...presetById("riichi") } as Record<string, unknown>;
    delete old.baoMelds;
    expect(cloneRules(old as unknown as RuleSet).baoMelds).toBe(3);
  });
});

/** 尽量鸣牌/和牌；baoDeclare 由调用方决定接不接 */
function aggressive(p: Prompt): Action {
  if (p.kind === "dingque") return { type: "dingque", suit: "pin" };
  if (p.kind === "baoDeclare") return { type: "bao-declare", accept: true };
  if (p.kind === "claim") {
    if (p.hu) return { type: "hu" };
    if (p.peng) return { type: "peng" };
    if (p.gang) return { type: "gang" };
    if (p.chi.length > 0) return { type: "chi", pair: p.chi[0]! };
    return { type: "pass" };
  }
  if (p.canWin) return { type: "zimo" };
  if (p.anGang.length > 0) return { type: "angang", tile: p.anGang[0]! };
  if (p.buGang.length > 0) return { type: "bugang", tile: p.buGang[0]! };
  return { type: "discard", tile: p.hand[p.hand.length - 1]! };
}

function declining(p: Prompt): Action {
  if (p.kind === "baoDeclare") return { type: "bao-declare", accept: false };
  return aggressive(p);
}

function playSeed(seed: number, rules = rulesWithBao(), bot = aggressive) {
  const gs = table(rules);
  const tape: Action[] = [];
  let claimCount = 0;
  const gen = runHand(gs, seededRandom(seed));
  let step = gen.next();
  while (!step.done) {
    const prompt = step.value;
    if (prompt.kind === "claim") {
      claimCount++;
      // 警告数据一致性：prompt.fromCount 必须等于当场现算的道数（终局前道数还会涨，不能事后比）
      expect(prompt.fromCount).toBe(baoCountFrom(gs, prompt.playerId, prompt.fromId));
    }
    const a = bot(prompt);
    tape.push(a);
    step = gen.next(a);
  }
  return { gs, result: step.value, tape, claimCount };
}

describe("包牌 · 整局不变量", () => {
  let baoWins = 0;
  let meldsWithFrom = 0;
  let decls = 0;
  let claimPrompts = 0;

  test.each([1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597])("seed %i", (seed) => {
    const { gs, result, tape, claimCount } = playSeed(seed);
    // 分数守恒
    expect(gs.players.reduce((s, p) => s + p.score, 0)).toBe(0);
    claimPrompts += claimCount;

    // 报牌必须指向道数达标的同源放牌者
    for (const [caller, owners] of Object.entries(gs.bao.owners)) {
      for (const owner of owners) {
        decls++;
        expect(baoCountFrom(gs, caller, owner)).toBeGreaterThanOrEqual(gs.rules.baoMelds);
      }
    }

    // 报牌动作只会出现在 tape 里，且一定是 accept=true（aggressive bot）
    for (const a of tape) {
      if (a.type === "bao-declare") expect(a.accept).toBe(true);
    }

    for (const p of gs.players) {
      let handMelds = 0;
      for (const m of p.melds) if (m.from) handMelds++;
      meldsWithFrom += handMelds;
    }

    for (const w of result.wins) {
      if (!w.baoId) continue;
      baoWins++;
      // 指名链完整：包家就是和牌者报牌时的同源放牌者
      expect(gs.bao.owners[w.playerId] ?? []).toContain(w.baoId);
      const froms = gs.players.find((p) => p.id === w.playerId)!.melds.map((m) => m.from);
      expect(froms).toContain(w.baoId);
      // 点炮必是包家本人；自摸必开了 baoCoversZimo
      if (w.fromId !== null) expect(w.fromId).toBe(w.baoId);
      else expect(gs.rules.baoCoversZimo).toBe(true);
      // 赔付全部出自包家
      for (const pay of result.payments.filter((x) => x.to === w.playerId)) {
        expect(pay.from).toBe(w.baoId);
      }
    }
  });

  test("扫描到了副露与报牌（接线有效）", () => {
    expect(meldsWithFrom).toBeGreaterThan(0);
    expect(decls).toBeGreaterThan(0);
    expect(claimPrompts).toBeGreaterThan(0);
  });

  test("扫描到了包牌案例", () => {
    expect(baoWins).toBeGreaterThan(0);
  });

  test("不报牌的桌上不会出现包赔", () => {
    let anyBao = 0;
    for (const seed of [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]) {
      const { result } = playSeed(seed, rulesWithBao(), declining);
      anyBao += result.wins.filter((w) => w.baoId).length;
    }
    expect(anyBao).toBe(0);
  });

  test("须报牌关闭：自动报牌且 tape 里没有报牌动作", () => {
    const rules = rulesWithBao({ baoRequireDeclare: false });
    let autoDecl = 0;
    let prompted = 0;
    for (const seed of [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]) {
      const { gs, tape } = playSeed(seed, rules, declining); // declining 不会主动报
      autoDecl += Object.values(gs.bao.owners).reduce((n, xs) => n + xs.length, 0);
      prompted += tape.filter((a) => a.type === "bao-declare").length;
    }
    expect(autoDecl).toBeGreaterThan(0); // 自动立包发生了
    expect(prompted).toBe(0);            // 且没走人工报牌
  });
});
