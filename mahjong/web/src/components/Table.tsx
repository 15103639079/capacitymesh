import type { Kind } from "../../../src/domain/tiles";
import { TileFace } from "./Tile";
import { Seat, River } from "./Seat";
import { Scaled } from "./Scaled";
import type { SeatView } from "../game";
import type { T, Lang } from "../i18n";

/**
 * Fixed 750×600 design canvas, scaled to fit any viewport (see Scaled).
 * Grid budget — worst case 4 melds/seat + 24 discards/river:
 *   rows 140 | 316 | 100   (seats ≤138 tall, hero ≤94)
 *   cols 156 | 394 | 156   (meld row ≤141 wide)
 *   pond rivers: h=79 (6×4), v=119 (4×6) → 285 ≤ 300 inner.
 * Cells structurally cannot overlap.
 */
const W = 750, H = 600;

export function Table({
  seats, actingId, wildKind, doraKind, lang, t,
}: {
  seats: SeatView[];
  actingId: string | null;
  wildKind: Kind | null;
  doraKind: Kind | null;
  lang: Lang;
  t: T;
}) {
  const seat = (i: number) => (
    <Seat
      p={seats[i]!}
      index={i}
      acting={actingId === seats[i]!.id}
      lang={lang}
      t={t}
    />
  );

  return (
    <Scaled w={W} h={H}>
      <div className="relative h-full w-full felt-ring rounded-[12%] overflow-hidden">
        <div
          className="absolute grid gap-[4px]"
          style={{
            inset: 18,
            gridTemplateColumns: "156px 1fr 156px",
            gridTemplateRows: "140px 1fr 100px",
          }}
        >
          {/* corners */}
          <div />
          {/* top seat */}
          <div className="flex justify-center items-center min-h-0 min-w-0">{seat(2)}</div>
          <div />

          {/* left seat */}
          <div className="flex items-center justify-center min-h-0 min-w-0">{seat(3)}</div>

          {/* pond: own 3×3 of rivers + center markers */}
          <div className="rounded-2xl bg-black/[0.08] border border-white/[0.05] p-2 min-w-0 min-h-0">
            <div
              className="grid w-full h-full"
              style={{
                gridTemplateColumns: "auto 1fr auto",
                gridTemplateRows: "auto 1fr auto",
                gap: 4,
                placeItems: "center",
              }}
            >
              <div style={{ gridColumn: 2, gridRow: 1 }}><River tiles={seats[2]!.discards} dir="h" /></div>
              <div style={{ gridColumn: 1, gridRow: 2 }}><River tiles={seats[3]!.discards} dir="v" /></div>
              <div style={{ gridColumn: 2, gridRow: 2 }} className="flex items-center gap-1 flex-wrap justify-center">
                {wildKind !== null && (
                  <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg" style={{ background: "rgb(0 0 0 / 0.4)" }}>
                    <span className="text-[8px] text-gold-300/80">{t.wild}</span>
                    <TileFace k={wildKind} size="xs" wild />
                  </div>
                )}
                {doraKind !== null && (
                  <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg" style={{ background: "rgb(0 0 0 / 0.4)" }}>
                    <span className="text-[8px] text-gold-300/80">{t.dora}</span>
                    <TileFace k={doraKind} size="xs" />
                  </div>
                )}
              </div>
              <div style={{ gridColumn: 3, gridRow: 2 }}><River tiles={seats[1]!.discards} dir="v" /></div>
              <div style={{ gridColumn: 2, gridRow: 3 }}><River tiles={seats[0]!.discards} dir="h" /></div>
            </div>
          </div>

          {/* right seat */}
          <div className="flex items-center justify-center min-h-0 min-w-0">{seat(1)}</div>

          {/* bottom seat */}
          <div />
          <div className="flex justify-center items-center min-h-0 min-w-0">{seat(0)}</div>
          <div />
        </div>
      </div>
    </Scaled>
  );
}
