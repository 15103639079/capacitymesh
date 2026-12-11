import { useGameLanguage } from "./language";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import MahjongApp from "./MahjongApp";
import PokerApp from "./poker/PokerApp";
import GuandanApp from "./guandan/GuandanApp";
import RoomLobby from "./guandan/RoomLobby";
import AcuPanel from "./acu/AcuPanel";
import { useAcu } from "./acu/store";
import type { GameKey } from "./guandan/room";
import WorkspaceShell from "./WorkspaceShell";

type View = "hub" | "mahjong" | "poker" | "guandan" | "room";
type Lang = "zh" | "en";

const copy = {
  zh: {
    platform: "weavetoken 游戏网络", title: "好朋友，开一局。\n让相聚，多一点乐趣。",
    subtitle: "同一个账户，同一份 ACU 账本。练习不动 ACU，好友房先完成准入与安全托管。",
    audit: "只追加审计", auditCopy: "输家从自己的账户确认付款，赢家直接收到 ACU；房主无法代扣。",
    session: "同源会话", sessionCopy: "复用平台 cm_session，游戏端不保存独立密码或积分副本。",
    choose: "今天，玩哪一局？", chooseCopy: "单机练习不动 ACU；好友房先完成安全托管后再启用真实结算。",
    mahjong: "麻将", mahjongDesc: "四人对战 · 六套地方规则 · 断线续局", mahjongTags: ["吃碰杠胡", "定缺", "血战"],
    holdem: "德州扑克", holdemDesc: "六人桌 · 盲注 5/10 · 实时牌力", holdemTags: ["边池守恒", "自动计时", "全下"],
    guandan: "掼蛋", guandanDesc: "四人两队 · 从 2 打到 A · 进贡还贡", guandanTags: ["升级制", "万能牌", "同花顺"],
    practice: "单机练习", room: "ACU 好友房", roomLogin: "登录开房", account: "ACU 账户", secured: "审计在线", back: "返回平台",
  },
  en: {
    platform: "weavetoken Game Network", title: "Good friends. Great games.\nA little more fun, together.",
    subtitle: "One account and one ACU ledger. Practice uses no ACU. Private-room settlement requires admission checks and secure escrow.",
    audit: "Append-only audit", auditCopy: "Losers confirm payments from their own accounts; winners receive ACU directly. Hosts cannot debit players.",
    session: "Same-origin session", sessionCopy: "Uses the platform cm_session without storing a second password or points balance.",
    choose: "Choose a table", chooseCopy: "Practice stays local. Private-room settlement opens after secure escrow is ready.",
    mahjong: "Mahjong", mahjongDesc: "Four seats · six regional presets · resume play", mahjongTags: ["Chi / Pon / Kan", "Void suit", "Xue Zhan"],
    holdem: "Texas Hold'em", holdemDesc: "Six-max · 5/10 blinds · live hand strength", holdemTags: ["Side pots", "Turn clock", "All-in"],
    guandan: "Guandan", guandanDesc: "Two teams · climb 2 to A · tribute rounds", guandanTags: ["Level play", "Wild cards", "Straight flush"],
    practice: "Practice", room: "ACU private room", roomLogin: "Sign in to host", account: "ACU account", secured: "Audit online", back: "Back to platform",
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
      <div className="cm-mahjong-tiles"><span>Ⅲ</span><span>⠿</span><span>萬</span><span>發</span><span>中</span></div>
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
      <div className="cm-poker-cards cm-guandan-cards"><span>A<em>♥</em></span><span>K<em>♥</em></span><span>Q<em>♠</em></span></div>
      <small>双人组队 · 升级</small>
    </div>
  );
}

export default function App() {
  const { status } = useAcu();
  const reduceMotion = useReducedMotion();
  const [view, setView] = useState<View>(() => {
    const h = window.location.hash.slice(1);
    return h === "mahjong" || h === "poker" || h === "guandan" || h.startsWith("room") ? (h.startsWith("room") ? "room" : (h as View)) : "hub";
  });
  const [roomCode, setRoomCode] = useState(() => window.location.hash.match(/^#room=([A-Za-z0-9]{6})$/)?.[1] ?? "");
  const [roomGame, setRoomGame] = useState<GameKey | "">(() => (window.location.hash.match(/^#room-(guandan|mahjong|poker)$/)?.[1] as GameKey) ?? "");
  const [lang, setLang] = useGameLanguage();
  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.slice(1);
      const game = hash.match(/^room-(guandan|mahjong|poker)$/)?.[1] as GameKey | undefined;
      setRoomCode(hash.match(/^room=([A-Za-z0-9]{6})$/)?.[1] || "");
      setRoomGame(game || "");
      setView(hash.startsWith("room") ? "room" : ["mahjong", "poker", "guandan"].includes(hash) ? hash as View : "hub");
    };
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);
  useEffect(() => {document.querySelector(".wt-game-workspace")?.scrollTo({top:0});}, [view]);
  const t = copy[lang];
  const canOpenRoom = status === "authed";
  const openRoomOrLogin = (game: GameKey) => {
    if (canOpenRoom) {
      goRoom(game);
      return;
    }
    window.location.href = "/?auth=login&return=" + encodeURIComponent("/game/#room-" + game);
  };
  const go = (next: View) => { window.location.hash = next === "hub" ? "" : next; setView(next); };
  const goRoom = (game: GameKey) => { window.location.hash = `room-${game}`; setRoomGame(game); setRoomCode(""); setView("room"); };

  const shell = (content: React.ReactNode) => <WorkspaceShell lang={lang} setLang={setLang} onHome={() => go("hub")}>{content}</WorkspaceShell>;
  if (view === "mahjong") return shell(<MahjongApp onHome={() => go("hub")} />);
  if (view === "poker") return shell(<PokerApp onHome={() => go("hub")} />);
  if (view === "guandan") return shell(<GuandanApp onHome={() => go("hub")} />);
  if (view === "room") return shell(<RoomLobby initialCode={roomCode} game={roomGame || undefined} onHome={() => { setRoomCode(""); setRoomGame(""); go("hub"); }} />);

  return shell(
    <div className="cm-lounge-shell">
      <main className="cm-lounge-main scroll-thin">
        <section className="cm-lounge-hero">
          <div className="cm-hero-copy">
            <p className="cm-kicker">{lang === "zh" ? "牌桌俱乐部 / 单机先玩" : "Table club / Start with practice"}</p>
            <h1>{t.title.split("\n").map((line, i) => <span key={line} className={i ? "cm-hero-accent" : ""}>{line}</span>)}</h1>
            <p>{t.subtitle}</p>
          </div>
          <div className="cm-hero-art"><GameVisual game="poker" /></div>
        </section>

        <section className="cm-trust-grid"><article><div><strong>{t.session}</strong><p>{t.sessionCopy}</p><a className="cm-primary-button" href="/?auth=login&return=%2Fgame%2F">{canOpenRoom ? t.account : lang === "zh" ? "登录后回到大厅" : "Sign in and return"}</a></div></article><article><div><strong>{t.audit}</strong><p>{t.auditCopy}</p><small>{lang === "zh" ? "未入账不显示成功，不提前变更余额。" : "No success or balance change before a confirmed receipt."}</small></div></article></section>

        <section className="cm-games-section">
          <div className="cm-section-heading"><div><h2>{t.choose}</h2></div><p>{t.chooseCopy}</p></div>
          <div className="cm-game-list">
            {games.map((game, order) => {
              const prefix = game.key === "poker" ? "holdem" : game.key;
              const title = t[prefix as "mahjong" | "holdem" | "guandan"] as string;
              const desc = t[`${prefix}Desc` as "mahjongDesc" | "holdemDesc" | "guandanDesc"] as string;
              const tags = t[`${prefix}Tags` as "mahjongTags" | "holdemTags" | "guandanTags"] as string[];
              return (
                <motion.article key={game.key} className={`cm-game-row is-${game.tone}`} initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : order * 0.07, duration: reduceMotion ? 0 : 0.3 }}>
                  <span className="cm-game-index">{game.index}</span>
                  <GameVisual game={game.key} />
                  <div className="cm-game-copy"><h3>{title}</h3><p>{desc}</p><div>{tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
                  <div className="cm-game-actions">
                    <button className="cm-primary-button" onClick={() => go(game.key)}>{t.practice}</button>
                    <button className="cm-secondary-button" onClick={() => goRoom(game.key)}>{lang === "zh" ? "筹码匹配" : "Chip matching"}</button>
                    <button className="cm-secondary-button" onClick={() => openRoomOrLogin(game.key)}>{canOpenRoom ? t.room : t.roomLogin}<span>→</span></button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>

        <section className="cm-account-section">
          <div className="cm-account-copy"><h2>{t.account}</h2><p>{t.sessionCopy}</p></div>
          <AcuPanel lang={lang} />
        </section>
      </main>
    </div>
  );
}
