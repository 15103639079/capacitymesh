import { useGameLanguage } from "../language";
// 好友房大厅：创建/加入 → 设置几人起玩 → 邀请码 → 开局。
// 每个游戏独立好友房：game 决定人数上限 / 文案 / 开哪个 App。
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { RoomClient, useRoom, type EngineLike, type GameKey } from "./room";
import { useAcu } from "../acu/store";
import GuandanApp, { type GuandanSession } from "./GuandanApp";
import MahjongApp, { type MahjongSession } from "../MahjongApp";
import PokerApp, { type PokerSession } from "../poker/PokerApp";
import type { RosterPlayer } from "../acu/settlement";
import type { EngineSnapshot } from "../../../../guandan/src/game/engine";

const GAME_MAX: Record<GameKey, number> = { guandan: 4, mahjong: 4, poker: 6 };
const T = {
  zh: {
    title: "匹配与好友房",
    subtitle: "创建房间，把邀请码发给朋友，人齐就开",
    name: "昵称",
    namePh: "你的名字",
    minPlayers: "几人起玩",
    conditions: "对局条件",
    casual: "休闲局 · 0 ACU",
    stake: (n: number) => `每人 ${n} ACU`,
    stakeSoon: "安全托管即将开放",
    loginRequired: "仅登录账户可加入",
    fairPlay: "防重放 · 动作限流 · 隐藏手牌隔离",
    reconnectGrace: "网络中断保留座位 45 秒",
    offline: "重连中",
    stakePending: "安全托管开发中：可先设置条件和匹配，但非零 ACU 暂时禁止开局，不会扣款。",
    create: "创建房间",
    match: "自动匹配",
    matching: "正在寻找条件相同的玩家…",
    cancelMatch: "取消匹配",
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
    needLeast: (n: number) => `${n} 名真人到齐后开局`,
    start: "开始对局",
    waitingHost: "等待房主开始…",
    ready: "准备",
    cancelReady: "取消准备",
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
      "login-required": "该房间要求先登录 weavetoken",
      "connection-lost": "网络连接中断，正在尝试重新连接；匹配需重新加入。",
      "duplicate-account": "同一账户不能重复进入",
      "not-ready": "还有玩家没有准备",
      "rate-limited": "操作太快，请稍后再试",
      "replayed-action": "重复或过期操作已被拦截",
      "invalid-chips": "筹码须为不少于 100,000 的整数，且总额不能超出精确计算范围",
      "secure-stakes-unavailable": "ACU 安全托管尚未启用，当前只能开始 0 ACU 休闲局",
      "无法连接服务器": "无法连接服务器",
      "房间已解散": "房间已解散",
      "resume-expired": "恢复凭证已过期，请重新加入房间",
      "host-disconnected": "房主在牌局中断线，当前对局已安全结束",
      "server-busy": "当前房间较多，请稍后重试",
    } as Record<string, string>,
  },
  en: {
    title: "Match & Private Rooms",
    subtitle: "Create a room, share the code, play with friends",
    name: "Nickname",
    namePh: "Your name",
    minPlayers: "Start with",
    conditions: "Match conditions",
    casual: "Casual · 0 ACU",
    stake: (n: number) => `${n} ACU per player`,
    stakeSoon: "Secure escrow coming soon",
    loginRequired: "Signed-in accounts only",
    fairPlay: "Replay protection · rate limits · private hands",
    reconnectGrace: "Seats are held for 45 seconds after disconnect",
    offline: "Reconnecting",
    stakePending: "Secure escrow is in progress. You can configure and match, but non-zero ACU rooms cannot start or charge yet.",
    create: "Create Room",
    match: "Auto Match",
    matching: "Finding players with the same conditions…",
    cancelMatch: "Cancel Match",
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
    needLeast: (n: number) => `Starts when all ${n} human players are seated`,
    start: "Start Match",
    waitingHost: "Waiting for host to start…",
    ready: "Ready",
    cancelReady: "Not ready",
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
      "login-required": "Sign in to weavetoken first",
      "connection-lost": "Connection lost. Reconnecting; join matchmaking again after reconnecting.",
      "duplicate-account": "The same account cannot join twice",
      "not-ready": "Some players are not ready",
      "rate-limited": "Too many actions — slow down",
      "replayed-action": "Duplicate or stale action blocked",
      "invalid-chips": "Chips must be at least 100,000 and within the supported precision",
      "secure-stakes-unavailable": "Secure ACU escrow is not enabled yet. Only 0 ACU casual rooms can start.",
      "无法连接服务器": "Cannot reach server",
      "房间已解散": "Room closed",
      "resume-expired": "The reconnect window expired. Join the room again.",
      "host-disconnected": "The host disconnected during play, so the match ended safely.",
      "server-busy": "The room service is busy. Try again shortly.",
    } as Record<string, string>,
  },
};

type Lang = "zh" | "en";

export default function RoomLobby({ onHome, initialCode, game: gameProp }: { onHome: () => void; initialCode?: string; game?: GameKey }) {
  const [lang] = useGameLanguage();
  const t = T[lang];
  const client = useMemo(() => new RoomClient(), []);
  useRoom(client);
  const { user, status: accountStatus, refresh } = useAcu();
  const [name, setName] = useState(() => localStorage.getItem("gd-nick") || "");
  const roomName = user ? user.display_name || user.uid : name || t.namePh;
  const stakeAcu = 0;
  const [chipInput, setChipInput] = useState("100000");
  const chipTier = Number(chipInput);
  const validChips = Number.isSafeInteger(chipTier) && chipTier >= 100000 && Number.isSafeInteger(chipTier * 6);
  const [requireLogin, setRequireLogin] = useState(false);
  const [codeInput, setCodeInput] = useState(() => (initialCode ?? "").toUpperCase().slice(0, 6));
  const [copied, setCopied] = useState("");
  const [playing, setPlaying] = useState(false);
  // 房间的游戏：创建前用入口带进来的 game，进房后以服务器为准（邀请链接进来的场景）
  const game: GameKey = (client.room?.game as GameKey) || gameProp || "guandan";
  const maxPlayers = GAME_MAX[game];

  useEffect(() => {
    if (accountStatus !== "authed") return;
    client.connect();
    return () => client.dispose();
  }, [client, accountStatus]);
  useEffect(() => {
    if (accountStatus === "authed" && client.status === "closed") void refresh();
  }, [accountStatus, client.status, refresh]);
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
  if (playing && client.started && client.status === "open") {
    const isHost = client.isHost();
    const back = () => {
      setPlaying(false);
      client.leave();
      onHome();
    };
    const g = client.room?.game ?? game;
    const roomCode = client.room?.code ?? "";
    // ACU 结算花名册：引擎 id → weavetoken uid（uid 空 = AI/游客，只记账不转账）
    const rosterById: RosterPlayer[] = (client.room?.players ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      uid: p.uid || undefined,
    }));
    if (g === "mahjong") {
      const ui = isHost ? client.hostMj?.snapshotFor(client.you) ?? null : client.remoteMj.snap;
      const engine = isHost
        ? client.hostMj
          ? { act: (a: never) => client.hostMj!.act(client.you, a), startHand: () => client.hostMj!.startHand(), newGame: () => client.hostMj!.newGame() }
          : null
        : client.remoteMj;
      if (ui && engine) {
        const session: MahjongSession = { ui, engine, roster: rosterById, roomCode, trustedSettlement: false };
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
        const session: PokerSession = { ui, engine, roster: rosterById, roomCode, trustedSettlement: false };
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
        // 掼蛋引擎按座位号（0-3）认人 → 花名册 id 用座位号字符串
        const roster: RosterPlayer[] = client.seats.map((s) => ({
          id: String(s.seat),
          name: s.name,
          uid: rosterById.find((r) => r.id === s.id)?.uid,
        }));
        const session: GuandanSession = { snap, engine, roster, roomCode, trustedSettlement: false };
        return <GuandanApp session={session} onHome={back} />;
      }
    }
  }

  const room = client.room;
  const inRoom = !!room;

  return (
    <div className="cm-room-shell">
      <header className="cm-room-header">
        <div className="cm-room-brand"><span><img src="/game/weavetoken-symbol.svg?v=20261014-weave-4" width="34" height="34" alt="" /></span><div><small>weavetoken · {lang === "zh" ? "好友房" : "Private room"}</small><h1>{t.title}</h1></div></div>
        <div className="cm-room-header-actions">
        <button
          className="cm-toolbar-button"
          onClick={() => { client.leave(); onHome(); }}
        >
          {t.back}
        </button>
        </div>
      </header>
      <p className="cm-room-subtitle">{t.subtitle}</p>

      {accountStatus !== "authed" && (
        <div className="cm-platform-login" role="status">
          <strong>{lang === "zh" ? (accountStatus === "guest" ? "登录后即可开房或匹配" : "正在确认平台账户") : (accountStatus === "guest" ? "Sign in to create or join a room" : "Checking your platform account")}</strong>
          <p>{lang === "zh" ? "好友房和真人匹配使用平台账户。完成登录后会返回当前游戏。" : "Private rooms and matchmaking use your platform account. Sign in to return to this game."}</p>
          {accountStatus === "guest" && <a className="cm-primary-button" href={"/?auth=login&return=" + encodeURIComponent(location.pathname + location.hash)}>{lang === "zh" ? "登录并继续" : "Sign in and continue"}</a>}
          {accountStatus === "error" && <button className="cm-primary-button" onClick={() => void refresh()}>{lang === "zh" ? "重新检查账户" : "Retry account check"}</button>}
        </div>
      )}

      {accountStatus === "authed" && client.status === "connecting" && (
        <div className="flex-1 grid place-items-center text-emerald-200/60 text-sm">{t.connecting}</div>
      )}
      {accountStatus === "authed" && (client.status === "closed" || client.status === "error") && (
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

      {accountStatus === "authed" && client.status === "open" && !inRoom && (
        <main className="cm-room-form scroll-thin">
          {client.matching && (
            <div className="cm-match-status">
              <span className="cm-status-dot is-online" />
              <strong>{t.matching} {client.matchPosition}/{client.matchNeeded}</strong>
              <button className="cm-toolbar-button" onClick={() => client.cancelMatch()}>{t.cancelMatch}</button>
            </div>
          )}
          {client.errorMsg && (
            <div className="text-xs px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-100 font-bold text-center">
              {tErr(client.errorMsg)}
            </div>
          )}
          <div className="cm-room-panel">
            <label htmlFor="room-nickname" className="text-xs text-emerald-200/60">{user ? (lang === "zh" ? "平台昵称" : "Account nickname") : t.name}</label>
            <input
              className="w-full rounded-xl px-3 py-2 bg-black/30 border border-white/15 text-sm outline-none focus:border-gold-500/60"
              placeholder={t.namePh}
              id="room-nickname"
              value={user ? roomName : name}
              readOnly={Boolean(user)}
              maxLength={12}
              onChange={(e) => setName(e.target.value)}
            />
            {user && <p className="cm-fair-play-note">{lang === "zh" ? "与平台账号同步，可在账户资料中修改。" : "Synced from your account profile."}</p>}
            <p className="cm-fair-play-note">{lang === "zh" ? `等待 ${maxPlayers} 名真人入座，房间不会补电脑。` : `Wait for all ${maxPlayers} human players. No bots fill seats.`}</p>
            <label className="cm-room-check" htmlFor="room-chips">{lang === "zh" ? "每人练习筹码（10 万起）" : "Practice chips per player (100,000 minimum)"}</label>
            <input id="room-chips" className="w-full rounded-xl px-3 py-2 border border-white/15" type="number" inputMode="numeric"
              min={100000} step={1} value={chipInput} disabled={client.matching}
              onChange={(event) => setChipInput(event.target.value)} aria-invalid={!validChips} />
            {!validChips && <p className="cm-fair-play-note" role="status">{lang === "zh" ? "请输入不少于 100,000 的整数，且总筹码须在精确计算范围内。" : "Enter at least 100,000 whole chips within the supported precision."}</p>}
            <label className="cm-room-check"><input type="checkbox" checked={requireLogin} disabled={stakeAcu > 0} onChange={(e) => setRequireLogin(e.target.checked)} /><span>{t.loginRequired}</span></label>
            <p className="cm-fair-play-note">{lang === "zh" ? "只匹配相同游戏和相同筹码的真人，满桌自动开局。德州使用该数额作为初始筹码；麻将、掼蛋用它区分队列，按原规则计分。不扣 ACU。" : "Match the same game and chip amount. A full table starts automatically. Poker uses the selected starting stack; Mahjong and Guandan keep their scoring. No ACU is charged."}</p>
            <p className="cm-fair-play-note">✓ {t.fairPlay}<br />✓ {t.reconnectGrace}</p>
            {stakeAcu > 0 && <p className="cm-stake-warning">{t.stakePending}</p>}
            <motion.button
              className="cm-primary-button mt-1"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              disabled={client.matching || !validChips}
              onClick={() => client.create(game, roomName, maxPlayers, user?.uid ?? "", { chipTier, stakeAcu, requireLogin })}
            >
              {t.create}
            </motion.button>
            <motion.button
              className="cm-secondary-button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              disabled={client.matching || !validChips}
              onClick={() => client.match(game, roomName, maxPlayers, user?.uid ?? "", { chipTier, stakeAcu, requireLogin })}
            >
              {lang === "zh" ? `开始匹配 · ${maxPlayers}人桌` : `Find match · ${maxPlayers} players`}
            </motion.button>
          </div>

          <div className="cm-room-panel">
            <label className="text-xs text-emerald-200/60">{t.join}</label>
            <input
              className="w-full rounded-xl px-3 py-2 bg-black/30 border border-white/15 text-sm uppercase tracking-[0.3em] outline-none focus:border-gold-500/60 text-center"
              placeholder={t.codePh}
              value={codeInput}
              maxLength={6}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter" && codeInput.length === 6) client.join(codeInput, roomName, user?.uid ?? "");
              }}
            />
            <motion.button
              className="cm-secondary-button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              disabled={codeInput.length < 6}
              onClick={() => client.join(codeInput, roomName, user?.uid ?? "")}
            >
              {t.joinBtn}
            </motion.button>
          </div>
        </main>
      )}

      {client.status === "open" && inRoom && (
        <main className="cm-room-waiting">
          {client.errorMsg && (
            <div className="text-xs px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-100 font-bold">
              {tErr(client.errorMsg)}
            </div>
          )}
          <div className="cm-room-code-panel">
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

          <div className="cm-room-roster">
            <div className="text-xs text-emerald-200/60 mb-2">
              {t.players} {room!.players.length}/{maxPlayers} · {(room!.conditions.chipTier ?? 100000).toLocaleString()} {lang === "zh" ? "练习筹码" : "practice chips"} · {room!.conditions.stakeAcu ? t.stake(room!.conditions.stakeAcu) : t.casual}
            </div>
            <div className="flex flex-col gap-1.5">
              {room!.players.map((p) => (
                <div key={p.id} className={`flex items-center gap-2 text-sm ${p.online === false ? "opacity-55" : ""}`}>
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
                  <span className={`ml-auto text-[9px] font-bold ${p.online === false ? "text-amber-300" : p.ready ? "text-lime-300" : "text-emerald-200/35"}`}>{p.online === false ? t.offline : p.ready ? `✓ ${t.ready}` : t.ready}</span>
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
              className="cm-primary-button w-full"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              disabled={room!.players.length < room!.minPlayers || room!.players.some((p) => !p.ready || p.online === false)}
              onClick={() => client.requestStart()}
            >
              {t.start}
            </motion.button>
          ) : (
            <div className="flex gap-2 w-full">
              <button className="cm-primary-button flex-1" onClick={() => client.setReady(!room!.players.find((p) => p.id === client.you)?.ready)}>
                {room!.players.find((p) => p.id === client.you)?.ready ? t.cancelReady : t.ready}
              </button>
              <div className="text-sm text-emerald-200/60 self-center">{t.waitingHost}</div>
            </div>
          )}
          <button
            className="cm-secondary-button"
            onClick={() => { client.leave(); onHome(); }}
          >
            {t.leave}
          </button>
        </main>
      )}
    </div>
  );
}
