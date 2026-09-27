import { motion } from "motion/react";
import type { T, Lang } from "../i18n";

function Btn({
  label, tone = "neutral", onClick, disabled,
}: { label: string; tone?: "gold" | "green" | "red" | "neutral"; onClick: () => void; disabled?: boolean }) {
  const tones: Record<string, string> = {
    gold: "bg-gold-500 hover:bg-gold-400 text-slate-900",
    green: "bg-emerald-600 hover:bg-emerald-500 text-white",
    red: "bg-rose-600 hover:bg-rose-500 text-white",
    neutral: "bg-white/10 hover:bg-white/20 text-white border border-white/15",
  };
  return (
    <motion.button
      className={`px-4 py-2 rounded-xl text-sm font-black transition disabled:opacity-40 disabled:cursor-not-allowed ${tones[tone]}`}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </motion.button>
  );
}

/** 按钮行：进贡 / 还贡 / 局末 / 行牌 */
export function ActionBar(props: {
  phase: string;
  tributePending: boolean;
  returnPending: boolean;
  myTurn: boolean;
  mustPlay: boolean;
  hasSelection: boolean;
  selDesc: string;
  t: T;
  lang: Lang;
  onPlay: () => void;
  onPass: () => void;
  onHint: () => void;
  onReselect: () => void;
  onTribute: () => void;
  onReturn: () => void;
  onNext: () => void;
}) {
  const { phase, tributePending, returnPending, myTurn, mustPlay, hasSelection, selDesc, t } = props;

  if (tributePending) {
    return (
      <div className="flex items-center justify-center gap-3">
        <span className="text-sm text-amber-200/90 font-bold">{t.tributePick}</span>
        <Btn tone="red" label={t.tribute} onClick={props.onTribute} />
      </div>
    );
  }
  if (returnPending) {
    return (
      <div className="flex items-center justify-center gap-3">
        <span className="text-sm text-amber-200/90 font-bold">{t.returnPick}</span>
        <Btn tone="red" label={t.returnBtn} onClick={props.onReturn} />
      </div>
    );
  }
  if (phase === "roundEnd" || phase === "matchEnd") {
    return (
      <div className="flex items-center justify-center gap-3">
        <Btn tone="gold" label={phase === "matchEnd" ? t.rematch : t.nextRound} onClick={props.onNext} />
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap min-h-[38px]">
      <span className="text-[11px] text-emerald-200/50 px-1 w-36 truncate text-left">{selDesc}</span>
      <Btn label={t.reselect} onClick={props.onReselect} disabled={!myTurn} />
      <Btn label={t.hint} onClick={props.onHint} disabled={!myTurn} />
      <Btn label={t.pass} onClick={props.onPass} disabled={!myTurn || mustPlay} />
      <Btn tone="green" label={t.play} onClick={props.onPlay} disabled={!myTurn || !hasSelection} />
    </div>
  );
}
