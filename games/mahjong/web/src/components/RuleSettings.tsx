import { useState } from "react";
import { motion } from "motion/react";
import {
  PRESETS, RuleSet, cloneRules, YAKU_IDS, YAKU_NAMES, RuleId,
} from "../../../src/engine/rules";
import { NUM_KINDS, Kind, tileLabel, VoidSuit } from "../../../src/domain/tiles";
import type { T, Lang } from "../i18n";

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <button
      className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-left"
      onClick={() => set(!on)}
    >
      <span className="text-xs text-emerald-100/90">{label}</span>
      <span className={`w-8 h-4 rounded-full relative transition ${on ? "bg-gold-500" : "bg-white/20"}`}>
        <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${on ? "left-4.5" : "left-0.5"}`} style={{ left: on ? "18px" : "2px" }} />
      </span>
    </button>
  );
}

function NumIn({ label, value, set, min = 0, max = 999 }: { label: string; value: number; set: (v: number) => void; min?: number; max?: number }) {
  return (
    <label className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10">
      <span className="text-xs text-emerald-100/90">{label}</span>
      <input
        type="number"
        className="w-16 bg-black/30 rounded px-2 py-0.5 text-xs text-gold-300 font-bold text-right outline-none border border-white/10"
        value={value}
        min={min}
        max={max}
        onChange={(e) => set(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
      />
    </label>
  );
}

function Select({ label, value, set, options }: {
  label: string; value: string; set: (v: string) => void; options: { v: string; label: string }[];
}) {
  return (
    <label className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10">
      <span className="text-xs text-emerald-100/90">{label}</span>
      <select
        className="bg-black/30 rounded px-2 py-0.5 text-xs text-gold-300 font-bold outline-none border border-white/10"
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
      </select>
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-[11px] uppercase tracking-widest text-gold-300/70 mb-1.5">{title}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">{children}</div>
    </div>
  );
}

/** 地方规则定制 — preset cards + every engine switch exposed. */
export function RuleSettings({
  rules, setRules, lang, t, onClose,
}: { rules: RuleSet; setRules: (r: RuleSet) => void; lang: Lang; t: T; onClose: () => void }) {
  const [showYaku, setShowYaku] = useState(false);
  const up = (patch: Partial<RuleSet>) => setRules({ ...rules, id: "custom", ...patch });
  const upYaku = (id: string, fan: number) => up({ yaku: { ...rules.yaku, [id]: fan } });

  return (
    <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm overflow-auto scroll-thin p-4">
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="mx-auto max-w-3xl rounded-3xl border border-gold-500/30 p-6"
        style={{ background: "var(--color-panel)" }}
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-xl font-black text-gold-300">{t.editorTitle}</h2>
          <button className="text-xs px-3 py-1 rounded-full border border-white/15 hover:bg-white/10" onClick={onClose}>{t.close}</button>
        </div>
        <p className="text-xs text-emerald-200/50 mb-4">{t.presetDesc}</p>

        {/* preset cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-5">
          {PRESETS.map((pre) => {
            const active = rules.id === pre.id;
            return (
              <button
                key={pre.id}
                className={`rounded-xl px-3 py-2 border text-left transition ${active ? "border-gold-500 glow-gold" : "border-white/15 hover:bg-white/10"}`}
                onClick={() => setRules(cloneRules(pre))}
              >
                <div className="text-sm font-black text-white">{pre.name[lang]}</div>
                <div className="text-[10px] text-emerald-200/50 leading-snug mt-0.5">{pre.desc[lang]}</div>
              </button>
            );
          })}
        </div>

        <Section title={t.sectTiles}>
          <Toggle label={t.t_flowers} on={rules.flowers} set={(v) => up({ flowers: v })} />
        </Section>

        <Section title={t.sectCalls}>
          <Toggle label={t.t_canChi} on={rules.canChi} set={(v) => up({ canChi: v })} />
          <Toggle label={t.t_chiLeftOnly} on={rules.chiFromLeftOnly} set={(v) => up({ chiFromLeftOnly: v })} />
          <Toggle label={t.t_canPeng} on={rules.canPeng} set={(v) => up({ canPeng: v })} />
          <Toggle label={t.t_canGang} on={rules.canGang} set={(v) => up({ canGang: v })} />
          <Toggle label={t.t_canAnGang} on={rules.canAnGang} set={(v) => up({ canAnGang: v })} />
          <Toggle label={t.t_canBuGang} on={rules.canBuGang} set={(v) => up({ canBuGang: v })} />
        </Section>

        <Section title={t.sectWild}>
          <Select
            label={t.t_wildMode}
            value={rules.wildMode}
            set={(v) => up({ wildMode: v as RuleSet["wildMode"] })}
            options={[
              { v: "none", label: t.wildNone },
              { v: "fixed", label: t.wildFixed },
              { v: "roll", label: t.wildRoll },
            ]}
          />
          {rules.wildMode === "fixed" && (
            <Select
              label={t.t_wildKind}
              value={String(rules.wildKind ?? 0)}
              set={(v) => up({ wildKind: Number(v) as Kind })}
              options={Array.from({ length: NUM_KINDS }, (_, i) => ({ v: String(i), label: tileLabel(i, lang) }))}
            />
          )}
          {rules.wildMode !== "none" && (
            <Select
              label={t.t_wildCount}
              value={String(rules.wildCount)}
              set={(v) => up({ wildCount: Number(v) as RuleSet["wildCount"] })}
              options={[0, 1, 2, 3, 4].map((n) => ({ v: String(n), label: String(n) }))}
            />
          )}
        </Section>

        <Section title={t.sectWin}>
          <Toggle label={t.t_sevenPairs} on={rules.sevenPairs} set={(v) => up({ sevenPairs: v })} />
          <Toggle label={t.t_thirteenOrphans} on={rules.thirteenOrphans} set={(v) => up({ thirteenOrphans: v })} />
          <Toggle label={t.t_quadAsTwoPairs} on={rules.quadAsTwoPairs} set={(v) => up({ quadAsTwoPairs: v })} />
          <Toggle label={t.t_requireYaku} on={rules.requireYaku} set={(v) => up({ requireYaku: v })} />
          <NumIn label={t.t_minFan} value={rules.minFan} set={(v) => up({ minFan: v })} />
        </Section>

        <Section title={t.sectSpecial}>
          <Toggle label={t.t_tianHu} on={rules.tianHu} set={(v) => up({ tianHu: v })} />
          <Toggle label={t.t_diHu} on={rules.diHu} set={(v) => up({ diHu: v })} />
          <Toggle label={t.t_qiangGangHu} on={rules.qiangGangHu} set={(v) => up({ qiangGangHu: v })} />
          <Toggle label={t.t_gangShangKaiHua} on={rules.gangShangKaiHua} set={(v) => up({ gangShangKaiHua: v })} />
          <Toggle label={t.t_haiDiLaoYue} on={rules.haiDiLaoYue} set={(v) => up({ haiDiLaoYue: v })} />
          <Toggle label={t.t_yiPaoDuoXiang} on={rules.yiPaoDuoXiang} set={(v) => up({ yiPaoDuoXiang: v })} />
        </Section>

        <Section title={t.sectMode}>
          <Toggle label={t.t_xueZhan} on={rules.xueZhan} set={(v) => up({ xueZhan: v })} />
          <Toggle label={t.t_dingque} on={rules.dingque} set={(v) => up({ dingque: v })} />
          <Toggle label={t.t_tenpaiPao} on={rules.tenpaiPao} set={(v) => up({ tenpaiPao: v })} />
          <Toggle label={t.t_baoSanDao} on={rules.baoSanDao} set={(v) => up({ baoSanDao: v })} />
          {rules.baoSanDao && (
            <>
              <NumIn label={t.t_baoMelds} value={rules.baoMelds} set={(v) => up({ baoMelds: v })} min={3} max={4} />
              <Toggle label={t.t_baoCoversZimo} on={rules.baoCoversZimo} set={(v) => up({ baoCoversZimo: v })} />
              <Toggle label={t.t_baoRequireDeclare} on={rules.baoRequireDeclare} set={(v) => up({ baoRequireDeclare: v })} />
            </>
          )}
        </Section>

        <Section title={t.sectScore}>
          <NumIn label={t.t_basePoints} value={rules.basePoints} set={(v) => up({ basePoints: v })} />
          <NumIn label={t.t_fanCap} value={rules.fanCap} set={(v) => up({ fanCap: v })} />
          <NumIn label={t.t_capPoints} value={rules.capPoints} set={(v) => up({ capPoints: v })} />
          <Select
            label={t.t_zimoPays}
            value={rules.zimoPays}
            set={(v) => up({ zimoPays: v as RuleSet["zimoPays"] })}
            options={[{ v: "each-full", label: t.zimoEachFull }, { v: "each-half", label: t.zimoEachHalf }]}
          />
          <Toggle label={t.t_dealerBonus} on={rules.dealerBonus} set={(v) => up({ dealerBonus: v })} />
          <NumIn label={t.t_flowerFan} value={rules.flowerFan} set={(v) => up({ flowerFan: v })} />
        </Section>

        <button
          className="text-xs text-gold-300/80 hover:text-gold-200 underline mb-2"
          onClick={() => setShowYaku(!showYaku)}
        >
          {t.sectYaku} {showYaku ? "▲" : "▼"}
        </button>
        {showYaku && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-3 max-h-64 overflow-auto scroll-thin pr-1">
            {YAKU_IDS.map((id) => (
              <NumIn
                key={id}
                label={(YAKU_NAMES[id] ?? { zh: id, en: id })[lang]}
                value={rules.yaku[id] ?? 0}
                set={(v) => upYaku(id, v)}
                max={88}
              />
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <button
            className="text-xs px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/10"
            onClick={() => setRules(cloneRules(PRESETS.find((p) => p.id === (rules.id as RuleId)) ?? PRESETS[0]!))}
          >
            {t.reset}
          </button>
          <button
            className="text-sm px-5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-slate-900 font-black"
            onClick={onClose}
          >
            {t.apply}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
