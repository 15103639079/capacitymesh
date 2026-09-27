// 12 side-pot cases — scenarios from PokerServer PlayerUtil Javadoc + refund/dead-money

import { distributePots, potTotal, Contribution } from "../src/domain/pot";

const sum = (awards: { amount: number }[]) => awards.reduce((s, a) => s + a.amount, 0);
const amt = (awards: { playerId: string; amount: number }[], id: string) =>
  awards.find((a) => a.playerId === id)?.amount ?? 0;

describe("pot: 12 classic side-pot cases", () => {
  test("1. equal bets, single winner takes all", () => {
    const awards = distributePots([
      { playerId: "A", bet: 100, score: 50 },
      { playerId: "B", bet: 100, score: 80 },
      { playerId: "C", bet: 100, score: 20 },
    ]);
    expect(amt(awards, "B")).toBe(300);
    expect(sum(awards)).toBe(300);
  });

  test("2. exact tie splits pot (200/2 = 100 each, break even)", () => {
    const awards = distributePots([
      { playerId: "A", bet: 100, score: 80 },
      { playerId: "B", bet: 100, score: 80 },
    ]);
    expect(amt(awards, "A")).toBe(100);
    expect(amt(awards, "B")).toBe(100);
    expect(sum(awards)).toBe(200);
  });

  test("3. one all-in undercall → main + side pot", () => {
    // A all-in 50, B 100, C 100. A best, B second
    const awards = distributePots([
      { playerId: "A", bet: 50, score: 90 },
      { playerId: "B", bet: 100, score: 50 },
      { playerId: "C", bet: 100, score: 30 },
    ]);
    // main 150 → A; side 100 → B
    expect(amt(awards, "A")).toBe(150);
    expect(amt(awards, "B")).toBe(100);
    expect(sum(awards)).toBe(250);
  });

  test("4. two all-ins different stacks", () => {
    // A 25, B 50, C 200 live. C wins all, B second
    const awards = distributePots([
      { playerId: "A", bet: 25, score: 10 },
      { playerId: "B", bet: 50, score: 40 },
      { playerId: "C", bet: 200, score: 90 },
    ]);
    // layer25: 75 → C; layer 50: 50 → C; layer 200: 150 uncalled → C via refund
    expect(amt(awards, "C")).toBe(275);
    expect(sum(awards)).toBe(275);
  });

  test("5. three-way with two side pots, different winners", () => {
    // A 100 score 90, B 200 score 50, C 300 score 70
    const awards = distributePots([
      { playerId: "A", bet: 100, score: 90 },
      { playerId: "B", bet: 200, score: 50 },
      { playerId: "C", bet: 300, score: 70 },
    ]);
    // main 300 → A (best among 3 at level 100)
    // side1 200 → C (best among B,C at level 200)
    // side2 100 → C uncalled refund to C... wait max=300 second=200 refund 100 to C
    // After refund C.bet=200. levels 100,200. layer100: 300→A. layer200: 300→C?
    // layer at 200: (200-100)*3? No — contributors with bet>=200 = B,C after refund. (200-100)*2=200 → C
    // + refund 100 to C = 300. total = 300+200+100=600. pots = 600. ok
    expect(amt(awards, "A")).toBe(300);
    expect(amt(awards, "C")).toBe(300);
    expect(amt(awards, "B")).toBe(0);
    expect(sum(awards)).toBe(600);
  });

  test("6. folded player money goes to winner", () => {
    const awards = distributePots([
      { playerId: "A", bet: 100, score: null }, // folded
      { playerId: "B", bet: 100, score: 70 },
      { playerId: "C", bet: 100, score: 30 },
    ]);
    expect(amt(awards, "B")).toBe(300);
    expect(sum(awards)).toBe(300);
  });

  test("7. uncalled overbet returned to bettor (A nets +100)", () => {
    // A bets 200, B calls 100 all-in and loses. A gets back 300 = own 200 + B's 100.
    const awards = distributePots([
      { playerId: "A", bet: 200, score: 80 },
      { playerId: "B", bet: 100, score: 20 },
    ]);
    expect(amt(awards, "A")).toBe(300);
    expect(amt(awards, "B")).toBe(0);
    expect(sum(awards)).toBe(300);
  });

  test("8. dead money from folders goes to winner", () => {
    // X folds 30 dead. A 50 all-in, B 100. B wins showdown
    const awards = distributePots([
      { playerId: "X", bet: 30, score: null },
      { playerId: "A", bet: 50, score: 20 },
      { playerId: "B", bet: 100, score: 90 },
    ]);
    // pot = 30+50+100 = 180. B wins everything including own chips back.
    expect(amt(awards, "B")).toBe(180);
    expect(sum(awards)).toBe(180);
  });

  test("9. odd chips 3-way split: 1 chip to first left of button", () => {
    const awards = distributePots(
      [
        { playerId: "A", bet: 100, score: 50 },
        { playerId: "B", bet: 100, score: 50 },
        { playerId: "C", bet: 100, score: 50 },
      ],
      { seatOrder: ["A", "B", "C"], buttonIndex: 0 } // button A, left is B
    );
    // 300/3 = 100 each, no remainder. use pot 301:
    const awards2 = distributePots(
      [
        { playerId: "A", bet: 100, score: 50 },
        { playerId: "B", bet: 100, score: 50 },
        { playerId: "C", bet: 100, score: 50 },
        { playerId: "D", bet: 1, score: null }, // odd chip source via dead bet
      ],
      { seatOrder: ["A", "B", "C", "D"], buttonIndex: 0 }
    );
    expect(sum(awards)).toBe(300);
    expect(amt(awards, "A")).toBe(100);
    // awards2: refund? max 100, second 100, no refund. level 1: 4 contrib,3 elig → 4 to winners 1 each? floor(4/3)=1 rem=1
    // level 100: (99)*3 = 297 + leftover 1 from level1*3=3? layer at 1 = 1*4=4. elig 3. share=1 rem=1 → B gets extra (left of button A).
    // layer 100: 99*3=297 → 99 each. totals: A 100, B 101, C 100. sum=301. B gets odd chip.
    expect(sum(awards2)).toBe(301);
    expect(amt(awards2, "B")).toBe(101);
  });

  test("10. odd chip goes to winner closest left of button", () => {
    const awards = distributePots(
      [
        { playerId: "A", bet: 3, score: 90 },
        { playerId: "B", bet: 3, score: 90 },
        { playerId: "C", bet: 3, score: 90 },
      ],
      { seatOrder: ["A", "B", "C"], buttonIndex: 2 } // button C, left = A
    );
    expect(sum(awards)).toBe(9);
    // 9/3 = 3 each, no rem. Need 10:
    const awards2 = distributePots(
      [
        { playerId: "A", bet: 4, score: 90 },
        { playerId: "B", bet: 4, score: 0 },
        { playerId: "C", bet: 4, score: 90 },
        { playerId: "D", bet: 1, score: null },
      ],
      { seatOrder: ["A", "B", "C", "D"], buttonIndex: 2 } // button C → left = D, but D folded → A
    );
    // pot=13. winners A,C tie. level1: 4 contrib, 2 elig → 4 share 2 rem 0
    // level4: 3*3=9 → wait contributors bet>=4: A,B,C = 3, layer=(4-1)*3=9. elig A,C. 4 rem 1 → left of C is D skip, A gets chip
    // totals from level1: 2 each A,C. level4: 4 each + 1 rem to A. A=2+5=7? share=9/2=4 rem=1. A: 2+4+1=7, C: 2+4=6. sum=13
    expect(sum(awards2)).toBe(13);
    expect(amt(awards2, "A")).toBe(7);
    expect(amt(awards2, "C")).toBe(6);
  });

  test("11. overbet refund with folded dead money", () => {
    // A bets 500 (overbet), B 100 folded, C 100 live loses
    const awards = distributePots([
      { playerId: "A", bet: 500, score: 90 },
      { playerId: "B", bet: 100, score: null },
      { playerId: "C", bet: 100, score: 30 },
    ]);
    // refund 300 to A. remaining A=200,B=100,C=100. all won by A: 400 + 300 = 700
    expect(amt(awards, "A")).toBe(700);
    expect(sum(awards)).toBe(700);
  });

  test("12. 3 layers: 3 all-ins 25/50/100 + deep 200", () => {
    const awards = distributePots([
      { playerId: "A", bet: 25, score: 5 },
      { playerId: "B", bet: 50, score: 50 },
      { playerId: "C", bet: 100, score: 90 },
      { playerId: "D", bet: 200, score: 20 },
    ]);
    // refund 100 to D → D=100
    // L25: 100 → C. L50: 75 → C. L100: 100 → C. total C=275
    // D keeps refund 100. sum = 275+100 = 375 = 25+50+100+100 (after refund 200-100)
    // original pot 375? 25+50+100+200=375. yes
    expect(amt(awards, "C")).toBe(275);
    expect(amt(awards, "D")).toBe(100);
    expect(sum(awards)).toBe(375);
  });
});

describe("pot invariants", () => {
  test("chips conserved on random pots", () => {
    const { seededRandom } = require("../src/domain/cards");
    const rnd = seededRandom(42);
    for (let i = 0; i < 500; i++) {
      const n = 2 + Math.floor(rnd() * 6);
      const cons: Contribution[] = [];
      for (let j = 0; j < n; j++) {
        cons.push({
          playerId: `p${j}`,
          bet: Math.floor(rnd() * 200),
          score: rnd() < 0.3 ? null : Math.floor(rnd() * 1000),
        });
      }
      const total = potTotal(cons);
      const awards = distributePots(cons);
      expect(sum(awards)).toBe(total);
    }
  });
});
