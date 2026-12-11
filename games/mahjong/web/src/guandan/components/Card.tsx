import type { Card as CardT, Hand } from "../../../../../guandan/src/game/types";
import { Rank } from "../../../../../guandan/src/game/types";
import { getHandType } from "../../../../../guandan/src/game/rules";
import { cardFaceUrl, cardBackUrl } from "../../../../../guandan/src/assets/cards";
import type { T } from "../i18n";

export function rankLabel(rank: Rank, lang: "zh" | "en" = "zh"): string {
  if (rank === Rank.SmallJoker) return lang === "zh" ? "小王" : "SJ";
  if (rank === Rank.BigJoker) return lang === "zh" ? "大王" : "BJ";
  if (rank === Rank.Jack) return "J";
  if (rank === Rank.Queen) return "Q";
  if (rank === Rank.King) return "K";
  if (rank === Rank.Ace) return "A";
  return String(rank);
}

interface Props {
  card: CardT;
  size?: "sm" | "md" | "lg";
  selected?: boolean;
  hint?: boolean;
  onClick?: () => void;
  level?: number;
  t: T;
  lang?: "zh" | "en";
}

const SIZES = {
  sm: { w: 34, h: 50, rank: 12, suit: 11 },
  md: { w: 48, h: 72, rank: 16, suit: 15 },
  lg: { w: 62, h: 92, rank: 20, suit: 18 },
};

export function CardFace({ card, size = "md", selected, hint, onClick, level, t }: Props) {
  const s = SIZES[size];
  const wild = level !== undefined && card.isWild;
  const cls = ["pcard", selected ? "selected" : "", hint ? "hint" : "", wild ? "wild" : ""].filter(Boolean).join(" ");

  return (
    <div
      className={cls}
      style={{ width: s.w, height: s.h }}
      onClick={onClick}
      title={wild ? t.wildTitle : level !== undefined && card.isLevelCard ? t.levelTitle : undefined}
    >
      <img src={cardFaceUrl(card)} alt="" draggable={false} className="block w-full h-full" />
      {wild && (
        <span className="absolute top-0.5 right-0.5 bg-gold-500 text-slate-900 text-[8px] font-black rounded-[3px] px-[3px] py-px">
          {t.wildBadge}
        </span>
      )}
      {level !== undefined && card.isLevelCard && !wild && (
        <span className="absolute top-0.5 right-0.5 bg-black/45 text-white text-[8px] font-black rounded-[3px] px-[3px] py-px">
          {t.levelBadge}
        </span>
      )}
    </div>
  );
}

export function CardBack({ size = "sm" }: { size?: "sm" | "md" | "lg" }) {
  const s = SIZES[size];
  return (
    <div className="pcard back" style={{ width: s.w, height: s.h }}>
      <img src={cardBackUrl()} alt="" draggable={false} className="block w-full h-full" />
    </div>
  );
}

/** 选牌牌型提示（出牌前） */
export function describeSelection(cards: CardT[], level: number, t: T): string {
  if (cards.length === 0) return "";
  const hand: Hand | null = getHandType(cards, level);
  if (!hand) return t.handNames.Single === "单张" ? "不是合法牌型" : "Illegal hand";
  const name = t.handNames[hand.type] ?? hand.type;
  return hand.type === "Bomb" && hand.bombCount ? `${name} (${hand.bombCount})` : name;
}
