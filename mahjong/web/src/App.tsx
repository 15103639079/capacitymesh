import { useEffect, useState } from "react";
import { motion } from "motion/react";
import MahjongApp from "./MahjongApp";
import PokerApp from "./poker/PokerApp";
import GuandanApp from "./guandan/GuandanApp";
import RoomLobby from "./guandan/RoomLobby";
import AcuPanel from "./acu/AcuPanel";
import { useAcu, formatAcu } from "./acu/store";
import type { GameKey } from "./guandan/room";
import { ThemeToggle } from "./theme";

type View = "hub" | "mahjong" | "poker" | "guandan" | "room";
type Lang = "zh" | "en";

const copy = {
  zh: {
    platform: "CapacityMesh 游戏网络", title: "每一局输赢，\n都进入同一份 ACU 账本。",
    subtitle: "麻将、德州扑克与掼蛋共用 CapacityMesh 身份和余额。真人好友局按赛果直接划转 ACU，每笔结算都保留交易哈希。",
    audit: "只追加审计", auditCopy: "输家从自己的账户确认付款，赢家直接收到 ACU；房主无法代扣。",
    session: "同源会话", sessionCopy: "复用平台 cm_session，游戏端不保存独立密码或积分副本。",
    choose: "选择牌桌", chooseCopy: "单机练习不动 ACU；好友房先完成安全托管后再启用真实结算。",
    mahjong: "麻将", mahjongDesc: "四人对战 · 六套地方规则 · 断线续局", mahjongTags: ["吃碰杠胡", "定缺", "血战"],
    holdem: "德州扑克", holdemDesc: "六人桌 · 盲注 5/10 · 实时牌力", holdemTags: ["边池守恒", "自动计时", "全下"],
    guandan: "掼蛋", guandanDesc: "四人两队 · 从 2 打到 A · 进贡还贡", guandanTags: ["升级制", "万能牌", "同花顺"],
    practice: "单机练习", room: "ACU 好友房", account: "ACU 账户", secured: "审计在线", back: "返回平台",
  },
  en: {
    platform: "CapacityMesh Game Network", title: "Every result settles\nto one ACU ledger.",
    subtitle: "Mahjong, Texas Hold'em and Guandan share one CapacityMesh identity and balance. Real-player rooms move ACU directly and retain a transaction hash for every settlement.",
    audit: "Append-only audit", auditCopy: "Losers confirm payments from their own accounts; winners receive ACU directly. Hosts cannot debit players.",
    session: "Same-origin session", sessionCopy: "Uses the platform cm_session without storing a second password or points balance.",
    choose: "Choose a table", chooseCopy: "Practice stays local. Private-room settlement opens after secure escrow is ready.",
    mahjong: "Mahjong", mahjongDesc: "Four seats · six regional presets · resume play", mahjongTags: ["Chi / Pon / Kan", "Void suit", "Xue Zhan"],
    holdem: "Texas Hold'em", holdemDesc: "Six-max · 5/10 blinds · live hand strength", holdemTags: ["Side pots", "Turn clock", "All-in"],
    guandan: "Guandan", guandanDesc: "Two teams · climb 2 to A · tribute rounds", guandanTags: ["Level play", "Wild cards", "Straight flush"],
    practice: "Practice", room: "ACU private room", account: "ACU account", secured: "Audit online", back: "Back to platform",
  },
};

const games: Array<{ key: GameKey; index: string; mark: string; tone: string }> = [
  { key: "mahjong", index: "01", mark: "萬", tone: "lime" },
  { key: "poker", index: "02", mark: "♠", tone: "blue" },
  { key: "guandan", index: "03", mark: "A", tone: "orange" },
];

function GameVisual({ game }: { game: GameKey }) {
  if (game === "mahjong") return (
    <div className="cm-game-visual is-mahjong" aria-hidden="true">
      <div className="cm-mahjong-wall"><i /><i /><i /><i /><i /></div>
      <div className="cm-mahjong-tiles"><span>發</span><span>萬</span><span>中</span></div>
      <small>碰 · 杠 · 胡</small>
    </div>
  );
  if (game === "poker") return (
    <div className="cm-game-visual is-poker" aria-hidden="true">
      <div className="cm-poker-cards"><span>A<em>♠</em></span><span>K<em>♥</em></span><span>Q<em>♦</em></span></div>
      <div className="cm-poker-pot"><i /><i /><i /></div>
      <small>FLOP · TURN · RIVER</small>
    </div>
  );
  return (
    <div className="cm-game-visual is-guandan" aria-hidden="true">
      <div className="cm-team-badge"><b>掼</b><i>VS</i><b>蛋</b></div>
      <div className="cm-guandan-cards"><span>♠A</span><span>♥A</span><span>★</span></div>
      <small>双人组队 · 升级</small>
    </div>
  );
}

function AccountStatus({ lang }: { lang: Lang }) {
  const { status, balance, user } = useAcu();
  const t = copy[lang];
  return (
    <div className="cm-account-status">
      <span className={`cm-status-dot ${status === "authed" ? "is-online" : ""}`} />
      <div><small>{t.account}</small><strong>{status === "authed" ? `${formatAcu(balance)} ACU` : lang === "zh" ? "未登录" : "Guest"}</strong></div>
      {user && <span className="cm-account-uid">{user.uid}</span>}
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>(() => {
    const h = window.location.hash.slice(1);
    return h === "mahjong" || h === "poker" || h === "guandan" || h.startsWith("room") ? (h.startsWith("room") ? "room" : (h as View)) : "hub";
  });
  const [roomCode, setRoomCode] = useState(() => window.location.hash.match(/^#room=([A-Za-z0-9]{6})$/)?.[1] ?? "");
  const [roomGame, setRoomGame] = useState<GameKey | "">(() => (window.location.hash.match(/^#room-(guandan|mahjong|poker)$/)?.[1] as GameKey) ?? "");
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("mj-lang-v2") as Lang) || "zh");
  const t = copy[lang];

  useEffect(() => { localStorage.setItem("mj-lang-v2", lang); }, [lang]);
  const go = (next: View) => { window.location.hash = next === "hub" ? "" : next; setView(next); };
  const goRoom = (game: GameKey) => { window.location.hash = `room-${game}`; setRoomGame(game); setRoomCode(""); setView("room"); };

  if (view === "mahjong") return <MahjongApp onHome={() => go("hub")} />;
  if (view === "poker") return <PokerApp onHome={() => go("hub")} />;
  if (view === "guandan") return <GuandanApp onHome={() => go("hub")} />;
  if (view === "room") return <RoomLobby initialCode={roomCode} game={roomGame || undefined} onHome={() => { setRoomCode(""); setRoomGame(""); go("hub"); }} />;

  return (
    <div className="cm-lounge-shell">
      <header className="cm-lounge-header">
        <a className="cm-brand" href="/" aria-label={t.back}>
          <span className="cm-brand-mark">C<span>·</span></span>
          <span><strong>CapacityMesh</strong><small>{t.platform}</small></span>
        </a>
        <div className="cm-header-actions">
          <span className="cm-audit-chip"><i /> {t.secured}</span>
          <AccountStatus lang={lang} />
          <ThemeToggle lang={lang} />
          <button className="cm-language-button" onClick={() => setLang(lang === "zh" ? "en" : "zh")}>{lang === "zh" ? "EN" : "中文"}</button>
        </div>
      </header>

      <main className="cm-lounge-main scroll-thin">
        <section className="cm-lounge-hero">
          <div className="cm-hero-copy">
            <p className="cm-kicker">PLAY · SETTLE · VERIFY</p>
            <h1>{t.title.split("\n").map((line, i) => <span key={line} className={i ? "cm-hero-accent" : ""}>{line}</span>)}</h1>
            <p>{t.subtitle}</p>
          </div>
          <div className="cm-trust-grid">
            <article><span>01</span><div><strong>{t.audit}</strong><p>{t.auditCopy}</p></div></article>
            <article><span>02</span><div><strong>{t.session}</strong><p>{t.sessionCopy}</p></div></article>
          </div>
        </section>

        <section className="cm-games-section">
          <div className="cm-section-heading"><div><p className="cm-kicker">GAME LOUNGE</p><h2>{t.choose}</h2></div><p>{t.chooseCopy}</p></div>
          <div className="cm-game-list">
            {games.map((game, order) => {
              const prefix = game.key === "poker" ? "holdem" : game.key;
              const title = t[prefix as "mahjong" | "holdem" | "guandan"] as string;
              const desc = t[`${prefix}Desc` as "mahjongDesc" | "holdemDesc" | "guandanDesc"] as string;
              const tags = t[`${prefix}Tags` as "mahjongTags" | "holdemTags" | "guandanTags"] as string[];
              return (
                <motion.article key={game.key} className={`cm-game-row is-${game.tone}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: order * 0.07 }}>
                  <span className="cm-game-index">{game.index}</span>
                  <GameVisual game={game.key} />
                  <div className="cm-game-copy"><h3>{title}</h3><p>{desc}</p><div>{tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
                  <div className="cm-game-actions">
                    <button className="cm-secondary-button" onClick={() => go(game.key)}>{t.practice}</button>
                    <button className="cm-primary-button" onClick={() => goRoom(game.key)}>{t.room}<span>→</span></button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>

        <section className="cm-account-section">
          <div className="cm-account-copy"><p className="cm-kicker">UNIVERSAL ACU</p><h2>{t.account}</h2><p>{t.sessionCopy}</p></div>
          <AcuPanel lang={lang} />
        </section>
      </main>
    </div>
  );
}
