// Single mutable state object + derived helpers. adapted from:
//   poker-holdem-engine tournament.js (gamestate + derived getters)
//   PokerServer HandEntity/Game data shape

import { Card, newDeck, shuffle, deal } from "../domain/cards";
import { Player, createPlayer, resetForNewHand, payForced } from "../domain/player";

export type Street = "preflop" | "flop" | "turn" | "river" | "showdown";

export interface GameSettings {
  smallBlind: number;
  bigBlind: number;
  buyIn: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  smallBlind: 5,
  bigBlind: 10,
  buyIn: 1000,
};

export type Bot = (view: {
  player: Player;
  toCall: number;
  minRaise: number;
  pot: number;
  board: Card[];
  street: Street;
  currentBet: number;
  players: { name: string; chips: number; bet: number; folded: boolean; allIn: boolean }[];
}) => number; // returns chips to add now (>=0), or negative → fold

export interface GameState {
  settings: GameSettings;
  players: Player[];
  bots: Map<string, Bot>;
  buttonIndex: number;
  handNumber: number;

  deck: Card[];
  board: Card[];
  street: Street;

  pot: number;
  currentBet: number;
  lastRaiseSize: number;
  toAct: number;
  lastAwards: { playerId: string; amount: number }[] | null;
  log: string[];
}

export function createGame(
  playerSpecs: { id: string; name: string; chips?: number; bot?: Bot }[],
  settings: GameSettings = DEFAULT_SETTINGS
): GameState {
  const players: Player[] = [];
  const bots = new Map<string, Bot>();
  for (const spec of playerSpecs) {
    players.push(createPlayer(spec.id, spec.name, spec.chips ?? settings.buyIn));
    if (spec.bot) bots.set(spec.id, spec.bot);
  }
  return {
    settings,
    players,
    bots,
    buttonIndex: 0,
    handNumber: 0,
    deck: [],
    board: [],
    street: "preflop",
    pot: 0,
    currentBet: 0,
    lastRaiseSize: 0,
    toAct: -1,
    lastAwards: null,
    log: [],
  };
}

export function livePlayers(gs: GameState): Player[] {
  return gs.players.filter((p) => !p.folded && !p.sittingOut);
}

export function canAct(p: Player): boolean {
  return !p.folded && !p.sittingOut && !p.allIn && p.chips > 0;
}

export function nextSeat(gs: GameState, from: number, pred: (p: Player) => boolean): number {
  const n = gs.players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n;
    if (pred(gs.players[idx]!)) return idx;
  }
  return -1;
}

/**
 * Begin a new hand: reset, rotate button, shuffle, deal, post blinds.
 * adapted from: PE setup task chain; PS startNewHand (HU button=SB, short blinds)
 */
export function startHand(gs: GameState, random: () => number = Math.random): void {
  gs.handNumber++;
  gs.board = [];
  gs.lastAwards = null;
  gs.pot = 0;
  gs.currentBet = 0;
  gs.lastRaiseSize = 0;
  gs.street = "preflop";
  gs.log.push(`--- hand ${gs.handNumber} ---`);

  for (const p of gs.players) resetForNewHand(p);

  const inHand = gs.players.filter((p) => !p.folded && !p.sittingOut);
  if (inHand.length < 2) throw new Error("not enough players");

  gs.buttonIndex = nextSeat(gs, gs.buttonIndex, (p) => !p.folded && !p.sittingOut);

  gs.deck = shuffle(newDeck(), random);
  for (const p of gs.players) {
    if (p.folded) continue;
    const d = deal(gs.deck, 2);
    p.cards = d.dealt;
    gs.deck = d.rest;
  }

  const n = inHand.length;
  const sbIdx =
    n === 2 ? gs.buttonIndex : nextSeat(gs, gs.buttonIndex, (p) => !p.folded && !p.sittingOut);
  const bbIdx = nextSeat(gs, sbIdx, (p) => !p.folded && !p.sittingOut);

  const sb = gs.players[sbIdx]!;
  const bb = gs.players[bbIdx]!;
  sb.isSmallBlind = true;
  bb.isBigBlind = true;
  gs.players[gs.buttonIndex]!.isDealer = true;

  const sbPaid = payForced(sb, gs.settings.smallBlind);
  const bbPaid = payForced(bb, gs.settings.bigBlind);
  gs.pot += sbPaid + bbPaid;
  gs.currentBet = gs.settings.bigBlind;
  gs.lastRaiseSize = 0;

  gs.log.push(
    `blinds: ${sb.name} SB ${sbPaid}, ${bb.name} BB ${bbPaid}, button=${gs.players[gs.buttonIndex]!.name}`
  );

  gs.toAct = nextSeat(gs, bbIdx, canAct);
}

/** postflop street start: reset round bets, burn+deal board, action left of button */
export function startStreet(gs: GameState, street: Street): void {
  gs.street = street;
  gs.currentBet = 0;
  gs.lastRaiseSize = 0;
  for (const p of gs.players) {
    p.roundBet = 0;
    p.alreadyActed = false;
  }

  const n = street === "flop" ? 3 : street === "turn" || street === "river" ? 1 : 0;
  if (n > 0) {
    const d = deal(gs.deck, n);
    gs.board.push(...d.dealt);
    gs.deck = d.rest;
  }
  gs.log.push(`${street}: [${gs.board.map((c) => `${c.rank}${c.suit}`).join(" ")}]`);

  gs.toAct = nextSeat(gs, gs.buttonIndex, canAct);
}

/** cash-game rebuy: top up busted players to buyIn. returns chips added. */
export function rebuyBusted(gs: GameState): number {
  let added = 0;
  for (const p of gs.players) {
    if (p.chips < gs.settings.bigBlind) {
      const topUp = gs.settings.buyIn - p.chips;
      p.chips = gs.settings.buyIn;
      p.sittingOut = false;
      added += topUp;
    }
  }
  return added;
}
