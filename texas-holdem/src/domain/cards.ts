// adapted from: ggpoker/deck/deck.go (Card/Suit/Deck model)
//               PokerServer Card.java / Rank.java / Suit.java
// Fisher-Yates uses node:crypto (hardened vs ggpoker math/rand)

export const SUITS = ["c", "d", "h", "s"] as const;
export type Suit = (typeof SUITS)[number];

/** 2..14 where 14 = Ace */
export type Rank = number;

export interface Card {
  readonly rank: Rank;
  readonly suit: Suit;
}

const RANK_CHARS: Record<number, string> = {
  2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8",
  9: "9", 10: "T", 11: "J", 12: "Q", 13: "K", 14: "A",
};
const CHAR_RANKS: Record<string, number> = Object.fromEntries(
  Object.entries(RANK_CHARS).map(([r, c]) => [c, Number(r)])
);

export function card(rank: Rank, suit: Suit): Card {
  if (rank < 2 || rank > 14) throw new Error(`invalid rank: ${rank}`);
  return { rank, suit };
}

/** "As", "Td", "2c" */
export function cardFromString(s: string): Card {
  const r = CHAR_RANKS[s[0]!.toUpperCase()];
  const suit = s[1]!.toLowerCase() as Suit;
  if (!r) throw new Error(`invalid card string: ${s}`);
  return card(r, suit);
}

export function cardToString(c: Card): string {
  return `${RANK_CHARS[c.rank]}${c.suit}`;
}

export function cardEquals(a: Card, b: Card): boolean {
  return a.rank === b.rank && a.suit === b.suit;
}

export function newDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) deck.push(card(rank, suit));
  }
  return deck;
}

/** Fisher-Yates using CSPRNG. adapted from: ggpoker deck.shuffle */
export function shuffle<T>(arr: T[], random: () => number = cryptoRandom): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function cryptoRandom(): number {
  // uniform in [0,1) from 53-bit crypto value
  const buf = new Uint32Array(2);
  require("node:crypto").randomFillSync(buf);
  return ((buf[0]! >>> 5) * 2 ** 26 + (buf[1]! >>> 6)) / 2 ** 53;
}

/** seeded RNG (mulberry32) for deterministic tests */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deal(deck: Card[], n: number): { dealt: Card[]; rest: Card[] } {
  if (n > deck.length) throw new Error("deck exhausted");
  return { dealt: deck.slice(0, n), rest: deck.slice(n) };
}

export function assertNoDuplicates(cards: Card[]): void {
  const seen = new Set<string>();
  for (const c of cards) {
    const k = cardToString(c);
    if (seen.has(k)) throw new Error(`duplicate card: ${k}`);
    seen.add(k);
  }
}
