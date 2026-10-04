import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { useMahjong, loadDraftRules, saveDraftRules, type UIState, type MahjongEngineLike } from "./game";
import { Table } from "./components/Table";
import { ActionBar } from "./components/ActionBar";
import { ResultOverlay } from "./components/ResultOverlay";
import { RuleSettings } from "./components/RuleSettings";
import { TileFace } from "./components/Tile";
import { DICT, localizeLog, localizePlayerName, type Lang } from "./i18n";
import { useNarrow } from "./useNarrow";
import MatchSettle from "./acu/MatchSettle";
import type { RosterPlayer } from "./acu/settlement";
import type { RuleSet } from "../../src/engine/rules";
import { tileLabel, type Kind } from "../../src/domain/tiles";
import { useGameVoiceEvents, VoiceButton, type VoiceCue } from "./voice";
import { ThemeToggle } from "./theme";

export interface MahjongSession {
  ui: UIState;
  engine: MahjongEngineLike;
  /** 好友房花名册（引擎 id → CapacityMesh uid）；单机对 AI 无此字段，不走 ACU 结算 */
  roster?: RosterPlayer[];
  roomCode?: string;
  /** 只有服务器权威赛果签名通过后才能开放 ACU 结算。 */
  trustedSettlement?: boolean;
}

function spokenName(name: string, lang: Lang) {
  return localizePlayerName(name, lang);
}

function mahjongLogCue(line: string, key: string, lang: Lang, ui: UIState): VoiceCue | null {
  const seat = ui.seats.find((player) => line.startsWith(`${player.name} `));
  const name = spokenName(seat?.name ?? line.split(" ")[0] ?? "", lang);
  const zh = lang === "zh";
  if (line.includes(" discard")) {
    const tile = seat?.discards[seat.discards.length - 1];
    return { key, sound: "tile", text: zh ? `${name}打${tile === undefined ? "牌" : tileLabel(tile, lang)}` : `${name} discards${tile === undefined ? "" : ` ${tileLabel(tile, lang)}`}` };
  }
  if (line.includes(" pass")) return { key, sound: "pass", text: zh ? `${name}过` : `${name} passes` };
  if (line.includes(" riichi")) return { key, sound: "alert", text: zh ? `${name}立直` : `${name} declares ready` };
  if (line.includes(" an-gang")) return { key, sound: "call", text: zh ? `${name}暗杠` : `${name} concealed kong` };
  if (line.includes(" bu-gang")) return { key, sound: "call", text: zh ? `${name}补杠` : `${name} added kong` };
  if (line.includes(" rob-kong")) return { key, sound: "win", interrupt: true, text: zh ? `${name}抢杠胡` : `${name} wins by robbing the kong` };
  if (line.includes(" tsumo")) return { key, sound: "win", interrupt: true, text: zh ? `${name}自摸` : `${name} wins by self draw` };
  if (line.includes(" ron")) return { key, sound: "win", interrupt: true, text: zh ? `${name}胡了` : `${name} wins` };
  if (line.includes(" gang ←")) return { key, sound: "call", text: zh ? `${name}杠` : `${name} kong` };
  if (line.includes(" peng ←")) return { key, sound: "call", text: zh ? `${name}碰` : `${name} pong` };
  if (line.includes(" chi ←")) return { key, sound: "call", text: zh ? `${name}吃` : `${name} chow` };
  if (line.includes(" flower")) return { key, sound: "call", text: zh ? `${name}补花` : `${name} reveals a flower` };
  if (line.includes(" bao ←")) return { key, sound: "alert", text: zh ? `${name}报牌，包牌成立` : `${name} declares liability` };
  if (line.includes(" bao-decline")) return { key, sound: "pass", text: zh ? `${name}暂不报牌` : `${name} declines the declaration` };
  if (line.includes(" void=")) {
    const suit = line.split("void=")[1];
    const suitName = zh
      ? (({ man: "万", pin: "筒", sou: "条" } as Record<string, string>)[suit] ?? suit)
      : (({ man: "characters", pin: "dots", sou: "bamboo" } as Record<string, string>)[suit] ?? suit);
    return { key, sound: "card", text: zh ? `${name}定缺${suitName}` : `${name} sets void suit ${suitName}` };
  }
  return null;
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
  const voiceCues = useMemo(() => {
    const start = Math.max(0, ui.log.length - 2);
    const logCues = ui.log.slice(start).map((line, index) => mahjongLogCue(line, `mj-log-${ui.handNumber}-${ui.logOffset + start + index}-${line}`, lang, ui));
    const drawCue: VoiceCue | null = ui.prompt?.kind === "turn" && ui.prompt.drawn !== null
      ? {
          key: `mj-draw-${ui.handNumber}-${ui.wallLeft}-${ui.prompt.playerId}-${ui.prompt.drawn}`,
          sound: "tile",
          text: ui.prompt.playerId === ui.myId
            ? (lang === "zh" ? `你摸${tileLabel(ui.prompt.drawn, lang)}` : `You draw ${tileLabel(ui.prompt.drawn, lang)}`)
            : (lang === "zh" ? `${spokenName(ui.seats.find((seat) => seat.id === ui.prompt?.playerId)?.name ?? "", lang)}摸牌` : `${spokenName(ui.seats.find((seat) => seat.id === ui.prompt?.playerId)?.name ?? "", lang)} draws`),
          replayOnMount: ui.prompt.playerId === ui.myId,
        }
      : null;
    const turnCue: VoiceCue | null = myTurn && !drawCue ? { key: `mj-turn-${ui.handNumber}-${ui.wallLeft}-${ui.logOffset + ui.log.length}`, sound: "turn", text: lang === "zh" ? "轮到你出牌" : "Your turn", replayOnMount: true } : null;
    const resultCue: VoiceCue | null = ui.phase === "done" && ui.result?.draw
      ? { key: `mj-draw-end-${ui.handNumber}`, sound: "alert", interrupt: true, text: lang === "zh" ? "本局流局" : "Drawn hand" }
      : null;
    return [...logCues, drawCue, turnCue, resultCue];
  }, [lang, myTurn, ui]);
  const voice = useGameVoiceEvents(voiceCues, lang);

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
    <div className="cm-game-screen">
      {/* header */}
      <header className="cm-game-toolbar">
        <h1 className="cm-game-title"><span>萬</span>{t.title}</h1>
        <span className="cm-toolbar-meta">{t.handInfo(ui.handNumber, ui.wallLeft)}</span>
        <button
          className="cm-toolbar-button"
          onClick={onHome}
        >
          {t.home}
        </button>
        <button
          className="cm-toolbar-button"
          onClick={() => engine.newGame(draft)}
        >
          {t.newGame}
        </button>
        {!session && (
          <>
            <button
              className={`cm-toolbar-button ${local.auto ? "is-active" : ""}`}
              title={t.autoOn}
              onClick={() => local.setAuto(!local.auto)}
            >
              {t.auto} {local.auto ? "●" : "○"}
            </button>
            <button
              className="cm-toolbar-button is-accent"
              onClick={() => setRulesOpen(true)}
            >
              {t.rules}
            </button>
          </>
        )}
        <ThemeToggle lang={lang} />
        <button
          className="cm-toolbar-button"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {t.langBtn}
        </button>
        <VoiceButton mode={voice.mode} toggle={voice.toggle} lang={lang} />
      </header>

      {/* table */}
      <main className="cm-game-stage grid place-items-center">
        <div className="relative h-full w-full" style={{ maxHeight: "min(64dvh, 680px)", maxWidth: "min(100%, 860px)" }}>
          <Table
            seats={seats}
            actingId={ui.currentId}
            wildKind={ui.wildKind}
            doraKind={ui.doraKind}
            handNumber={ui.handNumber}
            wallLeft={ui.wallLeft}
            myTurn={myTurn}
            lang={lang}
            t={t}
          />
        </div>
      </main>

      {/* footer: action buttons + hero hand + log */}
      <footer className="cm-game-controls max-w-3xl">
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
              return s ? (s.isYou ? t.you : localizePlayerName(s.name, lang)) : id;
            }}
          />
        ) : ui.phase === "idle" ? (
          <div className="flex items-center justify-center gap-3 min-h-[38px]">
            <motion.button
              className="cm-deal-button"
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
                  <TileFace key={`f${k}-${i}`} k={k} size="xs" delay={i * 0.06} lang={lang} />
                ))}
              </motion.div>
            )}
            {shown.map((c, i) => (
              <div
                key={`${c.k}-${i}`}
                className={c.drawn ? "cm-drawn-tile ml-3" : ""}
                data-draw-label={c.drawn ? (lang === "zh" ? "摸" : "DRAW") : undefined}
              >
                <TileFace
                  k={c.k}
                  size={narrow ? "sm" : "lg"}
                  selected={myTurn && c.drawn}
                  drawn={c.drawn}
                  onClick={myTurn ? () => onDiscard(c.k) : undefined}
                  delay={i * 0.015}
                  lang={lang}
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
        <>
          <ResultOverlay
            result={ui.result}
            seats={ui.seats}
            lang={lang}
            t={t}
            onNext={() => engine.startHand()}
          />
          {/* 好友房真人局：ACU 玩家互转结算入口（payments 即零和净输赢） */}
          {session?.roster && session.trustedSettlement && (
            <div className="absolute top-3 right-3 z-40">
              <MatchSettle
                nets={settleNetsFromPayments(ui.seats, ui.result.payments)}
                roster={session.roster}
                seed={`mj-${session.roomCode ?? "local"}-h${ui.handNumber}`}
                memo={`mahjong room ${session.roomCode ?? "-"} hand ${ui.handNumber}`}
                lang={lang}
              />
            </div>
          )}
        </>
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

/** payments（from→to amount）→ 各玩家净输赢（天然零和），喂给 ACU 结算 */
function settleNetsFromPayments(
  seats: UIState["seats"],
  payments: { from: string; to: string; amount: number }[]
): { id: string; name: string; delta: number }[] {
  const m = new Map<string, number>();
  for (const s of seats) m.set(s.id, 0);
  for (const p of payments) {
    m.set(p.from, (m.get(p.from) ?? 0) - p.amount);
    m.set(p.to, (m.get(p.to) ?? 0) + p.amount);
  }
  return seats.map((s) => ({ id: s.id, name: s.name, delta: m.get(s.id) ?? 0 }));
}
