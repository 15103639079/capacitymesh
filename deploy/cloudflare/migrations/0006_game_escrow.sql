CREATE TABLE game_escrows (
 id TEXT PRIMARY KEY,
 game TEXT NOT NULL CHECK(game IN ('mahjong','poker','guandan')),
 stake INTEGER NOT NULL CHECK(stake BETWEEN 1 AND 1000000),
 created_at INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT 'locked' CHECK(state IN ('locked','settled','refunded')),
 result TEXT,
 resolved_at INTEGER
);
CREATE TABLE game_escrow_players (
 escrow_id TEXT NOT NULL REFERENCES game_escrows(id),
 user_id TEXT NOT NULL REFERENCES users(id),
 PRIMARY KEY(escrow_id,user_id)
);
CREATE TRIGGER game_hold_balance AFTER INSERT ON ledger_entries
WHEN NEW.id LIKE 'game-hold:%' AND NEW.kind = 'hold'
BEGIN
 SELECT CASE WHEN (SELECT COALESCE(SUM(credits),0) FROM ledger_entries WHERE user_id=NEW.user_id)<0
 THEN RAISE(ABORT,'INSUFFICIENT_BALANCE') END;
END;
