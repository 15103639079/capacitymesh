// Side-pot layering + payout. adapted from:
//   PokerServer PlayerUtil.resolveSidePot / refundOverbet / resolveDeadMoney / applyWinningAndChips
//   poker-holdem-engine assign-pot.js (odd chip → first winner left of button)

export interface Contribution {
  playerId: string;
  /** total chips put into the pot this hand */
  bet: number;
  /** hand score for showdown; null = folded (not eligible) */
  score: number | null;
}

export interface Award {
  playerId: string;
  amount: number;
}

export interface DistributeOpts {
  /** seat order (clockwise) */
  seatOrder?: string[];
  /** index of the button in seatOrder — odd chips go left of button first */
  buttonIndex?: number;
}

/**
 * Split contributions into layered pots and pay winners.
 * Uncalled excess is returned to the overbettor (PS refundOverbet).
 * Odd chips: first winner left of the button (PE assign-pot.js).
 * Dead money from all-folded layers: split among live hands (PS resolveDeadMoney).
 * Guarantees: sum(awards) === sum(contributions.bet).
 */
export function distributePots(cons: Contribution[], opts: DistributeOpts = {}): Award[] {
  if (cons.length === 0) return [];
  const originalTotal = cons.reduce((s, c) => s + Math.max(0, Math.floor(c.bet)), 0);
  const entries = cons.map((c) => ({ ...c, bet: Math.max(0, Math.floor(c.bet)) }));
  const payouts = new Map<string, number>();
  const add = (id: string, amt: number) => {
    if (amt !== 0) payouts.set(id, (payouts.get(id) ?? 0) + amt);
  };

  // --- refund uncalled overbet (PS refundOverbet) ---
  const sortedByBet = [...entries].sort((a, b) => b.bet - a.bet);
  if (sortedByBet.length >= 2 && sortedByBet[0]!.bet > sortedByBet[1]!.bet) {
    const diff = sortedByBet[0]!.bet - sortedByBet[1]!.bet;
    sortedByBet[0]!.bet -= diff;
    add(sortedByBet[0]!.playerId, diff);
  }

  // --- layered pots ---
  const withBet = entries.filter((e) => e.bet > 0);
  const levels = [...new Set(withBet.map((e) => e.bet))].sort((a, b) => a - b);
  let prev = 0;
  let deadMoney = 0;

  for (const level of levels) {
    const contributors = withBet.filter((e) => e.bet >= level);
    const layer = (level - prev) * contributors.length;
    prev = level;

    const eligible = contributors.filter((e) => e.score !== null);
    if (eligible.length === 0) {
      deadMoney += layer; // entire layer folded out — park for live hands
      continue;
    }

    const best = Math.max(...eligible.map((e) => e.score!));
    const winners = eligible.filter((e) => e.score === best);
    splitLayer(layer, winners.map((w) => w.playerId));
  }

  // --- PS resolveDeadMoney: parked dead money → all live hands who can win ---
  if (deadMoney > 0) {
    const live = entries.filter((e) => e.score !== null).map((e) => e.playerId);
    const recipients = live.length > 0 ? live : entries.map((e) => e.playerId);
    splitLayer(deadMoney, recipients);
  }

  // --- conservation guard (should be a no-op) ---
  let paid = 0;
  for (const v of payouts.values()) paid += v;
  if (paid !== originalTotal && entries.length > 0) {
    const recipients = entries
      .filter((e) => e.score !== null)
      .map((e) => e.playerId);
    const ids = recipients.length > 0 ? recipients : entries.map((e) => e.playerId);
    splitLayer(originalTotal - paid, ids);
  }

  return [...payouts.entries()]
    .filter(([, amt]) => amt > 0)
    .map(([playerId, amount]) => ({ playerId, amount }));

  function splitLayer(layer: number, winnerIds: string[]): void {
    if (winnerIds.length === 0 || layer <= 0) return;
    const share = Math.floor(layer / winnerIds.length);
    let rem = layer % winnerIds.length;
    for (const id of winnerIds) add(id, share);
    if (rem > 0) {
      for (const id of orderForOddChips(winnerIds, opts)) {
        add(id, 1);
        if (--rem === 0) break;
      }
    }
  }
}

/** order winners starting just left of the button (PE: "worst position" gets odd chip first) */
function orderForOddChips(winnerIds: string[], opts: DistributeOpts): string[] {
  const { seatOrder, buttonIndex } = opts;
  if (!seatOrder || buttonIndex === undefined) return winnerIds.slice();
  const start = (buttonIndex + 1) % seatOrder.length;
  const ordered: string[] = [];
  for (let i = 0; i < seatOrder.length; i++) {
    const id = seatOrder[(start + i) % seatOrder.length]!;
    if (winnerIds.includes(id)) ordered.push(id);
  }
  return ordered;
}

/** convenience: total of all bets (the pot size) */
export function potTotal(cons: Contribution[]): number {
  return cons.reduce((s, c) => s + c.bet, 0);
}
