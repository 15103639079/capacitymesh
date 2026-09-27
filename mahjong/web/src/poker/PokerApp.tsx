import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useHoldem, type UIState, type PokerEngineLike } from "./game";
import { Table } from "./components/Table";
import { Seat } from "./components/Seat";
import { ActionBar } from "./components/ActionBar";
import { WinnerOverlay } from "./components/WinnerOverlay";
import { StrengthHud } from "./components/StrengthHud";
import { DICT, localizeLog, type Lang } from "./i18n";

export interface PokerSession {
  ui: UIState;
  engine: PokerEngineLike;
}

export default function PokerApp({ onHome, session }: { onHome: () => void; session?: PokerSession }) {
  const local = useHoldem(!session);
  const ui = session ? session.ui : local.ui;
  const engine: PokerEngineLike = session
    ? session.engine
    : { act: (n) => { local.act(n); return null; }, startHand: local.startHand, newGame: local.newGame };
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("lang-v2") as Lang) || "en");
  const t = DICT[lang];

  useEffect(() => {
    localStorage.setItem("lang-v2", lang);
  }, [lang]);

  const me = ui.players.find((p) => p.isHero);
  const opps = ui.players.filter((p) => !p.isHero && !p.folded).length;
  // 座位环：自己永远坐底（好友房里自己不一定是一号位）
  const myIndex = Math.max(0, ui.players.findIndex((p) => p.isHero));
  const rel = (i: number) => (i - myIndex + ui.players.length) % ui.players.length;

  return (
    <div className="h-full flex flex-col items-center justify-between py-3 px-6 relative">
      {/* header */}
      <header className="flex items-center gap-2.5 flex-wrap justify-center shrink-0">
        <h1 className="text-lg font-black tracking-widest text-gold-300">{t.title}</h1>
        <span className="text-xs text-emerald-200/60">{t.handInfo(ui.handNumber)}</span>
        <button
          className="text-xs px-3 py-1 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10 transition"
          onClick={onHome}
        >
          {t.home}
        </button>
        <button
          className="text-xs px-3 py-1 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10 transition"
          onClick={() => engine.newGame()}
        >
          {t.newGame}
        </button>
        <button
          className="text-xs px-3 py-1 rounded-full border border-gold-500/40 text-gold-300 hover:bg-white/10 transition"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
      </header>

      {/* table */}
      <main className="flex-1 w-full flex items-center justify-center min-h-0">
        <Table board={ui.board} pot={ui.pot} street={ui.street} t={t}>
          {ui.players.map((p, i) => (
            <Seat
              key={p.id}
              p={p}
              index={rel(i)}
              acting={ui.phase === "acting" && ui.prompt?.playerId === p.id}
              winAmount={ui.result?.awards.find((a) => a.playerId === p.id)?.amount}
              t={t}
            />
          ))}
          {ui.phase === "done" && ui.result && (
            <WinnerOverlay result={ui.result} players={ui.players} onNext={() => engine.startHand()} t={t} />
          )}
        </Table>
      </main>

      {/* strength HUD + action bar / deal / log */}
      <footer className="relative z-20 w-full max-w-2xl pb-2 shrink-0">
        {ui.phase !== "done" && me && me.cards.length === 2 && !me.folded && (
          <div className="flex justify-center mb-2">
            <StrengthHud hero={me.cards} board={ui.board} opponents={opps} lang={lang} t={t} />
          </div>
        )}
        {ui.phase === "acting" && ui.prompt ? (
          <ActionBar prompt={ui.prompt} act={(n) => engine.act(n)} t={t} />
        ) : ui.phase === "idle" ? (
          <div className="flex justify-center">
            <motion.button
              className="px-10 py-3 rounded-2xl text-lg font-black bg-gold-500 hover:bg-gold-400 text-slate-900 glow-gold"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => engine.startHand()}
            >
              {t.deal}
            </motion.button>
          </div>
        ) : (
          <div className="rounded-xl px-4 py-2 text-[11px] text-emerald-200/50 text-center h-[42px] overflow-hidden border border-white/5" style={{ background: "var(--color-panel)" }}>
            {ui.log.slice(-2).map((line) => localizeLog(line, lang)).join("  ·  ")}
          </div>
        )}
      </footer>
    </div>
  );
}
