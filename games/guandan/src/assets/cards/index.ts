// 牌面素材：AustinGabriel/Public-Domain-and-CC0-Playing-Cards (CC0-1.0 公共领域)
// 经典矢量扑克风格，54 张牌面 + 蓝/红牌背。按牌取 URL，两端 UI 共用。
/// <reference path="./svg.d.ts" />
import { Rank, Suit, type Card } from "../../game/types";

import img_10_of_clubs from "./10_of_clubs.svg";
import img_10_of_diamonds from "./10_of_diamonds.svg";
import img_10_of_hearts from "./10_of_hearts.svg";
import img_10_of_spades from "./10_of_spades.svg";
import img_2_of_clubs from "./2_of_clubs.svg";
import img_2_of_diamonds from "./2_of_diamonds.svg";
import img_2_of_hearts from "./2_of_hearts.svg";
import img_2_of_spades from "./2_of_spades.svg";
import img_3_of_clubs from "./3_of_clubs.svg";
import img_3_of_diamonds from "./3_of_diamonds.svg";
import img_3_of_hearts from "./3_of_hearts.svg";
import img_3_of_spades from "./3_of_spades.svg";
import img_4_of_clubs from "./4_of_clubs.svg";
import img_4_of_diamonds from "./4_of_diamonds.svg";
import img_4_of_hearts from "./4_of_hearts.svg";
import img_4_of_spades from "./4_of_spades.svg";
import img_5_of_clubs from "./5_of_clubs.svg";
import img_5_of_diamonds from "./5_of_diamonds.svg";
import img_5_of_hearts from "./5_of_hearts.svg";
import img_5_of_spades from "./5_of_spades.svg";
import img_6_of_clubs from "./6_of_clubs.svg";
import img_6_of_diamonds from "./6_of_diamonds.svg";
import img_6_of_hearts from "./6_of_hearts.svg";
import img_6_of_spades from "./6_of_spades.svg";
import img_7_of_clubs from "./7_of_clubs.svg";
import img_7_of_diamonds from "./7_of_diamonds.svg";
import img_7_of_hearts from "./7_of_hearts.svg";
import img_7_of_spades from "./7_of_spades.svg";
import img_8_of_clubs from "./8_of_clubs.svg";
import img_8_of_diamonds from "./8_of_diamonds.svg";
import img_8_of_hearts from "./8_of_hearts.svg";
import img_8_of_spades from "./8_of_spades.svg";
import img_9_of_clubs from "./9_of_clubs.svg";
import img_9_of_diamonds from "./9_of_diamonds.svg";
import img_9_of_hearts from "./9_of_hearts.svg";
import img_9_of_spades from "./9_of_spades.svg";
import img_ace_of_clubs from "./ace_of_clubs.svg";
import img_ace_of_diamonds from "./ace_of_diamonds.svg";
import img_ace_of_hearts from "./ace_of_hearts.svg";
import img_ace_of_spades from "./ace_of_spades.svg";
import img_back_blue from "./back_blue.svg";
import img_back_red from "./back_red.svg";
import img_black_joker from "./black_joker.svg";
import img_jack_of_clubs from "./jack_of_clubs.svg";
import img_jack_of_diamonds from "./jack_of_diamonds.svg";
import img_jack_of_hearts from "./jack_of_hearts.svg";
import img_jack_of_spades from "./jack_of_spades.svg";
import img_king_of_clubs from "./king_of_clubs.svg";
import img_king_of_diamonds from "./king_of_diamonds.svg";
import img_king_of_hearts from "./king_of_hearts.svg";
import img_king_of_spades from "./king_of_spades.svg";
import img_queen_of_clubs from "./queen_of_clubs.svg";
import img_queen_of_diamonds from "./queen_of_diamonds.svg";
import img_queen_of_hearts from "./queen_of_hearts.svg";
import img_queen_of_spades from "./queen_of_spades.svg";
import img_red_joker from "./red_joker.svg";

const urls: Record<string, string> = {
  "10_of_clubs": img_10_of_clubs,
  "10_of_diamonds": img_10_of_diamonds,
  "10_of_hearts": img_10_of_hearts,
  "10_of_spades": img_10_of_spades,
  "2_of_clubs": img_2_of_clubs,
  "2_of_diamonds": img_2_of_diamonds,
  "2_of_hearts": img_2_of_hearts,
  "2_of_spades": img_2_of_spades,
  "3_of_clubs": img_3_of_clubs,
  "3_of_diamonds": img_3_of_diamonds,
  "3_of_hearts": img_3_of_hearts,
  "3_of_spades": img_3_of_spades,
  "4_of_clubs": img_4_of_clubs,
  "4_of_diamonds": img_4_of_diamonds,
  "4_of_hearts": img_4_of_hearts,
  "4_of_spades": img_4_of_spades,
  "5_of_clubs": img_5_of_clubs,
  "5_of_diamonds": img_5_of_diamonds,
  "5_of_hearts": img_5_of_hearts,
  "5_of_spades": img_5_of_spades,
  "6_of_clubs": img_6_of_clubs,
  "6_of_diamonds": img_6_of_diamonds,
  "6_of_hearts": img_6_of_hearts,
  "6_of_spades": img_6_of_spades,
  "7_of_clubs": img_7_of_clubs,
  "7_of_diamonds": img_7_of_diamonds,
  "7_of_hearts": img_7_of_hearts,
  "7_of_spades": img_7_of_spades,
  "8_of_clubs": img_8_of_clubs,
  "8_of_diamonds": img_8_of_diamonds,
  "8_of_hearts": img_8_of_hearts,
  "8_of_spades": img_8_of_spades,
  "9_of_clubs": img_9_of_clubs,
  "9_of_diamonds": img_9_of_diamonds,
  "9_of_hearts": img_9_of_hearts,
  "9_of_spades": img_9_of_spades,
  "ace_of_clubs": img_ace_of_clubs,
  "ace_of_diamonds": img_ace_of_diamonds,
  "ace_of_hearts": img_ace_of_hearts,
  "ace_of_spades": img_ace_of_spades,
  "back_blue": img_back_blue,
  "back_red": img_back_red,
  "black_joker": img_black_joker,
  "jack_of_clubs": img_jack_of_clubs,
  "jack_of_diamonds": img_jack_of_diamonds,
  "jack_of_hearts": img_jack_of_hearts,
  "jack_of_spades": img_jack_of_spades,
  "king_of_clubs": img_king_of_clubs,
  "king_of_diamonds": img_king_of_diamonds,
  "king_of_hearts": img_king_of_hearts,
  "king_of_spades": img_king_of_spades,
  "queen_of_clubs": img_queen_of_clubs,
  "queen_of_diamonds": img_queen_of_diamonds,
  "queen_of_hearts": img_queen_of_hearts,
  "queen_of_spades": img_queen_of_spades,
  "red_joker": img_red_joker,
};

function pick(name: string): string {
  return urls[name] ?? "";
}

const SUIT_NAME: Record<number, string> = {
  [Suit.Spades]: "spades",
  [Suit.Hearts]: "hearts",
  [Suit.Clubs]: "clubs",
  [Suit.Diamonds]: "diamonds",
};

const RANK_NAME: Record<number, string> = {
  [Rank.Two]: "2",
  [Rank.Three]: "3",
  [Rank.Four]: "4",
  [Rank.Five]: "5",
  [Rank.Six]: "6",
  [Rank.Seven]: "7",
  [Rank.Eight]: "8",
  [Rank.Nine]: "9",
  [Rank.Ten]: "10",
  [Rank.Jack]: "jack",
  [Rank.Queen]: "queen",
  [Rank.King]: "king",
  [Rank.Ace]: "ace",
};

/** 一张牌的正面素材 URL（小王=黑 joker，大王=红 joker） */
export function cardFaceUrl(card: Card): string {
  if (card.suit === Suit.Joker) {
    return pick(card.rank === Rank.BigJoker ? "red_joker" : "black_joker");
  }
  const rank = RANK_NAME[card.rank];
  const suit = SUIT_NAME[card.suit];
  return rank && suit ? pick(`${rank}_of_${suit}`) : "";
}

/** 牌背素材 URL（蓝色花纹） */
export function cardBackUrl(variant: "blue" | "red" = "blue"): string {
  return pick(variant === "red" ? "back_red" : "back_blue");
}
