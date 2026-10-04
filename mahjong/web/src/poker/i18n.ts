export type Lang = "zh" | "en";

const zh = {
  you: "你",
  title: "德州扑克",
  handInfo: (n: number) => `第 ${n} 手 · 盲注 5/10`,
  start: "开始游戏",
  subtitle: "6 人桌 · 你 + 5 位玩家 · 筹码不足自动补满",
  yourTurn: "轮到你",
  toCall: "待跟",
  yourStack: "你的筹码",
  fold: "弃牌",
  check: "过牌",
  call: (n: number) => `跟注 ${n}`,
  allIn: (n: number) => `全下 ${n}`,
  raiseHint: "加注金额",
  raiseTo: "加注到",
  halfPot: "½ 池",
  potBtn: "底池",
  raiseBtn: (n: number) => `加注到 ${n}`,
  waiting: "· · ·",
  streets: { preflop: "翻牌前", flop: "翻牌", turn: "转牌", river: "河牌", showdown: "摊牌" } as Record<string, string>,
  wins: "赢得",
  foldWin: "其余玩家全部弃牌",
  next: "下一手 →",
  allInBadge: "全下",
  deal: "发牌",
  handStrength: "牌型",
  winRate: "胜率",
  dealer: "庄家",
  sb: "小盲",
  bb: "大盲",
  timer: (n: number) => `${n}秒`,
  home: "主页",
  continueGame: "继续游戏",
  newGame: "新游戏",
};

const en: typeof zh = {
  you: "You",
  title: "TEXAS HOLD'EM",
  handInfo: (n: number) => `Hand ${n} · Blinds 5/10`,
  start: "Start Game",
  subtitle: "6-max · You + 5 players · Auto top-up",
  yourTurn: "Your turn",
  toCall: "To call",
  yourStack: "Stack",
  fold: "Fold",
  check: "Check",
  call: (n: number) => `Call ${n}`,
  allIn: (n: number) => `All-in ${n}`,
  raiseHint: "Raise amount",
  raiseTo: "Raise to",
  halfPot: "½ Pot",
  potBtn: "Pot",
  raiseBtn: (n: number) => `Raise to ${n}`,
  waiting: "· · ·",
  streets: { preflop: "Preflop", flop: "Flop", turn: "Turn", river: "River", showdown: "Showdown" } as Record<string, string>,
  wins: "wins",
  foldWin: "Everyone else folded",
  next: "Next Hand →",
  allInBadge: "ALL-IN",
  deal: "Deal",
  handStrength: "Hand",
  winRate: "Win",
  dealer: "Dealer",
  sb: "Small Blind",
  bb: "Big Blind",
  timer: (n: number) => `${n}s`,
  home: "Home",
  continueGame: "Continue",
  newGame: "New Game",
};

export const DICT: Record<Lang, typeof zh> = { zh, en };
export type T = typeof zh;

const PLAYER_NAMES: Record<Lang, Record<string, string>> = {
  zh: { You: "你", Bob: "鲍勃", Carol: "卡萝", Dave: "戴夫", Eve: "伊芙", Frank: "弗兰克" },
  en: { "你": "You", "鲍勃": "Bob", "卡萝": "Carol", "戴夫": "Dave", "伊芙": "Eve", "弗兰克": "Frank" },
};

/** Translate only the built-in table names; real player nicknames stay untouched. */
export function localizePlayerName(name: string, lang: Lang): string {
  return PLAYER_NAMES[lang][name] ?? name;
}

const LOG_ZH: [RegExp, string][] = [
  [/\bfold\b/g, "弃牌"],
  [/\bcheck\b/g, "过牌"],
  [/\bcall\b/g, "跟注"],
  [/\braise\b/g, "加注"],
  [/\ball-in\b/g, "全下"],
  [/\breceives\b/g, "赢得"],
  [/\bwins\b/g, "获胜"],
];

/** Localize engine log line (names are English tokens; action words translated in zh). */
export function localizeLog(line: string, lang: Lang): string {
  let s = line;
  for (const [name, localized] of Object.entries(PLAYER_NAMES[lang])) {
    s = s.replace(new RegExp(`\\b${name}\\b`, "g"), localized);
  }
  if (lang === "zh") for (const [re, rep] of LOG_ZH) s = s.replace(re, rep);
  return s;
}
