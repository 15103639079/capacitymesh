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
POLL_SECONDS = int(os.environ.get("CAPACITYMESH_POLL_SECONDS", "2"))


def request_json(url, payload, headers=None, timeout=90):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = Request(url, data=data, headers=dict({"Content-Type": "application/json"}, **(headers or {})))
    with urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def poll():
    return request_json(SERVER + "/api/nodes/poll", {}, {"Authorization": "Node " + NODE_TOKEN}, 30).get("task")


def run_task(task):
    payload = {"model": task["model"], "messages": [{"role": "user", "content": task["prompt"]}], "max_tokens": task["max_tokens"]}
    result = request_json(
        PROVIDER_BASE_URL + "/chat/completions",
        payload,
        {"Authorization": "Bearer " + PROVIDER_API_KEY},
        180,
    )
    usage = result.get("usage") or {}
    receipt_id = result.get("id") or ("provider_" + uuid.uuid4().hex)
    return request_json(
        SERVER + "/api/nodes/complete",
        {
            "request_id": task["id"],
            "provider_receipt_id": receipt_id,
            "input_tokens": int(usage.get("prompt_tokens", usage.get("input_tokens", 0))),
            "output_tokens": int(usage.get("completion_tokens", usage.get("output_tokens", 0))),
            "response": result,
        },
        {"Authorization": "Node " + NODE_TOKEN},
        30,
    )


def main():
    if not NODE_TOKEN or not PROVIDER_BASE_URL or not PROVIDER_API_KEY:
        sys.stderr.write("Missing CAPACITYMESH_NODE_TOKEN, PROVIDER_BASE_URL, or PROVIDER_API_KEY\n")
        return 2
    once = "--once" in sys.argv
    while True:
        try:
            task = poll()
            if task:
                print(json.dumps(run_task(task), ensure_ascii=False))
            if once:
                return 0
        except HTTPError as error:
            sys.stderr.write("HTTP %s: %s\n" % (error.code, error.read().decode("utf-8", "replace")))
            if once:
                return 1
        except Exception as error:
            sys.stderr.write("Agent error: %s\n" % error)
            if once:
                return 1
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    sys.exit(main())
