CREATE TABLE operations_budgets (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 1000000000000),
  memo TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TRIGGER operations_budget_post AFTER INSERT ON operations_budgets
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM official_designations WHERE email='1355714980@qq.com'
      AND status='active' AND user_id=NEW.owner_id
  ) THEN RAISE(ABORT,'OPERATIONS_DENIED') END;
  INSERT INTO ledger_entries VALUES
    (NEW.id||':budget',NEW.owner_id,'acu/universal','operations_budget',NEW.amount,NULL,NULL,NEW.created_at);
END;
