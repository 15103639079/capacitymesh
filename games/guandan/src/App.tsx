import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { GuandanEngine, rankLabel, PLAYER_NAMES, HUMAN_TURN_MS, type EngineSnapshot } from './game/engine';
import { sortCards, getHandDescription } from './game/rules';
import { arrangeHand } from './game/arrange';
import type { Card as CardT } from './game/types';
import { CardFace, describeSelection } from './components/Card';

export default function App() {
  const engineRef = useRef<GuandanEngine | null>(null);
  if (!engineRef.current) engineRef.current = new GuandanEngine();
  const engine = engineRef.current;

  const snap = useSyncExternalStore(
    (cb) => engine.subscribe(cb),
    () => engine.snapshot(),
    () => engine.snapshot()
  ) as EngineSnapshot;

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hintCards, setHintCards] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 640px)').matches);

  // 手机窄屏适配：手牌改小
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // 局数变化时清空选择
  useEffect(() => {
    setSelected(new Set());
    setHintCards(new Set());
  }, [snap.roundNumber, snap.phase]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 1800);
    return () => clearTimeout(t);
  }, [error]);

  const myHand = useMemo(() => sortCards(snap.hands[snap.mySeat] ?? [], snap.level), [snap.hands, snap.level, snap.mySeat]);
  const selectedCards = useMemo(() => myHand.filter((c) => selected.has(c.id)), [myHand, selected]);
  const selDesc = useMemo(() => describeSelection(selectedCards, snap.level), [selectedCards, snap.level]);

  const myTurn = snap.phase === 'playing' && snap.currentTurn === snap.mySeat;

  // 出牌倒计时（与引擎限时同步，纯展示）
  const [timeLeft, setTimeLeft] = useState(HUMAN_TURN_MS / 1000);
  useEffect(() => {
    if (!myTurn) return;
    setTimeLeft(HUMAN_TURN_MS / 1000);
    const id = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [myTurn, snap.currentTurn, snap.roundNumber]);
  const mustPlay = myTurn && (!snap.lastHand || snap.lastHand.playerIndex === snap.mySeat);
  const tributePending = snap.phase === 'tribute' && snap.pendingTributes.some((t) => t.from === snap.mySeat && !t.card);
  const returnPending = snap.phase === 'returnTribute' && snap.pendingReturns.some((t) => t.from === snap.mySeat && !t.card);

  // 理牌建议分组
  const groups = useMemo(() => arrangeHand(myHand, snap.level), [myHand, snap.level]);
  const [arranged, setArranged] = useState(false);
  const displayHand = useMemo(() => {
    if (!arranged) return myHand;
    const order = groups.flatMap((g) => g.cards);
    const seen = new Set(order.map((c) => c.id));
    return [...order, ...myHand.filter((c) => !seen.has(c.id))];
  }, [arranged, groups, myHand]);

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
      setError('没有能管上的牌');
      return;
    }
    // 循环提示
    const current = hintCards;
    const idx = current.size === 0 ? 0 : (moves.findIndex((m) => m.length === current.size && m.every((c) => current.has(c.id))) + 1) % moves.length;
    const move = moves[idx] ?? moves[0];
    setHintCards(new Set(move.map((c) => c.id)));
    setSelected(new Set(move.map((c) => c.id)));
  }

  function doTribute() {
    const card = selectedCards[0] ?? getLargestHint(snap.hands[snap.mySeat], snap.level);
    if (!card) return;
    engine.tribute(card.id);
    setSelected(new Set());
  }

  function doReturn() {
    const card = selectedCards[0] ?? smallestReturn(snap.hands[snap.mySeat], snap.level);
    if (!card) return;
    engine.returnTribute(card.id);
    setSelected(new Set());
  }

  function autoArrange() {
    setArranged((v) => !v);
    setHintCards(new Set());
    setSelected(new Set());
  }

  if (!started) {
    return (
      <div className="texture-felt min-h-screen flex items-center justify-center">
        <div className="panel p-10 text-center max-w-md">
          <h1 className="text-4xl font-bold text-gold mb-2">掼 蛋</h1>
          <p className="text-gray-300 text-sm mb-6">四人两队 · 升级制 · 万能牌 · 进贡还贡</p>
          <p className="text-gray-400 text-xs mb-6 leading-5">
            你坐南（与北家一队），从 2 打到 A。<br />
            双扣升 3 级，三游升 2 级，保级升 1 级。<br />
            红心级牌是万能牌，同花顺大于一切普通炸弹。
          </p>
          <button className="btn primary text-lg px-10 py-3" onClick={() => { engine.startMatch(); setStarted(true); }}>
            开 始 对 局
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="texture-felt min-h-screen flex flex-col text-gray-100 overflow-hidden">
      {/* 顶栏 */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-black/40 border-b border-yellow-700/30 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-gold font-bold text-sm">掼蛋</span>
          <span>第 {snap.roundNumber} 局</span>
          <span>
            级牌 <b className="text-yellow-300">{rankLabel(snap.level)}</b>
          </span>
          <span>
            南北 <b className="text-blue-300">{rankLabel(snap.teamLevels[0])}</b>
            {snap.activeTeam === 0 ? ' ♛' : ''}
            {snap.consecutiveWins[0] > 0 ? ` A×${snap.consecutiveWins[0]}` : ''}
          </span>
          <span>
            东西 <b className="text-red-300">{rankLabel(snap.teamLevels[1])}</b>
            {snap.activeTeam === 1 ? ' ♛' : ''}
            {snap.consecutiveWins[1] > 0 ? ` A×${snap.consecutiveWins[1]}` : ''}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            className="btn"
            style={{
              padding: '4px 10px',
              fontSize: 12,
              ...(arranged ? { borderColor: '#eab308', color: '#fde047', background: 'rgba(255,255,255,0.1)' } : null),
            }}
            onClick={autoArrange}
            title="按牌型重排手牌"
          >
            理牌
          </button>
          <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => engine.startMatch()}>
            重开
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0">
        {/* 北家 */}
        <div className="flex justify-center py-1">
          <SeatView snap={snap} seat={2} />
        </div>

        {/* 中部：西 - 牌桌 - 东 */}
        <div className="flex-1 flex items-stretch min-h-0">
          <div className="flex items-center px-2">
            <SeatView snap={snap} seat={1} />
          </div>

          <div className="flex-1 flex flex-col items-center justify-center gap-2 min-w-0">
            {snap.notice && <div className="toast">{snap.notice}</div>}
            {error && <div className="toast" style={{ borderColor: '#ef4444', color: '#fca5a5' }}>{error}</div>}

            {/* 上家出的牌 */}
            <div className="flex flex-wrap gap-2 sm:gap-6 justify-center items-start" style={{ minHeight: 70 }}>
              {[1, 2, 3].map((seat) => {
                const act = snap.roundActions[seat];
                return (
                  <div key={seat} className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-gray-400">{PLAYER_NAMES[seat]}</span>
                    {act?.type === 'pass' && <span className="pass-tag">不出</span>}
                    {act?.type === 'play' && act.cards && (
                      <div className="played">
                        {act.cards.map((c) => (
                          <CardFace key={c.id} card={c} size="sm" level={snap.level} />
                        ))}
                      </div>
                    )}
                    {act?.type === 'play' && act.hand && (
                      <span className="text-[10px] text-yellow-500/80">{getHandDescription(act.hand, snap.level)}</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 状态提示 */}
            <div className="text-center h-6">
              {snap.phase === 'tribute' && <span className="text-amber-300 text-sm">进贡阶段…</span>}
              {snap.phase === 'returnTribute' && <span className="text-amber-300 text-sm">还贡阶段…</span>}
              {snap.phase === 'playing' && (
                <span className={`text-sm ${myTurn ? 'text-green-300 font-bold' : 'text-gray-400'}`}>
                  {myTurn ? (mustPlay ? '你的回合 · 自由出牌' : '你的回合 · 需管上') : `等待 ${PLAYER_NAMES[snap.currentTurn]}…`}
                  {myTurn && <span className="ml-1.5 text-yellow-400 tabular-nums">{timeLeft}s</span>}
                </span>
              )}
              {snap.phase === 'roundEnd' && <span className="text-yellow-200 text-sm">{snap.resultText} · 3 秒后自动开局</span>}
              {snap.phase === 'matchEnd' && <span className="text-yellow-200 text-sm font-bold">{snap.resultText}</span>}
            </div>
          </div>

          <div className="flex items-center px-2">
            <SeatView snap={snap} seat={3} />
          </div>
        </div>

        {/* 我出的牌 */}
        <div className="flex justify-center items-end" style={{ minHeight: 56 }}>
          {snap.roundActions[0]?.type === 'pass' && <span className="pass-tag">不出</span>}
          {snap.roundActions[0]?.type === 'play' && snap.roundActions[0].cards && (
            <div className="flex flex-col items-center gap-0.5">
              <div className="played">
                {snap.roundActions[0].cards.map((c) => (
                  <CardFace key={c.id} card={c} size="sm" level={snap.level} />
                ))}
              </div>
              {snap.roundActions[0].hand && (
                <span className="text-[10px] text-yellow-500/80">{getHandDescription(snap.roundActions[0].hand, snap.level)}</span>
              )}
            </div>
          )}
        </div>

        {/* 我的手牌 */}
        <div className="overflow-x-auto" style={{ background: 'rgba(0,0,0,0.25)' }}>
          <div className="hand-row pb-2 pt-1 w-max min-w-full" style={{ minHeight: narrow ? 86 : 104 }}>
            {displayHand.map((c) => (
              <CardFace
                key={c.id}
                card={c}
                size={narrow ? 'md' : 'lg'}
                level={snap.level}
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

        {/* 操作栏 */}
        <div className="flex items-center justify-center gap-3 py-2 bg-black/50 border-t border-yellow-700/20">
          {tributePending ? (
            <>
              <span className="text-amber-200 text-sm">请选择最大的牌进贡</span>
              <button className="btn warn" onClick={doTribute}>进贡</button>
            </>
          ) : returnPending ? (
            <>
              <span className="text-amber-200 text-sm">请选择还贡的牌（10 及以下，非级牌）</span>
              <button className="btn warn" onClick={doReturn}>还贡</button>
            </>
          ) : snap.phase === 'roundEnd' || snap.phase === 'matchEnd' ? (
            <button
              className="btn primary"
              onClick={() => (snap.phase === 'matchEnd' ? engine.startMatch() : engine.nextRoundNow())}
            >
              {snap.phase === 'matchEnd' ? '再来一场' : '下一局'}
            </button>
          ) : (
            <>
              <span className="text-xs text-gray-400 w-36 truncate">{selDesc}</span>
              <button className="btn" disabled={!myTurn} onClick={() => setSelected(new Set())}>
                重选
              </button>
              <button className="btn" disabled={!myTurn} onClick={doHint}>
                提示
              </button>
              <button className="btn" disabled={!myTurn || mustPlay} onClick={doPass}>
                不出
              </button>
              <button className="btn primary" disabled={!myTurn || selectedCards.length === 0} onClick={doPlay}>
                出牌
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SeatView({ snap, seat }: { snap: EngineSnapshot; seat: number }) {
  const name = PLAYER_NAMES[seat];
  const count = snap.hands[seat]?.length ?? 0;
  const active = snap.currentTurn === seat && snap.phase === 'playing';
  const team = seat % 2;
  const finished = snap.winners.includes(seat);
  const pos = snap.winners.indexOf(seat);
  const posLabel = pos >= 0 ? ['头游', '二游', '三游', '末游'][pos] : '';

  return (
    <div className="seat-chip flex-col">
      <div className={`seat-avatar team${team} ${active ? 'active' : ''}`}>{name[0]}</div>
      <div className="font-semibold">{name}</div>
      <span className="text-[11px] text-gray-400">{count} 张</span>
      {finished && <span className="text-yellow-400 text-xs font-bold">{posLabel}</span>}
      {team === 0 && !finished && <span className="text-[9px] text-blue-300/60">你队</span>}
    </div>
  );
}

function getLargestHint(hand: CardT[], level: number): CardT | null {
  if (hand.length === 0) return null;
  return sortCards(hand, level)[0];
}

function smallestReturn(hand: CardT[], level: number): CardT | null {
  if (hand.length === 0) return null;
  const legal = hand.filter((c) => c.rank <= 10 && c.rank !== level);
  const pool = legal.length > 0 ? legal : hand;
  return sortCards(pool, level)[pool.length - 1];
}

