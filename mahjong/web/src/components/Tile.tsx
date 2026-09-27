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

/** Face art files in /public/tiles (zddd312 flat set). */
export function tileSrc(k: Kind): string {
  if (k >= 34) return `/tiles/f${k - 33}.png`;  // 花 34-41 → f1-f8
  if (k < 9) return `/tiles/p${k + 1}.png`;     // 筒 0-8
  if (k < 18) return `/tiles/m${k - 8}.png`;    // 万 9-17
  if (k < 27) return `/tiles/s${k - 17}.png`;   // 条 18-26
  return `/tiles/z${k - 26}.png`;               // 字 27-33 → z1-z7
}

export function TileFace({
  k, size = "md", dim, wild, selected, onClick, delay = 0,
}: {
  k: Kind;
  size?: TileSize;
  dim?: boolean;
  wild?: boolean;
  selected?: boolean;
  onClick?: () => void;
  delay?: number;
}) {
  const s = SIZE[size];
  return (
    <motion.div
      className={`relative shrink-0 rounded-[6%] ${wild ? "tile-wild rounded-[6%]" : ""} ${selected ? "tile-sel" : ""} ${dim ? "opacity-35" : ""} ${onClick ? "cursor-pointer" : ""}`}
      style={{ width: s.w, height: s.h }}
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, delay }}
      whileHover={onClick ? { y: -5, scale: 1.06 } : undefined}
      whileTap={onClick ? { scale: 0.93 } : undefined}
      onClick={onClick}
      title={tileLabel(k, "zh")}
    >
      <img
        src={tileSrc(k)}
        alt={tileLabel(k, "zh")}
        draggable={false}
        className="w-full h-full select-none pointer-events-none"
        style={{ filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.35))" }}
      />
    </motion.div>
  );
}

export function TileBack({ size = "sm" }: { size?: TileSize }) {
  const s = SIZE[size];
  return (
    <img
      src="/tiles/back.svg"
      alt=""
      draggable={false}
      className="shrink-0 select-none pointer-events-none"
      style={{ width: s.w, height: s.h, filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.3))" }}
    />
  );
}
