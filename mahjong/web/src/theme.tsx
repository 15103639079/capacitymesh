import { useEffect, useState } from "react";

export type ThemeMode = "system" | "light" | "dark";

const STORAGE_KEY = "capacitymesh:theme";
const MODES: ThemeMode[] = ["system", "light", "dark"];
const media = window.matchMedia("(prefers-color-scheme: light)");

function safeMode(value: string | null): ThemeMode {
  return MODES.includes(value as ThemeMode) ? value as ThemeMode : "system";
}

function applyTheme(mode: ThemeMode) {
  const effective = mode === "system" ? (media.matches ? "light" : "dark") : mode;
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.theme = effective;
  document.documentElement.style.colorScheme = effective;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", effective === "light" ? "#F2F4F8" : "#101C30");
}

export function initializeTheme() {
  const mode = safeMode(localStorage.getItem(STORAGE_KEY));
  applyTheme(mode);
  return mode;
}

export function ThemeToggle({ lang }: { lang: "zh" | "en" }) {
  const [mode, setMode] = useState<ThemeMode>(initializeTheme);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const next = safeMode(event.newValue);
      setMode(next);
      applyTheme(next);
    };
    const onSystemChange = () => {
      if (safeMode(localStorage.getItem(STORAGE_KEY)) === "system") applyTheme("system");
    };
    window.addEventListener("storage", onStorage);
    media.addEventListener("change", onSystemChange);
    return () => {
      window.removeEventListener("storage", onStorage);
      media.removeEventListener("change", onSystemChange);
    };
  }, []);

  const labels = lang === "zh"
    ? { system: "跟随设备", light: "护眼浅色", dark: "深色" }
    : { system: "System", light: "Soft light", dark: "Dark" };
  const icons = { system: "◫", light: "☀", dark: "☾" };

  const cycle = () => {
    const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length]!;
    localStorage.setItem(STORAGE_KEY, next);
    applyTheme(next);
    setMode(next);
  };

  return (
    <button className="cm-toolbar-button cm-theme-toggle" type="button" onClick={cycle} title={labels[mode]} aria-label={`${lang === "zh" ? "显示模式" : "Display mode"} · ${labels[mode]}`}>
      <span aria-hidden="true">{icons[mode]}</span><b>{labels[mode]}</b>
    </button>
  );
}
