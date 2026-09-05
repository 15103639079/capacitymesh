#!/usr/bin/env python3
import hashlib
import json
import os
import re
import secrets
import sqlite3
import sys
import time
import uuid
from http import cookies
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn
from urllib.parse import parse_qs, urlparse


DB_PATH = os.environ.get("CAPACITYMESH_DB", os.path.join(os.path.dirname(__file__), "capacitymesh.db"))
HOST = os.environ.get("CAPACITYMESH_HOST", "127.0.0.1")
PORT = int(os.environ.get("CAPACITYMESH_PORT", "8787"))
SESSION_TTL = 30 * 24 * 60 * 60
PBKDF2_ROUNDS = 120000
MODEL_WEIGHT_PER_MILLE = {
    "Qwen3-Flash": 350,
    "Qwen3-Max": 1200,
    "MiMo-V2.5": 700,
    "MiMo-V2.5-Pro": 1100,
    "Gemini 1.5 Flash": 450,
    "Claude 3.5 Sonnet": 1600,
    "GPT-4o mini": 600,
    "GPT-4o": 1800,
}


def now():
    return int(time.time())


def token_hash(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def slug(value):
    return re.sub(r"[^a-z0-9._-]+", "-", value.strip().lower()).strip("-")


def password_encode(password):
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("ascii"), PBKDF2_ROUNDS)
    return "%d$%s$%s" % (PBKDF2_ROUNDS, salt, digest.hex())


def password_matches(password, encoded):
    try:
        rounds, salt, expected = encoded.split("$", 2)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("ascii"), int(rounds)).hex()
        return secrets.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


class Database(object):
    def __init__(self, path):
        self.path = path
        self.initialize()

    def connect(self):
        connection = sqlite3.connect(self.path, timeout=15)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection

    def initialize(self):
        directory = os.path.dirname(os.path.abspath(self.path))
        if not os.path.exists(directory):
            os.makedirs(directory)
        connection = self.connect()
        connection.executescript("""
            PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS nodes (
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
            CREATE TABLE IF NOT EXISTS inference_requests (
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
                UNIQUE(requester_id, idempotency_key)
            );
            CREATE TABLE IF NOT EXISTS receipts (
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
            CREATE TABLE IF NOT EXISTS ledger_entries (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                pool TEXT NOT NULL,
                kind TEXT NOT NULL,
                credits INTEGER NOT NULL,
                request_id TEXT REFERENCES inference_requests(id),
                receipt_id TEXT REFERENCES receipts(id),
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS ledger_user_pool ON ledger_entries(user_id, pool, created_at);
            CREATE INDEX IF NOT EXISTS request_queue ON inference_requests(status, pool, created_at);
        """)
        connection.commit()
        connection.close()

    def balance(self, connection, user_id, pool):
        row = connection.execute(
            "SELECT COALESCE(SUM(credits), 0) AS balance FROM ledger_entries WHERE user_id = ? AND pool = ?",
            (user_id, pool),
        ).fetchone()
        return int(row["balance"])


class ApiError(Exception):
    def __init__(self, status, code, message):
        Exception.__init__(self, message)
        self.status = status
        self.code = code
        self.message = message


class CapacityMeshApp(object):
    def __init__(self, db_path=DB_PATH):
        self.db = Database(db_path)

    def session_user(self, headers):
        raw = headers.get("Cookie", "")
        jar = cookies.SimpleCookie()
        jar.load(raw)
        token = jar.get("cm_session")
        if not token:
            raise ApiError(401, "AUTH_REQUIRED", "请先登录")
        connection = self.db.connect()
        row = connection.execute(
            "SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?",
            (token_hash(token.value), now()),
        ).fetchone()
        connection.close()
        if not row:
            raise ApiError(401, "SESSION_EXPIRED", "会话已过期")
        return dict(row)

    def node_auth(self, headers):
        authorization = headers.get("Authorization", "")
        if not authorization.startswith("Node "):
            raise ApiError(401, "NODE_AUTH_REQUIRED", "缺少节点令牌")
        connection = self.db.connect()
        row = connection.execute("SELECT * FROM nodes WHERE token_hash = ?", (token_hash(authorization[5:].strip()),)).fetchone()
        connection.close()
        if not row:
            raise ApiError(401, "INVALID_NODE_TOKEN", "节点令牌无效")
        return dict(row)

    def register(self, body):
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        if len(email) > 254 or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            raise ApiError(400, "INVALID_EMAIL", "邮箱格式不正确")
        if len(password) < 10 or len(password) > 128:
            raise ApiError(400, "WEAK_PASSWORD", "密码需要 10–128 位")
        user_id = "usr_" + uuid.uuid4().hex
        connection = self.db.connect()
        try:
            connection.execute("INSERT INTO users VALUES (?, ?, ?, ?)", (user_id, email, password_encode(password), now()))
            connection.commit()
        except sqlite3.IntegrityError:
            raise ApiError(409, "EMAIL_EXISTS", "该邮箱已注册")
        finally:
            connection.close()
        return self.create_session(email, password)

    def create_session(self, email, password):
        connection = self.db.connect()
        row = connection.execute("SELECT * FROM users WHERE email = ?", (str(email).strip().lower(),)).fetchone()
        if not row or not password_matches(str(password), row["password_hash"]):
            connection.close()
            raise ApiError(401, "INVALID_CREDENTIALS", "邮箱或密码错误")
        raw_token = secrets.token_urlsafe(32)
        connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (now(),))
        connection.execute("INSERT INTO sessions VALUES (?, ?, ?)", (token_hash(raw_token), row["id"], now() + SESSION_TTL))
        connection.commit()
        connection.close()
        return {"user": {"id": row["id"], "email": row["email"]}, "session_token": raw_token}

    def delete_session(self, headers):
        jar = cookies.SimpleCookie()
        jar.load(headers.get("Cookie", ""))
        token = jar.get("cm_session")
        if token:
            connection = self.db.connect()
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(token.value),))
            connection.commit()
            connection.close()
        return {"status": "logged_out"}

    def enroll_node(self, user, body):
        provider = str(body.get("provider", "")).strip()
        model = str(body.get("model", "")).strip()
        plan = str(body.get("plan", "")).strip()
        license_name = str(body.get("license", "")).strip()
        scope = str(body.get("scope", "")).strip()
        if not provider or not model or not plan:
            raise ApiError(400, "NODE_FIELDS_REQUIRED", "供应商、模型和套餐不能为空")
        if license_name not in ("personal-api", "organization-authorized"):
            raise ApiError(403, "LICENSE_NOT_SHAREABLE", "该容量许可证不允许公共调度")
        if scope not in ("network", "workspace"):
            raise ApiError(403, "SCOPE_NOT_SHAREABLE", "该调度范围不能加入清算池")
        pool = "%s/%s/%s" % (slug(provider), slug(model), slug(plan))
        node_id = "nod_" + uuid.uuid4().hex
        raw_token = secrets.token_urlsafe(32)
        connection = self.db.connect()
        connection.execute(
            "INSERT INTO nodes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?)",
            (node_id, user["id"], token_hash(raw_token), provider, model, plan, pool, license_name, scope, now()),
        )
        connection.commit()
        connection.close()
        return {"node_id": node_id, "node_token": raw_token, "pool": pool, "status": "active"}

    def list_nodes(self, user):
        connection = self.db.connect()
        rows = connection.execute(
            "SELECT id, provider, model, plan, pool, license, scope, status, last_seen, created_at FROM nodes WHERE user_id = ? ORDER BY created_at DESC",
            (user["id"],),
        ).fetchall()
        connection.close()
        return {"nodes": [dict(row) for row in rows]}

    def create_inference(self, user, body, idempotency_key):
        pool = str(body.get("pool", "")).strip()
        prompt = str(body.get("prompt", ""))
        max_tokens = int(body.get("max_tokens", 512))
        if not pool or not prompt or max_tokens < 1 or max_tokens > 8192:
            raise ApiError(400, "INVALID_REQUEST", "请检查容量池、提示词和 max_tokens")
        model = pool.split("/")[1] if len(pool.split("/")) == 3 else ""
        weight = MODEL_WEIGHT_PER_MILLE.get(next((name for name in MODEL_WEIGHT_PER_MILLE if slug(name) == model), ""), 1000)
        estimated_tokens = max_tokens + (len(prompt.encode("utf-8")) + 3) // 4 + 4096
        reserved = (estimated_tokens * weight + 999) // 1000
        request_id = "req_" + uuid.uuid4().hex
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            existing = connection.execute(
                "SELECT id, status, pool, reserved_credits FROM inference_requests WHERE requester_id = ? AND idempotency_key = ?",
                (user["id"], idempotency_key),
            ).fetchone()
            if existing:
                connection.rollback()
                return dict(existing)
            if self.db.balance(connection, user["id"], pool) < reserved:
                raise ApiError(402, "INSUFFICIENT_ACU", "该容量池 ACU 余额不足")
            connection.execute(
                "INSERT INTO inference_requests (id, requester_id, pool, prompt, max_tokens, reserved_credits, status, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, ?)",
                (request_id, user["id"], pool, prompt, max_tokens, reserved, idempotency_key, now()),
            )
            connection.execute(
                "INSERT INTO ledger_entries VALUES (?, ?, ?, 'hold', ?, ?, NULL, ?)",
                ("led_" + uuid.uuid4().hex, user["id"], pool, -reserved, request_id, now()),
            )
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
        return {"id": request_id, "status": "queued", "pool": pool, "reserved_credits": reserved}

    def get_inference(self, user, request_id):
        connection = self.db.connect()
        row = connection.execute("SELECT * FROM inference_requests WHERE id = ? AND requester_id = ?", (request_id, user["id"])).fetchone()
        connection.close()
        if not row:
            raise ApiError(404, "REQUEST_NOT_FOUND", "请求不存在")
        result = dict(row)
        if result.get("response_json"):
            result["response"] = json.loads(result.pop("response_json"))
        result.pop("prompt", None)
        return result

    def ledger(self, user):
        connection = self.db.connect()
        rows = connection.execute(
            """
            SELECT ledger_entries.id, ledger_entries.pool, ledger_entries.kind, ledger_entries.credits,
                   ledger_entries.request_id, ledger_entries.receipt_id, ledger_entries.created_at,
                   COALESCE(receipts.input_tokens + receipts.output_tokens, 0) AS tokens
            FROM ledger_entries
            LEFT JOIN receipts ON receipts.id = ledger_entries.receipt_id
            WHERE ledger_entries.user_id = ?
            ORDER BY ledger_entries.created_at DESC LIMIT 200
            """,
            (user["id"],),
        ).fetchall()
        balances = connection.execute(
            "SELECT pool, COALESCE(SUM(credits), 0) AS balance FROM ledger_entries WHERE user_id = ? GROUP BY pool",
            (user["id"],),
        ).fetchall()
        connection.close()
        return {"balances": [dict(row) for row in balances], "entries": [dict(row) for row in rows]}

    def poll_node(self, node):
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("UPDATE nodes SET last_seen = ?, status = 'active' WHERE id = ?", (now(), node["id"]))
            row = connection.execute(
                "SELECT * FROM inference_requests WHERE status = 'queued' AND pool = ? ORDER BY created_at LIMIT 1",
                (node["pool"],),
            ).fetchone()
            if not row:
                connection.commit()
                return {"task": None}
            updated = connection.execute(
                "UPDATE inference_requests SET status = 'running', node_id = ? WHERE id = ? AND status = 'queued'",
                (node["id"], row["id"]),
            ).rowcount
            connection.commit()
            if not updated:
                return {"task": None}
            return {"task": {"id": row["id"], "prompt": row["prompt"], "max_tokens": row["max_tokens"], "model": node["model"], "provider": node["provider"], "pool": node["pool"]}}
        finally:
            connection.close()

    def complete_node(self, node, body):
        request_id = str(body.get("request_id", ""))
        provider_receipt_id = str(body.get("provider_receipt_id", ""))
        input_tokens = int(body.get("input_tokens", 0))
        output_tokens = int(body.get("output_tokens", 0))
        response = body.get("response")
        if not request_id or not provider_receipt_id or input_tokens < 0 or output_tokens < 0 or response is None:
            raise ApiError(400, "INVALID_RECEIPT", "回执字段不完整")
        weight = MODEL_WEIGHT_PER_MILLE.get(node["model"], 1000)
        actual = ((input_tokens + output_tokens) * weight + 999) // 1000
        receipt_id = "rcp_" + uuid.uuid4().hex
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            request = connection.execute("SELECT * FROM inference_requests WHERE id = ?", (request_id,)).fetchone()
            if not request or request["node_id"] != node["id"]:
                raise ApiError(404, "ASSIGNMENT_NOT_FOUND", "节点未获分配该请求")
            existing = connection.execute("SELECT id FROM receipts WHERE provider = ? AND provider_receipt_id = ?", (node["provider"], provider_receipt_id)).fetchone()
            if existing:
                connection.rollback()
                return {"status": "already_settled", "receipt_id": existing["id"]}
            if request["status"] != "running":
                raise ApiError(409, "REQUEST_NOT_RUNNING", "请求不在运行中")
            if actual > request["reserved_credits"]:
                raise ApiError(409, "RESERVE_EXCEEDED", "实际用量超过预占上限")
            connection.execute(
                "INSERT INTO receipts VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (receipt_id, node["provider"], provider_receipt_id, node["id"], request_id, input_tokens, output_tokens, now()),
            )
            entries = [
                ("led_" + uuid.uuid4().hex, request["requester_id"], request["pool"], "release", request["reserved_credits"], request_id, receipt_id, now()),
                ("led_" + uuid.uuid4().hex, request["requester_id"], request["pool"], "debit", -actual, request_id, receipt_id, now()),
                ("led_" + uuid.uuid4().hex, node["user_id"], node["pool"], "credit", actual, request_id, receipt_id, now()),
            ]
            connection.executemany("INSERT INTO ledger_entries VALUES (?, ?, ?, ?, ?, ?, ?, ?)", entries)
            connection.execute(
                "UPDATE inference_requests SET status = 'succeeded', response_json = ?, actual_credits = ?, completed_at = ? WHERE id = ?",
                (json.dumps(response, ensure_ascii=False), actual, now(), request_id),
            )
            connection.commit()
            return {"status": "settled", "receipt_id": receipt_id, "credits": actual}
        except sqlite3.IntegrityError:
            connection.rollback()
            raise ApiError(409, "DUPLICATE_RECEIPT", "供应商回执已结算")
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def fail_node(self, node, body):
        request_id = str(body.get("request_id", ""))
        message = str(body.get("error", "供应商请求失败"))[:500]
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            request = connection.execute("SELECT * FROM inference_requests WHERE id = ?", (request_id,)).fetchone()
            if not request or request["node_id"] != node["id"]:
                raise ApiError(404, "ASSIGNMENT_NOT_FOUND", "节点未获分配该请求")
            if request["status"] == "failed":
                connection.rollback()
                return {"status": "already_failed"}
            if request["status"] != "running":
                raise ApiError(409, "REQUEST_NOT_RUNNING", "请求不在运行中")
            connection.execute(
                "INSERT INTO ledger_entries VALUES (?, ?, ?, 'release', ?, ?, NULL, ?)",
                ("led_" + uuid.uuid4().hex, request["requester_id"], request["pool"], request["reserved_credits"], request_id, now()),
            )
            connection.execute(
                "UPDATE inference_requests SET status = 'failed', error = ?, completed_at = ? WHERE id = ?",
                (message, now(), request_id),
            )
            connection.commit()
            return {"status": "failed"}
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()


class ThreadingServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True


class Handler(BaseHTTPRequestHandler):
    server_version = "CapacityMesh/0.1"

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    def json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length > 1024 * 1024:
            raise ApiError(413, "BODY_TOO_LARGE", "请求体过大")
        try:
            return json.loads(self.rfile.read(length).decode("utf-8")) if length else {}
        except (ValueError, UnicodeDecodeError):
            raise ApiError(400, "INVALID_JSON", "JSON 格式错误")

    def send_json(self, status, payload, extra_headers=None):
        data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for key, value in (extra_headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(data)

    def dispatch(self):
        path = urlparse(self.path).path
        body = self.json_body() if self.command in ("POST", "PUT", "PATCH") else {}
        app = self.server.app
        if self.command == "GET" and path == "/api/health":
            return 200, {"status": "ok", "service": "capacitymesh-api", "time": now()}, {}
        if self.command == "POST" and path == "/api/auth/register":
            result = app.register(body)
            secure = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
            cookie = "cm_session=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d%s" % (result.pop("session_token"), SESSION_TTL, secure)
            return 201, result, {"Set-Cookie": cookie}
        if self.command == "POST" and path == "/api/auth/login":
            result = app.create_session(body.get("email", ""), body.get("password", ""))
            secure = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
            cookie = "cm_session=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d%s" % (result.pop("session_token"), SESSION_TTL, secure)
            return 200, result, {"Set-Cookie": cookie}
        if self.command == "POST" and path == "/api/auth/logout":
            return 200, app.delete_session(self.headers), {"Set-Cookie": "cm_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"}
        if self.command == "GET" and path == "/api/auth/me":
            user = app.session_user(self.headers)
            return 200, {"user": {"id": user["id"], "email": user["email"]}}, {}
        if self.command == "POST" and path == "/api/nodes/enroll":
            return 201, app.enroll_node(app.session_user(self.headers), body), {}
        if self.command == "GET" and path == "/api/nodes":
            return 200, app.list_nodes(app.session_user(self.headers)), {}
        if self.command == "POST" and path == "/api/nodes/poll":
            return 200, app.poll_node(app.node_auth(self.headers)), {}
        if self.command == "POST" and path == "/api/nodes/complete":
            return 200, app.complete_node(app.node_auth(self.headers), body), {}
        if self.command == "POST" and path == "/api/nodes/fail":
            return 200, app.fail_node(app.node_auth(self.headers), body), {}
        if self.command == "GET" and path == "/api/ledger":
            return 200, app.ledger(app.session_user(self.headers)), {}
        if self.command == "POST" and path == "/api/inference":
            key = self.headers.get("Idempotency-Key", "").strip()
            if not key:
                raise ApiError(400, "IDEMPOTENCY_KEY_REQUIRED", "缺少 Idempotency-Key")
            return 202, app.create_inference(app.session_user(self.headers), body, key), {}
        match = re.match(r"^/api/inference/(req_[a-f0-9]+)$", path)
        if self.command == "GET" and match:
            return 200, app.get_inference(app.session_user(self.headers), match.group(1)), {}
        raise ApiError(404, "NOT_FOUND", "接口不存在")

    def do_GET(self):
        self.handle_request()

    def do_POST(self):
        self.handle_request()

    def handle_request(self):
        request_id = "http_" + uuid.uuid4().hex[:16]
        try:
            status, payload, headers = self.dispatch()
            payload["request_id"] = request_id
            self.send_json(status, payload, headers)
        except ApiError as error:
            self.send_json(error.status, {"error": {"code": error.code, "message": error.message, "request_id": request_id}})
        except Exception as error:
            sys.stderr.write("%s unhandled %r\n" % (request_id, error))
            self.send_json(500, {"error": {"code": "INTERNAL_ERROR", "message": "服务器内部错误", "request_id": request_id}})


def serve():
    app = CapacityMeshApp()
    server = ThreadingServer((HOST, PORT), Handler)
    server.app = app
    print("CapacityMesh API listening on %s:%d" % (HOST, PORT))
    server.serve_forever()


if __name__ == "__main__":
    serve()
