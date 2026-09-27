import { useEffect, useState } from "react";
import { motion } from "motion/react";
import MahjongApp from "./MahjongApp";
import PokerApp from "./poker/PokerApp";
import GuandanApp from "./guandan/GuandanApp";
import RoomLobby from "./guandan/RoomLobby";
import type { GameKey } from "./guandan/room";

type View = "hub" | "mahjong" | "poker" | "guandan" | "room";
type Lang = "zh" | "en";

const T = {
  zh: {
    title: "游戏大厅",
    subtitle: "选一张桌子坐下",
    mahjong: "麻将",
    mahjongDesc: "四人对战 · 6 套地方规则可定制 · 断线续局",
    mahjongTags: "吃碰杠胡 · 定缺 · 血战",
    holdem: "德州扑克",
    holdemDesc: "6 人桌 · 盲注 5/10 · 实时牌力与胜率",
    holdemTags: "跟注加注 · 自动计时 · 全下",
    guandan: "掼蛋",
    guandanDesc: "四人两队 · 从 2 打到 A · 进贡还贡",
    guandanTags: "升级制 · 万能牌 · 同花顺",
    enter: "进入游戏",
    invite: "邀请朋友",
  },
  en: {
    title: "GAME LOUNGE",
    subtitle: "Pick a table",
    mahjong: "Mahjong",
    mahjongDesc: "4 players · 6 regional rule presets · auto-resume",
    mahjongTags: "Chi/Pon/Kan · Void suit · Xue Zhan",
    holdem: "Texas Hold'em",
    holdemDesc: "6-max · Blinds 5/10 · live strength & equity",
    holdemTags: "Call/Raise · Auto timer · All-in",
    guandan: "Guandan",
    guandanDesc: "2v2 · Climb from 2 to A · Tribute & return",
    guandanTags: "Level-up · Wilds · Straight flushes",
    enter: "Play",
    invite: "Invite Friends",
  },
};

function GameCard({
  icon, title, desc, tags, onEnter, onInvite, inviteLabel, accent,
}: {
  icon: string; title: string; desc: string; tags: string; onEnter: () => void; onInvite: () => void; inviteLabel: string; accent: "gold" | "sky" | "green";
}) {
  const ring = accent === "gold" ? "border-gold-500/40 hover:border-gold-400"
    : accent === "sky" ? "border-sky-500/40 hover:border-sky-400"
    : "border-emerald-500/40 hover:border-emerald-400";
  const btn = accent === "gold"
    ? "bg-gold-500 hover:bg-gold-400 text-slate-900"
    : accent === "sky"
    ? "bg-sky-500 hover:bg-sky-400 text-slate-900"
    : "bg-emerald-600 hover:bg-emerald-500 text-white";
  return (
    <motion.div
      className={`w-[min(92vw,340px)] rounded-3xl border ${ring} p-5 sm:p-7 flex flex-col items-center gap-3 transition shadow-2xl`}
      style={{ background: "var(--color-panel)" }}
      whileHover={{ scale: 1.03, y: -4 }}
    >
      <div className="text-5xl sm:text-6xl leading-none">{icon}</div>
      <div className="text-2xl font-black tracking-widest text-gold-300">{title}</div>
      <div className="text-sm text-emerald-200/70 text-center leading-relaxed">{desc}</div>
      <div className="text-[11px] text-emerald-200/45 tracking-wider">{tags}</div>
      <div className="mt-2 flex items-center gap-2">
        <motion.button
          className={`px-8 py-2.5 rounded-2xl font-black text-sm ${btn}`}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={onEnter}
        >
          {T.zh.enter} / {T.en.enter}
        </motion.button>
        <motion.button
          className="px-4 py-2.5 rounded-2xl font-bold text-xs border border-white/20 text-emerald-200/90 hover:bg-white/10"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={onInvite}
        >
          🎮 {inviteLabel}
        </motion.button>
      </div>
    </motion.div>
  );
}

export default function App() {
  // hash 路由：#mahjong / #poker / #guandan / #room=CODE（邀请链接）/ #room-guandan|mahjong|poker（本游戏好友房）
  const [view, setView] = useState<View>(() => {
    const h = window.location.hash.slice(1);
    return h === "mahjong" || h === "poker" || h === "guandan" || h.startsWith("room") ? (h.startsWith("room") ? "room" : (h as View)) : "hub";
  });
  const [roomCode, setRoomCode] = useState(() => {
    const m = window.location.hash.match(/^#room=([A-Za-z0-9]{6})$/);
    return m ? m[1]! : "";
  });
  const [roomGame, setRoomGame] = useState<GameKey | "">(() => {
    const m = window.location.hash.match(/^#room-(guandan|mahjong|poker)$/);
    return m ? (m[1] as GameKey) : "";
  });
  const go = (v: View) => {
    window.location.hash = v === "hub" ? "" : v;
    setView(v);
  };
  const goRoom = (game: GameKey) => {
    window.location.hash = `room-${game}`;
    setRoomGame(game);
    setRoomCode("");
    setView("room");
  };
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("mj-lang-v2") as Lang) || "en");
  const t = T[lang];

  useEffect(() => { localStorage.setItem("mj-lang-v2", lang); }, [lang]);

  if (view === "mahjong") return <MahjongApp onHome={() => go("hub")} />;
  if (view === "poker") return <PokerApp onHome={() => go("hub")} />;
  if (view === "guandan") return <GuandanApp onHome={() => go("hub")} />;
  if (view === "room") {
    return (
      <RoomLobby
        initialCode={roomCode}
        game={roomGame || undefined}
        onHome={() => {
          setRoomCode("");
          setRoomGame("");
          go("hub");
        }}
      />
    );
  }

  return (
    <div className="h-full flex flex-col items-center py-6 px-4 relative overflow-hidden">
      <header className="flex items-center gap-3 shrink-0">
        <h1 className="text-2xl font-black tracking-widest text-gold-300">{t.title}</h1>
        <button
          className="text-xs px-3 py-1 rounded-full border border-gold-500/40 text-gold-300 hover:bg-white/10 transition"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
      </header>
      <p className="text-sm text-emerald-200/60 mt-2 mb-auto">{t.subtitle}</p>

      <main className="flex-1 w-full flex flex-wrap items-center justify-center content-start gap-5 sm:gap-8 min-h-0 overflow-y-auto scroll-thin py-3">
        <GameCard
          icon="🀄"
          title={t.mahjong}
          desc={t.mahjongDesc}
          tags={t.mahjongTags}
          accent="gold"
          onEnter={() => go("mahjong")}
          onInvite={() => goRoom("mahjong")}
          inviteLabel={t.invite}
        />
        <GameCard
          icon="♠️"
          title={t.holdem}
          desc={t.holdemDesc}
          tags={t.holdemTags}
          accent="sky"
          onEnter={() => go("poker")}
          onInvite={() => goRoom("poker")}
          inviteLabel={t.invite}
        />
        <GameCard
          icon="🃏"
          title={t.guandan}
          desc={t.guandanDesc}
          tags={t.guandanTags}
          accent="green"
          onEnter={() => go("guandan")}
          onInvite={() => goRoom("guandan")}
          inviteLabel={t.invite}
        />
      </main>

      <footer className="text-[11px] text-emerald-200/35 tracking-widest shrink-0">
        MAHJONG × TEXAS HOLD'EM × GUANDAN × ONLINE
      </footer>
    </div>
  );
}
