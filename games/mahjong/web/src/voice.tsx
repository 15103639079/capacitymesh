import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "cm-game-voice";
const MODES = ["full", "sfx", "off"] as const;
export type VoiceMode = typeof MODES[number];

export type SoundCue = "tile" | "card" | "pass" | "call" | "turn" | "deal" | "bomb" | "win" | "alert";

export interface VoiceCue {
  key: string;
  text?: string;
  sound?: SoundCue;
  interrupt?: boolean;
  replayOnMount?: boolean;
}

let audioContext: AudioContext | null = null;
let speechQueueDepth = 0;
let voiceCatalog: SpeechSynthesisVoice[] = [];

function storedMode(value = localStorage.getItem(STORAGE_KEY)): VoiceMode {
  if (value === "on") return "full";
  return MODES.includes(value as VoiceMode) ? value as VoiceMode : "full";
}

function context() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) audioContext = new AudioContextClass();
  }
  void audioContext?.resume();
  return audioContext;
}

if (typeof document !== "undefined") {
  const unlock = () => { void context()?.resume(); };
  document.addEventListener("pointerdown", unlock, { once: true, capture: true });
  document.addEventListener("keydown", unlock, { once: true, capture: true });
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  const refreshVoices = () => { voiceCatalog = window.speechSynthesis.getVoices(); };
  refreshVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}

function tone(ctx: AudioContext, at: number, frequency: number, duration: number, volume: number, type: OscillatorType = "sine", endFrequency = frequency) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, at);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), at + duration);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.02);
}

function fallbackSound(cue: SoundCue) {
  if (typeof Audio === "undefined" || typeof Blob === "undefined" || typeof URL.createObjectURL !== "function") return;
  const patterns: Record<SoundCue, number[]> = {
    tile: [560, 820], card: [360], pass: [230], call: [520, 760], turn: [520, 760],
    deal: [300, 335, 370, 405], bomb: [125, 82], win: [523, 659, 784, 1047], alert: [690, 420],
  };
  const frequencies = patterns[cue];
  const sampleRate = 22_050;
  const segment = cue === "bomb" ? 0.13 : cue === "win" ? 0.11 : 0.065;
  const totalSamples = Math.ceil(sampleRate * segment * frequencies.length);
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);
  const write = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  write(0, "RIFF"); view.setUint32(4, 36 + totalSamples * 2, true); write(8, "WAVE"); write(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, "data"); view.setUint32(40, totalSamples * 2, true);
  for (let i = 0; i < totalSamples; i++) {
    const segmentIndex = Math.min(frequencies.length - 1, Math.floor(i / (sampleRate * segment)));
    const local = (i - segmentIndex * sampleRate * segment) / sampleRate;
    const envelope = Math.max(0, 1 - local / segment) * Math.min(1, local / 0.008);
    const sample = Math.sin(2 * Math.PI * frequencies[segmentIndex]! * local) * envelope * (cue === "bomb" ? 0.28 : 0.18);
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
  }
  const url = URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
  const audio = new Audio(url);
  audio.volume = 0.7;
  audio.onended = () => URL.revokeObjectURL(url);
  audio.onerror = () => URL.revokeObjectURL(url);
  void audio.play().catch(() => URL.revokeObjectURL(url));
}

function playSound(cue: SoundCue = "card") {
  const ctx = context();
  if (!ctx || ctx.state !== "running") {
    fallbackSound(cue);
    return;
  }
  const now = ctx.currentTime + 0.01;
  if (cue === "tile") {
    tone(ctx, now, 560, 0.055, 0.055, "triangle", 310);
    tone(ctx, now + 0.045, 820, 0.04, 0.025, "sine", 520);
  } else if (cue === "card") {
    tone(ctx, now, 360, 0.07, 0.035, "triangle", 190);
  } else if (cue === "pass") {
    tone(ctx, now, 230, 0.06, 0.025, "sine", 155);
  } else if (cue === "call") {
    tone(ctx, now, 520, 0.09, 0.04, "sine", 690);
    tone(ctx, now + 0.06, 760, 0.1, 0.032, "sine", 910);
  } else if (cue === "turn") {
    tone(ctx, now, 520, 0.1, 0.035, "sine", 660);
    tone(ctx, now + 0.09, 760, 0.13, 0.038, "sine", 920);
  } else if (cue === "deal") {
    for (let i = 0; i < 4; i++) tone(ctx, now + i * 0.035, 300 + i * 35, 0.04, 0.022, "triangle", 180 + i * 25);
  } else if (cue === "bomb") {
    tone(ctx, now, 125, 0.24, 0.09, "sawtooth", 52);
    tone(ctx, now + 0.04, 85, 0.28, 0.065, "square", 42);
  } else if (cue === "win") {
    [523, 659, 784, 1047].forEach((frequency, index) => tone(ctx, now + index * 0.09, frequency, 0.24, 0.045, "sine", frequency * 1.04));
  } else {
    tone(ctx, now, 690, 0.1, 0.04, "square", 420);
  }
}

function preferredVoice(lang: "zh" | "en") {
  const wanted = lang === "zh" ? "zh" : "en";
  const preferred = lang === "zh"
    ? ["Xiaoxiao", "Tingting", "Meijia", "Sinji", "Google 普通话", "Chinese"]
    : ["Ava", "Samantha", "Serena", "Daniel", "Google US English", "English"];
  const voices = voiceCatalog.length ? voiceCatalog : (window.speechSynthesis?.getVoices() ?? []);
  return voices
    .filter((voice) => voice.lang.toLowerCase().startsWith(wanted))
    .sort((a, b) => {
      const score = (voice: SpeechSynthesisVoice) => {
        const preferredIndex = preferred.findIndex((name) => voice.name.includes(name));
        return (voice.localService ? 120 : 0) + (preferredIndex < 0 ? 0 : 100 - preferredIndex * 5) - (/compact|robot/i.test(voice.name) ? 30 : 0);
      };
      return score(b) - score(a);
    })[0];
}

function speak(text: string, lang: "zh" | "en", interrupt = false) {
  if (!("speechSynthesis" in window) || !text) return;
  if (interrupt || speechQueueDepth >= 4) {
    window.speechSynthesis.cancel();
    speechQueueDepth = 0;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang === "zh" ? "zh-CN" : "en-US";
  utterance.voice = preferredVoice(lang) ?? null;
  utterance.rate = lang === "zh" ? 1.04 : 1.02;
  utterance.pitch = 1.02;
  utterance.volume = 0.86;
  speechQueueDepth += 1;
  const completed = () => { speechQueueDepth = Math.max(0, speechQueueDepth - 1); };
  utterance.onend = completed;
  utterance.onerror = completed;
  window.speechSynthesis.speak(utterance);
}

export function useGameVoiceEvents(cues: Array<VoiceCue | null | undefined>, lang: "zh" | "en") {
  const [mode, setMode] = useState<VoiceMode>(() => storedMode());
  const seen = useRef<string[]>([]);
  const firstPass = useRef(true);
  const activeLanguage = useRef(lang);
  const signature = cues.map((cue) => cue?.key ?? "").join("|");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
    if (mode !== "full") {
      window.speechSynthesis?.cancel();
      speechQueueDepth = 0;
    }
  }, [mode]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setMode(storedMode(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (activeLanguage.current === lang) return;
    activeLanguage.current = lang;
    window.speechSynthesis?.cancel();
    speechQueueDepth = 0;
  }, [lang]);

  useEffect(() => {
    const unseen = cues.filter((cue): cue is VoiceCue => Boolean(cue?.key) && !seen.current.includes(cue!.key));
    const fresh = firstPass.current ? unseen.filter((cue) => cue.replayOnMount) : unseen;
    firstPass.current = false;
    for (const cue of unseen) {
      seen.current.push(cue.key);
      if (seen.current.length > 80) seen.current.shift();
    }
    if (mode === "off") return;
    for (const cue of fresh) {
      playSound(cue.sound);
      if (mode === "full" && cue.text) speak(cue.text, lang, cue.interrupt);
    }
  // cue content is represented by signature; depending on the array itself would replay on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, mode, signature]);

  return {
    mode,
    enabled: mode !== "off",
    toggle: () => {
      void context()?.resume();
      setMode((current) => MODES[(MODES.indexOf(current) + 1) % MODES.length]!);
    },
  };
}

export function useGameVoice(cueKey: string, text: string, lang: "zh" | "en", sound: SoundCue = "turn") {
  return useGameVoiceEvents(cueKey ? [{ key: cueKey, text, sound }] : [], lang);
}

export function VoiceButton({ mode, toggle, lang }: { mode: VoiceMode; toggle: () => void; lang: "zh" | "en" }) {
  const labels = lang === "zh"
    ? { full: "完整播报", sfx: "仅音效", off: "静音" }
    : { full: "Full voice", sfx: "Sounds only", off: "Muted" };
  const icons = { full: "🔊", sfx: "♪", off: "🔇" };
  return (
    <button className={`cm-toolbar-button ${mode === "full" ? "is-accent" : mode === "sfx" ? "is-active" : ""}`} onClick={toggle} title={lang === "zh" ? "依次切换：完整播报、仅音效、静音" : "Cycle full voice, sounds only, and muted"} aria-label={`${lang === "zh" ? "牌桌声音" : "Table audio"} · ${labels[mode]}`}>
      {icons[mode]} {labels[mode]}
    </button>
  );
}
