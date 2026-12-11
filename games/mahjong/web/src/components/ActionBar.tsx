import { motion } from "motion/react";
import type { Action, Prompt } from "../../../src/engine/hand";
import { VoidSuit, tileLabel } from "../../../src/domain/tiles";
import { TileFace } from "./Tile";
import type { T, Lang } from "../i18n";

function Btn({
  label, tone = "neutral", onClick, active,
}: { label: string; tone?: "gold" | "green" | "red" | "neutral"; onClick: () => void; active?: boolean }) {
  const tones: Record<string, string> = {
    gold: "bg-gold-500 hover:bg-gold-400 text-slate-900",
    green: "bg-emerald-600 hover:bg-emerald-500 text-white",
    red: "bg-rose-600 hover:bg-rose-500 text-white",
    neutral: active
      ? "bg-rose-500/80 hover:bg-rose-500 text-white border border-rose-300/50"
      : "bg-white/10 hover:bg-white/20 text-white border border-white/15",
  };
  return (
    <motion.button
      className={`px-4 py-2 rounded-xl text-sm font-black transition ${tones[tone]}`}
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
    >
      {label}
    </motion.button>
  );
}

const SUITS: VoidSuit[] = ["pin", "man", "sou"];
const SUIT_ZH: Record<VoidSuit, string> = { pin: "筒", man: "万", sou: "条" };
const SUIT_EN: Record<VoidSuit, string> = { pin: "Dots", man: "Chars", sou: "Bams" };

/** Button row only — the hero hand strip lives under the table (App footer). */
export function ActionBar({
  prompt, act, lang, t, riichiArm, setRiichiArm, nameOf, baoOn, baoMelds,
}: {
  prompt: Prompt;
  act: (a: Action) => void;
  lang: Lang;
  t: T;
  riichiArm: boolean;
  setRiichiArm: (v: boolean) => void;
  nameOf: (id: string) => string;
  baoOn: boolean;
  baoMelds: number;
}) {
  if (prompt.kind === "dingque") {
    return (
      <div className="flex items-center justify-center gap-3">
        <span className="text-sm text-gold-300 font-bold">{t.voidPick}</span>
        {SUITS.map((s) => (
          <Btn key={s} tone="gold" label={lang === "zh" ? SUIT_ZH[s] : SUIT_EN[s]} onClick={() => act({ type: "dingque", suit: s })} />
        ))}
      </div>
    );
  }

  if (prompt.kind === "baoDeclare") {
    // 包牌·报牌：同源副露达成，桌上声明（不报则包牌不成立）
    const src = nameOf(prompt.sourceId);
    return (
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <span className="text-xs text-orange-200/80 mr-1">{t.baoDeclareHint(prompt.count, src)}</span>
        <Btn tone="red" label={t.baoDeclare} onClick={() => act({ type: "bao-declare", accept: true })} />
        <Btn label={t.baoDecline} onClick={() => act({ type: "bao-declare", accept: false })} />
      </div>
    );
  }

  if (prompt.kind === "claim") {
    // 包三道·指名：吃/碰/杠必须喊明放谁的牌；再吃一手就触发包牌时出黄字警告
    const src = nameOf(prompt.fromId);
    const baoNear = baoOn && prompt.fromCount >= Math.max(1, baoMelds - 1);
    return (
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <span className="text-xs text-emerald-200/60 mr-1">{tileLabel(prompt.tile, lang)} · {src}</span>
        {baoNear && (
          <span className="text-xs text-amber-300 font-bold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40">
            {t.baoClaimWarn(prompt.fromCount + 1, src)}
          </span>
        )}
        {prompt.hu && <Btn tone="red" label={`${t.hu} ${src}`} onClick={() => act({ type: "hu" })} />}
        {prompt.gang && <Btn tone="green" label={`${t.gang} ${src}`} onClick={() => act({ type: "gang" })} />}
        {prompt.peng && <Btn tone="green" label={`${t.peng} ${src}`} onClick={() => act({ type: "peng" })} />}
        {prompt.chi.map((pair, i) => (
          <button
            key={i}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15"
            onClick={() => act({ type: "chi", pair })}
          >
            <span className="text-sm font-black">{t.chi} {src}</span>
            <TileFace k={pair[0]} size="xs" lang={lang} />
            <TileFace k={pair[1]} size="xs" lang={lang} />
          </button>
        ))}
        <Btn label={t.pass} onClick={() => act({ type: "pass" })} />
      </div>
    );
  }

  // turn: action buttons; discarding happens on the hand strip below
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap min-h-[38px]">
      {prompt.canWin && <Btn tone="red" label={t.zimo} onClick={() => act({ type: "zimo" })} />}
      {prompt.anGang.map((k) => (
        <Btn key={`a${k}`} tone="green" label={`${t.angang} ${tileLabel(k, lang)}`} onClick={() => act({ type: "angang", tile: k })} />
      ))}
      {prompt.buGang.map((k) => (
        <Btn key={`b${k}`} tone="green" label={`${t.bugang} ${tileLabel(k, lang)}`} onClick={() => act({ type: "bugang", tile: k })} />
      ))}
      {prompt.canRiichi && (
        <Btn label={t.riichi} active={riichiArm} onClick={() => setRiichiArm(!riichiArm)} />
      )}
      <span className="text-[11px] text-emerald-200/60 px-1">
        {riichiArm ? `${t.riichi} → ${t.selectDiscard}` : t.selectDiscard}
      </span>
    </div>
  );
}
