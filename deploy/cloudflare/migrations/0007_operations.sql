CREATE TABLE operations_managers (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  granted_by TEXT NOT NULL REFERENCES users(id),
  active INTEGER NOT NULL CHECK(active IN (0,1)),
  updated_at INTEGER NOT NULL
);

CREATE TABLE operations_tasks (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users(id),
  recipient_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  rule TEXT NOT NULL CHECK(rule IN ('profile','review')),
  amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 1000000000),
  created_at INTEGER NOT NULL
);

CREATE TABLE operations_rewards (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users(id),
  treasury_id TEXT NOT NULL REFERENCES users(id),
  recipient_id TEXT NOT NULL REFERENCES users(id),
  task_id TEXT UNIQUE REFERENCES operations_tasks(id),
  amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 1000000000),
  memo TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  CHECK(treasury_id <> recipient_id)
);

CREATE TRIGGER operations_reward_post AFTER INSERT ON operations_rewards
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM official_designations WHERE status='active' AND user_id=NEW.treasury_id
      AND email='1355714980@qq.com'
  ) THEN RAISE(ABORT, 'TREASURY_UNAVAILABLE') END;
  SELECT CASE WHEN NOT (
    EXISTS (SELECT 1 FROM operations_tasks t JOIN users u ON u.id=t.recipient_id
      WHERE t.id=NEW.task_id AND t.rule='profile' AND t.recipient_id=NEW.actor_id
        AND u.avatar_data<>'' AND trim(u.display_name)<>'' AND u.display_name<>substr(u.email,1,instr(u.email,'@')-1))
    OR (NEW.actor_id<>NEW.recipient_id AND (NEW.task_id IS NULL OR EXISTS (
      SELECT 1 FROM operations_tasks WHERE id=NEW.task_id AND rule='review'
    )) AND (NEW.actor_id=NEW.treasury_id OR EXISTS (
      SELECT 1 FROM operations_managers WHERE user_id=NEW.actor_id AND active=1
    )))
  ) THEN RAISE(ABORT, 'OPERATIONS_DENIED') END;
  SELECT CASE WHEN COALESCE((SELECT SUM(credits) FROM ledger_entries
    WHERE user_id=NEW.treasury_id),0) < NEW.amount OR COALESCE((SELECT SUM(credits) FROM ledger_entries
    WHERE user_id=NEW.treasury_id AND pool='acu/universal'),0) < NEW.amount
    THEN RAISE(ABORT, 'TREASURY_INSUFFICIENT') END;
  INSERT INTO ledger_entries VALUES
    (NEW.id||':out',NEW.treasury_id,'acu/universal','operations_out',-NEW.amount,NULL,NULL,NEW.created_at),
    (NEW.id||':in',NEW.recipient_id,'acu/universal','operations_in',NEW.amount,NULL,NULL,NEW.created_at);
END;
