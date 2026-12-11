import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useHoldem, HUMAN } from "./game";
import { Table } from "./components/Table";
import { Seat } from "./components/Seat";
import { ActionBar } from "./components/ActionBar";
import { WinnerOverlay } from "./components/WinnerOverlay";
import { StrengthHud } from "./components/StrengthHud";
import { DICT, localizeLog, type Lang } from "./i18n";

export default function App() {
  const { ui, startHand, act, newGame } = useHoldem();
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("lang") as Lang) || "zh");
  const [view, setView] = useState<"home" | "table">("table");
  const t = DICT[lang];

  useEffect(() => {
    localStorage.setItem("lang", lang);
  }, [lang]);

  const me = ui.players.find((p) => p.id === HUMAN);
  const opps = ui.players.filter((p) => p.id !== HUMAN && !p.folded).length;

  return (
    <div className="h-full flex flex-col items-center justify-between py-4 px-6 relative">
      {/* header */}
      <header className="flex items-center gap-4">
        <h1 className="text-xl font-black tracking-widest text-gold-300">{t.title}</h1>
        {view === "table" && (
          <>
            <span className="text-xs text-emerald-200/60">{t.handInfo(ui.handNumber)}</span>
            <button
              className="text-xs px-3 py-1 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10 transition"
              onClick={() => setView("home")}
            >
              {t.home}
            </button>
          </>
        )}
        <button
          className="text-xs px-3 py-1 rounded-full border border-gold-500/40 text-gold-300 hover:bg-white/10 transition"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
      </header>

      {/* home */}
      {view === "home" ? (
        <main className="flex-1 w-full flex flex-col items-center justify-center gap-6 min-h-0">
          <div className="text-6xl">♠️</div>
          <h2 className="text-3xl font-black tracking-widest text-gold-300">{t.title}</h2>
          <p className="text-sm text-emerald-200/60">{t.subtitle}</p>
          <div className="flex gap-4">
            <button
              className="px-8 py-3 rounded-2xl text-lg font-black bg-gold-500 hover:bg-gold-400 text-slate-900 transition active:scale-95"
              onClick={() => setView("table")}
            >
              {t.continueGame}
            </button>
            <button
              className="px-8 py-3 rounded-2xl text-lg font-black bg-white/10 hover:bg-white/20 text-white border border-white/15 transition active:scale-95"
              onClick={() => {
                newGame();
                setView("table");
              }}
            >
              {t.newGame}
            </button>
          </div>
        </main>
      ) : (
      <>
      {/* table */}
      <main className="flex-1 w-full flex items-center justify-center min-h-0">
        <Table board={ui.board} pot={ui.pot} street={ui.street} t={t}>
          {ui.players.map((p, i) => (
            <Seat
              key={p.id}
              p={p}
              index={i}
              acting={ui.phase === "acting" && ui.prompt?.playerId === p.id}
              winAmount={ui.result?.awards.find((a) => a.playerId === p.id)?.amount}
              t={t}
            />
          ))}
          {ui.phase === "done" && ui.result && (
            <WinnerOverlay result={ui.result} players={ui.players} onNext={startHand} t={t} />
          )}
        </Table>
      </main>

      {/* strength HUD + action bar / deal / log */}
      <footer className="relative z-20 w-full max-w-2xl pb-2">
        {ui.phase !== "done" && me && me.cards.length === 2 && !me.folded && (
          <div className="flex justify-center mb-2">
            <StrengthHud hero={me.cards} board={ui.board} opponents={opps} lang={lang} t={t} />
          </div>
        )}
        {ui.phase === "acting" && ui.prompt ? (
          <ActionBar prompt={ui.prompt} act={act} t={t} />
        ) : ui.phase === "idle" ? (
          <div className="flex justify-center">
            <motion.button
              className="px-10 py-3 rounded-2xl text-lg font-black bg-gold-500 hover:bg-gold-400 text-slate-900 glow-gold"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={startHand}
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
      </>
      )}
    </div>
  );
}
