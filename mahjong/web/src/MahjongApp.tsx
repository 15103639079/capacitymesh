import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { useMahjong, loadDraftRules, saveDraftRules, type UIState, type MahjongEngineLike } from "./game";
import { Table } from "./components/Table";
import { ActionBar } from "./components/ActionBar";
import { ResultOverlay } from "./components/ResultOverlay";
import { RuleSettings } from "./components/RuleSettings";
import { TileFace } from "./components/Tile";
import { DICT, localizeLog, type Lang } from "./i18n";
import { useNarrow } from "./useNarrow";
import type { RuleSet } from "../../src/engine/rules";
import type { Kind } from "../../src/domain/tiles";

export interface MahjongSession {
  ui: UIState;
  engine: MahjongEngineLike;
}

export default function MahjongApp({ onHome, session }: { onHome: () => void; session?: MahjongSession }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("mj-lang-v2") as Lang) || "en");
  const [draft, setDraft] = useState<RuleSet>(() => loadDraftRules());
  const local = useMahjong(draft, !session);
  const ui = session ? session.ui : local.ui;
  const engine: MahjongEngineLike = session
    ? session.engine
    : { act: (a) => { local.act(a); return null; }, startHand: local.startHand, newGame: (r) => local.newGame(r ?? draft) };
  const [rulesOpen, setRulesOpen] = useState(false);
  const [riichiArm, setRiichiArm] = useState(false);
  const t = DICT[lang];
  const narrow = useNarrow();

  useEffect(() => { localStorage.setItem("mj-lang-v2", lang); }, [lang]);
  useEffect(() => { saveDraftRules(draft); }, [draft]);
  useEffect(() => { setRiichiArm(false); }, [ui.prompt, ui.phase]);

  const me = ui.seats.find((s) => s.isYou);
  const myTurn = ui.phase === "acting" && ui.prompt?.kind === "turn" && ui.prompt.playerId === ui.myId;
  const drawn: Kind | null = ui.prompt?.kind === "turn" ? ui.prompt.drawn : null;
  const drewFlowers: Kind[] = ui.prompt?.kind === "turn" ? ui.prompt.drewFlowers : [];

  // 座位旋转：自己永远坐底（好友房里自己不一定是一号位）
  const seats = useMemo(() => {
    const i = ui.seats.findIndex((s) => s.isYou);
    if (i <= 0) return ui.seats;
    return [...ui.seats.slice(i), ...ui.seats.slice(0, i)];
  }, [ui.seats]);

  // hand strip: pull one `drawn` copy out to the right for visual separation
  let shown: { k: Kind; drawn: boolean }[] = [];
  if (me) {
    const cards = me.cards.slice();
    if (drawn !== null) {
      const j = cards.lastIndexOf(drawn);
      if (j >= 0) {
        shown = cards.map((k, i) => ({ k, drawn: false }));
        shown.splice(j, 1);
        shown.push({ k: drawn, drawn: true });
      } else shown = cards.map((k, i) => ({ k, drawn: false }));
    } else shown = cards.map((k, i) => ({ k, drawn: false }));
  }

  const onDiscard = (k: Kind) => {
    if (!myTurn || ui.prompt?.kind !== "turn") return;
    if (riichiArm) {
      engine.act({ type: "discard", tile: k, riichi: true });
      setRiichiArm(false);
    } else {
      engine.act({ type: "discard", tile: k });
    }
  };

  return (
    <div className="h-full flex flex-col items-center py-2 px-3 relative overflow-hidden">
      {/* header */}
      <header className="flex items-center gap-2.5 flex-wrap justify-center shrink-0 mb-1">
        <h1 className="text-lg font-black tracking-widest text-gold-300">{t.title}</h1>
        <span className="text-xs text-emerald-200/60">{t.handInfo(ui.handNumber, ui.wallLeft)}</span>
        <button
          className="text-xs px-3 py-1 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10 transition"
          onClick={onHome}
        >
          {t.home}
        </button>
        <button
          className="text-xs px-3 py-1 rounded-full border border-white/15 text-emerald-200/80 hover:bg-white/10 transition"
          onClick={() => engine.newGame(draft)}
        >
          {t.newGame}
        </button>
        {!session && (
          <>
            <button
              className={`text-xs px-3 py-1 rounded-full border transition ${local.auto ? "border-gold-500 glow-gold text-slate-900 bg-gold-500" : "border-white/15 text-emerald-200/80 hover:bg-white/10"}`}
              title={t.autoOn}
              onClick={() => local.setAuto(!local.auto)}
            >
              {t.auto} {local.auto ? "●" : "○"}
            </button>
            <button
              className="text-xs px-3 py-1 rounded-full border border-gold-500/40 text-gold-300 hover:bg-white/10 transition"
              onClick={() => setRulesOpen(true)}
            >
              {t.rules}
            </button>
          </>
        )}
        <button
          className="text-xs px-3 py-1 rounded-full border border-gold-500/40 text-gold-300 hover:bg-white/10 transition"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {t.langBtn}
        </button>
      </header>

      {/* table */}
      <main className="flex-1 w-full min-h-0 grid place-items-center px-2">
        <div className="relative h-full w-full" style={{ maxHeight: "min(64dvh, 680px)", maxWidth: "min(100%, 860px)" }}>
          <Table
            seats={seats}
            actingId={ui.currentId}
            wildKind={ui.wildKind}
            doraKind={ui.doraKind}
            lang={lang}
            t={t}
          />
        </div>
      </main>

      {/* footer: action buttons + hero hand + log */}
      <footer className="shrink-0 w-full max-w-3xl flex flex-col items-center gap-1.5 pb-1">
        {(ui.phase === "acting" || ui.phase === "claim" || ui.phase === "dingque") && ui.prompt ? (
          <ActionBar
            prompt={ui.prompt}
            act={(a) => engine.act(a)}
            lang={lang}
            t={t}
            riichiArm={riichiArm}
            setRiichiArm={setRiichiArm}
            baoOn={ui.rules.baoSanDao}
            baoMelds={ui.rules.baoMelds ?? 3}
            nameOf={(id) => {
              const s = ui.seats.find((x) => x.id === id);
              return s ? (s.isYou ? t.you : s.name) : id;
            }}
          />
        ) : ui.phase === "idle" ? (
          <div className="flex items-center justify-center gap-3 min-h-[38px]">
            <motion.button
              className="px-10 py-2.5 rounded-2xl text-lg font-black bg-gold-500 hover:bg-gold-400 text-slate-900 glow-gold"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => engine.startHand()}
            >
              {t.deal}
            </motion.button>
          </div>
        ) : (
          <div className="min-h-[38px]" />
        )}

        {/* hero hand strip — 可横向滚动，窄屏用小牌 */}
        <div className="w-full overflow-x-auto scroll-thin">
          <div className="flex items-end justify-center gap-[4px] min-h-[62px] px-2 w-max min-w-full">
            {/* 补花：摸到花牌立刻拿上来亮出，再补一张 */}
            {drewFlowers.length > 0 && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500/15 border border-amber-400/30 mb-2 shrink-0"
              >
                <span className="text-[10px] font-black text-amber-300">{t.buHua}</span>
                {drewFlowers.map((k, i) => (
                  <TileFace key={`f${k}-${i}`} k={k} size="xs" delay={i * 0.06} />
                ))}
              </motion.div>
            )}
            {shown.map((c, i) => (
              <div key={`${c.k}-${i}`} className={c.drawn ? "ml-3" : ""}>
                <TileFace
                  k={c.k}
                  size={narrow ? "sm" : "lg"}
                  selected={myTurn && c.drawn}
                  onClick={myTurn ? () => onDiscard(c.k) : undefined}
                  delay={i * 0.015}
                />
              </div>
            ))}
          </div>
        </div>

        {/* log */}
        <div className="w-full rounded-lg px-3 py-1 text-[11px] text-emerald-200/50 text-center h-[26px] overflow-hidden border border-white/5" style={{ background: "var(--color-panel)" }}>
          {ui.log.slice(-2).map((line) => localizeLog(line, lang)).join("  ·  ")}
        </div>
      </footer>

      {ui.phase === "done" && ui.result && (
        <ResultOverlay
          result={ui.result}
          seats={ui.seats}
          lang={lang}
          t={t}
          onNext={() => engine.startHand()}
        />
      )}

      {rulesOpen && (
        <RuleSettings
          rules={draft}
          setRules={(r) => { setDraft(r); local.applyRules(r); }}
          lang={lang}
          t={t}
          onClose={() => setRulesOpen(false)}
        />
      )}
    </div>
  );
}
