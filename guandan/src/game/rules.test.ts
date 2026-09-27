import { describe, it, expect } from 'vitest';
import { createDeck, updateCardProperties } from './deck';
import { getHandType, compareHands, sortCards, getLogicValue } from './rules';
import { arrangeHand } from './arrange';
import { Bot } from './bot';
import { GuandanEngine, rankUnfinishedPlayers } from './engine';
import { Card, HandType, Rank, Suit } from './types';

function C(suit: Suit, rank: Rank, id?: string): Card {
  return { suit, rank, id: id ?? `${suit}-${rank}-${Math.random()}` };
}

describe('deck', () => {
  it('creates 108 cards', () => {
    expect(createDeck()).toHaveLength(108);
  });
  it('marks heart level as wild', () => {
    const cards = updateCardProperties(createDeck(), 2);
    const wilds = cards.filter((c) => c.isWild);
    expect(wilds.length).toBe(2); // two decks -> two ♥2
  });
});

describe('hand types', () => {
  const level = 2;
  it('single/pair/trips', () => {
    expect(getHandType([C(Suit.Spades, Rank.Five)], level)?.type).toBe(HandType.Single);
    expect(getHandType([C(Suit.Spades, Rank.Five), C(Suit.Hearts, Rank.Five)], level)?.type).toBe(HandType.Pair);
    expect(getHandType([C(Suit.Spades, Rank.Five), C(Suit.Hearts, Rank.Five), C(Suit.Clubs, Rank.Five)], level)?.type).toBe(HandType.Trips);
  });
  it('straight and A2345', () => {
    const s = [C(Suit.Spades, Rank.Two), C(Suit.Hearts, Rank.Three), C(Suit.Clubs, Rank.Four), C(Suit.Diamonds, Rank.Five), C(Suit.Spades, Rank.Ace)];
    expect(getHandType(s, level)?.type).toBe(HandType.Straight);
  });
  it('bomb 4 and straight flush', () => {
    const bomb = [C(Suit.Spades, Rank.Nine), C(Suit.Hearts, Rank.Nine), C(Suit.Clubs, Rank.Nine), C(Suit.Diamonds, Rank.Nine)];
    const h = getHandType(bomb, level);
    expect(h?.type).toBe(HandType.Bomb);
    expect(h?.bombCount).toBe(4);

    const sf = [C(Suit.Hearts, Rank.Three), C(Suit.Hearts, Rank.Four), C(Suit.Hearts, Rank.Five), C(Suit.Hearts, Rank.Six), C(Suit.Hearts, Rank.Seven)];
    expect(getHandType(sf, level)?.type).toBe(HandType.StraightFlush);
  });
  it('four kings', () => {
    const k = [C(Suit.Joker, Rank.SmallJoker, 'a'), C(Suit.Joker, Rank.SmallJoker, 'b'), C(Suit.Joker, Rank.BigJoker, 'c'), C(Suit.Joker, Rank.BigJoker, 'd')];
    expect(getHandType(k, level)?.type).toBe(HandType.FourKings);
  });
  it('straight flush beats any normal bomb', () => {
    const sf = getHandType([C(Suit.Hearts, 3 as Rank), C(Suit.Hearts, 4 as Rank), C(Suit.Hearts, 5 as Rank), C(Suit.Hearts, 6 as Rank), C(Suit.Hearts, 7 as Rank)], level)!;
    const bomb6 = getHandType([C(Suit.Spades, 9 as Rank), C(Suit.Hearts, 9 as Rank), C(Suit.Clubs, 9 as Rank), C(Suit.Diamonds, 9 as Rank), C(Suit.Spades, 9 as Rank, 'x'), C(Suit.Hearts, 9 as Rank, 'y')], level)!;
    expect(compareHands(sf, bomb6)).toBeGreaterThan(0);
    expect(compareHands(bomb6, sf)).toBeLessThan(0);
  });
  it('level card ranks above ace but below jokers', () => {
    expect(getLogicValue(Rank.Two, 2)).toBe(19);
    expect(getLogicValue(Rank.Ace, 2)).toBe(14);
    expect(getLogicValue(Rank.SmallJoker, 2)).toBe(20);
    expect(getLogicValue(Rank.BigJoker, 2)).toBe(21);
  });
  it('wild pair', () => {
    const lv = 2;
    const wild = { ...C(Suit.Hearts, Rank.Two), isWild: true };
    const five = C(Suit.Spades, Rank.Five);
    const h = getHandType([wild, five], lv);
    expect(h?.type).toBe(HandType.Pair);
  });
});

describe('arrange', () => {
  it('splits hand into groups', () => {
    const level = 2;
    const hand = updateCardProperties(
      [
        C(Suit.Spades, Rank.Three), C(Suit.Hearts, Rank.Three),
        C(Suit.Spades, Rank.Four), C(Suit.Hearts, Rank.Four), C(Suit.Clubs, Rank.Four),
        C(Suit.Spades, Rank.Ten),
      ],
      level
    );
    const groups = arrangeHand(hand, level);
    expect(groups.length).toBeGreaterThan(0);
    const total = groups.reduce((n, g) => n + g.cards.length, 0);
    expect(total).toBe(6);
  });
});

describe('bot', () => {
  it('beats a single with a higher single', () => {
    const level = 2;
    const hand = [C(Suit.Spades, Rank.King), C(Suit.Hearts, Rank.Three)];
    const bot = new Bot(hand.map((c) => ({ ...c })), level);
    const target = getHandType([C(Suit.Spades, Rank.Ten)], level)!;
    const move = bot.decideMove(target);
    expect(move).not.toBeNull();
    expect(move![0].rank).toBe(Rank.King);
  });
  it('keeps bombs for later', () => {
    const level = 2;
    const hand = [
      C(Suit.Spades, Rank.Nine), C(Suit.Hearts, Rank.Nine), C(Suit.Clubs, Rank.Nine), C(Suit.Diamonds, Rank.Nine),
      C(Suit.Spades, Rank.Three),
    ];
    const bot = new Bot(hand, level);
    const target = getHandType([C(Suit.Spades, Rank.Four)], level)!;
    const move = bot.decideMove(target);
    // 手牌多时宁可让过，也不拆炸弹去砸小单张
    expect(move).toBeNull();
  });
});

describe('rankUnfinishedPlayers', () => {
  it('ranks by remaining cards then distance', () => {
    // finished [0,1] double win; 2 has 3 cards, 3 has 5 cards -> 2 then 3
    expect(rankUnfinishedPlayers([0, 0, 3, 5], [0, 1])).toEqual([2, 3]);
  });
});

describe('engine snapshot', () => {
  it('caches snapshot reference for useSyncExternalStore', () => {
    const e = new GuandanEngine();
    const a = e.snapshot();
    expect(e.snapshot()).toBe(a);
  });
});

describe('sort', () => {
  it('sorts level card high', () => {
    const level = 5;
    const cards = [
      { ...C(Suit.Spades, Rank.Ace) },
      { ...C(Suit.Hearts, Rank.Five), isLevelCard: true },
      { ...C(Suit.Joker, Rank.BigJoker) },
    ];
    const sorted = sortCards(cards, level);
    expect(sorted[0].rank).toBe(Rank.BigJoker);
  });
});
