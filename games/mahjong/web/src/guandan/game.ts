// Interactive wrapper over the GuanDan engine (engine lives in ../../../../guandan — zero duplication).
// Persistence: serialize/restore → refresh = exact resume (断线续局).

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { GuandanEngine, type EngineSnapshot } from "../../../../guandan/src/game/engine";

export type { EngineSnapshot };
export const SAVE_KEY = "gd-save-v1";

export function useGuandan(active = true) {
  const engineRef = useRef<GuandanEngine | null>(null);
  if (!engineRef.current) {
    const e = new GuandanEngine();
    if (active) {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) e.restore(raw);
      } catch { /* ignore */ }
    }
    engineRef.current = e;
  }
  const engine = engineRef.current;

  const subscribe = useCallback((cb: () => void) => engine.subscribe(cb), [engine]);
  const getSnap = useCallback(() => engine.snapshot(), [engine]);
  const ui = useSyncExternalStore(subscribe, getSnap, getSnap);

  // 断线续局：每次状态变化落盘（联机会话不动单机存档）
  useEffect(() => {
    if (!active) return;
    try { localStorage.setItem(SAVE_KEY, engine.serialize()); } catch { /* ignore */ }
  }, [engine, ui, active]);

  // 卸载清计时器；挂载把 AI/自动开局接上（StrictMode 双调也安全）
  useEffect(() => {
    if (!active) return;
    engine.wake();
    return () => engine.dispose();
  }, [engine, active]);

  return { ui, engine };
}
