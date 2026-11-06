import { useEffect, useRef, useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import type { ActionPrompt } from "../../../../../texas-holdem/src/engine/hand";
import type { T } from "../i18n";

const TIME_LIMIT = 20; // seconds to act

/**
 * requested semantics (engine): chips to add now; <=0 → fold (or check when toCall=0).
 * Slider moves `requested` from minRaise up to chips.
 * On timeout: auto check when free, otherwise auto call — never auto-fold.
 */
export function ActionBar({
  prompt, act, t, autoTimeout = true,
}: {
  prompt: ActionPrompt; act: (requested: number) => void; t: T; autoTimeout?: boolean;
}) {
  const { toCall, minRaise, chips, pot, currentBet } = prompt;
  const raiseFloor = Math.min(minRaise, chips);
  const raiseCeil = chips;
  const canRaise = raiseCeil > toCall && raiseCeil >= raiseFloor && raiseFloor > toCall;
  const [raiseTo, setRaiseTo] = useState(raiseFloor);
  const [left, setLeft] = useState(TIME_LIMIT);
  const actedRef = useRef(false);

  const toTotal = currentBet - toCall + raiseTo; // "raise to" total for this street
  const halfPot = Math.min(chips, Math.max(raiseFloor, Math.floor(pot / 2)));
  const fullPot = Math.min(chips, Math.max(raiseFloor, pot));

  // one action per prompt: manual click and timer expiry must not both fire
  const fire = (requested: number) => {
    if (actedRef.current) return;
    actedRef.current = true;
    act(requested);
  };

  useEffect(() => {
    actedRef.current = false;
    setLeft(TIME_LIMIT);
    if (!autoTimeout) return;
    const t0 = Date.now();
    const id = setInterval(() => {
      const remain = TIME_LIMIT - (Date.now() - t0) / 1000;
      if (remain <= 0) {
        clearInterval(id);
        // timeout policy: never fold — check if free, else call (degrades to all-in if needed)
        fire(toCall);
      } else {
        setLeft(Math.ceil(remain));
      }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt, autoTimeout]);

  const urgent = left <= 5;
  const btn =
    "px-5 py-2.5 rounded-xl font-bold text-sm transition active:scale-95 disabled:opacity-40";

  return (
    <div className="w-full max-w-2xl mx-auto rounded-2xl p-4 border border-white/10 shadow-2xl overflow-hidden" style={{ background: "var(--color-panel)" }}>
      {/* countdown bar */}
      <div hidden={!autoTimeout} className="h-1 -mx-4 -mt-4 mb-3 bg-black/40">
        <div
          className={`h-full transition-all duration-200 ease-linear ${urgent ? "bg-rose-500" : "bg-gold-500"}`}
          style={{ width: `${(left / TIME_LIMIT) * 100}%` }}
        />
      </div>

      <div className="text-center text-xs text-emerald-200/70 mb-3">
        {t.yourTurn} · {t.toCall} <span className="text-gold-300 font-bold">{toCall}</span> · {t.yourStack}{" "}
        <span className="text-gold-300 font-bold">{chips}</span> ·{" "}
        <span className={urgent ? "text-rose-400 font-black" : "text-emerald-200/70 font-bold"}>
          {autoTimeout && <>⏱ {t.timer(left)}</>}
        </span>
      </div>

      <div className="flex justify-center gap-3">
        {toCall > 0 && (
          <button className={`${btn} bg-rose-700 hover:bg-rose-600 text-white`} onClick={() => fire(-1)}>
            {t.fold}
          </button>
        )}
        {toCall === 0 ? (
          <button className={`${btn} bg-felt-600 hover:bg-felt-700 text-white`} onClick={() => fire(0)}>
            {t.check}
          </button>
        ) : toCall < chips ? (
          <button className={`${btn} bg-sky-700 hover:bg-sky-600 text-white`} onClick={() => fire(toCall)}>
            {t.call(toCall)}
          </button>
        ) : null}
        <button className={`${btn} bg-gold-500 hover:bg-gold-400 text-slate-900`} onClick={() => fire(chips)}>
          {t.allIn(chips)}
        </button>
      </div>

      {canRaise && (
        <div className="mt-4 space-y-2">
          <div className="flex justify-between text-[11px] text-emerald-200/60">
            <span>{t.raiseHint}</span>
            <span>
              {t.raiseTo} <span className="text-gold-300 font-bold">{toTotal}</span>
            </span>
          </div>
          <Slider.Root
            className="relative flex items-center select-none touch-none h-5"
            min={raiseFloor}
            max={raiseCeil}
            step={5}
            value={[Math.min(Math.max(raiseTo, raiseFloor), raiseCeil)]}
            onValueChange={(v) => setRaiseTo(v[0]!)}
          >
            <Slider.Track className="bg-black/40 relative grow rounded-full h-2">
              <Slider.Range className="absolute bg-gold-500 rounded-full h-full" />
            </Slider.Track>
            <Slider.Thumb className="block w-5 h-5 bg-gold-300 rounded-full shadow-lg border-2 border-gold-500 glow-gold" />
          </Slider.Root>
          <div className="flex gap-2 justify-center">
            <button className={`${btn} py-1.5 text-xs bg-white/10 hover:bg-white/20 text-white`} onClick={() => setRaiseTo(halfPot)}>
              {t.halfPot}
            </button>
            <button className={`${btn} py-1.5 text-xs bg-white/10 hover:bg-white/20 text-white`} onClick={() => setRaiseTo(fullPot)}>
              {t.potBtn}
            </button>
            <button className={`${btn} py-1.5 text-xs bg-gold-500/90 hover:bg-gold-400 text-slate-900`} onClick={() => fire(raiseTo)}>
              {t.raiseBtn(toTotal)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
