CREATE TABLE auth_limits (
    ip TEXT PRIMARY KEY,
    minute INTEGER NOT NULL,
    attempts INTEGER NOT NULL
);
