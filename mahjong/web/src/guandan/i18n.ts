// 掼蛋 UI 双语文案。引擎提示/日志原文为中文，localizeNotice 兜底转译。

export type Lang = "zh" | "en";

const zh = {
  title: "掼蛋",
  subtitle: "四人两队 · 从 2 打到 A · 进贡还贡",
  rules1: "你坐南（与北家一队），从 2 打到 A。",
  rules2: "双扣升 3 级，三游升 2 级，保级升 1 级。",
  rules3: "红心级牌是万能牌，同花顺大于一切普通炸弹。",
  start: "开始对局",
  home: "主页",
  newMatch: "重开",
  arrange: "理牌",
  handInfo: (n: number, level: string) => `第 ${n} 局 · 级牌 ${level}`,
  teamNS: "南北",
  teamEW: "东西",
  yours: "你队",
  cardsLeft: (n: number) => `${n} 张`,
  freePlay: "你的回合 · 自由出牌",
  mustFollow: "你的回合 · 需管上",
  waitingFor: (name: string) => `等待 ${name}…`,
  tributePhase: "进贡阶段…",
  returnPhase: "还贡阶段…",
  autoNext: "3 秒后自动开局",
  nextRound: "下一局",
  rematch: "再来一场",
  play: "出牌",
  pass: "不出",
  hint: "提示",
  reselect: "重选",
  tribute: "进贡",
  returnBtn: "还贡",
  tributePick: "请选择最大的牌进贡",
  returnPick: "请选择还贡的牌（10 及以下，非级牌）",
  positions: ["头游", "二游", "三游", "末游"],
  seatNames: ["你", "西家", "北家", "东家"],
  passTag: "不出",
  levelBadge: "级",
  wildBadge: "配",
  wildTitle: "红心级牌·万能牌",
  levelTitle: "级牌",
  handNames: {
    Single: "单张", Pair: "对子", Trips: "三张", TripsWithPair: "三带二",
    Straight: "顺子", Tube: "三连对", Plate: "钢板", Bomb: "炸弹",
    StraightFlush: "同花顺", FourKings: "天王炸",
  } as Record<string, string>,
};

const en: typeof zh = {
  title: "GUANDAN",
  subtitle: "2v2 · Climb from 2 to A · Tribute & return",
  rules1: "You sit South (with North), climbing 2 → A.",
  rules2: "Double-out +3, 2nd-3rd +2, hold +1.",
  rules3: "Heart level cards are wild; straight flushes beat all bombs.",
  start: "Start Match",
  home: "Home",
  newMatch: "Restart",
  arrange: "Sort",
  handInfo: (n: number, level: string) => `Hand ${n} · level ${level}`,
  teamNS: "N-S",
  teamEW: "E-W",
  yours: "yours",
  cardsLeft: (n: number) => `${n} cards`,
  freePlay: "Your turn · free play",
  mustFollow: "Your turn · must beat",
  waitingFor: (name: string) => `Waiting ${name}…`,
  tributePhase: "Tribute phase…",
  returnPhase: "Return phase…",
  autoNext: "next hand in 3s",
  nextRound: "Next Hand",
  rematch: "Rematch",
  play: "Play",
  pass: "Pass",
  hint: "Hint",
  reselect: "Clear",
  tribute: "Tribute",
  returnBtn: "Return",
  tributePick: "Tribute your largest card",
  returnPick: "Return a card (≤10, not level)",
  positions: ["1st", "2nd", "3rd", "4th"],
  seatNames: ["You", "West", "North", "East"],
  passTag: "Pass",
  levelBadge: "L",
  wildBadge: "W",
  wildTitle: "Heart level card · wild",
  levelTitle: "Level card",
  handNames: {
    Single: "Single", Pair: "Pair", Trips: "Trips", TripsWithPair: "Full house",
    Straight: "Straight", Tube: "Tube", Plate: "Plate", Bomb: "Bomb",
    StraightFlush: "Straight flush", FourKings: "Four Kings",
  },
};

export const DICT: Record<Lang, typeof zh> = { zh, en };
export type T = typeof zh;

/** 牌型描述（zh 沿用引擎文案，en 用牌型表） */
export function handDesc(type: string, bombCount: number | undefined, t: T): string {
  const name = t.handNames[type] ?? type;
  return type === "Bomb" && bombCount ? `${name} (${bombCount})` : name;
}

/** 引擎提示/结算文案的中→英兜底转译 */
export function localizeNotice(line: string, lang: Lang): string {
  if (lang === "zh") return line;
  let s = line;
  const MAP: [RegExp, string][] = [
    [/抗贡！双大王在手，免除进贡/g, "Tribute refused! Double Big Jokers"],
    [/抗贡成功，免除进贡/g, "Tribute refused — double Big Jokers"],
    [/必须进贡最大的牌/g, "Must tribute your largest card"],
    [/还贡只能出 10 及以下，且不能是级牌/g, "Return must be ≤10 and not a level card"],
    [/没有可还的小牌时，必须还最小的一张/g, "No small cards — return your smallest"],
    [/上局打平，本局不进贡/g, "Draw last hand — no tribute"],
    [/进贡最大者 .* 先出/, "Highest tribute leads"],
    [/南北（你队）/g, "N-S (you)"],
    [/东西（对手）/g, "E-W (rivals)"],
    [/双扣/g, "double-out"],
    [/三游升2级/g, "2nd+3rd"],
    [/保级/g, "hold"],
    [/打到 A 并连胜两局，赢得整场！/g, "reached A with 2 straight — match won!"],
    [/已到 A，还需连胜一局才能收官/g, "at A — one more win to close"],
    [/级/g, " level "],
  ];
  for (const [re, rep] of MAP) s = s.replace(re, rep);
  return s;
}
