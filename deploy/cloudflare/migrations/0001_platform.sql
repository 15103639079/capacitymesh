CREATE TABLE users (
                id TEXT PRIMARY KEY,
                public_uid TEXT UNIQUE,
                email TEXT NOT NULL UNIQUE,
                phone TEXT UNIQUE,
                display_name TEXT NOT NULL DEFAULT '',
                avatar_color TEXT NOT NULL DEFAULT '',
                avatar_data TEXT NOT NULL DEFAULT '',
                password_hash TEXT NOT NULL,
                membership_plan TEXT NOT NULL DEFAULT 'free',
                membership_status TEXT NOT NULL DEFAULT 'inactive',
                membership_period_end INTEGER NOT NULL DEFAULT 0,
                stripe_customer_id TEXT,
                stripe_subscription_id TEXT,
                created_at INTEGER NOT NULL
            , role TEXT NOT NULL DEFAULT 'member');

CREATE TABLE sessions (
                token_hash TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                expires_at INTEGER NOT NULL
            );

CREATE TABLE nodes (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                token_hash TEXT NOT NULL UNIQUE,
                provider TEXT NOT NULL,
                model TEXT NOT NULL,
                plan TEXT NOT NULL,
                pool TEXT NOT NULL,
                license TEXT NOT NULL,
                scope TEXT NOT NULL,
                status TEXT NOT NULL,
                last_seen INTEGER,
                created_at INTEGER NOT NULL
            );

CREATE TABLE hosted_credentials (
                id TEXT PRIMARY KEY,
                node_id TEXT NOT NULL UNIQUE REFERENCES nodes(id),
                user_id TEXT NOT NULL REFERENCES users(id),
                key_ciphertext TEXT NOT NULL,
                protocol TEXT NOT NULL,
                base_url TEXT NOT NULL,
                api_model TEXT NOT NULL,
                window_start INTEGER NOT NULL,
                window_end INTEGER NOT NULL,
                timezone_offset INTEGER NOT NULL,
                timezone_name TEXT NOT NULL DEFAULT 'UTC',
                authorization_reference TEXT NOT NULL DEFAULT '',
                sharing_mode TEXT NOT NULL DEFAULT 'exclusive',
                daily_cap INTEGER NOT NULL,
                used_date TEXT,
                used_tokens INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL,
                last_used INTEGER,
                created_at INTEGER NOT NULL
            );

CREATE TABLE access_keys (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                token_hash TEXT NOT NULL UNIQUE,
                prefix TEXT NOT NULL,
                name TEXT NOT NULL,
                status TEXT NOT NULL,
                last_used INTEGER,
                created_at INTEGER NOT NULL
            );

CREATE TABLE secret_events (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                credential_id TEXT,
                action TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );

CREATE TABLE inference_requests (
                id TEXT PRIMARY KEY,
                requester_id TEXT NOT NULL REFERENCES users(id),
                node_id TEXT REFERENCES nodes(id),
                pool TEXT NOT NULL,
                prompt TEXT NOT NULL,
                max_tokens INTEGER NOT NULL,
                reserved_credits INTEGER NOT NULL,
                actual_credits INTEGER,
                status TEXT NOT NULL,
                response_json TEXT,
                error TEXT,
                idempotency_key TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                completed_at INTEGER,
                started_at INTEGER,
                capacity_reserved_tokens INTEGER NOT NULL DEFAULT 0,
                request_json TEXT, rate_per_mille INTEGER NOT NULL DEFAULT 1000, rate_version TEXT NOT NULL DEFAULT 'legacy',
                UNIQUE(requester_id, idempotency_key)
            );

CREATE TABLE receipts (
                id TEXT PRIMARY KEY,
                provider TEXT NOT NULL,
                provider_receipt_id TEXT NOT NULL,
                node_id TEXT NOT NULL REFERENCES nodes(id),
                request_id TEXT NOT NULL UNIQUE REFERENCES inference_requests(id),
                input_tokens INTEGER NOT NULL,
                output_tokens INTEGER NOT NULL,
                created_at INTEGER NOT NULL,
                UNIQUE(provider, provider_receipt_id)
            );

CREATE TABLE ledger_entries (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                pool TEXT NOT NULL,
                kind TEXT NOT NULL,
                credits INTEGER NOT NULL,
                request_id TEXT REFERENCES inference_requests(id),
                receipt_id TEXT REFERENCES receipts(id),
                created_at INTEGER NOT NULL
            );

CREATE TABLE user_transfers (
                id TEXT PRIMARY KEY,
                sender_id TEXT NOT NULL REFERENCES users(id),
                recipient_id TEXT NOT NULL REFERENCES users(id),
                sender_entry_id TEXT NOT NULL REFERENCES ledger_entries(id),
                recipient_entry_id TEXT NOT NULL REFERENCES ledger_entries(id),
                amount INTEGER NOT NULL CHECK(amount > 0),
                memo TEXT NOT NULL DEFAULT '',
                previous_hash TEXT NOT NULL,
                tx_hash TEXT NOT NULL UNIQUE,
                idempotency_key TEXT,
                created_at INTEGER NOT NULL
            );

CREATE TABLE membership_events (
                event_id TEXT PRIMARY KEY,
                event_type TEXT NOT NULL,
                user_id TEXT,
                created_at INTEGER NOT NULL
            );

CREATE TABLE membership_checkout_sessions (
                session_id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                price_id TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                completed_at INTEGER
            );

CREATE INDEX ledger_user_pool ON ledger_entries(user_id, pool, created_at);

CREATE INDEX transfers_sender ON user_transfers(sender_id, created_at);

CREATE INDEX transfers_recipient ON user_transfers(recipient_id, created_at);

CREATE INDEX request_queue ON inference_requests(status, pool, created_at);

CREATE INDEX hosted_pool_status ON hosted_credentials(status, node_id);

CREATE INDEX access_key_hash ON access_keys(token_hash, status);

CREATE UNIQUE INDEX one_signup_grant ON ledger_entries(user_id, pool) WHERE kind = 'signup_grant';

CREATE UNIQUE INDEX transfers_sender_idempotency
               ON user_transfers(sender_id, idempotency_key)
               WHERE idempotency_key IS NOT NULL AND idempotency_key != '';

CREATE UNIQUE INDEX users_public_uid_unique ON users(public_uid);

CREATE UNIQUE INDEX users_phone_unique ON users(phone) WHERE phone IS NOT NULL AND phone != '';
