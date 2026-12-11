import { motion } from "motion/react";
import { TileFace, TileBack } from "./Tile";
import type { SeatView } from "../game";
import { localizePlayerName, type T, type Lang } from "../i18n";

const VOID_ZH: Record<string, string> = { pin: "筒", man: "万", sou: "条" };
const VOID_EN: Record<string, string> = { pin: "Pin", man: "Man", sou: "Sou" };

export function Nameplate({ p, acting, lang, t }: { p: SeatView; acting: boolean; lang: Lang; t: T }) {
  const name = p.isYou ? t.you : localizePlayerName(p.name, lang);
  return (
    <motion.div
      animate={acting ? { scale: [1, 1.05, 1] } : {}}
      transition={{ duration: 1, repeat: acting ? Infinity : 0 }}
      className={`cm-mahjong-nameplate flex items-center gap-1.5 rounded-xl px-2 py-1 border shadow-lg shrink-0 max-w-full ${acting ? "glow-gold border-gold-500/50" : "border-white/10"} ${p.won ? "opacity-55" : ""}`}
      style={{ background: "var(--color-panel)" }}
    >
      <div className={`w-6 h-6 rounded-full grid place-items-center font-black text-[10px] shrink-0 ${acting ? "bg-gold-500 text-slate-900" : "bg-felt-700 text-gold-300"}`}>
        {name[0]}
      </div>
      <div className="leading-tight min-w-0">
        <div className="text-[11px] font-semibold flex items-center gap-1 max-w-[92px]">
          <span className="truncate">{name}</span>
          {p.isDealer && <span className="px-0.5 rounded bg-white text-slate-900 text-[8px] font-black shrink-0">{t.dealer}</span>}
          {p.dingque && (
            <span className="px-0.5 rounded bg-purple-500/30 text-purple-200 text-[8px] font-bold shrink-0">
              {lang === "zh" ? VOID_ZH[p.dingque] : VOID_EN[p.dingque]}
            </span>
          )}
          {p.riichi && <span className="px-0.5 rounded bg-rose-500/40 text-rose-100 text-[8px] font-bold shrink-0">{t.riichiOn}</span>}
          {p.baoRisk && <span className="px-0.5 rounded bg-orange-500/50 text-orange-100 text-[8px] font-black shrink-0">{t.bao}</span>}
          {p.baoWarn && <span className="px-0.5 rounded bg-amber-500/40 text-amber-100 text-[8px] font-black shrink-0">{t.baoWarn}</span>}
          {p.baoOwnerName && <span className="px-0.5 rounded bg-orange-600/60 text-orange-50 text-[8px] font-black shrink-0">{t.baoTo(localizePlayerName(p.baoOwnerName, lang))}</span>}
          {p.won && <span className="px-0.5 rounded bg-emerald-500/40 text-emerald-100 text-[8px] font-bold shrink-0">{t.hu}</span>}
        </div>
        <div className="text-[11px] text-gold-300 font-bold flex items-center gap-1">
          <span>{p.score}</span>
        </div>
      </div>
    </motion.div>
  );
}

/** Melds wrap onto ≤2 rows inside the 156px seat column (2 gangs/row worst case). */
function Melds({ melds, lang }: { melds: SeatView["melds"]; lang: Lang }) {
  if (melds.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-[3px] shrink-0 max-w-full justify-center">
      {melds.map((m, i) => (
        <div key={i} className="flex flex-col items-center gap-[1px]">
          <div className="flex gap-[1px] px-[3px] py-[2px] rounded bg-black/40 border border-white/10">
            {m.tiles.map((k, j) => (
              <TileFace key={`${k}-${j}`} k={k} size="xs" lang={lang} />
            ))}
          </div>
          {/* 包三道·指名：标出这副露是谁打的牌 */}
          {m.fromName && (
            <span className="text-[8px] leading-none text-amber-200/70 font-bold">←{localizePlayerName(m.fromName, lang)}</span>
          )}
        </div>
      ))}
    </div>
  );
}

/** 补花区：花牌明牌拿上来摆在自家名下（xs 面牌，最多 8 张一行内放下） */
function Flowers({ flowers, lang }: { flowers: SeatView["flowers"]; lang: Lang }) {
  if (flowers.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-[1px] px-[3px] py-[2px] rounded bg-amber-500/15 border border-amber-400/20 max-w-full justify-center shrink-0">
      <span className="text-[8px] leading-[19px] text-amber-200/80 font-black mr-0.5">✿</span>
      {flowers.map((k, i) => (
        <TileFace key={`${k}-${i}`} k={k} size="xs" lang={lang} />
      ))}
    </div>
  );
}

/** Seat content — fixed budget inside its Table grid cell (never overlaps). */
export function Seat({
  p, index, acting, lang, t,
}: {
  p: SeatView; index: number; acting: boolean; lang: Lang; t: T;
}) {
  const count = Math.min(p.cardCount, 14);

  return (
    <div className="flex flex-col items-center gap-1 max-w-full">
      {index === 0 ? (
        <>
          <Melds melds={p.melds} lang={lang} />
          <Flowers flowers={p.flowers} lang={lang} />
          <Nameplate p={p} acting={acting} lang={lang} t={t} />
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-[2px] shrink-0 p-[2px] rounded-lg bg-black/15 max-w-[120px] justify-center">
            {Array.from({ length: count }, (_, i) => (
              <TileBack key={i} size="xs" delay={Math.min(i * 0.025, 0.25)} />
            ))}
          </div>
          <Nameplate p={p} acting={acting} lang={lang} t={t} />
          <Melds melds={p.melds} lang={lang} />
          <Flowers flowers={p.flowers} lang={lang} />
        </>
      )}
    </div>
  );
}

/** Discard river — `h`: 6-wide rows; `v`: 6-tall columns (side seats). */
export function River({ tiles, dir = "h", active = false, lang = "zh" }: { tiles: number[]; dir?: "h" | "v"; active?: boolean; lang?: Lang }) {
  return (
    <div
      className={`grid gap-[1px] ${active ? "cm-river-active" : ""}`}
      style={
        dir === "h"
          ? { gridTemplateColumns: "repeat(6, auto)" }
          : { gridTemplateRows: "repeat(6, auto)", gridAutoFlow: "column" }
      }
    >
      {tiles.map((k, i) => (
        <div key={`${k}-${i}`} className={i === tiles.length - 1 ? "cm-latest-discard" : ""}>
          <TileFace k={k} size="xs" latest={i === tiles.length - 1} lang={lang} />
        </div>
      ))}
    </div>
  );
}
