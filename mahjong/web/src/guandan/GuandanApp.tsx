import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { useGuandan } from "./game";
import { sortCards } from "../../../../guandan/src/game/rules";
import { arrangeHand } from "../../../../guandan/src/game/arrange";
import { rankLabel as levelTag, HUMAN_TURN_MS, type EngineSnapshot } from "../../../../guandan/src/game/engine";
import type { Card as CardT, HistoryEntry } from "../../../../guandan/src/game/types";
import { CardFace, describeSelection } from "./components/Card";
import { Seat } from "./components/Seat";
import { ActionBar } from "./components/ActionBar";
import { DICT, localizeNotice, handDesc, type Lang, type T } from "./i18n";
import { useNarrow } from "../useNarrow";
import MatchSettle from "../acu/MatchSettle";
import type { RosterPlayer } from "../acu/settlement";
import type { EngineLike } from "./room";
import { useGameVoiceEvents, VoiceButton, type VoiceCue } from "../voice";
import { ThemeToggle } from "../theme";

export interface GuandanSession {
  snap: EngineSnapshot;
  engine: EngineLike;
  /** 好友房花名册（座位号字符串 → CapacityMesh uid）；单机无此字段，不走 ACU 结算 */
  roster?: RosterPlayer[];
  roomCode?: string;
  trustedSettlement?: boolean;
}

/** 整场输赢注：赢队每人 +STAKES，输队每人 −STAKES（ACU） */
const MATCH_STAKES = 100;

function pickLargestHint(hand: CardT[], level: number): CardT | null {
  if (hand.length === 0) return null;
  return sortCards(hand, level)[0]!;
}

function pickSmallestReturn(hand: CardT[], level: number): CardT | null {
  if (hand.length === 0) return null;
  const legal = hand.filter((c) => c.rank <= 10 && c.rank !== level);
  const pool = legal.length > 0 ? legal : hand;
  return sortCards(pool, level)[pool.length - 1]!;
}

function guandanHistoryCue(entry: HistoryEntry, snap: EngineSnapshot, lang: Lang, t: T): VoiceCue | null {
  const sourceNames = snap.playerNames ?? ["你", "西家", "北家", "东家"];
  const seat = sourceNames.findIndex((name) => entry.message.startsWith(name));
  const displayNames = snap.playerNames ?? t.seatNames;
  const name = seat === snap.mySeat ? t.seatNames[0] : (displayNames[seat] ?? (lang === "zh" ? "玩家" : "Player"));
  const key = `gd-history-${snap.roundNumber}-${entry.id}`;
  if (entry.kind === "play") {
    const action = seat >= 0 ? snap.roundActions[seat] : undefined;
    const type = action?.hand?.type ?? "Single";
    const description = handDesc(type, action?.hand?.bombCount, t);
    const isBomb = type === "Bomb" || type === "StraightFlush" || type === "FourKings";
    return { key, sound: isBomb ? "bomb" : "card", text: lang === "zh" ? `${name}出${description}` : `${name} plays ${description}` };
  }
  if (entry.kind === "pass") return { key, sound: "pass", text: lang === "zh" ? `${name}不要` : `${name} passes` };
  if (entry.kind === "tribute") return { key, sound: "call", text: lang === "zh" ? entry.message : `${name} pays tribute` };
  if (entry.kind === "return") return { key, sound: "call", text: lang === "zh" ? entry.message : `${name} returns tribute` };
  if (entry.kind === "finish") return { key, sound: "win", text: lang === "zh" ? entry.message : `${name} finishes` };
  if (entry.kind === "round") {
    if (lang === "zh") return { key, sound: entry.message.includes("赢得整场") ? "win" : "deal", interrupt: entry.message.includes("赢得整场"), text: entry.message };
    const roundStart = entry.message.match(/第 (\d+) 局开始 · 级牌 ([^ ·]+)/);
    const text = entry.message.includes("赢得整场") ? "Match complete"
      : entry.message.includes("已到 A") ? "Ace level reached. Win one more round to finish"
        : entry.message.startsWith("本局排名") ? "Round complete"
          : roundStart ? `Round ${roundStart[1]}. Level ${roundStart[2]}` : "Round update";
    return { key, sound: entry.message.includes("赢得整场") ? "win" : "deal", interrupt: entry.message.includes("赢得整场"), text };
  }
  if (entry.kind === "info") return { key, sound: "alert", text: lang === "zh" ? entry.message : "Game notice" };
  return null;
}

/** 已出的牌 + 牌型说明 */
function PlayedCards({ act, level, t }: { act: { type: string; cards?: CardT[]; hand?: { type: string; bombCount?: number } }; level: number; t: T }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      {act.type === "pass" && (
        <span className="text-[11px] font-black text-emerald-200/60 px-2 py-0.5 rounded bg-white/5">{t.passTag}</span>
      )}
      {act.type === "play" && act.cards && (
        <div className="played">
          {act.cards.map((c) => (
            <CardFace key={c.id} card={c} size="sm" level={level} t={t} />
          ))}
        </div>
      )}
      {act.type === "play" && act.hand && (
        <span className="text-[10px] text-gold-300/80">{handDesc(act.hand.type, act.hand.bombCount, t)}</span>
      )}
    </div>
  );
}

export default function GuandanApp({ onHome, session }: { onHome: () => void; session?: GuandanSession }) {
  const local = useGuandan(!session);
  const snap = session ? session.snap : local.ui;
  const engine = session ? session.engine : local.engine;
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("mj-lang-v2") as Lang) || "en");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hintCards, setHintCards] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const t = DICT[lang];
  const narrow = useNarrow();

  useEffect(() => { localStorage.setItem("mj-lang-v2", lang); }, [lang]);
  useEffect(() => { setSelected(new Set()); setHintCards(new Set()); }, [snap.roundNumber, snap.phase]);
  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setError(""), 1800);
    return () => clearTimeout(id);
  }, [error]);

  const nameOf = (seat: number) => snap.playerNames?.[seat] ?? t.seatNames[seat]!;
  const myHand = useMemo(() => sortCards(snap.hands[snap.mySeat] ?? [], snap.level), [snap.hands, snap.level, snap.mySeat]);
  const groups = useMemo(() => arrangeHand(myHand, snap.level), [myHand, snap.level]);
  const [arranged, setArranged] = useState(false);
  const displayHand = useMemo(() => {
    if (!arranged) return myHand;
    const order = groups.flatMap((g) => g.cards);
    const seen = new Set(order.map((c) => c.id));
    return [...order, ...myHand.filter((c) => !seen.has(c.id))];
  }, [arranged, groups, myHand]);
  const selectedCards = useMemo(() => myHand.filter((c) => selected.has(c.id)), [myHand, selected]);
  const selDesc = useMemo(() => describeSelection(selectedCards, snap.level, t), [selectedCards, snap.level, t]);

  const myTurn = snap.phase === "playing" && snap.currentTurn === snap.mySeat;
  const tributePending = snap.phase === "tribute" && snap.pendingTributes.some((x) => x.from === snap.mySeat && !x.card);
  const returnPending = snap.phase === "returnTribute" && snap.pendingReturns.some((x) => x.from === snap.mySeat && !x.card);
  const voiceCues = useMemo(() => {
    const historyCues = snap.history.slice(-3).map((entry) => guandanHistoryCue(entry, snap, lang, t));
    const latestHistory = snap.history[snap.history.length - 1];
    const turnCue: VoiceCue | null = myTurn
      ? { key: `gd-turn-${snap.roundNumber}-${snap.currentTurn}-${latestHistory?.id ?? 0}`, sound: "turn", text: lang === "zh" ? "轮到你出牌" : "Your turn", replayOnMount: true }
      : null;
    const tributeCue: VoiceCue | null = tributePending
      ? { key: `gd-tribute-${snap.roundNumber}-${snap.pendingTributes.find((item) => item.from === snap.mySeat)?.to}`, sound: "alert", text: lang === "zh" ? "请选择最大的牌进贡" : "Choose your highest card for tribute", replayOnMount: true }
      : returnPending
        ? { key: `gd-return-${snap.roundNumber}-${snap.pendingReturns.find((item) => item.from === snap.mySeat)?.to}`, sound: "alert", text: lang === "zh" ? "请选择十及以下的牌还贡" : "Choose a card ten or lower to return", replayOnMount: true }
        : null;
    return [...historyCues, tributeCue, turnCue];
  }, [lang, myTurn, returnPending, snap, t, tributePending]);
  const voice = useGameVoiceEvents(voiceCues, lang);

  // 出牌倒计时（与引擎限时同步，纯展示）
  const [timeLeft, setTimeLeft] = useState(HUMAN_TURN_MS / 1000);
  useEffect(() => {
    if (!myTurn) return;
    setTimeLeft(HUMAN_TURN_MS / 1000);
    const id = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [myTurn, snap.currentTurn, snap.roundNumber]);
  const mustPlay = myTurn && (!snap.lastHand || snap.lastHand.playerIndex === snap.mySeat);
  const started = snap.roundNumber > 0;

  function toggle(card: CardT) {
    setHintCards(new Set());
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(card.id)) next.delete(card.id);
      else next.add(card.id);
      return next;
    });
  }

  function doPlay() {
    const err = engine.playCards(selectedCards);
    if (err) setError(err);
    else setSelected(new Set());
  }

  function doPass() {
    const err = engine.passTurn();
    if (err) setError(err);
    else setSelected(new Set());
  }

  function doHint() {
    const moves = engine.hint();
    if (moves.length === 0) {
      setError(lang === "zh" ? "没有能管上的牌" : "No beating move");
      return;
    }
    const current = hintCards;
    const idx = current.size === 0
      ? 0
      : (moves.findIndex((m) => m.length === current.size && m.every((c) => current.has(c.id))) + 1) % moves.length;
    const move = moves[idx] ?? moves[0]!;
    setHintCards(new Set(move.map((c) => c.id)));
    setSelected(new Set(move.map((c) => c.id)));
  }

  function doTribute() {
    const card = selectedCards[0] ?? pickLargestHint(snap.hands[snap.mySeat] ?? [], snap.level);
    if (!card) return;
    engine.tribute(card.id);
    setSelected(new Set());
  }

  function doReturn() {
    const card = selectedCards[0] ?? pickSmallestReturn(snap.hands[snap.mySeat] ?? [], snap.level);
    if (!card) return;
    engine.returnTribute(card.id);
    setSelected(new Set());
  }

  const myTeam = snap.mySeat % 2;
  const matchWinner = snap.matchWinner; // 0=南北队 1=东西队；null=还没打完
  // 座位旋转：自己永远坐底，左/上/右 = 顺时针下家/对家/上家
  const others: number[] = [(snap.mySeat + 1) % 4, (snap.mySeat + 2) % 4, (snap.mySeat + 3) % 4];

  const seatInfo = (seat: number) => ({
    seat,
    name: nameOf(seat),
    count: snap.handCounts[seat] ?? snap.hands[seat]?.length ?? 0,
    active: snap.phase === "playing" && snap.currentTurn === seat,
    finished: snap.winners.includes(seat),
    pos: snap.winners.indexOf(seat),
    team: (seat % 2) as 0 | 1,
    yours: seat % 2 === myTeam,
  });

  const myPlay = snap.roundActions[snap.mySeat];

  return (
    <div className="cm-game-screen">
      {/* header */}
      <header className="cm-game-toolbar">
        <h1 className="cm-game-title"><span>A</span>{t.title}</h1>
        {started && (
          <span className="cm-toolbar-meta">{t.handInfo(snap.roundNumber, levelTag(snap.level))}</span>
        )}
        <VoiceButton mode={voice.mode} toggle={voice.toggle} lang={lang} />
        <button
          className="cm-toolbar-button"
          onClick={onHome}
        >
          {t.home}
        </button>
        {started && (
          <>
            <button
              className="cm-toolbar-button"
              onClick={() => engine.startMatch()}
            >
              {t.newMatch}
            </button>
            <button
              className={`cm-toolbar-button ${arranged ? "is-active" : ""}`}
              title={t.arrange}
              onClick={() => {
                setArranged((v) => !v);
                setHintCards(new Set());
                setSelected(new Set());
              }}
            >
              {t.arrange}
            </button>
          </>
        )}
        <ThemeToggle lang={lang} />
        <button
          className="cm-toolbar-button"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
        {started && (
          <span className="text-[11px] text-emerald-200/60 flex items-center gap-1">
            <span>{t.teamNS} <b className="text-sky-300">{levelTag(snap.teamLevels[0])}</b>{snap.activeTeam === 0 ? " ♛" : ""}{snap.consecutiveWins[0] > 0 ? ` A×${snap.consecutiveWins[0]}` : ""}</span>
            <span>{t.teamEW} <b className="text-rose-300">{levelTag(snap.teamLevels[1])}</b>{snap.activeTeam === 1 ? " ♛" : ""}{snap.consecutiveWins[1] > 0 ? ` A×${snap.consecutiveWins[1]}` : ""}</span>
          </span>
        )}
      </header>

      {!started ? (
        <main className="cm-game-stage flex flex-col items-center justify-center gap-4">
          <div className="cm-game-empty-mark">A</div>
          <h2 className="text-3xl font-black tracking-widest text-gold-300">{t.title}</h2>
          <p className="text-sm text-emerald-200/60">{t.subtitle}</p>
          <p className="text-xs text-emerald-200/45 leading-5 text-center">
            {t.rules1}
            <br />
            {t.rules2}
            <br />
            {t.rules3}
          </p>
          <motion.button
            className="cm-deal-button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => engine.startMatch()}
          >
            {t.start}
          </motion.button>
        </main>
      ) : (
        <>
          {/* table */}
          <main className="cm-game-stage flex flex-col items-stretch gap-1">
            <div className="flex justify-center shrink-0">
              <Seat info={seatInfo(others[1]!)} t={t} />
            </div>
            <div className="flex-1 flex items-stretch min-h-0">
              <div className="flex items-center px-1 shrink-0">
                <Seat info={seatInfo(others[0]!)} t={t} />
              </div>
              <div className="flex-1 flex flex-col items-center justify-center gap-2 min-w-0">
                {snap.notice && (
                  <div className="text-xs px-3 py-1 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-100 font-bold">
                    {localizeNotice(snap.notice, lang)}
                  </div>
                )}
                {error && (
                  <div className="text-xs px-3 py-1 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-100 font-bold">
                    {localizeNotice(error, lang)}
                  </div>
                )}
                {/* 上家出的牌 */}
                <div className="flex flex-wrap gap-2 sm:gap-5 justify-center items-start" style={{ minHeight: 74 }}>
                  {others.map((seat) => {
                    const act = snap.roundActions[seat];
                    return (
                      <div key={seat} className="flex flex-col items-center gap-1">
                        <span className="text-[10px] text-emerald-200/45">{nameOf(seat)}</span>
                        {act && <PlayedCards act={act} level={snap.level} t={t} />}
                      </div>
                    );
                  })}
                </div>
                {/* 状态行 */}
                <div className="text-center text-sm h-6">
                  {snap.phase === "tribute" && <span className="text-amber-200">{t.tributePhase}</span>}
                  {snap.phase === "returnTribute" && <span className="text-amber-200">{t.returnPhase}</span>}
                  {snap.phase === "playing" && (
                    <span className={myTurn ? "text-emerald-300 font-bold" : "text-emerald-200/45"}>
                      {myTurn ? (mustPlay ? t.freePlay : t.mustFollow) : t.waitingFor(nameOf(snap.currentTurn))}
                      {myTurn && <span className="ml-1.5 text-gold-300 tabular-nums">{timeLeft}s</span>}
                    </span>
                  )}
                  {snap.phase === "roundEnd" && (
                    <span className="text-gold-200">
                      {localizeNotice(snap.resultText, lang)} · {t.autoNext}
                    </span>
                  )}
                  {snap.phase === "matchEnd" && (
                    <span className="text-gold-200 font-bold">{localizeNotice(snap.resultText, lang)}</span>
                  )}
                </div>
              </div>
              <div className="flex items-center px-1 shrink-0">
                <Seat info={seatInfo(others[2]!)} t={t} />
              </div>
            </div>
          </main>

          {/* footer: my play + hand + actions */}
          <footer className="cm-game-controls">
            <div className="flex justify-center items-end" style={{ minHeight: 52 }}>
              {myPlay && <PlayedCards act={myPlay} level={snap.level} t={t} />}
            </div>
            <div className="w-full overflow-x-auto scroll-thin" style={{ background: "rgba(0,0,0,0.25)", borderRadius: 10 }}>
              <div className="hand-row pb-1 pt-2 w-max min-w-full" style={{ minHeight: narrow ? 86 : 104 }}>
              {displayHand.map((c) => (
                <CardFace
                  key={c.id}
                  card={c}
                  size={narrow ? "md" : "lg"}
                  level={snap.level}
                  t={t}
                  lang={lang}
                  selected={selected.has(c.id)}
                  hint={hintCards.has(c.id)}
                  onClick={() => {
                    if (tributePending || returnPending) {
                      setSelected(new Set([c.id]));
                      return;
                    }
                    toggle(c);
                  }}
                />
              ))}
              </div>
            </div>
            {/* 好友房真人局：整场结束 → ACU 玩家互转结算（赢队 +注 / 输队 −注） */}
            {snap.phase === "matchEnd" && session?.roster && session.trustedSettlement && matchWinner !== null && (
              <div className="flex justify-center mt-1">
                <MatchSettle
                  nets={[0, 1, 2, 3].map((seat) => ({
                    id: String(seat),
                    name: nameOf(seat),
                    delta: seat % 2 === matchWinner ? MATCH_STAKES : -MATCH_STAKES,
                  }))}
                  roster={session.roster}
                  seed={`guandan-${session.roomCode ?? "local"}-m${snap.teamLevels[0]}-${snap.teamLevels[1]}`}
                  memo={`guandan room ${session.roomCode ?? "-"} match ${snap.teamLevels[0]}:${snap.teamLevels[1]}`}
                  lang={lang}
                />
              </div>
            )}
            <ActionBar
              phase={snap.phase}
              tributePending={tributePending}
              returnPending={returnPending}
              myTurn={myTurn}
              mustPlay={mustPlay}
              hasSelection={selectedCards.length > 0}
              selDesc={selDesc}
              t={t}
              lang={lang}
              onPlay={doPlay}
              onPass={doPass}
              onHint={doHint}
              onReselect={() => { setSelected(new Set()); setHintCards(new Set()); }}
              onTribute={doTribute}
              onReturn={doReturn}
              onNext={() => (snap.phase === "matchEnd" ? engine.startMatch() : engine.nextRoundNow())}
            />
          </footer>
        </>
      )}
    </div>
  );
}
