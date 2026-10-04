import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { useHoldem, type UIState, type PokerEngineLike } from "./game";
import { Table } from "./components/Table";
import { Seat } from "./components/Seat";
import { ActionBar } from "./components/ActionBar";
import { WinnerOverlay } from "./components/WinnerOverlay";
import { StrengthHud } from "./components/StrengthHud";
import { DICT, localizeLog, localizePlayerName, type Lang } from "./i18n";
import MatchSettle from "../acu/MatchSettle";
import type { RosterPlayer } from "../acu/settlement";
import { useGameVoiceEvents, VoiceButton, type VoiceCue } from "../voice";
import { ThemeToggle } from "../theme";

export interface PokerSession {
  ui: UIState;
  engine: PokerEngineLike;
  /** 好友房花名册（引擎 id → CapacityMesh uid）；单机对 AI 无此字段，不走 ACU 结算 */
  roster?: RosterPlayer[];
  roomCode?: string;
  trustedSettlement?: boolean;
}

function pokerLogCue(line: string, key: string, lang: Lang): VoiceCue | null {
  const zh = lang === "zh";
  if (/^--- hand \d+ ---$/.test(line)) return { key, sound: "deal", text: zh ? "新一手开始" : "New hand" };
  if (line.startsWith("blinds:")) return { key, sound: "deal", text: zh ? "大小盲注已下" : "Blinds posted" };
  const street = line.match(/^(flop|turn|river):/i)?.[1]?.toLowerCase();
  if (street) {
    const names: Record<string, [string, string]> = { flop: ["翻牌", "Flop"], turn: ["转牌", "Turn"], river: ["河牌", "River"] };
    return { key, sound: "deal", text: zh ? names[street]![0] : names[street]![1] };
  }
  const action = line.match(/^(.*) (fold|check|call|raise|all-in)(?: (\d+))?$/);
  if (action) {
    const [, rawName, kind, amount] = action;
    const name = localizePlayerName(rawName!, lang);
    const zhAction: Record<string, string> = { fold: "弃牌", check: "过牌", call: "跟注", raise: "加注", "all-in": "全下" };
    const enAction: Record<string, string> = { fold: "folds", check: "checks", call: "calls", raise: "raises", "all-in": "is all in" };
    const sound = kind === "fold" || kind === "check" ? "pass" : kind === "all-in" ? "bomb" : kind === "raise" ? "call" : "card";
    return { key, sound, text: zh ? `${name}${zhAction[kind]}${amount ? amount : ""}` : `${name} ${enAction[kind]}${amount ? ` ${amount}` : ""}` };
  }
  const foldWin = line.match(/^(.*) wins (\d+) \(fold\)$/);
  if (foldWin) return { key, sound: "win", interrupt: true, text: zh ? `${localizePlayerName(foldWin[1]!, lang)}赢得${foldWin[2]}` : `${localizePlayerName(foldWin[1]!, lang)} wins ${foldWin[2]}` };
  const award = line.match(/^(.*) receives (\d+)/);
  if (award) return { key, sound: "win", interrupt: true, text: zh ? `${localizePlayerName(award[1]!, lang)}赢得${award[2]}` : `${localizePlayerName(award[1]!, lang)} receives ${award[2]}` };
  return null;
}

export default function PokerApp({ onHome, session }: { onHome: () => void; session?: PokerSession }) {
  const local = useHoldem(!session);
  const ui = session ? session.ui : local.ui;
  const engine: PokerEngineLike = session
    ? session.engine
    : { act: (n) => { local.act(n); return null; }, startHand: local.startHand, newGame: local.newGame };
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("lang-v2") as Lang) || "en");
  const t = DICT[lang];
  const myTurn = ui.phase === "acting" && ui.prompt?.playerId === ui.myId;
  const voiceCues = useMemo(() => {
    const start = Math.max(0, ui.log.length - 3);
    const logCues = ui.log.slice(start).map((line, index) => pokerLogCue(line, `poker-log-${ui.handNumber}-${ui.logOffset + start + index}-${line}`, lang));
    const turnCue: VoiceCue | null = myTurn
      ? { key: `poker-turn-${ui.handNumber}-${ui.street}-${ui.pot}-${ui.prompt?.playerId}`, sound: "turn", text: lang === "zh" ? `轮到你行动，底池${ui.pot}` : `Your turn. Pot ${ui.pot}`, replayOnMount: true }
      : null;
    return [...logCues, turnCue];
  }, [lang, myTurn, ui]);
  const voice = useGameVoiceEvents(voiceCues, lang);

  useEffect(() => {
    localStorage.setItem("lang-v2", lang);
  }, [lang]);

  const me = ui.players.find((p) => p.isHero);
  const opps = ui.players.filter((p) => !p.isHero && !p.folded).length;
  // 座位环：自己永远坐底（好友房里自己不一定是一号位）
  const myIndex = Math.max(0, ui.players.findIndex((p) => p.isHero));
  const rel = (i: number) => (i - myIndex + ui.players.length) % ui.players.length;

  return (
    <div className="cm-game-screen">
      {/* header */}
      <header className="cm-game-toolbar">
        <h1 className="cm-game-title"><span>♠</span>{t.title}</h1>
        <span className="cm-toolbar-meta">{t.handInfo(ui.handNumber)}</span>
        <button
          className="cm-toolbar-button"
          onClick={onHome}
        >
          {t.home}
        </button>
        <button
          className="cm-toolbar-button"
          onClick={() => engine.newGame()}
        >
          {t.newGame}
        </button>
        <ThemeToggle lang={lang} />
        <button
          className="cm-toolbar-button"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
        <VoiceButton mode={voice.mode} toggle={voice.toggle} lang={lang} />
      </header>

      {/* table */}
      <main className="cm-game-stage flex items-center justify-center">
        <Table board={ui.board} pot={ui.pot} street={ui.street} t={t}>
          {ui.players.map((p, i) => (
            <Seat
              key={p.id}
              p={p}
              index={rel(i)}
              acting={ui.phase === "acting" && ui.prompt?.playerId === p.id}
              winAmount={ui.result?.awards.find((a) => a.playerId === p.id)?.amount}
              lang={lang}
              t={t}
            />
          ))}
          {ui.phase === "done" && ui.result && (
            <WinnerOverlay result={ui.result} players={ui.players} onNext={() => engine.startHand()} lang={lang} t={t} />
          )}
        </Table>
      </main>

      {/* 好友房真人局：ACU 玩家互转结算入口（handNets = 本手净筹码输赢，天然零和） */}
      {ui.phase === "done" && session?.roster && session.trustedSettlement && ui.handNets && (
        <div className="absolute top-3 right-3 z-40">
          <MatchSettle
            nets={ui.players.map((p) => ({ id: p.id, name: p.name, delta: ui.handNets?.[p.id] ?? 0 }))}
            roster={session.roster}
            seed={`poker-${session.roomCode ?? "local"}-h${ui.handNumber}`}
            memo={`poker room ${session.roomCode ?? "-"} hand ${ui.handNumber}`}
            lang={lang}
          />
        </div>
      )}

      {/* strength HUD + action bar / deal / log */}
      <footer className="cm-game-controls relative z-20 max-w-2xl">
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
              className="cm-deal-button"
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
