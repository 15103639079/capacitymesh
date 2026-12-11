import type { Card as CardType, Hand } from '../game/types';
import { Rank } from '../game/types';
import { getHandType } from '../game/rules';
import { cardFaceUrl, cardBackUrl } from '../assets/cards';

export function rankLabel(rank: Rank): string {
  if (rank === Rank.SmallJoker) return '小王';
  if (rank === Rank.BigJoker) return '大王';
  if (rank === Rank.Jack) return 'J';
  if (rank === Rank.Queen) return 'Q';
  if (rank === Rank.King) return 'K';
  if (rank === Rank.Ace) return 'A';
  return String(rank);
}

interface Props {
  card: CardType;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  hint?: boolean;
  onClick?: () => void;
  level?: number;
}

const SIZES = {
  sm: { w: 34, h: 50 },
  md: { w: 48, h: 72 },
  lg: { w: 62, h: 92 },
};

export function CardFace({ card, size = 'md', selected, hint, onClick, level }: Props) {
  const s = SIZES[size];
  const wild = level !== undefined && card.isWild;
  const cls = ['pcard', selected ? 'selected' : '', hint ? 'hint' : '', wild ? 'wild' : ''].filter(Boolean).join(' ');

  return (
    <div
      className={cls}
      style={{ width: s.w, height: s.h }}
      onClick={onClick}
      title={wild ? '红心级牌·万能牌' : level !== undefined && card.isLevelCard ? '级牌' : undefined}
    >
      <img src={cardFaceUrl(card)} alt="" draggable={false} style={{ display: 'block', width: '100%', height: '100%' }} />
      {wild && (
        <div
          style={{
            position: 'absolute', top: 2, right: 2, background: '#d4af37', color: '#111',
            fontSize: 8, fontWeight: 700, borderRadius: 3, padding: '1px 3px',
          }}
        >
          配
        </div>
      )}
      {level !== undefined && card.isLevelCard && !wild && (
        <div
          style={{
            position: 'absolute', top: 2, right: 2, background: '#374151', color: '#fff',
            fontSize: 8, fontWeight: 700, borderRadius: 3, padding: '1px 3px',
          }}
        >
          级
        </div>
      )}
    </div>
  );
}

export function CardBack({ size = 'sm' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = SIZES[size];
  return (
    <div className="pcard back" style={{ width: s.w, height: s.h }}>
      <img src={cardBackUrl()} alt="" draggable={false} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
}

/** 判断一组选中牌的牌型描述，用于出牌前提示 */
export function describeSelection(cards: CardType[], level: number): string {
  if (cards.length === 0) return '';
  const hand: Hand | null = getHandType(cards, level);
  if (!hand) return '不是合法牌型';
  const names: Record<string, string> = {
    Single: '单张',
    Pair: '对子',
    Trips: '三张',
    TripsWithPair: '三带二',
    Straight: '顺子',
    Tube: '三连对',
    Plate: '钢板',
    Bomb: `${cards.length}张炸弹`,
    StraightFlush: '同花顺',
    FourKings: '天王炸',
  };
  return names[hand.type] ?? hand.type;
}
