#!/usr/bin/env python3
import json
import os
import sys
import time
import uuid
from urllib.error import HTTPError
from urllib.request import Request, urlopen


SERVER = os.environ.get("CAPACITYMESH_SERVER", "http://127.0.0.1:8787").rstrip("/")
NODE_TOKEN = os.environ.get("CAPACITYMESH_NODE_TOKEN", "")
PROVIDER_BASE_URL = os.environ.get("PROVIDER_BASE_URL", "").rstrip("/")
PROVIDER_API_KEY = os.environ.get("PROVIDER_API_KEY", "")
PROVIDER_PROTOCOL = os.environ.get("PROVIDER_PROTOCOL", "openai").lower()
PROVIDER_MODEL = os.environ.get("PROVIDER_MODEL", "")
POLL_SECONDS = int(os.environ.get("CAPACITYMESH_POLL_SECONDS", "2"))


def request_json(url, payload, headers=None, timeout=90):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = Request(url, data=data, headers=dict({"Content-Type": "application/json"}, **(headers or {})))
    with urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def poll():
    return request_json(SERVER + "/api/nodes/poll", {}, {"Authorization": "Node " + NODE_TOKEN}, 30).get("task")


def run_task(task):
    model = PROVIDER_MODEL or task["model"]
    if PROVIDER_PROTOCOL == "anthropic":
        payload = {"model": model, "messages": [{"role": "user", "content": task["prompt"]}], "max_tokens": task["max_tokens"]}
        result = request_json(
            PROVIDER_BASE_URL + "/messages",
            payload,
            {"x-api-key": PROVIDER_API_KEY, "anthropic-version": "2023-06-01"},
            180,
        )
    else:
        payload = {"model": model, "messages": [{"role": "user", "content": task["prompt"]}], "max_tokens": task["max_tokens"]}
        result = request_json(
            PROVIDER_BASE_URL + "/chat/completions",
            payload,
            {"Authorization": "Bearer " + PROVIDER_API_KEY},
            180,
        )
    usage = result.get("usage") or {}
    input_tokens = int(usage.get("prompt_tokens", usage.get("input_tokens", 0)))
    output_tokens = int(usage.get("completion_tokens", usage.get("output_tokens", 0)))
    if input_tokens + output_tokens <= 0:
        raise ValueError("供应商回应未包含 token 用量，已拒绝结算")
    receipt_id = result.get("id") or ("provider_" + uuid.uuid4().hex)
    return request_json(
        SERVER + "/api/nodes/complete",
        {
            "request_id": task["id"],
            "provider_receipt_id": receipt_id,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "response": result,
        },
        {"Authorization": "Node " + NODE_TOKEN},
        30,
    )


def fail_task(task, error):
    return request_json(
        SERVER + "/api/nodes/fail",
        {"request_id": task["id"], "error": str(error)[:500]},
        {"Authorization": "Node " + NODE_TOKEN},
        30,
    )


def main():
    if not NODE_TOKEN or not PROVIDER_BASE_URL or not PROVIDER_API_KEY:
        sys.stderr.write("缺少 CAPACITYMESH_NODE_TOKEN、PROVIDER_BASE_URL 或 PROVIDER_API_KEY\n")
        return 2
    once = "--once" in sys.argv
    while True:
        try:
            task = poll()
            if task:
                try:
                    print(json.dumps(run_task(task), ensure_ascii=False))
                except Exception as error:
                    fail_task(task, error)
                    raise
            if once:
                return 0
        except HTTPError as error:
            sys.stderr.write("HTTP %s: %s\n" % (error.code, error.read().decode("utf-8", "replace")))
            if once:
                return 1
        except Exception as error:
            sys.stderr.write("节点错误：%s\n" % error)
            if once:
                return 1
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    sys.exit(main())
