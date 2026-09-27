// 10 betting-rule cases — semantics from poker-holdem-engine payBet

import { resolveBet, isBettingRoundComplete, BetContext } from "../src/domain/betting";

const ctx = (over: Partial<BetContext> = {}): BetContext => ({
  toCall: 0,
  lastRaiseSize: 0,
  bigBlind: 20,
  playerChips: 1000,
  alreadyActed: false,
  ...over,
});

describe("betting: 10 rule cases", () => {
  test("1. opening bet minimum is big blind", () => {
    // request 10 < BB 20 → not a valid raise → degrade to call (toCall=0 → check)
    const r = resolveBet(10, ctx({ toCall: 0, bigBlind: 20 }));
    expect(r.kind).toBe("check");
  });

  test("2. min first raise = toCall + big blind", () => {
    // toCall 20, min raise = 20+20 = 40 → request 40 is valid raise
    const r = resolveBet(40, ctx({ toCall: 20 }));
    expect(r.kind).toBe("raise");
    expect(r.raiseSize).toBe(20);
    expect(r.reopens).toBe(true);
  });

  test("3. min re-raise = toCall + lastRaiseSize", () => {
    // last raise was 60; min = 30+60 = 90. request 80 → call
    const under = resolveBet(80, ctx({ toCall: 30, lastRaiseSize: 60 }));
    expect(under.kind).toBe("call");
    const ok = resolveBet(90, ctx({ toCall: 30, lastRaiseSize: 60 }));
    expect(ok.kind).toBe("raise");
    expect(ok.raiseSize).toBe(60);
  });

  test("4. short all-in below min-raise allowed but does NOT reopen", () => {
    // toCall 30, last raise 60 → minRaise = 90. Stack 50, all-in 50 < 90 → short raise
    const r = resolveBet(50, ctx({ toCall: 30, lastRaiseSize: 60, playerChips: 50 }));
    expect(r.kind).toBe("all-in");
    expect(r.amount).toBe(50);
    expect(r.reopens).toBe(false);
  });

  test("5. cannot raise yourself → degrades to call", () => {
    const r = resolveBet(200, ctx({ toCall: 30, alreadyActed: true }));
    expect(r.kind).toBe("call");
    expect(r.amount).toBe(30);
  });

  test("6. check when nothing to call", () => {
    expect(resolveBet(0, ctx()).kind).toBe("check");
  });

  test("7. fold when request below toCall (not all-in)", () => {
    expect(resolveBet(10, ctx({ toCall: 50 })).kind).toBe("fold");
  });

  test("8. exact call", () => {
    const r = resolveBet(50, ctx({ toCall: 50 }));
    expect(r.kind).toBe("call");
    expect(r.amount).toBe(50);
    expect(r.reopens).toBe(false);
  });

  test("9. all-in call with short stack (short call is legal)", () => {
    const r = resolveBet(30, ctx({ toCall: 50, playerChips: 30 }));
    expect(r.kind).toBe("all-in");
    expect(r.amount).toBe(30);
  });

  test("10. BB option: BB (alreadyActed=false despite posted blind) may raise over limpers", () => {
    // limped pot: currentBet = BB = 20, BB has roundBet 20 but alreadyActed false
    // toCall 0, request 60 (raise 40 over) → valid raise since not alreadyActed
    const r = resolveBet(60, ctx({ toCall: 0, alreadyActed: false, bigBlind: 20 }));
    expect(r.kind).toBe("raise");
    expect(r.reopens).toBe(true);
  });
});

describe("betting round completion", () => {
  const p = (over: Partial<Parameters<typeof isBettingRoundComplete>[0][0]> = {}) => ({
    folded: false,
    allIn: false,
    roundBet: 0,
    alreadyActed: true,
    ...over,
  });

  test("complete when all matched and acted", () => {
    expect(
      isBettingRoundComplete([p({ roundBet: 20 }), p({ roundBet: 20 })], 20)
    ).toBe(true);
  });

  test("incomplete when someone still to call", () => {
    expect(
      isBettingRoundComplete([p({ roundBet: 20 }), p({ roundBet: 10, alreadyActed: true })], 20)
    ).toBe(false);
  });

  test("incomplete when matched but not yet acted (BB option)", () => {
    expect(
      isBettingRoundComplete(
        [p({ roundBet: 20 }), p({ roundBet: 20, alreadyActed: false })],
        20
      )
    ).toBe(false);
  });

  test("complete when remaining are all-in/folded", () => {
    expect(
      isBettingRoundComplete(
        [p({ roundBet: 100 }), p({ allIn: true, roundBet: 50 }), p({ folded: true })],
        100
      )
    ).toBe(true);
  });
});
