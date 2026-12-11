// Betting legality. adapted from:
//   poker-holdem-engine create.js#payBet  (min-raise, short-raise, "can't raise yourself")
//   PokerServer PlayerActionServiceImpl   (isActionResolved)

export type ActionKind = "fold" | "check" | "call" | "raise" | "all-in";

export interface BetContext {
  /** chips still needed to match the current bet (>= 0) */
  toCall: number;
  /** size of the last raise this street; 0 = no raise yet */
  lastRaiseSize: number;
  /** big blind = min opening bet / min first raise increment */
  bigBlind: number;
  /** chips behind for the acting player */
  playerChips: number;
  /** true if player has already voluntarily bet/called this street
   *  ("you can't raise yourself"). blinds do NOT set this. BB option preserved. */
  alreadyActed: boolean;
}

export interface ResolvedAction {
  kind: ActionKind;
  /** chips to put in now */
  amount: number;
  /** for raise/all-in: how much the bet was raised BY (updates lastRaiseSize if reopens) */
  raiseSize: number;
  /** whether this action reopens action for others (clears their alreadyActed) */
  reopens: boolean;
}

/**
 * Resolve a requested chip amount into a legal action.
 * `requested` = chips the player wants to add now (PE `payBet` amount semantics).
 * Illegal requests never throw — they degrade the way live poker does:
 *   underpay → call, under-raise → call, overpay → all-in.
 */
export function resolveBet(requested: number, ctx: BetContext): ResolvedAction {
  const { toCall, lastRaiseSize, bigBlind, playerChips, alreadyActed } = ctx;

  if (requested <= 0 || requested > playerChips) {
    // 0 with nothing to call = check; 0 with something to call = fold.
    // request over stack is treated as all-in for stack (caller clamps).
    if (requested > playerChips) {
      return maybeAllIn(playerChips);
    }
    return toCall === 0
      ? { kind: "check", amount: 0, raiseSize: 0, reopens: false }
      : { kind: "fold", amount: 0, raiseSize: 0, reopens: false };
  }

  // partial call that isn't all-in is illegal → fold (PE falls back / folds)
  if (requested < toCall && requested < playerChips) {
    return { kind: "fold", amount: 0, raiseSize: 0, reopens: false };
  }

  if (requested === toCall) {
    return maybeAllIn(requested);
  }

  if (requested < toCall) {
    // short all-in (requested < toCall but == chips)
    return {
      kind: "all-in",
      amount: requested,
      raiseSize: 0,
      reopens: false,
    };
  }

  // requested > toCall → raise attempt (PE payBet raise branch)
  const minRaise = toCall + (lastRaiseSize || bigBlind);

  if (alreadyActed) {
    // "You can't raise yourself!" → degrade to call (or check)
    return toCall === 0
      ? { kind: "check", amount: 0, raiseSize: 0, reopens: false }
      : { kind: "call", amount: toCall, raiseSize: 0, reopens: false };
  }

  if (requested < minRaise) {
    if (requested < playerChips) {
      // under-raise and not all-in → call/check (PE fallback)
      return toCall === 0
        ? { kind: "check", amount: 0, raiseSize: 0, reopens: false }
        : { kind: "call", amount: toCall, raiseSize: 0, reopens: false };
    }
    // short all-in raise: allowed, does NOT reopen action (PE rule)
    return {
      kind: "all-in",
      amount: requested,
      raiseSize: requested - toCall,
      reopens: false,
    };
  }

  const raiseSize = requested - toCall;
  if (requested === playerChips) {
    return { kind: "all-in", amount: requested, raiseSize, reopens: true };
  }
  return { kind: "raise", amount: requested, raiseSize, reopens: true };

  function maybeAllIn(amt: number): ResolvedAction {
    if (amt === playerChips) {
      return {
        kind: "all-in",
        amount: amt,
        raiseSize: amt > toCall && !alreadyActed ? amt - toCall : 0,
        reopens: amt > toCall && !alreadyActed && amt - toCall >= (lastRaiseSize || bigBlind),
      };
    }
    return toCall === 0
      ? { kind: "check", amount: 0, raiseSize: 0, reopens: false }
      : { kind: "call", amount: toCall, raiseSize: 0, reopens: false };
  }
}

export interface RoundPlayer {
  folded: boolean;
  allIn: boolean;
  roundBet: number;
  alreadyActed: boolean;
}

/** adapted from: PE is-current-bet-session-completed.js */
export function isBettingRoundComplete(players: RoundPlayer[], currentBet: number): boolean {
  return players.every(
    (p) =>
      p.folded ||
      p.allIn ||
      (p.roundBet === currentBet && p.alreadyActed)
  );
}

/** adapted from: PokerServer isActionResolved */
export function isActionResolved(players: RoundPlayer[], currentBet: number): boolean {
  return players.every((p) => p.folded || p.allIn || p.roundBet === currentBet);
}
