import type { Kind } from "../../../src/domain/tiles";
import { motion } from "motion/react";
import { TileFace } from "./Tile";
import { Seat, River, Nameplate } from "./Seat";
import { Scaled } from "./Scaled";
import type { SeatView } from "../game";
import { localizePlayerName, type T, type Lang } from "../i18n";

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
  seats, actingId, wildKind, doraKind, handNumber, wallLeft, myTurn, lang, t,
}: {
  seats: SeatView[];
  actingId: string | null;
  wildKind: Kind | null;
  doraKind: Kind | null;
  handNumber: number;
  wallLeft: number;
  myTurn: boolean;
  lang: Lang;
  t: T;
}) {
  const actingIndex = seats.findIndex((p) => p.id === actingId);
  const actingSeat = actingIndex >= 0 ? seats[actingIndex] : null;
  const actingName = actingSeat ? (actingSeat.isYou ? t.you : localizePlayerName(actingSeat.name, lang)) : "—";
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
    <div className="cm-mahjong-table-wrap relative h-full w-full">
    <div className="cm-scaled-board h-full w-full">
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
              <div style={{ gridColumn: 2, gridRow: 1 }}><River tiles={seats[2]!.discards} dir="h" active={actingIndex === 2} lang={lang} /></div>
              <div style={{ gridColumn: 1, gridRow: 2 }}><River tiles={seats[3]!.discards} dir="v" active={actingIndex === 3} lang={lang} /></div>
              <div style={{ gridColumn: 2, gridRow: 2 }} className="cm-table-center">
                <motion.div
                  className={`cm-turn-orbit is-seat-${Math.max(actingIndex, 0)} ${myTurn ? "is-you" : ""}`}
                  animate={myTurn ? { scale: [1, 1.035, 1] } : undefined}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                >
                  <i /><i /><i /><i />
                  <div className="cm-center-status">
                    <div className="cm-center-kicker">{lang === "zh" ? `第 ${handNumber} 局` : `HAND ${handNumber}`}</div>
                    <strong>{myTurn ? (lang === "zh" ? "轮到你出牌" : "YOUR TURN") : actingName}</strong>
                    <span>{lang === "zh" ? `牌墙余 ${wallLeft} 张` : `${wallLeft} TILES LEFT`}</span>
                  </div>
                </motion.div>
                {(wildKind !== null || doraKind !== null) && <div className="cm-center-indicators">
                  {wildKind !== null && <div><span>{t.wild}</span><TileFace k={wildKind} size="xs" wild lang={lang} /></div>}
                  {doraKind !== null && <div><span>{t.dora}</span><TileFace k={doraKind} size="xs" lang={lang} /></div>}
                </div>}
              </div>
              <div style={{ gridColumn: 3, gridRow: 2 }}><River tiles={seats[1]!.discards} dir="v" active={actingIndex === 1} lang={lang} /></div>
              <div style={{ gridColumn: 2, gridRow: 3 }}><River tiles={seats[0]!.discards} dir="h" active={actingIndex === 0} lang={lang} /></div>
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
    </div>
    {seats.map((player, index) => <div key={player.id} className={`cm-mahjong-seat-label is-seat-${index}`}><Nameplate p={player} acting={actingId === player.id} lang={lang} t={t} /></div>)}
    </div>
  );
}
