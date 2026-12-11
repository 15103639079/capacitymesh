// REST routes. adapted from: PokerServer GameController resource design
//   /create /startgame /starthand /flop /turn /river /endhand /gamestatus

import { Router, Request, Response } from "express";
import { createGame, rebuyBusted, GameSettings, DEFAULT_SETTINGS, GameState } from "../engine/gamestate";
import { playHand } from "../engine/hand";
import { callingStation, rock, randomBot } from "../../examples/bots";

/** in-memory tables (home-game server — no persistence by design) */
const tables = new Map<string, GameState>();

const BOTS = {
  rock,
  station: callingStation(),
  random: randomBot(),
} as const;

export function routes(): Router {
  const r = Router();

  r.get("/ping", (_req, res) => {
    res.json({ ok: true });
  });

  /** POST /create  body: { players: [{id,name,bot?}], settings? } */
  r.post("/create", (req: Request, res: Response) => {
    const { players, settings, tableId } = req.body ?? {};
    if (!Array.isArray(players) || players.length < 2) {
      res.status(400).json({ error: "need at least 2 players" });
      return;
    }
    const id = tableId ?? `t${tables.size + 1}`;
    const specs = players.map(
      (p: { id: string; name: string; bot?: keyof typeof BOTS }) => ({
        id: p.id,
        name: p.name,
        bot: p.bot ? BOTS[p.bot] : undefined,
      })
    );
    const gs = createGame(specs, settings ?? DEFAULT_SETTINGS);
    tables.set(id, gs);
    res.json({ tableId: id, players: gs.players.map((p) => p.name) });
  });

  /** POST /hands/play  body: { tableId, hands? } — play N hands with bots */
  r.post("/hands/play", (req: Request, res: Response) => {
    const gs = tables.get(req.body?.tableId ?? "");
    if (!gs) {
      res.status(404).json({ error: "table not found" });
      return;
    }
    const n = Math.max(1, Math.min(500, req.body?.hands ?? 1));
    let rebuys = 0;
    const results = [];
    for (let i = 0; i < n; i++) {
      rebuys += rebuyBusted(gs);
      const r = playHand(gs);
      results.push({
        hand: gs.handNumber,
        awards: r.awards,
        foldWinner: r.foldWinner,
        log: gs.log.slice(-8),
      });
    }
    res.json({
      tableId: req.body?.tableId,
      rebuys,
      stacks: gs.players.map((p) => ({ id: p.id, name: p.name, chips: p.chips })),
      results,
    });
  });

  /** GET /gamestatus?tableId= */
  r.get("/gamestatus", (req: Request, res: Response) => {
    const gs = tables.get(String(req.query.tableId ?? ""));
    if (!gs) {
      res.status(404).json({ error: "table not found" });
      return;
    }
    res.json({
      handNumber: gs.handNumber,
      button: gs.players[gs.buttonIndex]?.name,
      street: gs.street,
      board: gs.board,
      pot: gs.pot,
      players: gs.players.map((p) => ({
        name: p.name,
        chips: p.chips,
        bet: p.bet,
        folded: p.folded,
        allIn: p.allIn,
        dealer: p.isDealer,
        sb: p.isSmallBlind,
        bb: p.isBigBlind,
      })),
      lastAwards: gs.lastAwards,
    });
  });

  /** GET /tables */
  r.get("/tables", (_req, res) => {
    res.json([...tables.keys()]);
  });

  return r;
}
