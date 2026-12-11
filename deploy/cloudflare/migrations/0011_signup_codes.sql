CREATE TABLE signup_codes (
  email TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  digest TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  resend_after INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
