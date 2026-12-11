// 好友房客户端：WS 房间连接 + 主机权威的游戏会话。
// 主机跑引擎，把 snapshotFor(玩家) 分发给各真人；客人动作转发给主机校验。
// 每个游戏独立好友房：guandan / mahjong / poker 共用这套路由，房间按 game 分型。
import { useSyncExternalStore } from "react";
import { GuandanEngine, HUMAN_TURN_MS, type EngineSnapshot } from "../../../../guandan/src/game/engine";
import { Bot } from "../../../../guandan/src/game/bot";
import { getHandType, compareHands } from "../../../../guandan/src/game/rules";
import type { Card } from "../../../../guandan/src/game/types";
import {
  MahjongRoomEngine, type UIState as MjUI, type MahjongEngineLike, type RoomSeatSpec as MjSeatSpec,
} from "../game";
import {
  PokerRoomEngine, type UIState as PokerUI, type PokerEngineLike, type PokerRoomSeatSpec,
} from "../poker/game";

export const WS_URL =
  (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws";

export type GameKey = "guandan" | "mahjong" | "poker";

/** GuandanApp 用到的引擎动作面 */
export interface EngineLike {
  playCards(cards: Card[]): string | null;
  passTurn(): string | null;
  hint(): Card[][];
  tribute(cardId: string): void;
  returnTribute(cardId: string): void;
  startMatch(): void;
  nextRoundNow(): void;
}

export interface SeatInfo {
  id: string;
  name: string;
  seat: number;
}

export type RoomView = {
  code: string;
  game: GameKey;
  host: string;
  minPlayers: number;
  started: boolean;
  conditions: { chipTier: number; stakeAcu: number; requireLogin: boolean; fairPlay: boolean };
  players: { id: string; name: string; uid?: string; ready: boolean; online?: boolean }[];
};

type Listener = () => void;
const RESUME_STORAGE_KEY = "cm-room-resume-v1";

// ---------- 客人端：远程引擎门面（本地可校验的先校验，动作发主机） ----------
class RemoteEngine implements EngineLike {
  snap: EngineSnapshot | null = null;
  private listeners = new Set<Listener>();
  constructor(private send: (obj: unknown) => void) {}

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((fn) => fn());
  }
  applySnapshot(s: EngineSnapshot) {
    this.snap = s;
    this.emit();
  }

  private me(): number {
    return this.snap?.mySeat ?? 0;
  }
  private hand(): Card[] {
    return this.snap?.hands[this.me()] ?? [];
  }

  playCards(cards: Card[]): string | null {
    const s = this.snap;
    if (!s) return "还没连上";
    if (s.phase !== "playing" || s.currentTurn !== s.mySeat) return "还没到你出牌";
    const serverCards: Card[] = [];
    for (const c of cards) {
      const found = this.hand().find((ph) => ph.id === c.id);
      if (!found || serverCards.some((x) => x.id === found.id)) return "没有这些牌";
      serverCards.push(found);
    }
    const hand = getHandType(serverCards, s.level);
    if (!hand) return "不是合法牌型";
    if (s.lastHand && s.lastHand.playerIndex !== s.mySeat) {
      if (compareHands(hand, s.lastHand.hand) <= 0) return "管不上上家的牌";
    }
    this.send({ t: "act", act: { type: "play", cards: serverCards } });
    return null;
  }

  passTurn(): string | null {
    const s = this.snap;
    if (!s) return "还没连上";
    if (s.phase !== "playing" || s.currentTurn !== s.mySeat) return "还没到你出牌";
    if (!s.lastHand || s.lastHand.playerIndex === s.mySeat) return "自由出牌不能过";
    this.send({ t: "act", act: { type: "pass" } });
    return null;
  }

  hint(): Card[][] {
    const s = this.snap;
    if (!s) return [];
    const target = s.lastHand && s.lastHand.playerIndex !== s.mySeat ? s.lastHand.hand : null;
    return new Bot(this.hand(), s.level).listMoves(target);
  }

  tribute(cardId: string) {
    this.send({ t: "act", act: { type: "tribute", cardId } });
  }
  returnTribute(cardId: string) {
    this.send({ t: "act", act: { type: "return", cardId } });
  }
  startMatch() {
    this.send({ t: "act", act: { type: "startMatch" } });
  }
  nextRoundNow() {
    this.send({ t: "act", act: { type: "next" } });
  }
}

// ---------- 客人端：麻将 / 德州 远程门面（本地只查回合，最终校验在主机） ----------
class RemoteMahjong implements MahjongEngineLike {
  snap: MjUI | null = null;
  private listeners = new Set<Listener>();
  constructor(private send: (obj: unknown) => void) {}

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  applySnapshot(s: MjUI) {
    this.snap = s;
    this.listeners.forEach((fn) => fn());
  }

  act(a: unknown): string | null {
    const s = this.snap;
    if (!s) return "还没连上";
    if (s.phase === "idle") return "牌局还没开始";
    if (s.phase === "done") return "本局已结束";
    if (!s.prompt || s.prompt.playerId !== s.myId) return "还没到你";
    this.send({ t: "act", act: a });
    return null;
  }
  startHand() {
    this.send({ t: "act", act: { type: "startHand" } });
  }
  newGame() {
    this.send({ t: "act", act: { type: "newGame" } });
  }
}

class RemotePoker implements PokerEngineLike {
  snap: PokerUI | null = null;
  private listeners = new Set<Listener>();
  constructor(private send: (obj: unknown) => void) {}

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  applySnapshot(s: PokerUI) {
    this.snap = s;
    this.listeners.forEach((fn) => fn());
  }

  act(requested: number): string | null {
    const s = this.snap;
    if (!s) return "还没连上";
    if (s.phase === "idle") return "牌局还没开始";
    if (s.phase === "done") return "本局已结束";
    if (!s.prompt || s.prompt.playerId !== s.myId) return "还没到你";
    this.send({ t: "act", act: { type: "bet", requested } });
    return null;
  }
  startHand() {
    this.send({ t: "act", act: { type: "startHand" } });
  }
  newGame() {
    this.send({ t: "act", act: { type: "newGame" } });
  }
}

// ---------- 房间连接 ----------
export type RoomStatus = "connecting" | "open" | "closed" | "error";

export class RoomClient {
  ws: WebSocket | null = null;
  you = "";
  room: RoomView | null = null;
  seats: SeatInfo[] = [];
  started = false;
  status: RoomStatus = "connecting";
  errorMsg = "";
  matching = false;
  matchPosition = 0;
  matchNeeded = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private disposed = false;
  private actionSeq = 0;
  private revision = 0;
  private lastRemoteRevision = 0;
  remote = new RemoteEngine((obj) => this.forwardRemote(obj));
  remoteMj = new RemoteMahjong((obj) => this.forwardRemote(obj));
  remotePoker = new RemotePoker((obj) => this.forwardRemote(obj));
  hostGuandan: GuandanEngine | null = null;
  hostMj: MahjongRoomEngine | null = null;
  hostPoker: PokerRoomEngine | null = null;
  private listeners = new Set<Listener>();

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  version = 0;
  private emit() {
    this.version += 1;
    this.listeners.forEach((fn) => fn());
  }

  send(obj: unknown) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  sendAction(act: unknown) {
    this.actionSeq += 1;
    this.send({ t: "act", seq: this.actionSeq, act });
  }
  private forwardRemote(obj: unknown) {
    const message = obj as { t?: string; act?: unknown };
    if (message?.t === "act") this.sendAction(message.act);
    else this.send(obj);
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.disposed = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.ws = null;
    this.errorMsg = "";
    this.status = "connecting";
    this.emit();
    const ws = new WebSocket(WS_URL);
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      this.status = "open";
      try {
        const saved = JSON.parse(sessionStorage.getItem(RESUME_STORAGE_KEY) || "null") as { code?: string; token?: string } | null;
        if (saved?.code && saved?.token) this.send({ t: "resume", code: saved.code, token: saved.token });
      } catch { sessionStorage.removeItem(RESUME_STORAGE_KEY); }
      this.emit();
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.status = "closed";
      this.matching = false;
      this.errorMsg = "connection-lost";
      if (!this.disposed && this.reconnectAttempts < 8) {
        const delay = Math.min(8000, 1000 * 2 ** this.reconnectAttempts++);
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      }
      this.emit();
    };
    ws.onerror = () => {
      if (this.ws !== ws) return;
      this.status = "error";
      this.errorMsg = "connection-lost";
      this.emit();
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      try {
        this.onMessage(JSON.parse(e.data));
      } catch {
        this.status = "error";
        this.errorMsg = "服务器返回了无效消息";
        this.emit();
      }
    };
  }

  private onMessage(m: Record<string, unknown>) {
    if (m.t === "room") {
      this.you = (m.you as string) || this.you;
      this.room = m as unknown as RoomView;
      this.actionSeq = Math.max(this.actionSeq, Number(m.nextSeq) || 0);
      if (m.resumeToken && this.room?.code) {
        sessionStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ code: this.room.code, token: m.resumeToken }));
      }
      this.errorMsg = "";
      this.matching = false;
    } else if (m.t === "start") {
      this.room = m as unknown as RoomView; // roomView 含 game，开局后按游戏分发
      this.seats = (m.seats as SeatInfo[]) ?? [];
      this.started = true;
      this.errorMsg = "";
      this.startHostIfNeeded();
    } else if (m.t === "snap") {
      const revision = Number(m.revision) || 0;
      if (revision && revision <= this.lastRemoteRevision) return;
      this.lastRemoteRevision = revision;
      const g = this.room?.game ?? "guandan";
      if (g === "mahjong") this.remoteMj.applySnapshot(m.snap as MjUI);
      else if (g === "poker") this.remotePoker.applySnapshot(m.snap as PokerUI);
      else this.remote.applySnapshot(m.snap as EngineSnapshot);
    } else if (m.t === "act") {
      this.applyGuestAct(m.from as string, m.act as Record<string, unknown>);
    } else if (m.t === "error") {
      this.errorMsg = m.msg as string;
      if (m.clearResume) {
        sessionStorage.removeItem(RESUME_STORAGE_KEY);
        this.started = false;
        this.room = null;
        this.hostGuandan?.dispose();
        this.hostGuandan = null;
        this.hostMj = null;
        this.hostPoker = null;
        this.lastRemoteRevision = 0;
        this.revision = 0;
        this.actionSeq = 0;
      }
    } else if (m.t === "matching") {
      this.matching = true;
      this.matchPosition = Number(m.position) || 1;
      this.matchNeeded = Number(m.needed) || 4;
      this.errorMsg = "";
    } else if (m.t === "matchCancelled") {
      this.matching = false;
    } else if (m.t === "closed") {
      this.started = false;
      this.room = null;
      sessionStorage.removeItem(RESUME_STORAGE_KEY);
      this.errorMsg = (m.reason as string) || "房间已解散";
    }
    this.emit();
  }

  create(game: GameKey, name: string, minPlayers: number, uid = "", conditions = { chipTier: 100000, stakeAcu: 0, requireLogin: false }) {
    this.send({ t: "create", game, name, minPlayers, uid, conditions });
  }
  match(game: GameKey, name: string, minPlayers: number, uid = "", conditions = { chipTier: 100000, stakeAcu: 0, requireLogin: false }) {
    this.send({ t: "match", game, name, minPlayers, uid, conditions });
  }
  cancelMatch() { this.send({ t: "cancelMatch" }); }
  setReady(ready: boolean) { this.send({ t: "ready", ready }); }
  join(code: string, name: string, uid = "") {
    this.send({ t: "join", code, name, uid });
  }
  leave() {
    sessionStorage.removeItem(RESUME_STORAGE_KEY);
    this.send({ t: "leave" });
    this.dispose();
  }
  requestStart() {
    this.send({ t: "start" });
  }
  setMin(n: number) {
    this.send({ t: "minPlayers", n });
  }

  isHost(): boolean {
    return !!this.room && this.room.host === this.you;
  }

  // 联机仅满桌真人开引擎。
  private startHostIfNeeded() {
    if (!this.isHost()) return;
    if (this.hostGuandan || this.hostMj || this.hostPoker) {
      this.broadcastSnaps();
      return;
    }
    const game = this.room?.game ?? "guandan";
    const bySeat = [...this.seats].sort((a, b) => a.seat - b.seat);

    if (bySeat.length !== (game === "poker" ? 6 : 4)) return;

    if (game === "mahjong") {
      const specs: MjSeatSpec[] = bySeat.map((s) => ({ id: s.id, name: s.name, bot: false }));
      const e = new MahjongRoomEngine(specs);
      e.subscribe(() => this.broadcastSnaps());
      this.hostMj = e;
      e.startHand();
      this.broadcastSnaps();
      return;
    }

    if (game === "poker") {
      const specs: PokerRoomSeatSpec[] = bySeat.map((s) => ({ id: s.id, name: s.name }));
      const e = new PokerRoomEngine(specs, this.room?.conditions.chipTier ?? 100000);
      e.subscribe(() => this.broadcastSnaps());
      this.hostPoker = e;
      e.startHand();
      this.broadcastSnaps();
      return;
    }

    // guandan：4 人固定，先加入的两人同队（座位顺序由服务器给）
    const e = new GuandanEngine();
    e.autoHumanTimeout = false;
    const humanSeats = new Set(this.seats.map((s) => s.seat));
    e.humanSeats = humanSeats;
    const names: (string | null)[] = [null, null, null, null];
    for (const s of this.seats) names[s.seat] = s.name;
    e.playerNames = names.map((n, i) => n ?? ["西家", "北家", "东家", "南家"][(i + 3) % 4]);
    const my = this.seats.find((s) => s.id === this.you);
    if (my) e.mySeat = my.seat;
    e.startMatch();
    e.subscribe(() => this.broadcastSnaps());
    this.hostGuandan = e;
    this.broadcastSnaps();
  }

  private broadcastSnaps() {
    const snaps: Record<string, unknown> = {};
    for (const s of this.seats) {
      if (this.hostGuandan) snaps[s.id] = this.hostGuandan.snapshotFor(s.seat);
      else if (this.hostMj) snaps[s.id] = this.hostMj.snapshotFor(s.id);
      else if (this.hostPoker) snaps[s.id] = this.hostPoker.snapshotFor(s.id);
      else return;
    }
    this.revision += 1;
    this.send({ t: "sync", revision: this.revision, snaps });
    this.emit();
    // 主机自己也吃一份快照（给远程门面兜底，UI 实际用 host 引擎）
    const my = this.seats.find((s) => s.id === this.you);
    if (!my) return;
    if (this.hostGuandan) this.remote.applySnapshot(this.hostGuandan.snapshotFor(my.seat));
    else if (this.hostMj) this.remoteMj.applySnapshot(this.hostMj.snapshotFor(this.you));
    else if (this.hostPoker) this.remotePoker.applySnapshot(this.hostPoker.snapshotFor(this.you));
  }

  // 主机：执行客人动作（各游戏引擎做最终校验）
  private applyGuestAct(from: string, act: Record<string, unknown>) {
    if (!this.seats.some((s) => s.id === from)) return;
    let err: string | null = "未知动作";
    if (this.hostGuandan) {
      const seat = this.seats.find((s) => s.id === from)!.seat;
      err = this.runGuandanAct(this.hostGuandan, seat, act);
    } else if (this.hostMj) {
      const type = act.type as string;
      if (type === "startHand") { this.hostMj.startHand(); err = null; }
      else if (type === "newGame") { this.hostMj.newGame(); err = null; }
      else err = this.hostMj.act(from, act as never);
    } else if (this.hostPoker) {
      const type = act.type as string;
      if (type === "startHand") { this.hostPoker.startHand(); err = null; }
      else if (type === "newGame") { this.hostPoker.newGame(); err = null; }
      else if (type === "bet") err = this.hostPoker.act(from, Number(act.requested) || 0);
    } else return;
    if (err) this.send({ t: "err", to: from, msg: err });
    else this.broadcastSnaps();
  }

  private runGuandanAct(e: GuandanEngine, seat: number, act: Record<string, unknown>): string | null {
    const type = act.type as string;
    if (type === "play") {
      return e.playCards((act.cards as Card[]) ?? [], seat);
    }
    if (type === "pass") return e.passTurn(seat);
    if (type === "tribute") {
      e.tribute(String(act.cardId), seat);
      return null;
    }
    if (type === "return") {
      e.returnTribute(String(act.cardId), seat);
      return null;
    }
    if (type === "startMatch") {
      e.startMatch();
      this.broadcastSnaps();
      return null;
    }
    if (type === "next") {
      if (e.phase === "matchEnd") e.startMatch();
      else e.nextRoundNow();
      this.broadcastSnaps();
      return null;
    }
    return "未知动作";
  }

  dispose() {
    this.disposed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.ws) {
      this.ws.onopen = this.ws.onmessage = this.ws.onerror = this.ws.onclose = null;
    }
    this.hostGuandan?.dispose();
    this.hostGuandan = null;
    this.hostMj = null;
    this.hostPoker = null;
    this.ws?.close();
    this.ws = null;
    this.listeners.forEach((fn) => fn());
  }
}

export function useRoom(client: RoomClient) {
  return useSyncExternalStore(
    (cb) => client.subscribe(cb),
    () => client.version,
    () => client.version
  );
}
