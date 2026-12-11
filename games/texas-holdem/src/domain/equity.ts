// Monte Carlo equity estimation over the shared evaluator. [新]
// Standard MC technique (random rollouts); hand comparison reuses evaluate().

import { Card, newDeck, shuffle } from "./cards";
import { evaluate } from "./evaluator";

export interface EquityResult {
  /** average pot share 0..1 (ties split fairly) */
  equity: number;
  /** frequency of winning the whole pot alone */
  win: number;
  /** frequency of sharing the pot (any tie) */
  tie: number;
  lose: number;
}

/**
 * Estimate hero's equity vs `opponents` random hands, given known board cards.
 * Remaining board cards and opponent holes are rolled out at random each iteration.
 */
export function estimateEquity(
  hero: Card[],
  board: Card[],
  opponents: number,
  iterations = 1500,
  random: () => number = Math.random
): EquityResult {
  if (opponents < 0) throw new Error("opponents must be >= 0");
  const need = 5 - board.length;
  const dead = new Set([...hero, ...board].map((c) => `${c.rank}${c.suit}`));
  const pool = newDeck().filter((c) => !dead.has(`${c.rank}${c.suit}`));

  let win = 0;
  let tie = 0;
  let lose = 0;
  let share = 0;

  for (let it = 0; it < iterations; it++) {
    const d = shuffle(pool.slice(), random);
    let i = 0;
    const fullBoard = board.slice();
    for (let k = 0; k < need; k++) fullBoard.push(d[i++]!);

    const heroScore = evaluate([...hero, ...fullBoard]).score;
    let max = heroScore;
    let winners = 1;
    for (let o = 0; o < opponents; o++) {
      const s = evaluate([d[i++]!, d[i++]!, ...fullBoard]).score;
      if (s > max) {
        max = s;
        winners = 1;
      } else if (s === max) {
        winners++;
      }
    }

    if (heroScore < max) {
      lose++;
    } else {
      share += 1 / winners;
      if (winners === 1) win++;
      else tie++;
    }
  }

  return {
    equity: share / iterations,
    win: win / iterations,
    tie: tie / iterations,
    lose: lose / iterations,
  };
}
