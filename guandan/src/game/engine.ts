// GuanDan match engine — client-side adaptation of LiUshin/GuanDanInOffice
// (server/game.ts + server/match.ts), stripped of sockets/skills.
import { createDeck, shuffleDeck, updateCardProperties } from './deck';
import {
  getHandType,
  compareHands,
  sortCards,
  getLargestCard,
  getLogicValue,
  getHandDescription,
} from './rules';
import { Bot } from './bot';
import type { Card, Hand, Phase, PlayedAction, TributeTask, HistoryEntry } from './types';
import { Rank } from './types';

const NAMES = ['你', '西家', '北家', '东家'];

/** 你出牌的限时（毫秒）：到点自动「过」，自由出牌则打最小一张 */
export const HUMAN_TURN_MS = 20_000;

export interface EngineSnapshot {
  phase: Phase;
  level: number;
  teamLevels: [number, number];
  activeTeam: number;
  consecutiveWins: [number, number];
  /** 只有观看者自己的手牌是明的，其余为空数组（用 handCounts 看张数） */
  hands: Card[][];
  handCounts: number[];
  /** 联机真实昵称（按座位）；null = 用本地化默认名 */
  playerNames: string[] | null;
  currentTurn: number;
  lastHand: { playerIndex: number; hand: Hand } | null;
  roundActions: Record<number, PlayedAction>;
  winners: number[];
  pendingTributes: TributeTask[];
  pendingReturns: TributeTask[];
  mySeat: number;
  history: HistoryEntry[];
  notice: string;
  matchWinner: number | null;
  roundNumber: number;
  resultText: string;
}

type Listener = () => void;

/** 双下时给还没出完的两人排三游、末游。 */
export function rankUnfinishedPlayers(handSizes: number[], finished: number[]): number[] {
  const anchor = finished[finished.length - 1] ?? 0;
  const losers = [0, 1, 2, 3].filter((seat) => !finished.includes(seat));
  return losers.sort((a, b) => {
    const byCount = handSizes[a] - handSizes[b];
    if (byCount !== 0) return byCount;
    const distance = (seat: number) => (seat - anchor + 4) % 4;
    return distance(a) - distance(b);
  });
}

export class GuandanEngine {
  mySeat = 0;
  /** 联机：所有真人座位（含 mySeat）；单机时只有 mySeat。空位由 AI 补 */
  humanSeats = new Set<number>([0]);
  autoHumanTimeout = true;
  /** 联机昵称（按座位）；null 用默认名 */
  playerNames: string[] | null = null;
  phase: Phase = 'dealing';
  level = 2;
  teamLevels: [number, number] = [2, 2];
  activeTeam = 0;
  consecutiveWins: [number, number] = [0, 0];
  hands: Card[][] = [[], [], [], []];
  currentTurn = 0;
  lastHand: { playerIndex: number; hand: Hand } | null = null;
  roundActions: Record<number, PlayedAction> = {};
  winners: number[] = [];
  prevWinners: number[] = [];
  pendingTributes: TributeTask[] = [];
  pendingReturns: TributeTask[] = [];
  nextStartPlayer: number | undefined;
  history: HistoryEntry[] = [];
  notice = '';
  matchWinner: number | null = null;
  roundNumber = 0;
  resultText = '';
  private historyId = 0;
  private listeners = new Set<Listener>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private noticeTimer: ReturnType<typeof setTimeout> | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  /** useSyncExternalStore 要求 getSnapshot 返回缓存引用，否则无限重渲染 */
  private cachedSnap: EngineSnapshot | null = null;

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.cachedSnap = this.buildSnapshot();
    this.listeners.forEach((fn) => fn());
  }

  snapshot(): EngineSnapshot {
    if (!this.cachedSnap) this.cachedSnap = this.buildSnapshot();
    return this.cachedSnap;
  }

  /** 清掉内部计时器（组件卸载 / 测试用） */
  dispose() {
    if (this.botTimer) clearTimeout(this.botTimer);
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    if (this.turnTimer) clearTimeout(this.turnTimer);
    this.botTimer = null;
    this.noticeTimer = null;
    this.turnTimer = null;
  }

  /** 计时器接续：存盘恢复或重新挂载后把 AI / 自动开局接上 */
  wake() {
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = null;
    if (this.phase === 'roundEnd') {
      this.botTimer = setTimeout(() => this.startRound(), 3000);
    } else if (this.phase === 'playing' || this.phase === 'tribute' || this.phase === 'returnTribute') {
      this.maybeBot();
    }
  }

  /** 断线续局：整场状态序列化（订阅/计时器不存，restore 后 wake 接上） */
  serialize(): string {
    return JSON.stringify({
      v: 1,
      mySeat: this.mySeat,
      humanSeats: [...this.humanSeats],
      playerNames: this.playerNames,
      phase: this.phase,
      level: this.level,
      teamLevels: this.teamLevels,
      activeTeam: this.activeTeam,
      consecutiveWins: this.consecutiveWins,
      hands: this.hands,
      currentTurn: this.currentTurn,
      lastHand: this.lastHand,
      roundActions: this.roundActions,
      winners: this.winners,
      prevWinners: this.prevWinners,
      pendingTributes: this.pendingTributes,
      pendingReturns: this.pendingReturns,
      nextStartPlayer: this.nextStartPlayer,
      history: this.history,
      historyId: this.historyId,
      matchWinner: this.matchWinner,
      roundNumber: this.roundNumber,
      resultText: this.resultText,
    });
  }

  /** 从 serialize() 的快照恢复；坏数据返回 false。 */
  restore(raw: string): boolean {
    let s: Record<string, unknown>;
    try {
      s = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return false;
    }
    if (!s || s.v !== 1 || !Array.isArray(s.hands) || (s.hands as unknown[]).length !== 4) return false;
    this.dispose();
    this.mySeat = (s.mySeat as number) ?? 0;
    this.humanSeats = new Set((s.humanSeats as number[] | undefined) ?? [this.mySeat]);
    this.playerNames = (s.playerNames as string[] | null | undefined) ?? null;
    this.phase = s.phase as Phase;
    this.level = s.level as number;
    this.teamLevels = s.teamLevels as [number, number];
    this.activeTeam = s.activeTeam as number;
    this.consecutiveWins = s.consecutiveWins as [number, number];
    this.hands = s.hands as Card[][];
    this.currentTurn = s.currentTurn as number;
    this.lastHand = (s.lastHand as { playerIndex: number; hand: Hand } | null) ?? null;
    this.roundActions = (s.roundActions as Record<number, PlayedAction>) ?? {};
    this.winners = (s.winners as number[]) ?? [];
    this.prevWinners = (s.prevWinners as number[]) ?? [];
    this.pendingTributes = (s.pendingTributes as TributeTask[]) ?? [];
    this.pendingReturns = (s.pendingReturns as TributeTask[]) ?? [];
    this.nextStartPlayer = s.nextStartPlayer as number | undefined;
    this.history = (s.history as HistoryEntry[]) ?? [];
    this.historyId = (s.historyId as number) ?? this.history.length;
    this.matchWinner = (s.matchWinner as number | null) ?? null;
    this.roundNumber = (s.roundNumber as number) ?? 0;
    this.resultText = (s.resultText as string) ?? '';
    this.notice = '';
    this.cachedSnap = null;
    this.emit();
    this.wake();
    return true;
  }

  private buildSnapshot(): EngineSnapshot {
    return {
      phase: this.phase,
      level: this.level,
      teamLevels: [...this.teamLevels] as [number, number],
      activeTeam: this.activeTeam,
      consecutiveWins: [...this.consecutiveWins] as [number, number],
      hands: this.hands.map((h) => [...h]),
      handCounts: this.hands.map((h) => h.length),
      playerNames: this.playerNames ? [...this.playerNames] : null,
      currentTurn: this.currentTurn,
      lastHand: this.lastHand,
      roundActions: { ...this.roundActions },
      winners: [...this.winners],
      pendingTributes: this.pendingTributes.map((t) => ({ ...t })),
      pendingReturns: this.pendingReturns.map((t) => ({ ...t })),
      mySeat: this.mySeat,
      history: this.history.slice(-30),
      notice: this.notice,
      matchWinner: this.matchWinner,
      roundNumber: this.roundNumber,
      resultText: this.resultText,
    };
  }

  /** 联机：给某个真人看的掩蔽快照（只亮自己的手牌） */
  snapshotFor(viewer: number): EngineSnapshot {
    const s = this.buildSnapshot();
    return {
      ...s,
      mySeat: viewer,
      hands: s.hands.map((h, i) => (i === viewer ? h : [])),
    };
  }

  private log(kind: HistoryEntry['kind'], message: string) {
    this.history.push({ id: this.historyId++, message, kind });
    if (this.history.length > 200) this.history = this.history.slice(-150);
  }

  private showNotice(msg: string) {
    this.notice = msg;
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => {
      this.notice = '';
      this.emit();
    }, 2200);
    this.emit();
  }

  private isBot(seat: number) {
    return !this.humanSeats.has(seat);
  }

  private nameOf(seat: number) {
    return this.playerNames?.[seat] ?? NAMES[seat];
  }

  startMatch() {
    this.teamLevels = [2, 2];
    this.activeTeam = 0;
    this.consecutiveWins = [0, 0];
    this.matchWinner = null;
    this.roundNumber = 0;
    this.history = [];
    this.prevWinners = [];
    this.resultText = '';
    this.startRound();
  }

  startRound() {
    if (this.matchWinner !== null) return;
    this.roundNumber += 1;
    this.level = this.teamLevels[this.activeTeam];
    this.winners = [];
    this.lastHand = null;
    this.roundActions = {};
    this.pendingTributes = [];
    this.pendingReturns = [];
    this.nextStartPlayer = undefined;
    this.resultText = '';
    this.phase = 'dealing';

    this.log('round', `第 ${this.roundNumber} 局开始 · 级牌 ${rankLabel(this.level)} · ${this.activeTeam === 0 ? '南北' : '东西'}方坐庄`);

    let deck = shuffleDeck(createDeck());
    this.hands = [[], [], [], []];
    for (let i = 0; i < 108; i++) this.hands[i % 4].push(deck[i]);
    this.hands = this.hands.map((h) => sortCards(updateCardProperties(h, this.level), this.level));

    if (this.prevWinners.length === 4) {
      this.initTributePhase();
    } else {
      this.phase = 'playing';
      this.currentTurn = this.activeTeam;
    }
    this.emit();
    this.maybeBot();
  }

  // ---------- tribute ----------
  private isLegalReturnCard(card: Card) {
    if (card.rank > Rank.Ten) return false;
    if (card.rank === this.level) return false;
    return true;
  }

  private pickReturnCard(hand: Card[]): Card | null {
    if (hand.length === 0) return null;
    const legal = hand.filter((c) => this.isLegalReturnCard(c));
    const pool = legal.length > 0 ? legal : hand;
    return sortCards(pool, this.level)[pool.length - 1];
  }

  private transferCard(from: number, to: number, card: Card) {
    this.hands[from] = this.hands[from].filter((c) => c.id !== card.id);
    this.hands[to] = sortCards([...this.hands[to], card], this.level);
  }

  private initTributePhase() {
    const [p1, p2, p3, p4] = this.prevWinners;
    const sameTeam = (a: number, b: number) => a % 2 === b % 2;

    let losingTeam: number[] = [];
    let isDouble = false;
    if (sameTeam(p1, p2)) {
      isDouble = true;
      losingTeam = [p3, p4];
    } else if (sameTeam(p1, p4)) {
      // 1、4 同队打平，不进贡
      this.phase = 'playing';
      this.currentTurn = p1;
      this.log('info', '上局打平，本局不进贡');
      return;
    } else {
      losingTeam = [p4];
    }

    const bigJokers = losingTeam.reduce(
      (n, seat) => n + this.hands[seat].filter((c) => c.rank === Rank.BigJoker).length,
      0
    );
    if (bigJokers === 2) {
      this.phase = 'playing';
      this.currentTurn = p1;
      this.showNotice('抗贡！双大王在手，免除进贡');
      this.log('info', '抗贡成功，免除进贡');
      return;
    }

    if (isDouble) {
      this.pendingTributes = [
        { from: p4, to: p1 },
        { from: p3, to: p2 },
      ];
    } else {
      this.pendingTributes = [{ from: p4, to: p1 }];
    }
    this.phase = 'tribute';
    this.log('info', isDouble ? '双下进贡：四游→头游，三游→二游' : '进贡：四游→头游');
    this.autoTribute();
  }

  private autoTribute() {
    this.pendingTributes.forEach((t) => {
      if (t.card || !this.isBot(t.from)) return;
      const largest = getLargestCard(this.hands[t.from], this.level);
      t.card = largest;
      this.transferCard(t.from, t.to, largest);
      this.log('tribute', `${this.nameOf(t.from)} 向 ${this.nameOf(t.to)} 进贡 ${cardDesc(largest)}`);
    });
    if (this.pendingTributes.every((t) => t.card)) this.beginReturnPhase();
    else {
      this.emit();
      this.maybeBot(); // 等你进贡 → 挂上限时
    }
  }

  tribute(cardId: string, seat: number = this.mySeat) {
    if (this.phase !== 'tribute') return;
    const t = this.pendingTributes.find((x) => x.from === seat && !x.card);
    if (!t) return;
    const card = this.hands[seat].find((c) => c.id === cardId);
    if (!card) return;
    const largest = getLargestCard(this.hands[seat], this.level);
    if (getLogicValue(card.rank, this.level) < getLogicValue(largest.rank, this.level)) {
      this.showNotice('必须进贡最大的牌');
      this.emit();
      return;
    }
    t.card = card;
    this.transferCard(seat, t.to, card);
    this.log('tribute', `${this.nameOf(seat)} 向 ${this.nameOf(t.to)} 进贡 ${cardDesc(card)}`);
    if (this.pendingTributes.every((x) => x.card)) this.beginReturnPhase();
    else this.emit();
    this.maybeBot();
  }

  private resolveTributeStarter(): number {
    let maxVal = -1;
    let maxPayer = this.prevWinners[this.prevWinners.length - 1];
    for (const t of this.pendingTributes) {
      if (!t.card) continue;
      const val = getLogicValue(t.card.rank, this.level);
      if (val > maxVal) {
        maxVal = val;
        maxPayer = t.from;
      }
    }
    return maxPayer;
  }

  private beginReturnPhase() {
    this.nextStartPlayer = this.resolveTributeStarter();
    this.phase = 'returnTribute';
    this.pendingReturns = this.pendingTributes.map((t) => ({ from: t.to, to: t.from }));
    this.pendingTributes = [];
    this.autoReturn();
    this.checkReturnDone();
  }

  private autoReturn() {
    this.pendingReturns.forEach((r) => {
      if (r.card || !this.isBot(r.from)) return;
      const card = this.pickReturnCard(this.hands[r.from]);
      if (!card) return;
      r.card = card;
      this.transferCard(r.from, r.to, card);
      this.log('return', `${this.nameOf(r.from)} 还贡 ${this.nameOf(r.to)} ${cardDesc(card)}`);
    });
  }

  returnTribute(cardId: string, seat: number = this.mySeat) {
    if (this.phase !== 'returnTribute') return;
    const r = this.pendingReturns.find((x) => x.from === seat && !x.card);
    if (!r) return;
    const card = this.hands[seat].find((c) => c.id === cardId);
    if (!card) return;
    const hand = this.hands[seat];
    const hasLegal = hand.some((c) => this.isLegalReturnCard(c));
    if (hasLegal && !this.isLegalReturnCard(card)) {
      this.showNotice('还贡只能出 10 及以下，且不能是级牌');
      this.emit();
      return;
    }
    if (!hasLegal) {
      const smallest = this.pickReturnCard(hand);
      if (smallest && getLogicValue(card.rank, this.level) > getLogicValue(smallest.rank, this.level)) {
        this.showNotice('没有可还的小牌时，必须还最小的一张');
        this.emit();
        return;
      }
    }
    r.card = card;
    this.transferCard(seat, r.to, card);
    this.log('return', `${this.nameOf(seat)} 还贡 ${this.nameOf(r.to)} ${cardDesc(card)}`);
    this.checkReturnDone();
    this.maybeBot();
  }

  private checkReturnDone() {
    if (!this.pendingReturns.every((r) => r.card)) {
      this.emit();
      this.maybeBot(); // 等你还贡 → 挂上限时
      return;
    }
    this.phase = 'playing';
    this.currentTurn = this.nextStartPlayer ?? this.prevWinners[0];
    this.pendingReturns = [];
    this.log('info', `进贡最大者 ${this.nameOf(this.currentTurn)} 先出`);
    this.emit();
    this.maybeBot();
  }

  // ---------- playing ----------
  /** 选牌出牌。返回错误信息，null 表示成功。seat 省略时用 mySeat（单机） */
  playCards(cards: Card[], seat: number = this.mySeat): string | null {
    if (this.phase !== 'playing' || this.currentTurn !== seat) return '还没到你出牌';
    return this.tryPlay(seat, cards);
  }

  passTurn(seat: number = this.mySeat): string | null {
    if (this.phase !== 'playing' || this.currentTurn !== seat) return '还没到你出牌';
    return this.tryPass(seat);
  }

  private tryPlay(seat: number, cards: Card[]): string | null {
    const playerHand = this.hands[seat];
    const serverCards: Card[] = [];
    for (const c of cards) {
      const found = playerHand.find((ph) => ph.id === c.id);
      if (!found || serverCards.some((s) => s.id === found.id)) return '没有这些牌';
      serverCards.push(found);
    }
    const hand = getHandType(serverCards, this.level);
    if (!hand) return '不是合法牌型';
    if (this.lastHand && this.lastHand.playerIndex !== seat) {
      if (compareHands(hand, this.lastHand.hand) <= 0) return '管不上上家的牌';
    }
    const playedIds = new Set(serverCards.map((c) => c.id));
    this.hands[seat] = playerHand.filter((c) => !playedIds.has(c.id));
    this.lastHand = { playerIndex: seat, hand };
    this.roundActions = { [seat]: { type: 'play', cards: serverCards, hand } };
    this.log('play', `${this.nameOf(seat)} 出 ${getHandDescription(hand, this.level)} ${cardsShort(serverCards)}`);
    if (this.recordFinishIfEmpty(seat)) return null;
    this.advanceTurn();
    this.emit();
    this.maybeBot();
    return null;
  }

  private tryPass(seat: number): string | null {
    if (!this.lastHand || this.lastHand.playerIndex === seat) return '自由出牌不能过';
    this.roundActions[seat] = { type: 'pass' };
    this.log('pass', `${this.nameOf(seat)} 不出`);
    this.advanceTurn();
    this.emit();
    this.maybeBot();
    return null;
  }

  private recordFinishIfEmpty(seat: number): boolean {
    if (this.hands[seat].length !== 0) return false;
    if (this.winners.includes(seat)) return false;
    this.winners.push(seat);
    const position = ['头游', '二游', '三游', '末游'][this.winners.length - 1];
    this.log('finish', `${this.nameOf(seat)} 出完，获得${position}！`);

    if (this.winners.length === 2) {
      const [p1, p2] = this.winners;
      if (p1 % 2 === p2 % 2) {
        const losers = rankUnfinishedPlayers(this.hands.map((h) => h.length), this.winners);
        this.winners.push(...losers);
        this.endRound();
        return true;
      }
    }
    if (this.winners.length === 3) {
      const last = [0, 1, 2, 3].find((i) => !this.winners.includes(i))!;
      this.winners.push(last);
      this.endRound();
      return true;
    }
    return false;
  }

  private endRoundAndFindNext(winner: number) {
    // 接风：出完的人的对家先出
    if (this.hands[winner].length === 0) winner = (winner + 2) % 4;
    this.lastHand = null;
    this.roundActions = {};
    const order = [winner, (winner + 1) % 4, (winner + 2) % 4, (winner + 3) % 4];
    for (const seat of order) {
      if (this.hands[seat].length === 0) continue;
      this.currentTurn = seat;
      this.emit();
      this.maybeBot();
      return;
    }
    this.endRound();
  }

  private advanceTurn() {
    let next = (this.currentTurn + 1) % 4;
    for (let i = 0; i < 4; i++) {
      if (this.lastHand && next === this.lastHand.playerIndex) {
        this.endRoundAndFindNext(next);
        return;
      }
      if (this.hands[next].length === 0) {
        next = (next + 1) % 4;
        continue;
      }
      this.currentTurn = next;
      return;
    }
    this.endRound();
  }

  // ---------- scoring ----------
  private endRound() {
    this.phase = 'roundEnd';
    const winners = this.winners;
    const [p1, p2, p3] = winners;
    const sameTeam = (a: number, b: number) => a % 2 === b % 2;
    const winningTeam = p1 % 2;
    let step = 1;
    let result = '保级';
    if (sameTeam(p1, p2)) {
      step = 3;
      result = '双扣';
    } else if (sameTeam(p1, p3)) {
      step = 2;
      result = '三游升2级';
    }

    const oldLevel = this.teamLevels[winningTeam];
    this.teamLevels[winningTeam] = Math.min(14, this.teamLevels[winningTeam] + step);
    if (winningTeam !== this.activeTeam) this.activeTeam = winningTeam;

    const teamName = winningTeam === 0 ? '南北（你队）' : '东西（对手）';
    const names = winners.map((w) => this.nameOf(w)).join(' > ');
    this.resultText = `${teamName} ${result} +${step} 级（${rankLabel(oldLevel)} → ${rankLabel(this.teamLevels[winningTeam])}）`;
    this.log('round', `本局排名 ${names} · ${this.resultText}`);

    if (this.teamLevels[winningTeam] === 14) {
      this.consecutiveWins[winningTeam] += 1;
      this.consecutiveWins[1 - winningTeam] = 0;
      if (this.consecutiveWins[winningTeam] >= 2) {
        this.matchWinner = winningTeam;
        this.phase = 'matchEnd';
        this.resultText = `${teamName} 打到 A 并连胜两局，赢得整场！`;
        this.log('round', this.resultText);
        this.emit();
        return;
      }
      this.log('round', `${teamName} 已到 A，还需连胜一局才能收官`);
    } else {
      this.consecutiveWins = [0, 0];
    }

    this.prevWinners = [...winners];
    this.emit();
    // 3 秒后自动开下一局
    this.botTimer = setTimeout(() => this.startRound(), 3000);
  }

  nextRoundNow() {
    if (this.phase === 'roundEnd') {
      if (this.botTimer) clearTimeout(this.botTimer);
      this.botTimer = null;
      this.startRound();
    }
  }

  // ---------- AI ----------
  hint(seat: number = this.mySeat): Card[][] {
    const target = this.lastHand && this.lastHand.playerIndex !== seat ? this.lastHand.hand : null;
    const bot = new Bot(this.hands[seat], this.level);
    return bot.listMoves(target);
  }

  private maybeBot() {
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = null;
    if (this.turnTimer) clearTimeout(this.turnTimer);
    this.turnTimer = null;
    if (this.matchWinner !== null) return;
    if (this.phase === 'tribute' || this.phase === 'returnTribute') {
      // 等真人进贡/还贡同样限时，避免人不在时整局卡住
      const pending = this.phase === 'tribute'
        ? this.pendingTributes.some((t) => !t.card && !this.isBot(t.from))
        : this.pendingReturns.some((r) => !r.card && !this.isBot(r.from));
      if (pending && this.autoHumanTimeout) this.turnTimer = setTimeout(() => this.autoActOnTimeout(), HUMAN_TURN_MS);
      return;
    }
    if (this.phase !== 'playing') return;
    if (this.isBot(this.currentTurn)) {
      const seat = this.currentTurn;
      this.botTimer = setTimeout(() => this.botTurn(seat), 650 + Math.random() * 450);
    } else if (this.autoHumanTimeout) {
      // 真人回合限时：到点自动过（不要）
      this.turnTimer = setTimeout(() => this.autoActOnTimeout(), HUMAN_TURN_MS);
    }
  }

  /** 超时托管：进贡最大牌 / 还贡最小牌；出牌能过就过，不能过打最小一张 */
  private autoActOnTimeout() {
    this.turnTimer = null;
    if (this.phase === 'tribute') {
      const t = this.pendingTributes.find((x) => !x.card && !this.isBot(x.from));
      const largest = t ? getLargestCard(this.hands[t.from], this.level) : null;
      if (t && largest) {
        t.card = largest;
        this.transferCard(t.from, t.to, largest);
        this.log('tribute', `${this.nameOf(t.from)} 向 ${this.nameOf(t.to)} 进贡 ${cardDesc(largest)}（超时自动）`);
        if (this.pendingTributes.every((x) => x.card)) this.beginReturnPhase();
        else {
          this.emit();
          this.maybeBot(); // 还有别的真人待进贡 → 续挂限时
        }
      }
      return;
    }
    if (this.phase === 'returnTribute') {
      const r = this.pendingReturns.find((x) => !x.card && !this.isBot(x.from));
      const card = r ? this.pickReturnCard(this.hands[r.from]) : null;
      if (r && card) {
        r.card = card;
        this.transferCard(r.from, r.to, card);
        this.log('return', `${this.nameOf(r.from)} 还贡 ${this.nameOf(r.to)} ${cardDesc(card)}（超时自动）`);
        this.checkReturnDone();
      }
      return;
    }
    if (this.phase !== 'playing' || this.isBot(this.currentTurn)) return;
    const seat = this.currentTurn;
    if (!this.tryPass(seat)) return;
    const sorted = sortCards(this.hands[seat], this.level);
    const smallest = sorted[sorted.length - 1];
    if (smallest) this.tryPlay(seat, [smallest]);
  }

  private botTurn(seat: number) {
    if (this.phase !== 'playing' || this.currentTurn !== seat) return;
    const hand = this.hands[seat];
    if (hand.length === 0) {
      this.advanceTurn();
      this.emit();
      this.maybeBot();
      return;
    }
    const bot = new Bot(hand, this.level);
    const isFollowing = !!this.lastHand && this.lastHand.playerIndex !== seat;
    const target = isFollowing ? this.lastHand!.hand : null;

    // 搭档意识：对家出的牌，一般不压，除非自己能一把走完
    if (isFollowing && this.lastHand!.playerIndex % 2 === seat % 2) {
      const partner = this.lastHand!.playerIndex;
      const partnerLeft = this.hands[partner].length;
      const allMoves = bot.listMoves(target);
      const finisher = allMoves.find((m) => m.length === hand.length);
      // 对家快走完，或对家出的牌不小，让对家走
      const partnerStrong = partnerLeft <= 2 || this.lastHand!.hand.cards.length >= 3;
      if (finisher) {
        const err = this.tryPlay(seat, finisher);
        if (!err) return;
      }
      if (partnerStrong && allMoves.every((m) => getHandType(m, this.level)?.type !== 'Bomb' || m.length < 4 ? true : false)) {
        this.tryPass(seat);
        return;
      }
      if (partnerStrong) {
        this.tryPass(seat);
        return;
      }
    }

    const rejected = new Set<string>();
    for (let attempt = 0; attempt < 12; attempt++) {
      const move = bot.decideMove(target, rejected);
      if (!move) break;
      rejected.add(move.map((c) => c.id).sort().join(','));
      const err = this.tryPlay(seat, move);
      if (!err) return;
    }
    if (target) {
      this.tryPass(seat);
    } else {
      // 自由出牌兜底：出最小单张
      const smallest = [...hand].sort(
        (a, b) => getLogicValue(a.rank, this.level) - getLogicValue(b.rank, this.level)
      )[0];
      if (smallest) this.tryPlay(seat, [smallest]);
    }
  }
}

export function rankLabel(level: number): string {
  if (level === 11) return 'J';
  if (level === 12) return 'Q';
  if (level === 13) return 'K';
  if (level === 14) return 'A';
  return String(level);
}

function cardDesc(card: Card): string {
  if (card.rank === Rank.SmallJoker) return '小王';
  if (card.rank === Rank.BigJoker) return '大王';
  const suit = ['♠', '♥', '♣', '♦'][card.suit] ?? '';
  return `${suit}${rankLabel(card.rank)}`;
}

function cardsShort(cards: Card[]): string {
  if (cards.length === 1) return cardDesc(cards[0]);
  return `${cards.length}张`;
}

export const PLAYER_NAMES = NAMES;
