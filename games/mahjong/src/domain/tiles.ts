// Tile model — 34 kinds (kind index 0..33) + 8 flower bonus tiles (34..41).
//   0-8   筒 pin  1-9   | 9-17  万 man 1-9 | 18-26 条 sou 1-9
//   27-33 字 honors: 东南西北中发白
// Physical identity is irrelevant — algorithms work on counts[34]; the wall is Kind[].

export const NUM_KINDS = 34;
export const HONOR_START = 27;
export type Kind = number; // 0..33 (flowers use 34..41)
export type Suit = "pin" | "man" | "sou" | "honor";
export type VoidSuit = "pin" | "man" | "sou"; // 定缺 cannot be honor

export const SUIT_IDS = [0, 1, 2, 3] as const; // pin, man, sou, honor

/** 0=pin 1=man 2=sou 3=honor */
export function suitIndex(k: Kind): 0 | 1 | 2 | 3 {
  return k < 9 ? 0 : k < 18 ? 1 : k < 27 ? 2 : 3;
}
export function suitOf(k: Kind): Suit {
  return (["pin", "man", "sou", "honor"] as const)[suitIndex(k)];
}
export function isHonor(k: Kind): boolean {
  return k >= HONOR_START;
}
export function isTerminal(k: Kind): boolean {
  return !isHonor(k) && (k % 9 === 0 || k % 9 === 8);
}
export function rankOf(k: Kind): number {
  return isHonor(k) ? k - HONOR_START + 1 : (k % 9) + 1; // honors 1-7 = 东南西北中发白
}
export function kindOf(suit: Suit, rank: number): Kind {
  const base = suit === "pin" ? 0 : suit === "man" ? 9 : suit === "sou" ? 18 : 27;
  return base + rank - 1;
}

export const HONOR_ZH = ["东", "南", "西", "北", "中", "发", "白"] as const;
export const HONOR_EN = ["East", "South", "West", "North", "Red", "Green", "White"] as const;
const SUIT_ZH = { pin: "筒", man: "万", sou: "条", honor: "" } as const;
const SUIT_EN = { pin: "Pin", man: "Man", sou: "Sou", honor: "" } as const;
const RANK_ZH = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"] as const;

export function tileLabel(k: Kind, lang: "zh" | "en"): string {
  if (k >= 34) {
    const flowersZh = ["春", "夏", "秋", "冬", "梅", "兰", "菊", "竹"];
    const flowersEn = ["Spring", "Summer", "Autumn", "Winter", "Plum", "Orchid", "Chrys", "Bamboo"];
    return lang === "zh" ? `花·${flowersZh[k - 34]}` : flowersEn[k - 34]!;
  }
  if (isHonor(k)) {
    const i = k - HONOR_START;
    return lang === "zh" ? HONOR_ZH[i]! : HONOR_EN[i]!;
  }
  return lang === "zh"
    ? `${RANK_ZH[rankOf(k)]}${SUIT_ZH[suitOf(k)]}`
    : `${rankOf(k)} ${SUIT_EN[suitOf(k)]}`;
}

/** Glyph shown on the tile face + color class. */
export function tileGlyph(k: Kind): { top: string; bottom: string; color: string } {
  if (k >= 34) return { top: "花", bottom: "", color: "#b45309" };
  if (isHonor(k)) {
    const i = k - HONOR_START;
    const color = i === 4 ? "#dc2626" : i === 5 ? "#16a34a" : i === 6 ? "#2563eb" : "#111827";
    return { top: HONOR_ZH[i]!, bottom: "", color };
  }
  const r = rankOf(k);
  const s = suitOf(k);
  const color = s === "man" ? "#dc2626" : s === "sou" ? "#15803d" : "#1d4ed8";
  return { top: RANK_ZH[r]!, bottom: SUIT_ZH[s], color };
}

export const DECK_SIZE = 136;
export const FLOWER_KINDS = 8;

/** 136-tile wall (or 144 with flowers 34..41, one each). */
export function newDeck(flowers: boolean): Kind[] {
  const deck: Kind[] = [];
  for (let k = 0; k < NUM_KINDS; k++) for (let i = 0; i < 4; i++) deck.push(k);
  if (flowers) for (let k = 34; k < 34 + FLOWER_KINDS; k++) deck.push(k);
  return deck;
}

export function shuffle<T>(arr: T[], random: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** mulberry32 — seeded determinism for record/replay. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function toCounts(tiles: Kind[]): number[] {
  const c = new Array<number>(NUM_KINDS).fill(0);
  for (const t of tiles) if (t < NUM_KINDS) c[t]!++;
  return c;
}

export function sortHand(tiles: Kind[]): Kind[] {
  return tiles.slice().sort((a, b) => a - b);
}

export function isFlower(k: Kind): boolean {
  return k >= 34;
}
