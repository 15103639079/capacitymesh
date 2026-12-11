CREATE TABLE login_codes (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  challenge TEXT NOT NULL,
  digest TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  resend_after INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
