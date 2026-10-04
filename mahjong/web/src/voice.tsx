import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "cm-game-voice";

function preferredVoice(lang: "zh" | "en") {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const preferred = lang === "zh"
    ? ["Tingting", "Meijia", "Xiaoxiao", "Google 普通话", "Chinese"]
    : ["Samantha", "Ava", "Serena", "Google US English", "English"];
  return preferred.map((name) => voices.find((voice) => voice.name.includes(name))).find(Boolean)
    ?? voices.find((voice) => voice.lang.toLowerCase().startsWith(lang === "zh" ? "zh" : "en"));
}

export function useGameVoice(cueKey: string, text: string, lang: "zh" | "en") {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(STORAGE_KEY) !== "off");
  const last = useRef("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    if (!enabled) window.speechSynthesis?.cancel();
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !cueKey || !text || last.current === cueKey || !("speechSynthesis" in window)) return;
    last.current = cueKey;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === "zh" ? "zh-CN" : "en-US";
    utterance.voice = preferredVoice(lang) ?? null;
    utterance.rate = lang === "zh" ? 0.92 : 0.96;
    utterance.pitch = 1.04;
    utterance.volume = 0.86;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [cueKey, enabled, lang, text]);

  return { enabled, toggle: () => setEnabled((value) => !value) };
}

export function VoiceButton({ enabled, toggle, lang }: { enabled: boolean; toggle: () => void; lang: "zh" | "en" }) {
  return (
    <button className={`cm-toolbar-button ${enabled ? "is-accent" : ""}`} onClick={toggle} title={lang === "zh" ? "语音播报" : "Voice announcements"}>
      {enabled ? "🔊" : "🔇"} {lang === "zh" ? "语音" : "Voice"}
    </button>
  );
}
