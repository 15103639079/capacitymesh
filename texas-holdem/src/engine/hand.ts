// One full hand: betting rounds per street + showdown.
// Betting loop adapted from: PE bet-loop.js (do/while + shouldInterrupt via alreadyActed)
// Showdown adapted from: PS determineWinner + PE rank-hand/assign-pot
//
// Core is a Generator: yields an ActionPrompt whenever any player must decide.
// Drivers: playHand() feeds bot answers (CLI/tests); web UI feeds human clicks.

import { Card } from "../domain/cards";
import { evaluate } from "../domain/evaluator";
import { distributePots, Contribution } from "../domain/pot";
import { isBettingRoundComplete } from "../domain/betting";
import { payBet } from "../domain/player";
import {
  GameState, canAct, nextSeat, startHand, startStreet, livePlayers, Street,
} from "./gamestate";

export interface ActionPrompt {
  playerId: string;
  name: string;
  street: Street;
  toCall: number;
  minRaise: number;
  pot: number;
  currentBet: number;
  chips: number;
  holeCards: Card[];
  board: Card[];
}

export interface HandResult {
  awards: { playerId: string; amount: number }[];
  foldWinner: string | null;
}

/**
 * Play one hand, yielding whenever a player must act.
 * `gen.next(requested)` supplies chips to add (negative → fold).
 */
export function* runHand(
  gs: GameState,
  random: () => number = Math.random
): Generator<ActionPrompt, HandResult, number> {
  startHand(gs, random);

  let foldWinner = yield* runBettingRound(gs);
  if (foldWinner) return finishFoldWin(gs, foldWinner);

  for (const street of ["flop", "turn", "river"] as const) {
    if (livePlayers(gs).length < 2) break;
    const canAnyoneAct = gs.players.some(canAct);
    startStreet(gs, street);
    if (canAnyoneAct) {
      foldWinner = yield* runBettingRound(gs);
      if (foldWinner) return finishFoldWin(gs, foldWinner);
    }
  }
  return showdown(gs);
}

/** drive runHand with bot callbacks — same behavior as before */
export function playHand(gs: GameState, random: () => number = Math.random): HandResult {
  const gen = runHand(gs, random);
  let step = gen.next();
  let guard = 0;
  while (!step.done) {
    if (++guard > 500) throw new Error("hand did not terminate");
    const prompt = step.value;
    const bot = gs.bots.get(prompt.playerId);
    const requested = bot
      ? bot({
          player: {
            id: prompt.playerId,
            name: prompt.name,
            chips: prompt.chips,
            cards: prompt.holeCards,
            bet: 0,
            roundBet: 0,
            folded: false,
            allIn: false,
            sittingOut: false,
            alreadyActed: false,
            isDealer: false,
            isSmallBlind: false,
            isBigBlind: false,
          },
          toCall: prompt.toCall,
          minRaise: prompt.minRaise,
          pot: prompt.pot,
          board: prompt.board,
          street: prompt.street,
          currentBet: prompt.currentBet,
          players: gs.players.map((x) => ({
            name: x.name,
            chips: x.chips,
            bet: x.bet,
            folded: x.folded,
            allIn: x.allIn,
          })),
        })
      : prompt.toCall === 0
        ? 0
        : -1;
    step = gen.next(requested);
  }
  return step.value;
}

function* runBettingRound(gs: GameState): Generator<ActionPrompt, string | null, number> {
  let guard = 0;
  do {
    let idx = gs.toAct;
    const start = idx;
    let first = true;
    while (first || idx !== start) {
      first = false;
      if (idx < 0) break;
      const p = gs.players[idx]!;
      if (canAct(p)) {
        const toCall = Math.max(0, gs.currentBet - p.roundBet);
        const minRaise = toCall + (gs.lastRaiseSize || gs.settings.bigBlind);
        const requested = yield {
          playerId: p.id,
          name: p.name,
          street: gs.street,
          toCall,
          minRaise,
          pot: gs.pot,
          currentBet: gs.currentBet,
          chips: p.chips,
          holeCards: p.cards.slice(),
          board: gs.board.slice(),
        };
        applyAction(gs, idx, requested);
        const live = livePlayers(gs);
        if (live.length === 1) return live[0]!.id;
      }
      idx = nextSeat(gs, idx, () => true);
      if (isBettingRoundComplete(roundView(gs), gs.currentBet)) break;
    }
    gs.toAct = nextSeat(gs, gs.buttonIndex, canAct);
    if (++guard > 100) throw new Error("betting round did not terminate");
  } while (!isBettingRoundComplete(roundView(gs), gs.currentBet));
  return null;
}

function roundView(gs: GameState) {
  return gs.players.map((p) => ({
    folded: p.folded,
    allIn: p.allIn,
    roundBet: p.roundBet,
    alreadyActed: p.alreadyActed,
  }));
}

function applyAction(gs: GameState, idx: number, requested: number): void {
  const p = gs.players[idx]!;
  const toCall = Math.max(0, gs.currentBet - p.roundBet);

  const action = payBet(
    p,
    requested,
    {
      toCall,
      lastRaiseSize: gs.lastRaiseSize,
      bigBlind: gs.settings.bigBlind,
    },
    {
      currentBet: gs.currentBet,
      onReopen: () => {
        gs.players.forEach((x) => {
          x.alreadyActed = false;
        });
      },
    }
  );

  if (action.kind === "fold") {
    gs.log.push(`${p.name} fold`);
    return;
  }

  if (action.amount > 0) gs.pot += action.amount;

  if (p.roundBet > gs.currentBet) {
    gs.currentBet = p.roundBet;
    if (action.raiseSize > 0) gs.lastRaiseSize = action.raiseSize;
  }

  gs.log.push(`${p.name} ${action.kind}${action.amount ? ` ${action.amount}` : ""}`);
  gs.toAct = nextSeat(gs, idx, canAct);
}

function finishFoldWin(gs: GameState, winnerId: string): HandResult {
  const winner = gs.players.find((p) => p.id === winnerId)!;
  winner.chips += gs.pot;
  const awards = [{ playerId: winnerId, amount: gs.pot }];
  gs.log.push(`${winner.name} wins ${gs.pot} (fold)`);
  gs.lastAwards = awards;
  gs.pot = 0;
  return { awards, foldWinner: winnerId };
}

function showdown(gs: GameState): HandResult {
  const cons: Contribution[] = gs.players.map((p) => ({
    playerId: p.id,
    bet: p.bet,
    score: p.folded || p.sittingOut ? null : evaluate([...p.cards, ...gs.board]).score,
  }));

  const awards = distributePots(cons, {
    seatOrder: gs.players.map((p) => p.id),
    buttonIndex: gs.buttonIndex,
  });

  for (const a of awards) {
    const p = gs.players.find((x) => x.id === a.playerId)!;
    p.chips += a.amount;
    const rank = p.folded ? null : evaluate([...p.cards, ...gs.board]);
    gs.log.push(`${p.name} receives ${a.amount}${rank ? ` (${rank.name})` : ""}`);
  }

  gs.lastAwards = awards;
  gs.pot = 0;
  return { awards, foldWinner: null };
}
