// Player state machine. adapted from:
//   poker-holdem-engine create.js  (pay / fold / restore / showdown / talk)
//   PokerServer PlayerStatus enum

import { Card } from "./cards";
import { resolveBet, BetContext, ResolvedAction } from "./betting";

export type PlayerStatus =
  | "active"
  | "fold"
  | "all-in"
  | "sitting-out"
  | "out"; // busted from tournament / cashed out

export interface Player {
  readonly id: string;
  readonly name: string;
  chips: number;
  cards: Card[];
  /** total contributed this hand */
  bet: number;
  /** contributed this street */
  roundBet: number;
  folded: boolean;
  allIn: boolean;
  sittingOut: boolean;
  /** voluntarily acted this street (raise-lock / BB option) */
  alreadyActed: boolean;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
}

export function createPlayer(id: string, name: string, chips: number): Player {
  return {
    id,
    name,
    chips,
    cards: [],
    bet: 0,
    roundBet: 0,
    folded: false,
    allIn: false,
    sittingOut: false,
    alreadyActed: false,
    isDealer: false,
    isSmallBlind: false,
    isBigBlind: false,
  };
}

/** PE restore(): reset per-hand fields; keep chips unless rebuy */
export function resetForNewHand(p: Player): void {
  p.cards = [];
  p.bet = 0;
  p.roundBet = 0;
  p.folded = p.sittingOut || p.chips <= 0;
  p.allIn = false;
  p.alreadyActed = false;
  p.isDealer = false;
  p.isSmallBlind = false;
  p.isBigBlind = false;
}

/** PE pay(): forced bets (blinds/antes) — never sets alreadyActed (BB option!) */
export function payForced(p: Player, amount: number): number {
  const amt = Math.max(0, Math.min(p.chips, Math.floor(amount)));
  p.chips -= amt;
  p.bet += amt;
  p.roundBet += amt;
  if (p.chips === 0) p.allIn = true;
  return amt;
}

export function fold(p: Player): void {
  p.folded = true;
}

/**
 * PE payBet(): apply a voluntary action. `requested` = chips to add now.
 * Returns the resolved action so the engine can update gamestate.
 */
export function payBet(
  p: Player,
  requested: number,
  ctx: Omit<BetContext, "playerChips" | "alreadyActed">,
  table: {
    currentBet: number;
    onReopen: () => void;
  }
): ResolvedAction {
  const action = resolveBet(requested, {
    ...ctx,
    playerChips: p.chips,
    alreadyActed: p.alreadyActed,
  });

  if (action.kind === "fold") {
    fold(p);
    return action;
  }

  p.alreadyActed = true;

  if (action.amount > 0) {
    const amt = Math.min(p.chips, action.amount);
    p.chips -= amt;
    p.bet += amt;
    p.roundBet += amt;
    if (p.chips === 0) p.allIn = true;
    if (action.reopens) table.onReopen();
    if (action.reopens && p.roundBet > table.currentBet) {
      // caller will set currentBet = p.roundBet
    }
  }

  return action;
}

export function statusOf(p: Player): PlayerStatus {
  if (p.sittingOut) return "sitting-out";
  if (p.folded) return "fold";
  if (p.allIn || p.chips === 0) return "all-in";
  return "active";
}
