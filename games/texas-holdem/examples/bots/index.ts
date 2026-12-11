// Example bots. adapted from: PE demo/players (r2d2/arale/bender/marvin)
import { Bot } from "../../src/engine/gamestate";

/** folds when facing a bet, otherwise checks */
export const rock: Bot = ({ toCall }) => (toCall === 0 ? 0 : -1);

/** calls any bet up to a cap, never raises */
export const callingStation = (cap = 1000): Bot =>
  ({ toCall, player }) => {
    if (toCall === 0) return 0;
    return toCall <= Math.min(cap, player.chips) ? toCall : -1;
  };

/** completely random legal-ish action */
export const randomBot = (rand: () => number = Math.random): Bot =>
  ({ toCall, player, minRaise }) => {
    const roll = rand();
    if (toCall === 0) {
      return roll < 0.5 ? 0 : minRaise + Math.floor(rand() * player.chips * 0.1);
    }
    if (roll < 0.3) return -1;
    if (roll < 0.7) return Math.min(toCall, player.chips);
    return Math.min(toCall + minRaise + Math.floor(rand() * 50), player.chips);
  };
