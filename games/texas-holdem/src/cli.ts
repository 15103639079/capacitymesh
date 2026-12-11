// Terminal runner for local play/debug. NEW (no upstream source).

import { createGame, rebuyBusted, DEFAULT_SETTINGS } from "./engine/gamestate";
import { playHand } from "./engine/hand";
import { formatHand, evaluate } from "./domain/evaluator";
import { cardToString } from "./domain/cards";
import { randomBot, callingStation, rock } from "../examples/bots";

const hands = Number(process.argv[2] ?? 1);

const gs = createGame(
  [
    { id: "a", name: "Alice", bot: randomBot() },
    { id: "b", name: "Bob", bot: callingStation() },
    { id: "c", name: "Carol", bot: rock },
    { id: "d", name: "Dave", bot: randomBot() },
  ],
  DEFAULT_SETTINGS
);

for (let i = 0; i < hands; i++) {
  rebuyBusted(gs);
  const result = playHand(gs);
  console.log(`\n=== hand ${gs.handNumber} ===`);
  if (result.foldWinner) {
    const w = gs.players.find((p) => p.id === result.foldWinner)!;
    console.log(`${w.name} wins ${result.awards[0]?.amount} — everyone folded`);
  } else {
    console.log(`board: ${gs.board.map(cardToString).join(" ")}`);
    for (const p of gs.players) {
      if (!p.folded) {
        const rank = evaluate([...p.cards, ...gs.board]);
        console.log(
          `  ${p.name} [${p.cards.map(cardToString).join(" ")}] → ${formatHand(rank)}`
        );
      }
    }
    for (const a of result.awards) {
      const w = gs.players.find((p) => p.id === a.playerId)!;
      console.log(`  ${w.name} receives ${a.amount}`);
    }
  }
}

console.log("\n=== final stacks ===");
for (const p of gs.players) console.log(`  ${p.name}: ${p.chips}`);
