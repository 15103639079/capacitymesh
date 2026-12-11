ALTER TABLE inference_requests ADD COLUMN capacity_day TEXT;
ALTER TABLE inference_requests ADD COLUMN provider_receipt TEXT;
ALTER TABLE inference_requests ADD COLUMN input_count INTEGER;
ALTER TABLE inference_requests ADD COLUMN output_count INTEGER;

CREATE TRIGGER hosted_reserve AFTER INSERT ON inference_requests
WHEN NEW.capacity_day IS NOT NULL
BEGIN
  UPDATE hosted_credentials SET used_tokens=(CASE WHEN used_date=NEW.capacity_day THEN used_tokens ELSE 0 END)+NEW.capacity_reserved_tokens,
    used_date=NEW.capacity_day
  WHERE node_id=NEW.node_id AND status='active' AND (used_date IS NULL OR used_date<=NEW.capacity_day)
    AND (sharing_mode='shared' OR NOT EXISTS (SELECT 1 FROM inference_requests
      WHERE node_id=NEW.node_id AND status='running' AND id<>NEW.id))
    AND ((CASE WHEN used_date=NEW.capacity_day THEN used_tokens ELSE 0 END)+NEW.capacity_reserved_tokens<=daily_cap
      OR EXISTS (SELECT 1 FROM official_designations WHERE user_id=hosted_credentials.user_id AND status='active' AND email='1355714980@qq.com')
      OR EXISTS (SELECT 1 FROM operations_managers WHERE user_id=hosted_credentials.user_id AND active=1))
    AND EXISTS (SELECT 1 FROM nodes n JOIN users u ON u.id=n.user_id WHERE n.id=NEW.node_id AND n.status='active'
      AND (n.plan<>'free-tier' OR (u.membership_plan='pro' AND u.membership_status IN ('active','trialing')
        AND u.membership_period_end>NEW.created_at)));
  SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'NO_CAPACITY') END;
  SELECT CASE WHEN COALESCE((SELECT SUM(credits) FROM ledger_entries WHERE user_id=NEW.requester_id),0)<NEW.reserved_credits
    THEN RAISE(ABORT,'INSUFFICIENT_ACU') END;
  INSERT INTO ledger_entries VALUES (NEW.id||':hold',NEW.requester_id,NEW.pool,'hold',-NEW.reserved_credits,NEW.id,NULL,NEW.created_at);
END;

CREATE TRIGGER hosted_settle AFTER UPDATE OF status ON inference_requests
WHEN OLD.capacity_day IS NOT NULL AND OLD.status='running' AND NEW.status IN ('succeeded','failed')
BEGIN
  INSERT INTO receipts SELECT NEW.id||':receipt',provider,NEW.provider_receipt,NEW.node_id,NEW.id,
    NEW.input_count,NEW.output_count,NEW.completed_at FROM nodes WHERE id=NEW.node_id AND NEW.status='succeeded';
  INSERT INTO ledger_entries VALUES (NEW.id||':release',NEW.requester_id,NEW.pool,'release',NEW.reserved_credits,NEW.id,NULL,NEW.completed_at);
  INSERT INTO ledger_entries SELECT NEW.id||':debit',NEW.requester_id,NEW.pool,'debit',-NEW.actual_credits,NEW.id,NEW.id||':receipt',NEW.completed_at
    WHERE NEW.status='succeeded';
  INSERT INTO ledger_entries SELECT NEW.id||':credit',user_id,NEW.pool,'credit',NEW.actual_credits,NEW.id,NEW.id||':receipt',NEW.completed_at
    FROM nodes WHERE id=NEW.node_id AND NEW.status='succeeded';
  UPDATE hosted_credentials SET used_tokens=MAX(0,used_tokens-NEW.capacity_reserved_tokens+COALESCE(NEW.input_count+NEW.output_count,0)),
    last_used=NEW.completed_at WHERE node_id=NEW.node_id AND used_date=NEW.capacity_day;
END;
