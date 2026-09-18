#!/usr/bin/env python3
import json
import os
import tempfile
import threading
import unittest
import uuid
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener, urlopen

from app import ApiError, CapacityMeshApp, Handler, ThreadingServer, MIMO_TOKEN_PLAN_URL, RATE_VERSION, local_clock, now, schedule_allows


class ApiClient(object):
    def __init__(self, base_url):
        self.base_url = base_url
        self.opener = build_opener(HTTPCookieProcessor(CookieJar()))

    def call(self, method, path, body=None, headers=None):
        data = json.dumps(body or {}).encode("utf-8") if method == "POST" else None
        request = Request(self.base_url + path, data=data, method=method)
        if data is not None:
            request.add_header("Content-Type", "application/json")
        for key, value in (headers or {}).items():
            request.add_header(key, value)
        try:
            with self.opener.open(request, timeout=5) as response:
                return response.status, json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            return error.code, json.loads(error.read().decode("utf-8"))


class CapacityMeshIntegrationTest(unittest.TestCase):
    def test_named_timezone_handles_dst_and_cross_midnight(self):
        self.assertEqual(local_clock(0, 1710052200, "America/New_York"), ("2024-03-10", 90))
        self.assertEqual(local_clock(0, 1710055800, "America/New_York"), ("2024-03-10", 210))
        self.assertEqual(local_clock(480, 1710052200, ""), ("2024-03-10", 870))
        self.assertTrue(schedule_allows(22 * 60, 6 * 60, 23 * 60))
        self.assertTrue(schedule_allows(22 * 60, 6 * 60, 2 * 60))
        self.assertFalse(schedule_allows(22 * 60, 6 * 60, 12 * 60))

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.temp.name, "test.db")
        self.app = CapacityMeshApp(self.db_path, master_key=b"t" * 32, signup_grant_credits=0)
        self.server = ThreadingServer(("127.0.0.1", 0), Handler)
        self.server.app = self.app
        self.thread = threading.Thread(target=self.server.serve_forever)
        self.thread.daemon = True
        self.thread.start()
        self.base_url = "http://127.0.0.1:%d" % self.server.server_port

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(2)
        self.temp.cleanup()

    def register(self, email):
        client = ApiClient(self.base_url)
        status, payload = client.call("POST", "/api/auth/register", {"email": email, "password": "correct-horse-123"})
        self.assertEqual(status, 201)
        return client, payload["user"]

    def seed_pool(self, user_id, pool, credits):
        connection = self.app.db.connect()
        connection.execute(
            "INSERT INTO ledger_entries VALUES (?, ?, ?, 'pilot_credit', ?, NULL, NULL, ?)",
            ("led_" + uuid.uuid4().hex, user_id, pool, credits, now()),
        )
        connection.commit()
        connection.close()

    def test_cross_user_settlement_is_idempotent_and_persistent(self):
        health_status, health = ApiClient(self.base_url).call("GET", "/api/health")
        self.assertEqual((health_status, health["status"]), (200, "ok"))

        contributor, contributor_user = self.register("node@example.com")
        requester, requester_user = self.register("requester@example.com")

        rejected_status, rejected = contributor.call("POST", "/api/nodes/enroll", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5", "plan": "personal-plan",
            "license": "personal-restricted", "scope": "private",
        })
        self.assertEqual((rejected_status, rejected["error"]["code"]), (403, "LICENSE_NOT_SHAREABLE"))

        node_status, node = contributor.call("POST", "/api/nodes/enroll", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5", "plan": "prepaid",
            "license": "personal-api", "scope": "network",
        })
        self.assertEqual(node_status, 201)
        self.seed_pool(requester_user["id"], node["pool"], 10000)

        headers = {"Idempotency-Key": "same-request-1"}
        request_status, inference = requester.call("POST", "/api/inference", {
            "pool": node["pool"], "prompt": "Return pong", "max_tokens": 64,
        }, headers)
        self.assertEqual(request_status, 202)
        duplicate_status, duplicate = requester.call("POST", "/api/inference", {
            "pool": node["pool"], "prompt": "ignored duplicate", "max_tokens": 64,
        }, headers)
        self.assertEqual((duplicate_status, duplicate["id"]), (202, inference["id"]))
        connection = self.app.db.connect()
        frozen_rate = connection.execute("SELECT rate_per_mille, rate_version FROM inference_requests WHERE id = ?", (inference["id"],)).fetchone()
        connection.close()
        self.assertEqual((frozen_rate["rate_per_mille"], frozen_rate["rate_version"]), (700, RATE_VERSION))

        node_headers = {"Authorization": "Node " + node["node_token"]}
        poll_status, polled = ApiClient(self.base_url).call("POST", "/api/nodes/poll", {}, node_headers)
        self.assertEqual((poll_status, polled["task"]["id"]), (200, inference["id"]))

        receipt = {
            "request_id": inference["id"], "provider_receipt_id": "mimo-receipt-001",
            "input_tokens": 100, "output_tokens": 50,
            "response": {"id": "mimo-receipt-001", "choices": [{"message": {"content": "pong"}}]},
        }
        settle_status, settled = ApiClient(self.base_url).call("POST", "/api/nodes/complete", receipt, node_headers)
        self.assertEqual((settle_status, settled["status"], settled["credits"]), (200, "settled", 105))
        repeat_status, repeated = ApiClient(self.base_url).call("POST", "/api/nodes/complete", receipt, node_headers)
        self.assertEqual((repeat_status, repeated["status"]), (200, "already_settled"))

        result_status, result = requester.call("GET", "/api/inference/" + inference["id"])
        self.assertEqual((result_status, result["status"], result["response"]["choices"][0]["message"]["content"]), (200, "succeeded", "pong"))
        _, requester_ledger = requester.call("GET", "/api/ledger")
        _, contributor_ledger = contributor.call("GET", "/api/ledger")
        self.assertEqual(requester_ledger["balances"][0]["balance"], 9895)
        self.assertEqual(contributor_ledger["balances"][0]["balance"], 105)
        self.assertEqual(contributor_ledger["entries"][0]["tokens"], 150)

        failed_status, failed_request = requester.call("POST", "/api/inference", {
            "pool": node["pool"], "prompt": "provider will fail", "max_tokens": 32,
        }, {"Idempotency-Key": "failed-request-1"})
        self.assertEqual(failed_status, 202)
        ApiClient(self.base_url).call("POST", "/api/nodes/poll", {}, node_headers)
        failure_status, failure = ApiClient(self.base_url).call("POST", "/api/nodes/fail", {
            "request_id": failed_request["id"], "error": "upstream timeout",
        }, node_headers)
        self.assertEqual((failure_status, failure["status"]), (200, "failed"))
        _, after_failure = requester.call("GET", "/api/ledger")
        self.assertEqual(after_failure["balances"][0]["balance"], 9895)

        restarted = CapacityMeshApp(self.db_path, signup_grant_credits=0)
        connection = restarted.db.connect()
        self.assertEqual(restarted.db.balance(connection, contributor_user["id"], node["pool"]), 105)
        connection.close()

    def test_auth_and_balance_guards(self):
        rates_status, rates = ApiClient(self.base_url).call("GET", "/api/rates")
        by_model = {item["model"]: item for item in rates["rates"]}
        self.assertEqual((rates_status, rates["version"], rates["non_monetary"], len(rates["rates"])), (200, RATE_VERSION, True, 10))
        self.assertEqual(rates["balance_scope"], "universal")
        self.assertEqual(rates["hosted_models"]["Alibaba Cloud"][0], {"name": "Qwen3.8 Max", "api_model": "qwen3.8-max"})
        self.assertEqual(len(rates["hosted_models"]["Google"]), 10)
        self.assertIn({"name": "Claude Sonnet 5", "api_model": "claude-sonnet-5"}, rates["hosted_models"]["Anthropic"])
        self.assertEqual((rates["catalog_version"], len(rates["catalog"]), len(rates["plans"]), rates["catalog_methodology"]["settlement_unchanged"]), (RATE_VERSION, 71, 7, True))
        catalog = {item["api_model"]: item for item in rates["catalog"]}
        self.assertEqual(catalog["gpt-5.6-sol"]["reference_acu_per_thousand"], 8000)
        self.assertEqual(catalog["deepseek-v4-pro"]["reference_acu_per_thousand"], 1980)
        self.assertEqual(catalog["command-a-plus-05-2026"]["reference_acu_per_thousand"], None)
        self.assertEqual(catalog["grok-4.6"]["reference_acu_per_thousand"], 3000)
        self.assertEqual(catalog["gemini-3.8-flash"]["reference_acu_per_thousand"], 1500)
        self.assertEqual(rates["plans"][0]["eligibility"], "restricted")
        self.assertEqual((by_model["Mistral Large"]["acu_per_basis"], by_model["Command R+"]["acu_per_basis"]), (900, 700))
        client, user = self.register("guard@example.com")
        bad_status, bad = client.call("POST", "/api/inference", {"pool": "x/y/prepaid", "prompt": "x"})
        self.assertEqual((bad_status, bad["error"]["code"]), (400, "IDEMPOTENCY_KEY_REQUIRED"))
        poor_status, poor = client.call("POST", "/api/inference", {"pool": "x/y/prepaid", "prompt": "x"}, {"Idempotency-Key": "poor"})
        self.assertEqual((poor_status, poor["error"]["code"]), (402, "INSUFFICIENT_ACU"))
        self.seed_pool(user["id"], "provider-a/model-a/prepaid", 10000)
        universal_status, universal = client.call("POST", "/api/inference", {
            "pool": "provider-b/model-b/prepaid", "prompt": "spend universal ACU", "max_tokens": 32,
        }, {"Idempotency-Key": "universal-spend"})
        self.assertEqual(universal_status, 202)
        _, universal_ledger = client.call("GET", "/api/ledger")
        self.assertEqual(universal_ledger["balances"][0]["pool"], "acu/universal")
        self.assertEqual(universal_ledger["balance_scope"], "universal")
        self.assertLess(universal_ledger["balance"], 10000)
        anon_status, anon = ApiClient(self.base_url).call("GET", "/api/ledger")
        self.assertEqual((anon_status, anon["error"]["code"]), (401, "AUTH_REQUIRED"))
        logout_status, _ = client.call("POST", "/api/auth/logout")
        after_logout_status, after_logout = client.call("GET", "/api/auth/me")
        self.assertEqual(logout_status, 200)
        self.assertEqual((after_logout_status, after_logout["error"]["code"]), (401, "AUTH_REQUIRED"))

    def test_signup_grant_is_backfilled_once_per_user(self):
        grant_db = os.path.join(self.temp.name, "grant.db")
        pool = "xiaomi-mimo/mimo-v2.5-pro/prepaid"
        grant_app = CapacityMeshApp(grant_db, master_key=b"g" * 32, signup_grant_pool=pool, signup_grant_credits=70000000)
        registered = grant_app.register({"email": "gift@example.com", "password": "correct-horse-123"})
        user = registered["user"]
        first = grant_app.ledger(user)
        self.assertEqual(first["balances"], [{"pool": "acu/universal", "balance": 70000000}])
        self.assertEqual(first["summary"], {"balance": 70000000, "earned": 70000000, "verified_earned": 0, "promotional": 70000000, "spent": 0, "reserved": 0})
        self.assertEqual(first["entries"][0]["kind"], "signup_grant")

        CapacityMeshApp(grant_db, master_key=b"g" * 32, signup_grant_pool=pool, signup_grant_credits=70000000)
        connection = grant_app.db.connect()
        count = connection.execute("SELECT COUNT(*) FROM ledger_entries WHERE user_id = ? AND kind = 'signup_grant'", (user["id"],)).fetchone()[0]
        connection.close()
        self.assertEqual(count, 1)

    def test_platform_owner_company_reserve_and_promotion_liability(self):
        self.app.owner_email = "owner@example.com"
        owner, owner_user = self.register("owner@example.com")
        member, member_user = self.register("member@example.com")
        self.assertEqual(owner_user["role"], "platform_owner")
        self.assertEqual(member_user["role"], "member")
        pool = "xiaomi-mimo/mimo-v2.5-pro/prepaid"
        connection = self.app.db.connect()
        connection.execute(
            "INSERT INTO ledger_entries VALUES (?, ?, ?, 'signup_grant', 1000, NULL, NULL, ?)",
            ("led_" + uuid.uuid4().hex, member_user["id"], pool, now()),
        )
        connection.commit()
        connection.close()
        credential_status, _ = owner.call("POST", "/api/credentials", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5-Pro", "plan": "prepaid",
            "license": "organization-authorized", "scope": "network", "api_key": "sk-company-reserve-key",
            "window_start": 0, "window_end": 0, "timezone_offset": 480, "daily_cap": 1000000,
        })
        self.assertEqual(credential_status, 201)
        overview_status, overview = owner.call("GET", "/api/admin/overview")
        company_pool = next(item for item in overview["pools"] if item["id"] == pool)
        self.assertEqual(overview_status, 200)
        self.assertEqual((overview["owner_email"], overview["role"]), ("owner@example.com", "platform_owner"))
        self.assertEqual((overview["counts"]["users"], overview["counts"]["active_credentials"]), (2, 1))
        self.assertEqual(
            (company_pool["company_redeemable_acu"], company_pool["promotional_issued_acu"], company_pool["promotional_outstanding_acu"]),
            (1100000, 1000, 1000),
        )
        forbidden_status, forbidden = member.call("GET", "/api/admin/overview")
        self.assertEqual((forbidden_status, forbidden["error"]["code"]), (403, "PLATFORM_OWNER_REQUIRED"))

    def test_hosted_encrypted_key_and_consumer_api(self):
        contributor, contributor_user = self.register("hosted@example.com")
        consumer, consumer_user = self.register("consumer@example.com")
        self.app.provider_configs = {
            "Xiaomi MiMo": {"base_url": "https://unused.test/v1", "protocol": "openai", "models": {"MiMo-V2.5-Pro": "mimo-v2.5-pro"}}
        }
        status, credential = contributor.call("POST", "/api/credentials", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5-Pro", "plan": "prepaid",
            "license": "personal-api", "scope": "network", "api_key": "sk-super-secret-provider-key",
            "window_start": 0, "window_end": 0, "timezone_offset": 480, "daily_cap": 1000000,
        })
        self.assertEqual(status, 201)
        connection = self.app.db.connect()
        stored = connection.execute("SELECT key_ciphertext FROM hosted_credentials WHERE id = ?", (credential["id"],)).fetchone()[0]
        connection.close()
        self.assertNotIn("super-secret", stored)
        self.assertEqual(self.app.cipher.decrypt(stored, credential["id"]), "sk-super-secret-provider-key")

        healthy_status, healthy = contributor.call("POST", "/api/credentials", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5-Pro", "plan": "prepaid",
            "license": "personal-api", "scope": "network", "api_key": "tp-valid-token-plan-key",
            "window_start": 0, "window_end": 0, "timezone_offset": 480, "daily_cap": 1000000,
        })
        self.assertEqual(healthy_status, 201)
        connection = self.app.db.connect()
        token_plan_url = connection.execute("SELECT base_url FROM hosted_credentials WHERE id = ?", (healthy["id"],)).fetchone()[0]
        connection.execute("UPDATE hosted_credentials SET created_at = ? WHERE id = ?", (now() - 10, credential["id"]))
        connection.commit()
        connection.close()
        self.assertEqual(token_plan_url, MIMO_TOKEN_PLAN_URL)

        key_status, access = consumer.call("POST", "/api/access-keys", {"name": "SDK"})
        self.assertEqual(key_status, 201)
        self.seed_pool(consumer_user["id"], credential["pool"], 200000)
        pools_status, pools = consumer.call("GET", "/api/pools")
        matching_pool = next(item for item in pools["pools"] if item["id"] == credential["pool"])
        self.assertEqual((pools_status, matching_pool["available_nodes"], matching_pool["balance"]), (200, 2, 200000))
        self.assertEqual((matching_pool["total_nodes"], matching_pool["daily_capacity"], matching_pool["used_tokens"], matching_pool["available_tokens"]), (2, 2000000, 0, 2000000))
        reserve_status, reserve = consumer.call("GET", "/api/reserve-health")
        reserve_pool = next(item for item in reserve["pools"] if item["id"] == credential["pool"])
        self.assertEqual(reserve_status, 200)
        self.assertEqual((reserve["reserve_basis"], reserve["liability_scope"], reserve["provider_reconciled"]), ("network_wide_universal_acu", "universal", False))
        self.assertEqual((reserve["transferable"], reserve["cash_redeemable"]), (False, False))
        self.assertEqual(reserve_pool["redeemable_acu"], 2200000)
        self.assertEqual((reserve["summary"]["redeemable_acu"], reserve["summary"]["outstanding_acu"], reserve["summary"]["coverage_bps"]), (2200000, 200000, 110000))
        self.assertEqual((reserve_pool["verified_earned_acu"], reserve_pool["promotional_issued_acu"], reserve_pool["pilot_issued_acu"]), (0, 0, 200000))
        provider_calls = {"count": 0}
        forwarded_payloads = []
        def provider_call(stored_credential, prompt, max_tokens, request_payload=None):
            if stored_credential["id"] == credential["id"]:
                raise ApiError(502, "PROVIDER_ERROR", "invalid key", provider_status=401)
            provider_calls["count"] += 1
            forwarded_payloads.append((prompt, max_tokens, request_payload))
            input_tokens = 20000 if prompt == "hello from Bun" else 20
            return ({
                "id": "provider-hosted-%d" % provider_calls["count"], "model": "mimo-v2.5-pro",
                "choices": [{"index": 0, "message": {"role": "assistant", "content": "hosted pong", "reasoning_content": "thinking"}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": input_tokens, "completion_tokens": 10, "total_tokens": input_tokens + 10},
            }, input_tokens, 10)
        self.app.call_provider = provider_call
        api_status, result = ApiClient(self.base_url).call("POST", "/v1/chat/completions", {
            "model": credential["pool"], "messages": [{"role": "user", "content": "ping"}], "max_tokens": 32,
        }, {"Authorization": "Bearer " + access["api_key"]})
        self.assertEqual((api_status, result["choices"][0]["message"]["content"]), (200, "hosted pong"))
        self.assertEqual(result["capacitymesh"]["pool"], credential["pool"])
        self.assertEqual(result["capacitymesh"]["model"], "MiMo-V2.5-Pro")
        connection = self.app.db.connect()
        hosted_rows = connection.execute("SELECT id, status, used_tokens, key_ciphertext FROM hosted_credentials ORDER BY created_at").fetchall()
        connection.close()
        self.assertEqual((hosted_rows[0]["status"], hosted_rows[0]["used_tokens"]), ("invalid", 0))
        self.assertEqual(self.app.cipher.decrypt(hosted_rows[0]["key_ciphertext"], hosted_rows[0]["id"]), "retired")
        self.assertEqual((hosted_rows[1]["status"], hosted_rows[1]["used_tokens"]), ("active", 30))
        listed_status, listed = contributor.call("GET", "/api/credentials")
        self.assertEqual(listed_status, 200)
        self.assertNotIn(credential["id"], [item["id"] for item in listed["credentials"]])
        listed_pools_status, listed_pools = consumer.call("GET", "/api/pools")
        self.assertEqual(listed_pools_status, 200)
        self.assertTrue(all(item["available_nodes"] == 1 for item in listed_pools["pools"] if item["id"] == credential["pool"]))
        _, contributor_ledger = contributor.call("GET", "/api/ledger")
        self.assertEqual(contributor_ledger["balances"][0]["balance"], 33)

        stream_request = Request(self.base_url + "/v1/chat/completions", data=json.dumps({
            "model": credential["pool"], "messages": [{"role": "user", "content": [{"type": "text", "text": "stream ping"}]}],
            "max_tokens": 32, "stream": True,
        }).encode("utf-8"), method="POST")
        stream_request.add_header("Content-Type", "application/json")
        stream_request.add_header("Authorization", "Bearer " + access["api_key"])
        with urlopen(stream_request, timeout=5) as stream_response:
            stream_body = stream_response.read().decode("utf-8")
            self.assertEqual(stream_response.headers.get_content_type(), "text/event-stream")
        self.assertIn('"object":"chat.completion.chunk"', stream_body)
        self.assertIn('"content":"hosted pong"', stream_body)
        stream_chunks = [json.loads(line[6:]) for line in stream_body.splitlines() if line.startswith("data: {")]
        deltas = [chunk["choices"][0]["delta"] for chunk in stream_chunks]
        self.assertTrue(any(delta.get("reasoning_content") == "thinking" for delta in deltas))
        self.assertFalse(any("reasoning_content" in delta and "content" in delta for delta in deltas))
        self.assertTrue(stream_body.endswith("data: [DONE]\n\n"))

        large_status, large_result = ApiClient(self.base_url).call("POST", "/v1/chat/completions", {
            "model": credential["pool"],
            "messages": [
                {"role": "system", "content": "You are a coding agent." + ("x" * 72000)},
                {"role": "user", "content": [{"type": "input_text", "text": "hello from Bun"}]},
            ],
            "tools": [{"type": "function", "function": {"name": "read_file", "parameters": {"type": "object"}}}],
            "max_tokens": 32000,
        }, {"Authorization": "Bearer " + access["api_key"]})
        self.assertEqual((large_status, large_result["choices"][0]["message"]["content"]), (200, "hosted pong"))
        self.assertEqual(forwarded_payloads[-1][0:2], ("hello from Bun", 8192))
        self.assertEqual(forwarded_payloads[-1][2]["messages"][0]["role"], "system")
        self.assertEqual(forwarded_payloads[-1][2]["tools"][0]["function"]["name"], "read_file")

        paused_status, paused = contributor.call("POST", "/api/credentials/" + healthy["id"] + "/status", {"paused": True})
        self.assertEqual((paused_status, paused["status"]), (200, "paused"))
        unavailable_status, unavailable = ApiClient(self.base_url).call("POST", "/v1/chat/completions", {
            "model": credential["pool"], "messages": [{"role": "user", "content": "paused"}]},
            {"Authorization": "Bearer " + access["api_key"]})
        self.assertEqual((unavailable_status, unavailable["error"]["code"]), (502, "INFERENCE_FAILED"))
        _, consumer_ledger = consumer.call("GET", "/api/ledger")
        self.assertEqual(consumer_ledger["balances"][0]["balance"], 177923)
        revoke_status, _ = consumer.call("POST", "/api/access-keys/" + access["id"] + "/revoke")
        rejected_status, rejected = ApiClient(self.base_url).call("POST", "/v1/chat/completions", {
            "model": credential["pool"], "messages": [{"role": "user", "content": "ping"}]},
            {"Authorization": "Bearer " + access["api_key"]})
        self.assertEqual(revoke_status, 200)
        self.assertEqual((rejected_status, rejected["error"]["code"]), (401, "INVALID_API_KEY"))
        keys_status, remaining_keys = consumer.call("GET", "/api/access-keys")
        self.assertEqual((keys_status, remaining_keys["keys"]), (200, []))

    def test_personal_plan_sandbox_and_authorized_public_routing(self):
        contributor, _ = self.register("authorized-plan@example.com")
        consumer, consumer_user = self.register("exclusive-consumer@example.com")
        self.app.provider_configs = {
            "Xiaomi MiMo": {"base_url": "https://unused.test/v1", "protocol": "openai", "models": {"MiMo-V2.5-Pro": "mimo-v2.5-pro"}}
        }
        base = {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5-Pro", "scope": "network",
            "api_key": "tp-authorized-plan-key", "window_start": 0, "window_end": 0,
            "timezone_offset": 480, "daily_cap": 1000000,
        }
        sandbox_status, sandbox = contributor.call("POST", "/api/credentials", dict(base, plan="personal-plan", license="sandbox-only", api_key=""))
        self.assertEqual((sandbox_status, sandbox["status"]), (201, "active"))
        connection = self.app.db.connect()
        sandbox_credential = connection.execute("SELECT * FROM hosted_credentials WHERE id = ?", (sandbox["id"],)).fetchone()
        connection.close()
        sandbox_result, sandbox_input, sandbox_output = self.app.call_provider(sandbox_credential, "sandbox ping", 32)
        self.assertTrue(sandbox_result["capacitymesh_sandbox"])
        self.assertGreater(sandbox_input + sandbox_output, 0)
        missing_status, missing = contributor.call("POST", "/api/credentials", dict(base, plan="authorized-plan", license="personal-authorized"))
        self.assertEqual((missing_status, missing["error"]["code"]), (403, "AUTHORIZATION_REQUIRED"))
        allowed_status, allowed = contributor.call("POST", "/api/credentials", dict(
            base, plan="authorized-plan", license="personal-authorized", authorization_reference="contract-2026-001"
        ))
        self.assertEqual((allowed_status, allowed["status"]), (201, "active"))
        second_status, second_channel = contributor.call("POST", "/api/credentials", dict(
            base, plan="authorized-plan", license="personal-authorized", api_key="tp-second-authorized-key",
            authorization_reference="contract-2026-002"
        ))
        self.assertEqual((second_status, second_channel["status"]), (201, "active"))
        connection = self.app.db.connect()
        stored = connection.execute("SELECT authorization_reference, sharing_mode FROM hosted_credentials WHERE id = ?", (allowed["id"],)).fetchone()
        connection.close()
        self.assertEqual((stored["authorization_reference"], stored["sharing_mode"]), ("contract-2026-001", "exclusive"))

        self.seed_pool(consumer_user["id"], allowed["pool"], 100000)
        first = self.app.create_inference(consumer_user, {"pool": allowed["pool"], "prompt": "first", "max_tokens": 32}, "exclusive-first")
        connection = self.app.db.connect()
        connection.execute("UPDATE inference_requests SET status = 'running', node_id = ? WHERE id = ?", (allowed["node_id"], first["id"]))
        connection.commit()
        connection.close()
        second = self.app.create_inference(consumer_user, {"pool": allowed["pool"], "prompt": "second", "max_tokens": 32}, "exclusive-second")
        credential, node = self.app.claim_hosted(second["id"])
        self.assertEqual(node["id"], second_channel["node_id"])
        third = self.app.create_inference(consumer_user, {"pool": allowed["pool"], "prompt": "third", "max_tokens": 32}, "exclusive-third")
        credential, node = self.app.claim_hosted(third["id"])
        self.assertEqual((credential, node), (None, None))


if __name__ == "__main__":
    unittest.main(verbosity=2)
