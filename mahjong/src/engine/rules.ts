// 地方规则定制 — the heart of this project.
// A RuleSet is pure data: every regional quirk is a switch / number / fan table,
// so 换一个地方 = 换一份配置. Presets cover the common families; the settings UI
// lets players tweak any field on top of a preset.

import { Kind, VoidSuit } from "../domain/tiles";

export type RuleId = "casual" | "riichi" | "guobiao" | "guangdong" | "sichuan" | "hangzhou" | "custom";

export interface BiText { zh: string; en: string }

export interface RuleSet {
  id: RuleId;
  name: BiText;
  desc: BiText;

  // ---- 牌山 ----
  flowers: boolean;              // 8 张花牌（国标/广东）

  // ---- 鸣牌 ----
  canChi: boolean;               // 四川血战不能吃
  chiFromLeftOnly: boolean;      // 只能吃上家（几乎总是 true）
  canPeng: boolean;
  canGang: boolean;              // 明杠
  canAnGang: boolean;            // 暗杠
  canBuGang: boolean;            // 补杠

  // ---- 财神 / 癞子 ----
  wildMode: "none" | "fixed" | "roll"; // roll: 开局随机翻财神
  wildKind: Kind | null;         // fixed 模式下的财神牌
  wildCount: 0 | 1 | 2 | 3 | 4;  // 有几张财神副本参与（roll/fixed 都按这个数）

  // ---- 胡牌 ----
  sevenPairs: boolean;
  thirteenOrphans: boolean;
  quadAsTwoPairs: boolean;       // 七对中四张算两对（国标）/ 必须七种（日麻）
  requireYaku: boolean;          // 必须有役（日麻）
  minFan: number;                // 起胡番数（国标 8 番 / 广东 0 番鸡胡）

  // ---- 特殊胡 ----
  tianHu: boolean;
  diHu: boolean;
  qiangGangHu: boolean;
  gangShangKaiHua: boolean;
  haiDiLaoYue: boolean;
  yiPaoDuoXiang: boolean;        // 一炮多响

  // ---- 模式 ----
  xueZhan: boolean;              // 血战到底：胡牌后退出，其余继续
  dingque: boolean;              // 定缺：选一门花色必须先打完
  tenpaiPao: boolean;            // 流局罚符：未听牌赔给听牌者

  // ---- 包牌 / 包三道（地方承包规则）----
  baoSanDao: boolean;            // 同一放牌者喂出 baoMelds 副露且副露者胡牌 ⇒ 放牌者包赔三家
  baoMelds: number;              // 触发道数：3 = 包三道，4 = 四道牌（海南）
  baoCoversZimo: boolean;        // 自摸是否也包（标准包三道只包点炮；四道牌通常开）
  baoRequireDeclare: boolean;    // 达成道数须报牌，否则包牌不成立

  // ---- 计分 ----
  basePoints: number;            // 1 番的点数
  fanCap: number;                // 满贯番数
  capPoints: number;             // 满贯点数
  zimoPays: "each-full" | "each-half"; // 自摸每家付满额 / 半额
  dealerBonus: boolean;          // 庄家输赢 ×2
  flowerFan: number;             // 每张花牌的番

  // ---- 役种表 (yakuId -> 番; 0 = 关闭) ----
  yaku: Record<string, number>;
}

// 役种 id 全集（yaku.ts 实现检测，这里只管开哪些、几番）
export const YAKU_IDS = [
  "pingHu", "pengPengHu", "qingYiSe", "hunYiSe", "ziYiSe",
  "qiDui", "longQiDui", "shiSanYao",
  "quanDaiYao", "qingYaoJiu", "hunYaoJiu",
  "yiQiTongGuan", "sanSeTongShun", "sanSeTongKe",
  "sanAnKe", "siAnKe", "daSanYuan", "xiaoSanYuan", "daSiXi", "xiaoSiXi",
  "jianKe", "quanFengKe", "menFengKe",
  "menQing", "ziMo", "quanQiuRen",
  "qiangGang", "gangKai", "tianHu", "diHu", "haiDi",
  "riichi", "ippatsu", "dora",
] as const;
export type YakuId = (typeof YAKU_IDS)[number];

export const YAKU_NAMES: Record<string, BiText> = {
  pingHu: { zh: "平胡", en: "All Sequences" },
  pengPengHu: { zh: "碰碰胡", en: "All Triplets" },
  qingYiSe: { zh: "清一色", en: "Full Flush" },
  hunYiSe: { zh: "混一色", en: "Half Flush" },
  ziYiSe: { zh: "字一色", en: "All Honors" },
  qiDui: { zh: "七对子", en: "Seven Pairs" },
  longQiDui: { zh: "龙七对", en: "Dragon Seven Pairs" },
  shiSanYao: { zh: "国士无双", en: "Thirteen Orphans" },
  quanDaiYao: { zh: "全带幺", en: "Terminal/Honor in Each Set" },
  qingYaoJiu: { zh: "清幺九", en: "All Terminals" },
  hunYaoJiu: { zh: "混幺九", en: "All Terminals & Honors" },
  yiQiTongGuan: { zh: "一气通贯", en: "Pure Straight" },
  sanSeTongShun: { zh: "三色同顺", en: "Mixed Triple Sequence" },
  sanSeTongKe: { zh: "三色同刻", en: "Triple Triplets" },
  sanAnKe: { zh: "三暗刻", en: "Three Concealed Triplets" },
  siAnKe: { zh: "四暗刻", en: "Four Concealed Triplets" },
  daSanYuan: { zh: "大三元", en: "Big Three Dragons" },
  xiaoSanYuan: { zh: "小三元", en: "Little Three Dragons" },
  daSiXi: { zh: "大四喜", en: "Big Four Winds" },
  xiaoSiXi: { zh: "小四喜", en: "Little Four Winds" },
  jianKe: { zh: "箭刻", en: "Dragon Triplet" },
  quanFengKe: { zh: "场风刻", en: "Round Wind Triplet" },
  menFengKe: { zh: "门风刻", en: "Seat Wind Triplet" },
  menQing: { zh: "门清", en: "Concealed Hand" },
  ziMo: { zh: "自摸", en: "Self Draw" },
  quanQiuRen: { zh: "全求人", en: "Fully Open Hand" },
  qiangGang: { zh: "抢杠胡", en: "Robbing the Kong" },
  gangKai: { zh: "杠上开花", en: "After a Kong" },
  tianHu: { zh: "天胡", en: "Blessing of Heaven" },
  diHu: { zh: "地胡", en: "Blessing of Earth" },
  haiDi: { zh: "海底捞月", en: "Last Tile Draw" },
  riichi: { zh: "立直", en: "Riichi" },
  ippatsu: { zh: "一发", en: "Ippatsu" },
  dora: { zh: "宝牌", en: "Dora" },
};

/** 把 wildCount 张财神副本当作 wilds，其余副本按普通牌（roll/fixed 共用） */
export function wildKindsOf(rules: RuleSet): { wildKind: Kind | null } {
  return { wildKind: rules.wildMode === "none" ? null : rules.wildKind };
}

// ---------------------- 预设 ----------------------

const T = (zh: string, en: string): BiText => ({ zh, en });

export const PRESETS: RuleSet[] = [
  {
    id: "casual",
    name: T("通用 · 推倒胡", "Casual · Quick Win"),
    desc: T("最直白的玩法：什么都能胡，吃碰杠全开，适合上手。", "The friendliest table: anything wins, full melding, great for beginners."),
    flowers: true,
    canChi: true, chiFromLeftOnly: true, canPeng: true, canGang: true, canAnGang: true, canBuGang: true,
    wildMode: "none", wildKind: null, wildCount: 0,
    sevenPairs: true, thirteenOrphans: true, quadAsTwoPairs: false, requireYaku: false, minFan: 0,
    tianHu: true, diHu: true, qiangGangHu: true, gangShangKaiHua: true, haiDiLaoYue: true, yiPaoDuoXiang: true,
    xueZhan: false, dingque: false, tenpaiPao: false,
    baoSanDao: true, baoMelds: 3, baoCoversZimo: false, baoRequireDeclare: true,
    basePoints: 8, fanCap: 5, capPoints: 128,
    zimoPays: "each-full", dealerBonus: false, flowerFan: 1,
    yaku: {
      pingHu: 1, pengPengHu: 2, qingYiSe: 4, hunYiSe: 2, ziYiSe: 8,
      qiDui: 2, longQiDui: 4, shiSanYao: 8,
      quanDaiYao: 2, qingYaoJiu: 6, hunYaoJiu: 4,
      yiQiTongGuan: 2, sanSeTongShun: 2, sanSeTongKe: 3,
      sanAnKe: 3, siAnKe: 8, daSanYuan: 8, xiaoSanYuan: 5, daSiXi: 8, xiaoSiXi: 6,
      jianKe: 1, quanFengKe: 1, menFengKe: 1,
      menQing: 1, ziMo: 1, quanQiuRen: 2,
      qiangGang: 1, gangKai: 1, tianHu: 8, diHu: 6, haiDi: 1,
    },
  },
  {
    id: "riichi",
    name: T("日本麻将", "Riichi (JP)"),
    desc: T("日麻经典：必须有役才能胡，立直一发宝牌，门清至上。", "Classic Japanese rules: you need a yaku to win. Riichi, ippatsu, dora."),
    flowers: false,
    canChi: true, chiFromLeftOnly: true, canPeng: true, canGang: true, canAnGang: true, canBuGang: true,
    wildMode: "none", wildKind: null, wildCount: 0,
    sevenPairs: true, thirteenOrphans: true, quadAsTwoPairs: false, requireYaku: true, minFan: 0,
    tianHu: true, diHu: true, qiangGangHu: true, gangShangKaiHua: true, haiDiLaoYue: true, yiPaoDuoXiang: true,
    xueZhan: false, dingque: false, tenpaiPao: true,
    baoSanDao: false, baoMelds: 3, baoCoversZimo: false, baoRequireDeclare: true,
    basePoints: 16, fanCap: 5, capPoints: 512,
    zimoPays: "each-half", dealerBonus: true, flowerFan: 0,
    yaku: {
      pingHu: 1, pengPengHu: 2, qingYiSe: 6, hunYiSe: 3, ziYiSe: 13,
      qiDui: 2, shiSanYao: 13,
      quanDaiYao: 2, qingYaoJiu: 13, hunYaoJiu: 2,
      yiQiTongGuan: 2, sanSeTongShun: 2, sanSeTongKe: 2,
      sanAnKe: 2, siAnKe: 13, daSanYuan: 13, xiaoSanYuan: 6, daSiXi: 13, xiaoSiXi: 13,
      quanFengKe: 1, menFengKe: 1, jianKe: 1,
      menQing: 0, ziMo: 1, quanQiuRen: 2,
      qiangGang: 1, gangKai: 1, tianHu: 13, diHu: 13, haiDi: 1,
      riichi: 1, ippatsu: 1, dora: 1,
    },
  },
  {
    id: "guobiao",
    name: T("国标麻将", "MCR (CN Standard)"),
    desc: T("国标竞技：花牌全开，8 番起胡，番型讲究大而全。", "Chinese official competitive rules: flowers, 8-fan threshold, big hands rewarded."),
    flowers: true,
    canChi: true, chiFromLeftOnly: true, canPeng: true, canGang: true, canAnGang: true, canBuGang: true,
    wildMode: "none", wildKind: null, wildCount: 0,
    sevenPairs: true, thirteenOrphans: true, quadAsTwoPairs: true, requireYaku: true, minFan: 8,
    tianHu: true, diHu: true, qiangGangHu: true, gangShangKaiHua: true, haiDiLaoYue: true, yiPaoDuoXiang: true,
    xueZhan: false, dingque: false, tenpaiPao: false,
    baoSanDao: false, baoMelds: 3, baoCoversZimo: false, baoRequireDeclare: true,
    basePoints: 1, fanCap: 88, capPoints: 256,
    zimoPays: "each-full", dealerBonus: false, flowerFan: 1,
    yaku: {
      pingHu: 2, pengPengHu: 6, qingYiSe: 24, hunYiSe: 6, ziYiSe: 64,
      qiDui: 24, longQiDui: 32, shiSanYao: 88,
      quanDaiYao: 6, qingYaoJiu: 64, hunYaoJiu: 32,
      yiQiTongGuan: 4, sanSeTongShun: 6, sanSeTongKe: 8,
      sanAnKe: 16, siAnKe: 64, daSanYuan: 88, xiaoSanYuan: 64, daSiXi: 88, xiaoSiXi: 64,
      jianKe: 2, quanFengKe: 2, menFengKe: 2,
      menQing: 2, ziMo: 1, quanQiuRen: 6,
      qiangGang: 8, gangKai: 8, tianHu: 88, diHu: 64, haiDi: 8,
    },
  },
  {
    id: "guangdong",
    name: T("广东麻将", "Guangdong (HK)"),
    desc: T("推倒胡 / 鸡胡都能胡，三番封顶，花牌算番，节奏快。", "Fast Cantonese table: chicken hands win, 3-fan cap, flowers count."),
    flowers: true,
    canChi: true, chiFromLeftOnly: true, canPeng: true, canGang: true, canAnGang: true, canBuGang: true,
    wildMode: "none", wildKind: null, wildCount: 0,
    sevenPairs: true, thirteenOrphans: true, quadAsTwoPairs: true, requireYaku: false, minFan: 0,
    tianHu: true, diHu: true, qiangGangHu: true, gangShangKaiHua: true, haiDiLaoYue: true, yiPaoDuoXiang: true,
    xueZhan: false, dingque: false, tenpaiPao: false,
    baoSanDao: true, baoMelds: 3, baoCoversZimo: false, baoRequireDeclare: true,
    basePoints: 2, fanCap: 3, capPoints: 24,
    zimoPays: "each-full", dealerBonus: true, flowerFan: 1,
    yaku: {
      pingHu: 1, pengPengHu: 3, qingYiSe: 3, hunYiSe: 2, ziYiSe: 3,
      qiDui: 3, longQiDui: 3, shiSanYao: 3,
      quanDaiYao: 2, qingYaoJiu: 3, hunYaoJiu: 3,
      yiQiTongGuan: 2, sanSeTongShun: 2, sanSeTongKe: 2,
      sanAnKe: 2, siAnKe: 3, daSanYuan: 3, xiaoSanYuan: 3, daSiXi: 3, xiaoSiXi: 3,
      jianKe: 1, quanFengKe: 1, menFengKe: 1,
      menQing: 1, ziMo: 1, quanQiuRen: 2,
      qiangGang: 1, gangKai: 1, tianHu: 3, diHu: 3, haiDi: 1,
    },
  },
  {
    id: "sichuan",
    name: T("四川血战", "Sichuan Bloody"),
    desc: T("血战到底：不能吃、定缺、胡了就退场剩下继续打。", "Bloody rules: no chow, void suit, winners leave and the rest fight on."),
    flowers: false,
    canChi: false, chiFromLeftOnly: true, canPeng: true, canGang: true, canAnGang: true, canBuGang: true,
    wildMode: "none", wildKind: null, wildCount: 0,
    sevenPairs: true, thirteenOrphans: false, quadAsTwoPairs: true, requireYaku: false, minFan: 0,
    tianHu: true, diHu: false, qiangGangHu: true, gangShangKaiHua: true, haiDiLaoYue: true, yiPaoDuoXiang: true,
    xueZhan: true, dingque: true, tenpaiPao: false,
    baoSanDao: false, baoMelds: 3, baoCoversZimo: false, baoRequireDeclare: true,
    basePoints: 2, fanCap: 6, capPoints: 64,
    zimoPays: "each-full", dealerBonus: false, flowerFan: 0,
    yaku: {
      pingHu: 1, pengPengHu: 2, qingYiSe: 4, hunYiSe: 2, ziYiSe: 8,
      qiDui: 2, longQiDui: 4,
      quanDaiYao: 2, qingYaoJiu: 6, hunYaoJiu: 4,
      yiQiTongGuan: 2, sanSeTongShun: 2, sanSeTongKe: 3,
      sanAnKe: 3, siAnKe: 8, daSanYuan: 8, xiaoSanYuan: 5, daSiXi: 8, xiaoSiXi: 6,
      jianKe: 1,
      ziMo: 1,
      qiangGang: 1, gangKai: 1, tianHu: 8, haiDi: 1,
    },
  },
  {
    id: "hangzhou",
    name: T("杭州麻将", "Hangzhou"),
    desc: T("带财神的玩法：开局翻财神，财神万能，爆头就胡。", "Wildcard style: the 财神 tile stands in for anything. Fast and swingy."),
    flowers: false,
    canChi: true, chiFromLeftOnly: true, canPeng: true, canGang: true, canAnGang: true, canBuGang: true,
    wildMode: "roll", wildKind: null, wildCount: 4,
    sevenPairs: true, thirteenOrphans: true, quadAsTwoPairs: true, requireYaku: false, minFan: 0,
    tianHu: true, diHu: true, qiangGangHu: true, gangShangKaiHua: true, haiDiLaoYue: true, yiPaoDuoXiang: true,
    xueZhan: false, dingque: false, tenpaiPao: false,
    baoSanDao: false, baoMelds: 3, baoCoversZimo: false, baoRequireDeclare: true,
    basePoints: 4, fanCap: 5, capPoints: 64,
    zimoPays: "each-full", dealerBonus: true, flowerFan: 0,
    yaku: {
      pingHu: 1, pengPengHu: 2, qingYiSe: 4, hunYiSe: 2, ziYiSe: 8,
      qiDui: 2, longQiDui: 4, shiSanYao: 8,
      quanDaiYao: 2, qingYaoJiu: 6, hunYaoJiu: 4,
      yiQiTongGuan: 2, sanSeTongShun: 2, sanSeTongKe: 3,
      sanAnKe: 3, siAnKe: 8, daSanYuan: 8, xiaoSanYuan: 5, daSiXi: 8, xiaoSiXi: 6,
      jianKe: 1, quanFengKe: 1, menFengKe: 1,
      menQing: 1, ziMo: 1,
      qiangGang: 1, gangKai: 1, tianHu: 8, diHu: 6, haiDi: 1,
    },
  },
];

export function presetById(id: RuleId): RuleSet {
  const p = PRESETS.find((x) => x.id === id);
  return p ? cloneRules(p) : cloneRules(PRESETS[0]!);
}

export function cloneRules(r: RuleSet): RuleSet {
  return {
    ...r,
    // 旧存档可能缺这些字段
    baoSanDao: r.baoSanDao ?? false,
    baoMelds: r.baoMelds ?? 3,
    baoCoversZimo: r.baoCoversZimo ?? false,
    baoRequireDeclare: r.baoRequireDeclare ?? true,
    yaku: { ...r.yaku },
    name: { ...r.name },
    desc: { ...r.desc },
  };
}

/** 点数 = base × 2^(fan-1)，到 fanCap 封顶 */
export function fanToPoints(fan: number, rules: RuleSet): number {
  if (fan <= 0) return rules.basePoints;
  if (fan >= rules.fanCap) return rules.capPoints;
  return Math.min(rules.capPoints, rules.basePoints * 2 ** (fan - 1));
}
