import { useSyncExternalStore } from "react";

/** 窄屏（手机竖屏）判定：≤640px，随窗口变化实时更新 */
const QUERY = "(max-width: 640px)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

const getSnapshot = () => window.matchMedia(QUERY).matches;

export function useNarrow(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
