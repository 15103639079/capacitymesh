#!/usr/bin/env python3
import json
import hashlib
import hmac
import os
import tempfile
import threading
import unittest
import uuid
from unittest.mock import patch
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener, urlopen

from app import ApiError, CATALOG_VERSION, CapacityMeshApp, Handler, ThreadingServer, MIMO_TOKEN_PLAN_URL, RATE_VERSION, local_clock, now, schedule_allows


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
    def test_anthropic_forwards_conversation_history(self):
        credential_id = "cred_history"
        credential = {"id": credential_id, "provider": "Anthropic", "protocol": "anthropic",
                      "api_model": "claude-test", "base_url": "https://unused.test/v1",
                      "key_ciphertext": self.app.cipher.encrypt("sk-test-history", credential_id)}
        captured = {}
        class Response:
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def read(self): return json.dumps({"id": "msg_1", "usage": {"input_tokens": 10, "output_tokens": 5}}).encode()
        def fake_open(request, timeout):
            captured.update(json.loads(request.data))
            return Response()
        with patch("app.urlopen", fake_open):
            self.app.call_provider(credential, "follow up", 32, {"messages": [
                {"role": "system", "content": "be concise"}, {"role": "user", "content": "first"},
                {"role": "assistant", "content": "answer"}, {"role": "user", "content": "follow up"}]})
        self.assertEqual(captured["system"], "be concise")
        self.assertEqual(len(captured["messages"]), 3)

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

    def register(self, email, phone=None):
        client = ApiClient(self.base_url)
        body = {"email": email, "password": "correct-horse-123"}
        if phone:
            body["phone"] = phone
        status, payload = client.call("POST", "/api/auth/register", body)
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

        for path in ("/api/nodes/enroll", "/api/nodes/poll", "/api/nodes/complete", "/api/nodes/fail"):
            status, result = contributor.call("POST", path, {
                "provider": "Xiaomi MiMo", "model": "MiMo-V2.5", "plan": "prepaid",
                "license": "personal-api", "scope": "network", "provider_receipt_id": "forged",
                "input_tokens": 999999, "output_tokens": 999999, "response": "fake",
            })
            self.assertEqual((status, result["error"]["code"]), (403, "EXTERNAL_NODE_DISABLED"))
        connection = self.app.db.connect()
        self.assertEqual(connection.execute("SELECT COUNT(*) FROM receipts").fetchone()[0], 0)
        connection.close()

    def test_auth_and_balance_guards(self):
        rates_status, rates = ApiClient(self.base_url).call("GET", "/api/rates")
        by_model = {item["model"]: item for item in rates["rates"]}
        self.assertEqual((rates_status, rates["version"], rates["non_monetary"], len(rates["rates"])), (200, RATE_VERSION, True, 90))
        self.assertEqual(rates["balance_scope"], "universal")
        self.assertEqual(rates["hosted_models"]["Alibaba Cloud"][0], {"name": "Qwen3.8 Max", "api_model": "qwen3.8-max", "modality": "text", "unit": "token"})
        self.assertEqual(len(rates["hosted_models"]["Google"]), 10)
        self.assertIn({"name": "Claude Sonnet 5", "api_model": "claude-sonnet-5", "modality": "text", "unit": "token"}, rates["hosted_models"]["Anthropic"])
        self.assertEqual((rates["catalog_version"], len(rates["catalog"]), len(rates["plans"]), rates["catalog_methodology"]["settlement_unchanged"]), (CATALOG_VERSION, 88, 7, True))
        catalog = {item["api_model"]: item for item in rates["catalog"]}
        self.assertEqual(catalog["gpt-5.6-sol"]["reference_acu_per_thousand"], 8000)
        self.assertEqual(catalog["deepseek-v4-pro"]["reference_acu_per_thousand"], 1980)
        self.assertEqual(catalog["command-a-plus-05-2026"]["reference_acu_per_thousand"], None)
        self.assertEqual(catalog["grok-4.6"]["reference_acu_per_thousand"], 3000)
        self.assertEqual(catalog["gemini-3.8-flash"]["reference_acu_per_thousand"], 1500)
        self.assertIn("DeepSeek", rates["hosted_models"])
        self.assertIn("Moonshot AI", rates["hosted_models"])
        self.assertIn("Groq", rates["hosted_models"])
        self.assertIn({"name": "Kimi K2.7 Code", "api_model": "kimi-k2.7-code", "modality": "text", "unit": "token"}, rates["hosted_models"]["Moonshot AI"])
        media = {item["model"]: item for item in rates["media_rates"]}
        self.assertEqual((media["GPT Image 1"]["unit"], media["GPT Image 1"]["acu_per_unit"], media["GPT Image 1"]["reference_acu_per_unit"]), ("image", 1600, 1848))
        self.assertEqual((media["Sora 2"]["unit"], media["Sora 2"]["acu_per_unit"], media["Sora 2"]["reference_acu_per_unit"]), ("second", 900, 1094))
        self.assertEqual((media["Veo 3"]["unit"], media["Veo 3"]["acu_per_unit"], media["Veo 3"]["reference_acu_per_unit"]), ("second", 700, 850))
        self.assertEqual(rates["plans"][0]["eligibility"], "restricted")
        self.assertEqual((by_model["Mistral Large"]["acu_per_basis"], by_model["Mistral Large"]["reference_acu_per_basis"], by_model["Command R+"]["acu_per_basis"]), (900, 1030, 700))
        self.assertEqual((by_model["Qwen3.8 Flash"]["acu_per_basis"], by_model["Qwen3.8 Flash"]["reference_acu_per_basis"], by_model["Qwen3.8 Max"]["acu_per_basis"]), (350, 402, 1200))
        self.assertEqual((by_model["Claude Opus 5"]["acu_per_basis"], by_model["Claude Opus 5"]["reference_acu_per_basis"], by_model["Claude Opus 5"]["rate_source"]), (1800, 2187, "capability"))
        client, user = self.register("guard@example.com")
        bad_status, bad = client.call("POST", "/api/inference", {"pool": "x/y/prepaid", "prompt": "x"})
        self.assertEqual((bad_status, bad["error"]["code"]), (400, "IDEMPOTENCY_KEY_REQUIRED"))
        poor_status, poor = client.call("POST", "/api/inference", {"pool": "x/y/prepaid", "prompt": "x"}, {"Idempotency-Key": "poor"})
        self.assertEqual((poor_status, poor["error"]["code"]), (402, "INSUFFICIENT_ACU"))
        self.seed_pool(user["id"], "provider-a/model-a/prepaid", 10000)
        flash_status, flash = client.call("POST", "/api/inference", {
            "pool": "alibaba-cloud/qwen3.8-flash/personal-plan", "prompt": "verify converted ACU", "max_tokens": 32,
        }, {"Idempotency-Key": "qwen38-rate"})
        self.assertEqual(flash_status, 202)
        connection = self.app.db.connect()
        flash_rate = connection.execute(
            "SELECT rate_per_mille, rate_version FROM inference_requests WHERE id = ?", (flash["id"],)
        ).fetchone()
        connection.close()
        self.assertEqual((flash_rate["rate_per_mille"], flash_rate["rate_version"]), (350, RATE_VERSION))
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

    def test_same_model_automatically_routes_to_another_pool(self):
        contributor, _ = self.register("route-node@example.com")
        requester, requester_user = self.register("route-user@example.com")
        self.app.provider_configs = {
            "Xiaomi MiMo": {"base_url": "https://unused.test/v1", "protocol": "openai", "models": {"MiMo-V2.5-Pro": "mimo-v2.5-pro"}}
        }
        first_status, first = contributor.call("POST", "/api/credentials", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5-Pro", "plan": "pool-a",
            "license": "personal-api", "scope": "network", "api_key": "tp-provider-key-a",
            "window_start": 0, "window_end": 0, "timezone_offset": 480, "daily_cap": 1000000,
        })
        second_status, second = contributor.call("POST", "/api/credentials", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5-Pro", "plan": "pool-b",
            "license": "personal-api", "scope": "network", "api_key": "tp-provider-key-b",
            "window_start": 0, "window_end": 0, "timezone_offset": 480, "daily_cap": 1000000,
        })
        self.assertEqual((first_status, second_status), (201, 201))
        self.seed_pool(requester_user["id"], first["pool"], 10000)
        connection = self.app.db.connect()
        connection.execute("UPDATE hosted_credentials SET status = 'paused' WHERE id = ?", (first["id"],))
        user = connection.execute("SELECT * FROM users WHERE id = ?", (requester_user["id"],)).fetchone()
        connection.commit()
        connection.close()
        created = self.app.create_inference(user, {
            "pool": first["pool"], "prompt": "route me", "max_tokens": 32,
        }, "same-model-fallback")
        credential, node = self.app.claim_hosted(created["id"])
        self.assertIsNone(credential)
        self.assertIsNone(node)
        connection = self.app.db.connect()
        routed = connection.execute("SELECT pool, status FROM inference_requests WHERE id = ?", (created["id"],)).fetchone()
        connection.close()
        self.assertEqual((routed["pool"], routed["status"]), (first["pool"], "queued"))

    def test_free_tier_earns_only_verified_discounted_acu(self):
        contributor, contributor_user = self.register("free-node@example.com")
        requester, requester_user = self.register("free-requester@example.com")
        self.app.provider_configs = {"Xiaomi MiMo": {"base_url": "https://unused.test/v1", "protocol": "openai", "models": {"MiMo-V2.5": "mimo-v2.5"}}}
        denied_status, denied = contributor.call("POST", "/api/credentials", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5", "plan": "free-tier",
            "license": "personal-api", "scope": "network", "api_key": "sk-free-test-key",
            "window_start": 0, "window_end": 0, "timezone_offset": 0, "daily_cap": 5000000,
        })
        self.assertEqual((denied_status, denied["error"]["code"]), (403, "PRO_REQUIRED"))
        connection = self.app.db.connect()
        connection.execute(
            "UPDATE users SET membership_plan = 'pro', membership_status = 'active', membership_period_end = ? WHERE id = ?",
            (now() + 86400, contributor_user["id"]),
        )
        connection.commit()
        connection.close()
        status, credential = contributor.call("POST", "/api/credentials", {
            "provider": "Xiaomi MiMo", "model": "MiMo-V2.5", "plan": "free-tier",
            "license": "personal-api", "scope": "network", "api_key": "sk-free-test-key",
            "window_start": 0, "window_end": 0, "timezone_offset": 0, "daily_cap": 5000000,
        })
        self.assertEqual(status, 201)
        connection = self.app.db.connect()
        stored_cap = connection.execute("SELECT daily_cap FROM hosted_credentials WHERE id = ?", (credential["id"],)).fetchone()[0]
        connection.close()
        self.assertEqual(stored_cap, 1000000)
        self.seed_pool(requester_user["id"], credential["pool"], 10000)
        created = self.app.create_inference(requester_user, {"pool": credential["pool"], "prompt": "hello", "max_tokens": 32}, "free-usage")
        _, node = self.app.claim_hosted(created["id"])
        settled = self.app.complete_node(node, {"request_id": created["id"], "provider_receipt_id": "free-receipt-1", "input_tokens": 100, "output_tokens": 50, "response": {"id": "free-receipt-1"}})
        self.assertEqual(settled["credits"], 105)
        connection = self.app.db.connect()
        debit = connection.execute("SELECT credits FROM ledger_entries WHERE request_id = ? AND kind = 'debit'", (created["id"],)).fetchone()[0]
        credit = connection.execute("SELECT credits FROM ledger_entries WHERE request_id = ? AND kind = 'credit'", (created["id"],)).fetchone()[0]
        connection.close()
        self.assertEqual((debit, credit), (-105, 105))

    def test_pro_membership_webhook_is_signed_idempotent_and_exposed(self):
        client, user = self.register("pro-member@example.com")
        before_status, before = client.call("GET", "/api/membership")
        self.assertEqual((before_status, before["active"], before["offer_price_cents"], before["list_price_cents"]), (200, False, 800, 2000))
        connection = self.app.db.connect()
        connection.execute(
            "INSERT INTO membership_checkout_sessions VALUES (?, ?, ?, 'pending', ?, NULL)",
            ("cs_pro_001", user["id"], "price_pro", now()),
        )
        connection.commit()
        connection.close()
        event = {
            "id": "evt_pro_001",
            "type": "checkout.session.completed",
            "data": {"object": {
                "id": "cs_pro_001", "customer": "cus_001", "subscription": "sub_001",
                "client_reference_id": user["id"], "payment_status": "paid", "currency": "usd", "amount_total": 800,
            }},
        }
        raw = json.dumps(event).encode()
        timestamp = now()
        signature = hmac.new(b"whsec_test", (str(timestamp) + ".").encode() + raw, hashlib.sha256).hexdigest()
        with patch("app.STRIPE_WEBHOOK_SECRET", "whsec_test"), patch("app.STRIPE_PRO_PRICE_ID", "price_pro"):
            status, result = client.call("POST", "/api/webhooks/stripe", event, {"Stripe-Signature": "t=%d,v1=%s" % (timestamp, signature)})
            duplicate_status, duplicate = client.call("POST", "/api/webhooks/stripe", event, {"Stripe-Signature": "t=%d,v1=%s" % (timestamp, signature)})
            bad_status, bad = client.call("POST", "/api/webhooks/stripe", event, {"Stripe-Signature": "t=%d,v1=bad" % timestamp})
        self.assertEqual((status, result["received"], duplicate_status, duplicate["duplicate"]), (200, True, 200, True))
        me_status, me = client.call("GET", "/api/auth/me")
        self.assertEqual((me_status, me["user"]["membership"]["plan"], me["user"]["membership"]["strict_model_routing"]), (200, "pro", True))
        self.assertEqual((bad_status, bad["error"]["code"]), (400, "INVALID_WEBHOOK_SIGNATURE"))

    def test_pro_webhook_cannot_activate_an_unissued_checkout_session(self):
        client, user = self.register("forged-pro@example.com")
        event = {
            "id": "evt_forged_checkout",
            "type": "checkout.session.completed",
            "data": {"object": {
                "id": "cs_not_issued_by_capacitymesh", "customer": "cus_fake", "subscription": "sub_fake",
                "client_reference_id": user["id"], "payment_status": "paid", "currency": "usd", "amount_total": 800,
            }},
        }
        raw = json.dumps(event).encode()
        timestamp = now()
        signature = hmac.new(b"whsec_test", (str(timestamp) + ".").encode() + raw, hashlib.sha256).hexdigest()
        with patch("app.STRIPE_WEBHOOK_SECRET", "whsec_test"), patch("app.STRIPE_PRO_PRICE_ID", "price_pro"):
            status, result = client.call("POST", "/api/webhooks/stripe", event, {"Stripe-Signature": "t=%d,v1=%s" % (timestamp, signature)})
        me_status, me = client.call("GET", "/api/auth/me")
        self.assertEqual((status, result["received"], me_status, me["user"]["membership"]["plan"]), (200, True, 200, "free"))

    def test_pro_checkout_uses_configured_monthly_price(self):
        client, user = self.register("pro-checkout@example.com")
        captured = {}
        class Response:
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def read(self): return json.dumps({"id": "cs_test_001", "url": "https://checkout.stripe.com/c/pay_test"}).encode()
        def fake_open(request, timeout):
            captured["url"] = request.full_url
            captured["body"] = request.data.decode()
            captured["authorization"] = request.get_header("Authorization")
            return Response()
        with patch("app.STRIPE_SECRET_KEY", "sk_test_001"), patch("app.STRIPE_PRO_PRICE_ID", "price_8usd_monthly"), patch("app.PUBLIC_URL", "https://capacity.example"), patch("app.urlopen", fake_open):
            status, checkout = client.call("POST", "/api/membership/checkout", {})
        self.assertEqual((status, checkout["checkout_session_id"]), (201, "cs_test_001"))
        self.assertEqual(captured["url"], "https://api.stripe.com/v1/checkout/sessions")
        self.assertIn("line_items%5B0%5D%5Bprice%5D=price_8usd_monthly", captured["body"])
        self.assertIn("client_reference_id=" + user["id"], captured["body"])
        self.assertEqual(captured["authorization"], "Bearer sk_test_001")

    def test_acu_earned_from_one_model_redeems_another_model_by_rate(self):
        contributor, contributor_user = self.register("cross-model-node@example.com")
        requester, requester_user = self.register("cross-model-user@example.com")
        self.app.provider_configs = {
            "Alibaba Cloud": {"base_url": "https://unused.test/v1", "protocol": "openai", "models": {"Qwen3.8 Flash": "qwen3.8-flash"}},
            "Xiaomi MiMo": {"base_url": "https://unused.test/v1", "protocol": "openai", "models": {"MiMo-V2.5-Pro": "mimo-v2.5-pro"}},
        }
        qwen_status, qwen = contributor.call("POST", "/api/credentials", {
            "provider": "Alibaba Cloud", "model": "Qwen3.8 Flash", "plan": "prepaid",
            "license": "personal-api", "scope": "network", "api_key": "sk-qwen-provider-key",
            "window_start": 0, "window_end": 0, "timezone_offset": 480, "daily_cap": 1000000,
        })
        self.assertEqual(qwen_status, 201)
        self.seed_pool(requester_user["id"], "xiaomi-mimo/mimo-v2.5-pro/prepaid", 10000)

        created = self.app.create_inference(requester_user, {
            "pool": qwen["pool"], "prompt": "spend ACU earned from another model", "max_tokens": 32,
        }, "cross-model-redemption")
        self.assertEqual(created["status"], "queued")
        credential, node = self.app.claim_hosted(created["id"])
        self.assertEqual((credential["id"], node["pool"]), (qwen["id"], qwen["pool"]))

        settled = self.app.complete_node(node, {
            "request_id": created["id"], "provider_receipt_id": "qwen-cross-model-001",
            "input_tokens": 1000, "output_tokens": 1000,
            "response": {"id": "qwen-cross-model-001", "choices": [{"message": {"content": "ok"}}]},
        })
        self.assertEqual((settled["status"], settled["credits"]), ("settled", 700))

        requester_ledger = requester.call("GET", "/api/ledger")[1]
        contributor_ledger = contributor.call("GET", "/api/ledger")[1]
        self.assertEqual(requester_ledger["balance_scope"], "universal")
        self.assertEqual(requester_ledger["balance"], 9300)
        self.assertEqual(contributor_ledger["balance"], 700)
        self.assertEqual(contributor_ledger["entries"][0]["pool"], qwen["pool"])

    def test_users_can_transfer_acu_by_uid_phone_or_email_with_hash_chain(self):
        alice, alice_user = self.register("alice-transfer@example.com", "+8613811112222")
        bob, bob_user = self.register("bob-transfer@example.com", "+8613911112222")
        carol, carol_user = self.register("carol-transfer@example.com")
        self.assertTrue(alice_user["uid"].startswith("CM"))
        self.assertEqual(bob_user["phone"], "+8613911112222")
        self.seed_pool(alice_user["id"], "provider-a/model-a/prepaid", 1000)

        first_status, first = alice.call("POST", "/api/transfers", {
            "recipient": bob_user["uid"],
            "amount": 125,
            "memo": "按 UID 转账",
        }, {"Idempotency-Key": "game-room-abc-hand-1"})
        duplicate_status, duplicate = alice.call("POST", "/api/transfers", {
            "recipient": carol_user["uid"],
            "amount": 999,
            "memo": "相同幂等键不得重复扣款",
        }, {"Idempotency-Key": "game-room-abc-hand-1"})
        second_status, second = alice.call("POST", "/api/transfers", {
            "recipient": "+8613911112222",
            "amount": 75,
            "memo": "按手机号转账",
        })
        third_status, third = alice.call("POST", "/api/transfers", {
            "recipient": "carol-transfer@example.com",
            "amount": 50,
        })
        self.assertEqual((first_status, duplicate_status, second_status, third_status), (201, 201, 201, 201))
        self.assertEqual((duplicate["id"], duplicate["tx_hash"]), (first["id"], first["tx_hash"]))
        self.assertEqual(first["network"], "capacitymesh_internal_hash_chain")
        self.assertEqual(second["previous_hash"], first["tx_hash"])
        self.assertEqual(third["previous_hash"], second["tx_hash"])
        self.assertEqual(third["sender_balance"], 750)

        _, alice_ledger = alice.call("GET", "/api/ledger")
        _, bob_ledger = bob.call("GET", "/api/ledger")
        _, carol_ledger = carol.call("GET", "/api/ledger")
        self.assertEqual(alice_ledger["balance"], 750)
        self.assertEqual(alice_ledger["summary"]["transferred_out"], 250)
        self.assertEqual(bob_ledger["balance"], 200)
        self.assertEqual(bob_ledger["summary"]["transferred_in"], 200)
        self.assertEqual(carol_ledger["balance"], 50)
        self.assertEqual(carol_ledger["entries"][0]["transfer_sender_uid"], alice_user["uid"])

        chain_status, bob_chain = bob.call("GET", "/api/transfers/chain")
        self.assertEqual(chain_status, 200)
        self.assertTrue(bob_chain["chain_valid"])
        self.assertEqual(bob_chain["network"], "capacitymesh_internal_hash_chain")
        self.assertEqual([item["direction"] for item in bob_chain["transfers"]], ["in", "in"])
        self.assertEqual(bob_chain["transfers"][1]["previous_hash"], first["tx_hash"])

        self_status, self_transfer = alice.call("POST", "/api/transfers", {"recipient": alice_user["uid"], "amount": 1})
        poor_status, poor = alice.call("POST", "/api/transfers", {"recipient": bob_user["uid"], "amount": 999999})
        missing_status, missing = alice.call("POST", "/api/transfers", {"recipient": "CM_DOES_NOT_EXIST", "amount": 1})
        self.assertEqual((self_status, self_transfer["error"]["code"]), (400, "SELF_TRANSFER"))
        self.assertEqual((poor_status, poor["error"]["code"]), (409, "INSUFFICIENT_BALANCE"))
        self.assertEqual((missing_status, missing["error"]["code"]), (404, "RECIPIENT_NOT_FOUND"))

    def test_user_can_update_profile_name_and_avatar(self):
        client, user = self.register("profile@example.com")
        status, updated = client.call("POST", "/api/profile", {
            "display_name": "链上小明",
            "avatar_color": "#336f9f",
            "avatar_data": "data:image/png;base64,aGVsbG8=",
        })
        self.assertEqual(status, 200)
        self.assertEqual(updated["user"]["display_name"], "链上小明")
        self.assertEqual(updated["user"]["avatar_color"], "#336f9f")
        self.assertTrue(updated["user"]["avatar_data"].startswith("data:image/png;base64,"))

        _, me = client.call("GET", "/api/auth/me")
        self.assertEqual(me["user"]["display_name"], "链上小明")

        bad_status, bad = client.call("POST", "/api/profile", {"avatar_color": "blue"})
        self.assertEqual((bad_status, bad["error"]["code"]), (400, "INVALID_AVATAR_COLOR"))

    def test_signup_grant_is_backfilled_once_per_user(self):
        grant_db = os.path.join(self.temp.name, "grant.db")
        pool = "xiaomi-mimo/mimo-v2.5-pro/prepaid"
        grant_app = CapacityMeshApp(grant_db, master_key=b"g" * 32, signup_grant_pool=pool, signup_grant_credits=70000000)
        registered = grant_app.register({"email": "gift@example.com", "password": "correct-horse-123"})
        user = registered["user"]
        first = grant_app.ledger(user)
        self.assertEqual(first["balances"], [{"pool": "acu/universal", "balance": 70000000}])
        self.assertEqual(first["summary"], {"balance": 70000000, "earned": 70000000, "verified_earned": 0, "promotional": 70000000, "spent": 0, "transferred_out": 0, "transferred_in": 0, "reserved": 0})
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
            (company_pool["company_redeemable_acu"], company_pool["configured_estimate_acu"], company_pool["promotional_issued_acu"], company_pool["promotional_outstanding_acu"]),
            (None, 1100000, 1000, 1000),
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
        self.assertEqual((reserve_pool["redeemable_acu"], reserve_pool["configured_estimate_acu"]), (None, 2200000))
        self.assertEqual((reserve["summary"]["redeemable_acu"], reserve["summary"]["configured_estimate_acu"], reserve["summary"]["outstanding_acu"], reserve["summary"]["coverage_bps"]), (None, 2200000, 200000, None))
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

        stream_status, stream_error = ApiClient(self.base_url).call("POST", "/v1/chat/completions", {
            "model": credential["pool"], "messages": [{"role": "user", "content": "stream ping"}],
            "max_tokens": 32, "stream": True,
        }, {"Authorization": "Bearer " + access["api_key"]})
        self.assertEqual((stream_status, stream_error["error"]["code"]), (422, "STREAMING_NOT_SUPPORTED"))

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
        self.assertEqual(consumer_ledger["balances"][0]["balance"], 177956)
        revoke_status, _ = consumer.call("POST", "/api/access-keys/" + access["id"] + "/revoke")
        rejected_status, rejected = ApiClient(self.base_url).call("POST", "/v1/chat/completions", {
            "model": credential["pool"], "messages": [{"role": "user", "content": "ping"}]},
            {"Authorization": "Bearer " + access["api_key"]})
        self.assertEqual(revoke_status, 200)
        self.assertEqual((rejected_status, rejected["error"]["code"]), (401, "INVALID_API_KEY"))
        keys_status, remaining_keys = consumer.call("GET", "/api/access-keys")
        self.assertEqual((keys_status, remaining_keys["keys"]), (200, []))

    def test_authorized_public_routing_uses_real_credentials(self):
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
        personal_status, personal = contributor.call("POST", "/api/credentials", dict(base, plan="personal-plan", license="personal-api"))
        self.assertEqual((personal_status, personal["status"]), (201, "active"))
        missing_key_status, missing_key = contributor.call("POST", "/api/credentials", dict(base, plan="personal-plan", license="personal-api", api_key=""))
        self.assertEqual((missing_key_status, missing_key["error"]["code"]), (400, "INVALID_PROVIDER_KEY"))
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

    def test_sensitive_inference_content_is_pruned_without_deleting_audit_records(self):
        _, user = self.register("retention@example.com")
        pool = "alibaba-cloud/qwen3.8-flash/prepaid"
        self.seed_pool(user["id"], pool, 10000)
        created = self.app.create_inference(user, {
            "pool": pool, "prompt": "private prompt", "max_tokens": 32,
            "request_payload": {"messages": [{"role": "user", "content": "private context"}]},
        }, "retention-request")
        connection = self.app.db.connect()
        connection.execute(
            """UPDATE inference_requests SET status = 'succeeded', response_json = ?, error = ?, completed_at = ?
               WHERE id = ?""",
            (json.dumps({"private": "response"}), "private upstream detail", now() - 31 * 86400, created["id"]),
        )
        connection.commit()
        connection.close()

        self.app.inference_retention_days = 30
        self.assertEqual(self.app.cleanup_sensitive_inference_data(), 1)
        connection = self.app.db.connect()
        row = connection.execute(
            "SELECT prompt, request_json, response_json, error, status FROM inference_requests WHERE id = ?",
            (created["id"],),
        ).fetchone()
        connection.close()
        self.assertEqual(
            (row["prompt"], row["request_json"], row["response_json"], row["error"], row["status"]),
            ("[已按保留策略清理]", None, None, "[已按保留策略清理]", "succeeded"),
        )
        self.assertEqual(self.app.cleanup_sensitive_inference_data(), 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
