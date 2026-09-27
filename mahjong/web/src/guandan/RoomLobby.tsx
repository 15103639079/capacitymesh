// 好友房大厅：创建/加入 → 设置几人起玩 → 邀请码 → 开局。
// 每个游戏独立好友房：game 决定人数上限 / 文案 / 开哪个 App。
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { RoomClient, useRoom, type EngineLike, type GameKey } from "./room";
import GuandanApp, { type GuandanSession } from "./GuandanApp";
import MahjongApp, { type MahjongSession } from "../MahjongApp";
import PokerApp, { type PokerSession } from "../poker/PokerApp";
import type { EngineSnapshot } from "../../../../guandan/src/game/engine";

const GAME_MAX: Record<GameKey, number> = { guandan: 4, mahjong: 4, poker: 6 };
const GAME_ICON: Record<GameKey, string> = { guandan: "🃏", mahjong: "🀄", poker: "♠️" };

const T = {
  zh: {
    title: "好友房",
    subtitle: "创建房间，把邀请码发给朋友，人齐就开",
    name: "昵称",
    namePh: "你的名字",
    minPlayers: "几人起玩",
    create: "创建房间",
    join: "加入房间",
    codePh: "输入 6 位房间码",
    joinBtn: "加入",
    waiting: "等待玩家加入…",
    invite: "邀请码",
    copy: "复制",
    copied: "已复制",
    copyLink: "复制邀请链接",
    players: "已加入",
    host: "房主",
    needLeast: (n: number) => `至少 ${n} 人可开局，空位由电脑补`,
    start: "开始对局",
    waitingHost: "等待房主开始…",
    leave: "离开房间",
    back: "返回",
    connecting: "连接中…",
    reconnect: "重新连接",
    errors: {
      "room-not-found": "房间不存在",
      "already-started": "牌局已开始",
      "room-full": "房间已满",
      "not-enough": "人还没到齐",
      "host-left": "房主离开，房间解散",
      "无法连接服务器": "无法连接服务器",
      "房间已解散": "房间已解散",
    } as Record<string, string>,
  },
  en: {
    title: "Private Room",
    subtitle: "Create a room, share the code, play with friends",
    name: "Nickname",
    namePh: "Your name",
    minPlayers: "Start with",
    create: "Create Room",
    join: "Join Room",
    codePh: "6-letter room code",
    joinBtn: "Join",
    waiting: "Waiting for players…",
    invite: "Invite code",
    copy: "Copy",
    copied: "Copied",
    copyLink: "Copy invite link",
    players: "Players",
    host: "Host",
    needLeast: (n: number) => `Starts at ${n}+ players · bots fill empty seats`,
    start: "Start Match",
    waitingHost: "Waiting for host to start…",
    leave: "Leave",
    back: "Back",
    connecting: "Connecting…",
    reconnect: "Reconnect",
    errors: {
      "room-not-found": "Room not found",
      "already-started": "Game already started",
      "room-full": "Room is full",
      "not-enough": "Not enough players",
      "host-left": "Host left — room closed",
      "无法连接服务器": "Cannot reach server",
      "房间已解散": "Room closed",
    } as Record<string, string>,
  },
};

type Lang = "zh" | "en";

export default function RoomLobby({ onHome, initialCode, game: gameProp }: { onHome: () => void; initialCode?: string; game?: GameKey }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("mj-lang-v2") as Lang) || "en");
  const t = T[lang];
  const client = useMemo(() => new RoomClient(), []);
  useRoom(client);
  const [name, setName] = useState(() => localStorage.getItem("gd-nick") || "");
  const [minPlayers, setMin] = useState(2);
  const [codeInput, setCodeInput] = useState(() => (initialCode ?? "").toUpperCase().slice(0, 6));
  const [copied, setCopied] = useState("");
  const [playing, setPlaying] = useState(false);
  // 房间的游戏：创建前用入口带进来的 game，进房后以服务器为准（邀请链接进来的场景）
  const game: GameKey = (client.room?.game as GameKey) || gameProp || "guandan";
  const maxPlayers = GAME_MAX[game];

  useEffect(() => {
    client.connect();
    return () => client.dispose();
  }, [client]);
  useEffect(() => { localStorage.setItem("gd-nick", name); }, [name]);
  useEffect(() => {
    if (client.started) setPlaying(true);
  }, [client.started]);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(""), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  const tErr = (m: string) => t.errors[m] ?? m;

  // 游戏中：主机用引擎直连，客人用远程门面（两者接口一致）；按房间 game 开对应 App
  if (playing && client.started) {
    const isHost = client.isHost();
    const back = () => {
      setPlaying(false);
      client.leave();
      onHome();
    };
    const g = client.room?.game ?? game;
    if (g === "mahjong") {
      const ui = isHost ? client.hostMj?.snapshotFor(client.you) ?? null : client.remoteMj.snap;
      const engine = isHost
        ? client.hostMj
          ? { act: (a: never) => client.hostMj!.act(client.you, a), startHand: () => client.hostMj!.startHand(), newGame: () => client.hostMj!.newGame() }
          : null
        : client.remoteMj;
      if (ui && engine) {
        const session: MahjongSession = { ui, engine };
        return <MahjongApp session={session} onHome={back} />;
      }
    } else if (g === "poker") {
      const ui = isHost ? client.hostPoker?.snapshotFor(client.you) ?? null : client.remotePoker.snap;
      const engine = isHost
        ? client.hostPoker
          ? { act: (n: number) => client.hostPoker!.act(client.you, n), startHand: () => client.hostPoker!.startHand(), newGame: () => client.hostPoker!.newGame() }
          : null
        : client.remotePoker;
      if (ui && engine) {
        const session: PokerSession = { ui, engine };
        return <PokerApp session={session} onHome={back} />;
      }
    } else {
      const my = client.seats.find((s) => s.id === client.you);
      const engine: EngineLike | null = isHost
        ? (client.hostGuandan as unknown as EngineLike)
        : client.remote;
      const snap: EngineSnapshot | null = isHost
        ? client.hostGuandan?.snapshotFor(my?.seat ?? 0) ?? null
        : client.remote.snap;
      if (engine && snap) {
        const session: GuandanSession = { snap, engine };
        return <GuandanApp session={session} onHome={back} />;
      }
    }
  }

  const room = client.room;
  const inRoom = !!room;

  return (
    <div className="h-full flex flex-col items-center py-6 px-4 relative overflow-hidden">
      <header className="flex items-center gap-2.5 shrink-0">
        <h1 className="text-2xl font-black tracking-widest text-gold-300">{GAME_ICON[game]} {t.title}</h1>
        <button
          className="text-xs px-3 py-1 rounded-full border border-gold-500/40 text-gold-300 hover:bg-white/10 transition"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
        <button
          className="text-xs px-3 py-1 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10 transition"
          onClick={() => { client.leave(); onHome(); }}
        >
          {t.back}
        </button>
      </header>
      <p className="text-sm text-emerald-200/60 mt-2">{t.subtitle}</p>

      {client.status === "connecting" && (
        <div className="flex-1 grid place-items-center text-emerald-200/60 text-sm">{t.connecting}</div>
      )}
      {(client.status === "closed" || client.status === "error") && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <div className="text-rose-200 text-sm">{tErr(client.errorMsg || "无法连接服务器")}</div>
          <button
            className="px-6 py-2 rounded-2xl font-black bg-gold-500 hover:bg-gold-400 text-slate-900"
            onClick={() => { client.connect(); }}
          >
            {t.reconnect}
          </button>
        </div>
      )}

      {client.status === "open" && !inRoom && (
        <main className="flex-1 w-full max-w-md flex flex-col justify-center gap-5 min-h-0 overflow-y-auto scroll-thin py-4">
          {client.errorMsg && (
            <div className="text-xs px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-100 font-bold text-center">
              {tErr(client.errorMsg)}
            </div>
          )}
          <div className="rounded-2xl border border-white/10 p-5 flex flex-col gap-3" style={{ background: "var(--color-panel)" }}>
            <label className="text-xs text-emerald-200/60">{t.name}</label>
            <input
              className="w-full rounded-xl px-3 py-2 bg-black/30 border border-white/15 text-sm outline-none focus:border-gold-500/60"
              placeholder={t.namePh}
              value={name}
              maxLength={12}
              onChange={(e) => setName(e.target.value)}
            />
            <label className="text-xs text-emerald-200/60">{t.minPlayers}</label>
            <div className="flex gap-2">
              {Array.from({ length: maxPlayers - 1 }, (_, i) => i + 2).map((n) => (
                <button
                  key={n}
                  className={`flex-1 py-2 rounded-xl text-sm font-bold border transition ${minPlayers === n ? "border-gold-500 bg-gold-500 text-slate-900" : "border-white/15 text-emerald-200/80 hover:bg-white/10"}`}
                  onClick={() => setMin(n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-emerald-200/45">{t.needLeast(minPlayers)}</p>
            <motion.button
              className="mt-1 py-2.5 rounded-2xl font-black bg-gold-500 hover:bg-gold-400 text-slate-900 glow-gold"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => client.create(game, name || t.namePh, minPlayers)}
            >
              {t.create}
            </motion.button>
          </div>

          <div className="rounded-2xl border border-white/10 p-5 flex flex-col gap-3" style={{ background: "var(--color-panel)" }}>
            <label className="text-xs text-emerald-200/60">{t.join}</label>
            <input
              className="w-full rounded-xl px-3 py-2 bg-black/30 border border-white/15 text-sm uppercase tracking-[0.3em] outline-none focus:border-gold-500/60 text-center"
              placeholder={t.codePh}
              value={codeInput}
              maxLength={6}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter" && codeInput.length === 6) client.join(codeInput, name || t.namePh);
              }}
            />
            <motion.button
              className="py-2.5 rounded-2xl font-black bg-emerald-600 hover:bg-emerald-500 text-white"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              disabled={codeInput.length < 6}
              onClick={() => client.join(codeInput, name || t.namePh)}
            >
              {t.joinBtn}
            </motion.button>
          </div>
        </main>
      )}

      {client.status === "open" && inRoom && (
        <main className="flex-1 w-full max-w-md flex flex-col items-center justify-center gap-5 min-h-0">
          {client.errorMsg && (
            <div className="text-xs px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-100 font-bold">
              {tErr(client.errorMsg)}
            </div>
          )}
          <div className="w-full rounded-2xl border border-gold-500/40 p-6 flex flex-col items-center gap-3" style={{ background: "var(--color-panel)" }}>
            <span className="text-xs text-emerald-200/60">{t.invite}</span>
            <div className="text-4xl font-black tracking-[0.35em] text-gold-300">{room!.code}</div>
            <div className="flex gap-2">
              <button
                className="text-xs px-4 py-1.5 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10"
                onClick={() => {
                  navigator.clipboard?.writeText(room!.code).then(() => setCopied("code"));
                }}
              >
                {copied === "code" ? t.copied : t.copy}
              </button>
              <button
                className="text-xs px-4 py-1.5 rounded-full border border-gold-500/40 text-gold-300 hover:bg-white/10"
                onClick={() => {
                  const url = `${location.origin}${location.pathname}#room=${room!.code}`;
                  navigator.clipboard?.writeText(url).then(() => setCopied("link"));
                }}
              >
                {copied === "link" ? t.copied : t.copyLink}
              </button>
            </div>
          </div>

          <div className="w-full rounded-2xl border border-white/10 p-4" style={{ background: "var(--color-panel)" }}>
            <div className="text-xs text-emerald-200/60 mb-2">
              {t.players} {room!.players.length}/{maxPlayers} · {t.needLeast(room!.minPlayers)}
            </div>
            <div className="flex flex-col gap-1.5">
              {room!.players.map((p) => (
                <div key={p.id} className="flex items-center gap-2 text-sm">
                  <span className="w-7 h-7 rounded-full grid place-items-center bg-felt-700 border border-gold-500/40 text-xs font-bold">
                    {p.name[0]}
                  </span>
                  <span className="text-emerald-100/90">{p.name}</span>
                  {p.id === room!.host && (
                    <span className="px-1.5 rounded bg-gold-500/30 text-gold-200 text-[10px] font-bold">{t.host}</span>
                  )}
                  {p.id === client.you && (
                    <span className="px-1.5 rounded bg-sky-500/30 text-sky-200 text-[10px] font-bold">you</span>
                  )}
                </div>
              ))}
              {Array.from({ length: Math.max(0, room!.minPlayers - room!.players.length) }).map((_, i) => (
                <div key={`ph${i}`} className="flex items-center gap-2 text-sm opacity-40">
                  <span className="w-7 h-7 rounded-full grid place-items-center border border-dashed border-white/20 text-xs">…</span>
                  <span>{t.waiting}</span>
                </div>
              ))}
            </div>
          </div>

          {client.isHost() ? (
            <motion.button
              className="w-full py-3 rounded-2xl text-lg font-black bg-gold-500 hover:bg-gold-400 text-slate-900 glow-gold disabled:opacity-40"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              disabled={room!.players.length < room!.minPlayers}
              onClick={() => client.requestStart()}
            >
              {t.start}
            </motion.button>
          ) : (
            <div className="text-sm text-emerald-200/60">{t.waitingHost}</div>
          )}
          <button
            className="text-xs px-5 py-2 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10"
            onClick={() => { client.leave(); onHome(); }}
          >
            {t.leave}
          </button>
        </main>
      )}
    </div>
  );
}
