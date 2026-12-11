// Dual-implementation fuzz: evaluator.ts (combinatorial) vs evaluator-scan.ts
// FULL_EVAL_CHECK=1 additionally checks all C(52,5) = 2,598,960 five-card hands.

import { newDeck, shuffle, seededRandom, Card, cardToString } from "../src/domain/cards";
import { evaluate } from "../src/domain/evaluator";
import { scanEvaluate } from "../src/domain/evaluator-scan";

const FULL = process.env.FULL_EVAL_CHECK === "1";

describe("evaluator fuzz: combinatorial vs scan", () => {
  const rnd = seededRandom(0xc0ffee);
  const deck = shuffle(newDeck(), rnd);

  test("10k random 7-card hands agree", () => {
    for (let i = 0; i < 10_000; i++) {
      const d = shuffle(newDeck(), rnd).slice(0, 7);
      const e = evaluate(d);
      const s = scanEvaluate(d);
      if (s.score !== e.score || s.category !== e.category) {
        throw new Error(
          `MISMATCH on ${d.map(cardToString).join(" ")}\n` +
            `  evaluate: cat=${e.category} score=${e.score} (${e.name})\n` +
            `  scan:     cat=${s.category} score=${s.score}`
        );
      }
    }
  });

  test("10k random 5-card hands agree", () => {
    for (let i = 0; i < 10_000; i++) {
      const d = shuffle(newDeck(), rnd).slice(0, 5);
      const e = evaluate(d);
      const s = scanEvaluate(d);
      if (s.score !== e.score) {
        throw new Error(`MISMATCH on ${d.map(cardToString).join(" ")}\n eval=${e.score} scan=${s.score}`);
      }
    }
  });

  test("10k random 6-card hands agree", () => {
    for (let i = 0; i < 10_000; i++) {
      const d = shuffle(newDeck(), rnd).slice(0, 6);
      const e = evaluate(d);
      const s = scanEvaluate(d);
      if (s.score !== e.score) {
        throw new Error(`MISMATCH on ${d.map(cardToString).join(" ")}\n eval=${e.score} scan=${s.score}`);
      }
    }
  });

  const maybe = FULL ? test : test.skip;
  maybe(
    "ALL 2,598,960 five-card combinations agree (full gate)",
    () => {
      const all = newDeck();
      let checked = 0;
      for (let a = 0; a < 48; a++)
        for (let b = a + 1; b < 49; b++)
          for (let c = b + 1; c < 50; c++)
            for (let d = c + 1; d < 51; d++)
              for (let e = d + 1; e < 52; e++) {
                const hand = [all[a]!, all[b]!, all[c]!, all[d]!, all[e]!];
                const r1 = evaluate(hand);
                const r2 = scanEvaluate(hand);
                if (r1.score !== r2.score) {
                  throw new Error(
                    `MISMATCH at ${hand.map(cardToString).join(" ")} ${r1.score} vs ${r2.score}`
                  );
                }
                checked++;
              }
      expect(checked).toBe(2598960);
    },
    300_000
  );
});
