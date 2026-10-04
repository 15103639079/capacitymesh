import { motion } from "motion/react";
import { Kind, tileLabel } from "../../../src/domain/tiles";

export type TileSize = "xs" | "sm" | "md" | "lg";

/** artwork is 272×360 → w ≈ 0.756·h. xs is the compact unit for rivers/melds/backs. */
const SIZE: Record<TileSize, { w: number; h: number }> = {
  xs: { w: 15, h: 19 },
  sm: { w: 25, h: 33 },
  md: { w: 35, h: 46 },
  lg: { w: 45, h: 59 },
};

/** Face art files in /public/tiles (zddd312 flat set). BASE_URL 兼容 /game/ 反代子路径 */
const BASE = import.meta.env.BASE_URL;
export function tileSrc(k: Kind): string {
  if (k >= 34) return `${BASE}tiles/f${k - 33}.png`;  // 花 34-41 → f1-f8
  if (k < 9) return `${BASE}tiles/p${k + 1}.png`;     // 筒 0-8
  if (k < 18) return `${BASE}tiles/m${k - 8}.png`;    // 万 9-17
  if (k < 27) return `${BASE}tiles/s${k - 17}.png`;   // 条 18-26
  return `${BASE}tiles/z${k - 26}.png`;               // 字 27-33 → z1-z7
}

export function TileFace({
  k, size = "md", dim, wild, selected, drawn, latest, onClick, delay = 0, lang = "zh",
}: {
  k: Kind;
  size?: TileSize;
  dim?: boolean;
  wild?: boolean;
  selected?: boolean;
  drawn?: boolean;
  latest?: boolean;
  onClick?: () => void;
  delay?: number;
  lang?: "zh" | "en";
}) {
  const s = SIZE[size];
  return (
    <motion.div
      className={`relative shrink-0 rounded-[6%] ${wild ? "tile-wild rounded-[6%]" : ""} ${selected ? "tile-sel" : ""} ${dim ? "opacity-35" : ""} ${onClick ? "cursor-pointer" : ""}`}
      style={{ width: s.w, height: s.h }}
      initial={drawn ? { opacity: 0, y: -26, rotate: 4 } : { opacity: 0, y: latest ? -10 : 5, scale: latest ? 1.16 : 1 }}
      animate={{ opacity: 1, y: selected ? -6 : 0, rotate: 0, scale: 1 }}
      transition={drawn || latest ? { type: "spring", stiffness: 320, damping: 22, delay } : { duration: 0.16, delay }}
      whileHover={onClick ? { y: -5, scale: 1.06 } : undefined}
      whileTap={onClick ? { scale: 0.93 } : undefined}
      onClick={onClick}
      title={tileLabel(k, lang)}
    >
      <img
        src={tileSrc(k)}
        alt={tileLabel(k, lang)}
        draggable={false}
        className="w-full h-full select-none pointer-events-none"
        style={{ filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.35))" }}
      />
    </motion.div>
  );
}

export function TileBack({ size = "sm", delay = 0 }: { size?: TileSize; delay?: number }) {
  const s = SIZE[size];
  return (
    <motion.div
      className="shrink-0"
      style={{ width: s.w, height: s.h }}
      initial={{ opacity: 0, y: -12, scale: .82 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 340, damping: 24, delay }}
    >
      <img
        src={`${BASE}tiles/back.svg`}
        alt=""
        draggable={false}
        className="h-full w-full select-none pointer-events-none"
        style={{ filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.3))" }}
      />
    </motion.div>
  );
}
