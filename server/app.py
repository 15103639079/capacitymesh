#!/usr/bin/env python3
import hashlib
import hmac
import base64
import json
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
import uuid
from datetime import datetime, timezone
from http import cookies
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from urllib.parse import parse_qs, urlencode, urlparse
from dateutil import tz

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


DB_PATH = os.environ.get("CAPACITYMESH_DB", os.path.join(os.path.dirname(__file__), "capacitymesh.db"))
HOST = os.environ.get("CAPACITYMESH_HOST", "127.0.0.1")
PORT = int(os.environ.get("CAPACITYMESH_PORT", "8787"))
SESSION_TTL = 30 * 24 * 60 * 60
PBKDF2_ROUNDS = 120000
MASTER_KEY_FILE = os.environ.get("CAPACITYMESH_MASTER_KEY_FILE", "")
PLATFORM_OWNER_EMAIL = os.environ.get("CAPACITYMESH_OWNER_EMAIL", "").strip().lower()
SIGNUP_GRANT_POOL = os.environ.get("CAPACITYMESH_SIGNUP_GRANT_POOL", "xiaomi-mimo/mimo-v2.5-pro/prepaid")
SIGNUP_GRANT_CREDITS = int(os.environ.get("CAPACITYMESH_SIGNUP_GRANT_CREDITS", "0"))
MAX_COMPLETION_TOKENS = 8192
HOSTED_RUNNING_TIMEOUT = int(os.environ.get("CAPACITYMESH_HOSTED_RUNNING_TIMEOUT", "600"))
HOSTED_ASSIGNMENT_WAIT = int(os.environ.get("CAPACITYMESH_HOSTED_ASSIGNMENT_WAIT", "45"))
INFERENCE_RETENTION_DAYS = int(os.environ.get("CAPACITYMESH_INFERENCE_RETENTION_DAYS", "30"))
RETENTION_CLEANUP_INTERVAL = 60 * 60
RATE_VERSION = "2026-09-20-settlement-aligned"
FREE_TIER_EARN_NUMERATOR = 1
FREE_TIER_EARN_DENOMINATOR = 5
FREE_TIER_DAILY_CALL_LIMIT = 20
PRO_LIST_PRICE_USD_CENTS = 2000
PRO_OFFER_PRICE_USD_CENTS = 800
STRIPE_SECRET_KEY = os.environ.get("CAPACITYMESH_STRIPE_SECRET_KEY", "").strip()
STRIPE_WEBHOOK_SECRET = os.environ.get("CAPACITYMESH_STRIPE_WEBHOOK_SECRET", "").strip()
STRIPE_PRO_PRICE_ID = os.environ.get("CAPACITYMESH_STRIPE_PRO_PRICE_ID", "").strip()
PUBLIC_URL = os.environ.get("CAPACITYMESH_PUBLIC_URL", "").strip().rstrip("/")
CATALOG_VERSION = "2026-09-20"
UNIVERSAL_ACU_ACCOUNT = "acu/universal"
PUBLIC_UID_PREFIX = "CM"
CATALOG_FX_TO_USD = {"USD": 1.0, "CNY": 0.14}
MODEL_WEIGHT_PER_MILLE = {
    "Qwen3.8 Flash": 350,
    "Qwen3.8 Max": 1200,
    "Qwen3.7 Flash": 350,
    "Qwen3.7 Plus": 700,
    "Qwen3-Flash": 350,
    "Qwen3-Max": 1200,
    "MiMo-V2.5": 700,
    "MiMo-V2.5-Pro": 1100,
    "Gemini 1.5 Flash": 450,
    "Claude 3.5 Sonnet": 1600,
    "GPT-4o mini": 600,
    "GPT-4o": 1800,
    "Mistral Large": 900,
    "Command R+": 700,
    "DeepSeek V4 Pro": 1200,
    "DeepSeek V4 Flash": 350,
    "MiniMax M2.7": 900,
    "Grok 4.6": 1200,
    "GLM-5.2": 1200,
    "Kimi K3": 1200,
    "Kimi K2.7 Code": 1200,
    "Doubao Seed Evolving": 1200,
    "ERNIE 5.0 Pro": 1200,
    "Hunyuan TurboS": 700,
    "Yi-Large": 900,
    "Sonar Pro": 700,
    "Llama 4 Maverick": 700,
    "Llama 4 Scout": 350,
    "Qwen3.8 Coder": 1200,
}
MEDIA_MODEL_SOURCES = {
    "OpenAI": "https://platform.openai.com/docs/guides/image-generation",
    "Google": "https://ai.google.dev/gemini-api/docs/image-generation",
    "Alibaba Cloud": "https://help.aliyun.com/en/model-studio/text-to-image",
    "Volcano Ark": "https://www.volcengine.com/docs/82379",
    "MiniMax": "https://platform.minimaxi.com/docs",
    "Stability AI": "https://platform.stability.ai/docs",
    "Runway": "https://docs.dev.runwayml.com/",
    "Kling AI": "https://app.klingai.com/global/dev/document-api",
    "Luma AI": "https://docs.lumalabs.ai/",
    "Pika": "https://pikartai.com/",
    "Midjourney": "https://docs.midjourney.com/",
}
# 官方价格参考目录：只收录可用输入/输出 token 统一比较的文本、推理和代码模型。
# reference_acu 由接口按 75% 输入 + 25% 输出成本指数计算，不会自动成为结算价。
MODEL_CATALOG = [
    ("OpenAI", "GPT-6 Astra", "gpt-6-astra", 10, 50, "USD", "reference"),
    ("OpenAI", "GPT-5.6 Sol", "gpt-5.6-sol", 4, 20, "USD", "reference"),
    ("OpenAI", "GPT-5.6 Terra", "gpt-5.6-terra", 2, 12, "USD", "reference"),
    ("OpenAI", "GPT-5.6 Luna", "gpt-5.6-luna", 0.2, 1.2, "USD", "reference"),
    ("OpenAI", "GPT-5.6 Cyber", "gpt-5.6-cyber", 12.5, 75, "USD", "reference"),
    ("OpenAI", "GPT-4o", "gpt-4o", 2.5, 10, "USD", "integrated"),
    ("OpenAI", "GPT-4o mini", "gpt-4o-mini", 0.15, 0.6, "USD", "integrated"),
    ("Anthropic", "Claude Fable 5.1", "claude-fable-5-1", 10, 50, "USD", "reference"),
    ("Anthropic", "Claude Opus 5", "claude-opus-5", 5, 25, "USD", "reference"),
    ("Anthropic", "Claude Opus 4.8", "claude-opus-4-8", 5, 25, "USD", "reference"),
    ("Anthropic", "Claude Opus 4.7", "claude-opus-4-7", 5, 25, "USD", "reference"),
    ("Anthropic", "Claude Opus 4.6", "claude-opus-4-6", 5, 25, "USD", "reference"),
    ("Anthropic", "Claude Sonnet 5", "claude-sonnet-5", 2, 10, "USD", "reference"),
    ("Anthropic", "Claude Sonnet 4.6", "claude-sonnet-4-6", 3, 15, "USD", "reference"),
    ("Anthropic", "Claude Sonnet 4.5", "claude-sonnet-4-5", 3, 15, "USD", "reference"),
    ("Anthropic", "Claude Haiku 4.5", "claude-haiku-4-5", 1, 5, "USD", "reference"),
    ("Google", "Gemini 3.8 Flash", "gemini-3.8-flash", 0.75, 3.75, "USD", "reference"),
    ("Google", "Gemini 3.7 Flash", "gemini-3.7-flash", 0.75, 3.75, "USD", "reference"),
    ("Google", "Gemini 3.6 Flash", "gemini-3.6-flash", 0.75, 3.75, "USD", "reference"),
    ("Google", "Gemini 3.5 Flash", "gemini-3.5-flash", 1.5, 9, "USD", "reference"),
    ("Google", "Gemini 3.5 Flash-Lite", "gemini-3.5-flash-lite", 0.3, 2.5, "USD", "reference"),
    ("Google", "Gemini 3.1 Flash-Lite", "gemini-3.1-flash-lite", 0.25, 1.5, "USD", "reference"),
    ("Google", "Gemini 3.1 Pro Preview", "gemini-3.1-pro-preview", 2, 12, "USD", "reference"),
    ("Google", "Gemini 1.5 Flash", "gemini-1.5-flash", None, None, "USD", "integrated"),
    ("Mistral", "Mistral Large 3", "mistral-large-3", 0.5, 1.5, "USD", "reference"),
    ("Mistral", "Mistral Medium 3.5", "mistral-medium-3-5", 1.5, 7.5, "USD", "reference"),
    ("Mistral", "Mistral Small 4", "mistral-small-4", 0.15, 0.6, "USD", "reference"),
    ("Mistral", "Ministral 3 14B", "ministral-3-14b", 0.2, 0.2, "USD", "reference"),
    ("Mistral", "Ministral 3 8B", "ministral-3-8b", 0.15, 0.15, "USD", "reference"),
    ("Mistral", "Ministral 3 3B", "ministral-3-3b", 0.1, 0.1, "USD", "reference"),
    ("Mistral", "Codestral", "codestral", 0.3, 0.9, "USD", "reference"),
    ("Mistral", "Mistral Large", "mistral-large-latest", None, None, "USD", "integrated"),
    ("DeepSeek", "DeepSeek V4 Flash", "deepseek-v4-flash", 0.44, 1.32, "USD", "reference"),
    ("DeepSeek", "DeepSeek V4 Pro", "deepseek-v4-pro", 1.32, 3.96, "USD", "reference"),
    ("DeepSeek", "DeepSeek V4 Flash Vision Exp", "deepseek-v4-flash-vision-exp", 0.44, 1.32, "USD", "reference"),
    ("Alibaba Cloud", "Qwen3.8 Max", "qwen3.8-max", 12, 36, "CNY", "reference"),
    ("Alibaba Cloud", "Qwen3.7 Max", "qwen3.7-max", 12, 36, "CNY", "reference"),
    ("Alibaba Cloud", "Qwen3-Max", "qwen3-max", 2.5, 10, "CNY", "integrated"),
    ("Alibaba Cloud", "Qwen3-Flash", "qwen3-flash", 0.15, 1.5, "CNY", "integrated"),
    ("Alibaba Cloud", "Qwen3 Coder Plus", "qwen3-coder-plus", 4, 16, "CNY", "reference"),
    ("Alibaba Cloud", "Qwen3 Coder Flash", "qwen3-coder-flash", 1, 4, "CNY", "reference"),
    ("MiniMax", "MiniMax M2.7", "MiniMax-M2.7", 2.1, 8.4, "CNY", "reference"),
    ("MiniMax", "MiniMax M2.7 Highspeed", "MiniMax-M2.7-highspeed", 4.2, 16.8, "CNY", "reference"),
    ("MiniMax", "MiniMax M2.5", "MiniMax-M2.5", 2.1, 8.4, "CNY", "reference"),
    ("MiniMax", "MiniMax M2.5 Highspeed", "MiniMax-M2.5-highspeed", 4.2, 16.8, "CNY", "reference"),
    ("MiniMax", "M2-her", "M2-her", 2.1, 8.4, "CNY", "reference"),
    ("Cohere", "Command A+", "command-a-plus-05-2026", None, None, "USD", "reference"),
    ("Cohere", "Command A", "command-a-03-2025", None, None, "USD", "reference"),
    ("Cohere", "Command A Reasoning", "command-a-reasoning-08-2025", None, None, "USD", "reference"),
    ("Cohere", "Command A Translate", "command-a-translate-08-2025", None, None, "USD", "reference"),
    ("Cohere", "Command R7B", "command-r7b-12-2024", None, None, "USD", "reference"),
    ("Cohere", "Command R+", "command-r-plus-08-2024", None, None, "USD", "integrated"),
    ("Xiaomi MiMo", "MiMo-V2.5", "mimo-v2.5", None, None, "CNY", "integrated"),
    ("Xiaomi MiMo", "MiMo-V2.5-Pro", "mimo-v2.5-pro", None, None, "CNY", "integrated"),
    # xAI official Text API short-context pricing.
    ("xAI", "Grok 4.6", "grok-4.6", 2, 6, "USD", "reference"),
    ("xAI", "Grok Build 0.1", "grok-build-0.1", 1, 2, "USD", "reference"),
    ("xAI", "Grok 4.5", "grok-4.5", 2, 6, "USD", "reference"),
    ("xAI", "Grok 4.3", "grok-4.3", 1.25, 2.5, "USD", "reference"),
    ("xAI", "Grok 4.20 Multi-Agent", "grok-4.20-multi-agent-0309", 1.25, 2.5, "USD", "reference"),
    ("xAI", "Grok 4.20 Reasoning", "grok-4.20-0309-reasoning", 1.25, 2.5, "USD", "reference"),
    ("xAI", "Grok 4.20 Non-Reasoning", "grok-4.20-0309-non-reasoning", 1.25, 2.5, "USD", "reference"),
    # Chinese subscription/API catalogs: inventory is official, but no stable comparable unit price was published.
    ("Zhipu AI", "GLM-5.2", "glm-5.2", None, None, "CNY", "reference"),
    ("Zhipu AI", "GLM-5 Turbo", "glm-5-turbo", None, None, "CNY", "reference"),
    ("Zhipu AI", "GLM-4.7", "glm-4.7", None, None, "CNY", "reference"),
    ("Moonshot AI", "Kimi K3", "kimi-k3", None, None, "CNY", "reference"),
    ("Moonshot AI", "Kimi K2.7 Code", "kimi-k2.7-code", None, None, "CNY", "reference"),
    ("Moonshot AI", "Kimi K2.6", "kimi-k2.6", None, None, "CNY", "reference"),
    ("Moonshot AI", "Kimi K2.5", "kimi-k2.5", None, None, "CNY", "reference"),
    ("Volcano Ark", "Doubao Seed Evolving", "doubao-seed-evolving", 6, 30, "CNY", "reference"),
    ("Volcano Ark", "Doubao Seed 2.1 Pro", "doubao-seed-2.1-pro", None, None, "CNY", "reference"),
    ("Volcano Ark", "Doubao Seed 2.1 Turbo", "doubao-seed-2.1-turbo", None, None, "CNY", "reference"),
    ("Volcano Ark", "Doubao Seed 2.0 Lite", "doubao-seed-2-0-lite", None, None, "CNY", "reference"),
    ("Baidu AI Cloud", "ERNIE 5.0 Pro", "ernie-5.0-pro", None, None, "CNY", "reference"),
    ("Baidu AI Cloud", "ERNIE 5.0 Turbo", "ernie-5.0-turbo", None, None, "CNY", "reference"),
    ("Baidu AI Cloud", "ERNIE 4.5 Turbo", "ernie-4.5-turbo", None, None, "CNY", "reference"),
    ("Tencent Hunyuan", "Hunyuan TurboS", "hunyuan-turbos", None, None, "CNY", "reference"),
    ("Tencent Hunyuan", "Hunyuan Large", "hunyuan-large", None, None, "CNY", "reference"),
    ("Tencent Hunyuan", "Hunyuan Standard", "hunyuan-standard", None, None, "CNY", "reference"),
    ("01.AI", "Yi-Large", "yi-large", None, None, "CNY", "reference"),
    ("01.AI", "Yi-Medium", "yi-medium", None, None, "CNY", "reference"),
    ("01.AI", "Yi-Lightning", "yi-lightning", None, None, "CNY", "reference"),
    ("Baichuan AI", "Baichuan 4 Turbo", "baichuan4-turbo", None, None, "CNY", "reference"),
    ("Baichuan AI", "Baichuan 3 Turbo", "baichuan3-turbo", None, None, "CNY", "reference"),
    ("Perplexity", "Sonar Pro", "sonar-pro", 3, 15, "USD", "reference"),
    ("Perplexity", "Sonar", "sonar", 1, 1, "USD", "reference"),
    ("Groq", "Llama 4 Maverick", "llama-4-maverick-17b-128e-instruct", 0.2, 0.6, "USD", "reference"),
    ("Groq", "Llama 4 Scout", "llama-4-scout-17b-16e-instruct", 0.11, 0.34, "USD", "reference"),
    ("Groq", "DeepSeek R1 Distill Llama 70B", "deepseek-r1-distill-llama-70b", 0.75, 0.99, "USD", "reference"),
]
MODEL_CATALOG_SOURCES = {
    "OpenAI": "https://developers.openai.com/api/docs/pricing",
    "Anthropic": "https://platform.claude.com/docs/en/about-claude/pricing",
    "Google": "https://ai.google.dev/gemini-api/docs/pricing",
    "Mistral": "https://docs.mistral.ai/inference/pricing",
    "DeepSeek": "https://api-docs.deepseek.com/quick_start/pricing/",
    "Alibaba Cloud": "https://help.aliyun.com/en/model-studio/model-pricing",
    "MiniMax": "https://platform.minimaxi.com/docs/guides/pricing-paygo",
    "Cohere": "https://docs.cohere.com/docs/models",
    "Xiaomi MiMo": "https://platform.mimo.ai/",
    "xAI": "https://docs.x.ai/developers/pricing",
    "Zhipu AI": "https://open.bigmodel.cn/glm-coding",
    "Moonshot AI": "https://platform.moonshot.cn/docs",
    "Volcano Ark": "https://www.volcengine.com/docs/82379/1554711",
    "Baidu AI Cloud": "https://cloud.baidu.com/doc/WENXINWORKSHOP/index.html",
    "Tencent Hunyuan": "https://cloud.tencent.com/document/product/1729",
    "01.AI": "https://platform.lingyiwanwu.com/docs",
    "Baichuan AI": "https://platform.baichuan-ai.com/docs",
    "Perplexity": "https://docs.perplexity.ai/guides/pricing",
    "Groq": "https://console.groq.com/docs/models",
}
PLAN_CATALOG = [
    {
        "provider": "Alibaba Cloud", "plan": "Coding Plan Pro", "price": 200, "currency": "CNY", "period": "month",
        "quota": "6,000 requests / 5h · 45,000 / week · 90,000 / month", "credential": "sk-sp-",
        "eligibility": "restricted", "models": "Qwen · GLM · Kimi · MiniMax",
        "source_url": "https://help.aliyun.com/en/model-studio/coding-plan",
    },
    {
        "provider": "Alibaba Cloud", "plan": "Throughput Reservation", "price": None, "currency": "CNY", "period": "day",
        "quota": "Prepaid input/output TPM · model-specific", "credential": "reserved model code",
        "eligibility": "contract", "models": "Qwen · GLM · DeepSeek · Kimi",
        "source_url": "https://help.aliyun.com/en/model-studio/tpm-reservation",
    },
    {
        "provider": "MiniMax", "plan": "Token Plan Plus", "price": 49, "currency": "CNY", "period": "month",
        "quota": "5h window + weekly window · 3–4 Agents", "credential": "subscription key",
        "eligibility": "restricted", "models": "MiniMax multimodal catalog",
        "source_url": "https://platform.minimax.cn/docs/token-plan/faq",
    },
    {
        "provider": "MiniMax", "plan": "Token Plan Max", "price": 119, "currency": "CNY", "period": "month",
        "quota": "5h window + weekly window · 4–5 Agents", "credential": "subscription key",
        "eligibility": "restricted", "models": "MiniMax multimodal catalog",
        "source_url": "https://platform.minimax.cn/docs/token-plan/faq",
    },
    {
        "provider": "MiniMax", "plan": "Token Plan Ultra", "price": 469, "currency": "CNY", "period": "month",
        "quota": "5h window + weekly window · 6–7 Agents", "credential": "subscription key",
        "eligibility": "restricted", "models": "MiniMax multimodal catalog",
        "source_url": "https://platform.minimax.cn/docs/token-plan/faq",
    },
    {
        "provider": "MiniMax", "plan": "Purchased Credits", "price": 7, "currency": "CNY", "period": "1000_points",
        "quota": "1,000 points = CNY 7 · catalog-price deduction", "credential": "subscription key",
        "eligibility": "review", "models": "MiniMax Token Plan coverage",
        "source_url": "https://platform.minimax.cn/docs/token-plan/faq",
    },
    {
        "provider": "Google", "plan": "Gemini Paid API", "price": None, "currency": "USD", "period": "payg",
        "quota": "Prepaid, then pay-as-you-go · per-model token pricing", "credential": "API key",
        "eligibility": "review", "models": "Gemini API catalog",
        "source_url": "https://ai.google.dev/gemini-api/docs/pricing",
    },
]
PROVIDER_CONFIGS = {
    "Alibaba Cloud": {"base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1", "protocol": "openai", "models": {
        "Qwen3.8 Max": "qwen3.8-max", "Qwen3.8 Flash": "qwen3.8-flash",
        "Qwen3.7 Plus": "qwen3.7-plus", "Qwen3.7 Flash": "qwen3.7-flash",
        "Qwen3.6 Plus": "qwen3.6-plus", "Qwen3.5 Plus": "qwen3.5-plus",
        "Qwen3 Coder Plus": "qwen3-coder-plus", "Qwen3-Max": "qwen3-max", "Qwen3-Flash": "qwen3-flash",
        "Qwen Image": {"api_model": "qwen-image", "modality": "image", "unit": "image", "acu_per_unit": 650},
        "Wan 2.2 Image": {"api_model": "wan2.2-image", "modality": "image", "unit": "image", "acu_per_unit": 550},
        "Wan 2.2 Video": {"api_model": "wan2.2-video", "modality": "video", "unit": "second", "acu_per_unit": 420},
    }},
    "Xiaomi MiMo": {"base_url": "https://api.xiaomimimo.com/v1", "protocol": "openai", "models": {"MiMo-V2.5-Pro": "mimo-v2.5-pro", "MiMo-V2.5": "mimo-v2.5"}},
    "Google": {"base_url": "https://generativelanguage.googleapis.com/v1beta/openai", "protocol": "openai", "models": {
        "Gemini 3.8 Flash": "gemini-3.8-flash", "Gemini 3.7 Flash": "gemini-3.7-flash",
        "Gemini 3.6 Flash": "gemini-3.6-flash", "Gemini 3.5 Flash": "gemini-3.5-flash",
        "Gemini 3.5 Flash-Lite": "gemini-3.5-flash-lite", "Gemini 3.1 Pro Preview": "gemini-3.1-pro-preview",
        "Gemini 2.5 Pro": "gemini-2.5-pro", "Gemini 2.5 Flash": "gemini-2.5-flash",
        "Gemini 2.5 Flash-Lite": "gemini-2.5-flash-lite", "Gemini 1.5 Flash": "gemini-1.5-flash",
        "Imagen 4": {"api_model": "imagen-4.0-generate-001", "modality": "image", "unit": "image", "acu_per_unit": 700},
        "Imagen 4 Ultra": {"api_model": "imagen-4.0-ultra-generate-001", "modality": "image", "unit": "image", "acu_per_unit": 1100},
        "Veo 3": {"api_model": "veo-3.0-generate-preview", "modality": "video", "unit": "second", "acu_per_unit": 700},
    }},
    "Anthropic": {"base_url": "https://api.anthropic.com/v1", "protocol": "anthropic", "models": {
        "Claude Fable 5.1": "claude-fable-5-1", "Claude Opus 5": "claude-opus-5",
        "Claude Sonnet 5": "claude-sonnet-5", "Claude Opus 4.6": "claude-opus-4-6",
        "Claude Sonnet 4.6": "claude-sonnet-4-6", "Claude Haiku 4.5": "claude-haiku-4-5-20251001",
        "Claude 3.5 Sonnet": "claude-3-5-sonnet-latest",
    }},
    "Mistral": {"base_url": "https://api.mistral.ai/v1", "protocol": "openai", "models": {
        "Mistral Medium 3.5": "mistral-medium-3-5", "Mistral Large 3": "mistral-large-3",
        "Mistral Small 4": "mistral-small-4", "Ministral 3 14B": "ministral-3-14b",
        "Ministral 3 8B": "ministral-3-8b", "Ministral 3 3B": "ministral-3-3b",
        "Mistral Large": "mistral-large-latest",
    }},
    "Cohere": {"base_url": "https://api.cohere.com/compatibility/v1", "protocol": "openai", "models": {
        "Command A+": "command-a-plus-05-2026", "Command A": "command-a-03-2025",
        "Command A Reasoning": "command-a-reasoning-08-2025", "Command R7B": "command-r7b-12-2024",
        "Command R+": "command-r-plus-08-2024", "Command R": "command-r-08-2024",
    }},
    "OpenAI": {"base_url": "https://api.openai.com/v1", "protocol": "openai", "models": {
        "GPT-5.6 Sol": "gpt-5.6-sol", "GPT-5.6 Terra": "gpt-5.6-terra", "GPT-5.6 Luna": "gpt-5.6-luna",
        "GPT-4.1": "gpt-4.1", "GPT-4.1 mini": "gpt-4.1-mini", "GPT-4.1 nano": "gpt-4.1-nano",
        "GPT-4o": "gpt-4o", "GPT-4o mini": "gpt-4o-mini", "o3": "o3", "o3-mini": "o3-mini",
        "GPT Image 1": {"api_model": "gpt-image-1", "modality": "image", "unit": "image", "acu_per_unit": 1600},
        "DALL·E 3": {"api_model": "dall-e-3", "modality": "image", "unit": "image", "acu_per_unit": 1200},
        "Sora 2": {"api_model": "sora-2", "modality": "video", "unit": "second", "acu_per_unit": 900},
    }},
    "DeepSeek": {"base_url": "https://api.deepseek.com/v1", "protocol": "openai", "models": {
        "DeepSeek V4 Pro": "deepseek-v4-pro", "DeepSeek V4 Flash": "deepseek-v4-flash",
        "DeepSeek Chat": "deepseek-chat", "DeepSeek Reasoner": "deepseek-reasoner",
    }},
    "MiniMax": {"base_url": "https://api.minimax.chat/v1", "protocol": "openai", "models": {
        "MiniMax M2.7": "MiniMax-M2.7", "MiniMax M2.7 Highspeed": "MiniMax-M2.7-highspeed",
        "MiniMax M2.5": "MiniMax-M2.5", "MiniMax M2.5 Highspeed": "MiniMax-M2.5-highspeed",
        "Hailuo 02": {"api_model": "hailuo-02", "modality": "video", "unit": "second", "acu_per_unit": 420},
        "MiniMax Image 01": {"api_model": "minimax-image-01", "modality": "image", "unit": "image", "acu_per_unit": 500},
    }},
    "xAI": {"base_url": "https://api.x.ai/v1", "protocol": "openai", "models": {
        "Grok 4.6": "grok-4.6", "Grok 4.5": "grok-4.5", "Grok 4.3": "grok-4.3",
        "Grok 4.20 Reasoning": "grok-4.20-0309-reasoning", "Grok 4.20 Non-Reasoning": "grok-4.20-0309-non-reasoning",
    }},
    "Zhipu AI": {"base_url": "https://open.bigmodel.cn/api/paas/v4", "protocol": "openai", "models": {
        "GLM-5.2": "glm-5.2", "GLM-5 Turbo": "glm-5-turbo", "GLM-4.7": "glm-4.7",
    }},
    "Moonshot AI": {"base_url": "https://api.moonshot.cn/v1", "protocol": "openai", "models": {
        "Kimi K3": "kimi-k3", "Kimi K2.7 Code": "kimi-k2.7-code", "Kimi K2.6": "kimi-k2.6",
    }},
    "Volcano Ark": {"base_url": "https://ark.cn-beijing.volces.com/api/v3", "protocol": "openai", "models": {
        "Doubao Seed Evolving": "doubao-seed-evolving", "Doubao Seed 2.1 Pro": "doubao-seed-2.1-pro",
        "Doubao Seed 2.1 Turbo": "doubao-seed-2.1-turbo", "Doubao Seed 2.0 Lite": "doubao-seed-2-0-lite",
        "Seedream 4.0": {"api_model": "seedream-4-0", "modality": "image", "unit": "image", "acu_per_unit": 900},
        "Seedance 2.0 Pro": {"api_model": "seedance-2-0-pro", "modality": "video", "unit": "second", "acu_per_unit": 500},
    }},
    "Baidu AI Cloud": {"base_url": "https://qianfan.baidubce.com/v2", "protocol": "openai", "models": {
        "ERNIE 5.0 Pro": "ernie-5.0-pro", "ERNIE 5.0 Turbo": "ernie-5.0-turbo", "ERNIE 4.5 Turbo": "ernie-4.5-turbo",
    }},
    "Tencent Hunyuan": {"base_url": "https://api.hunyuan.cloud.tencent.com/v1", "protocol": "openai", "models": {
        "Hunyuan TurboS": "hunyuan-turbos", "Hunyuan Large": "hunyuan-large", "Hunyuan Standard": "hunyuan-standard",
    }},
    "01.AI": {"base_url": "https://api.lingyiwanwu.com/v1", "protocol": "openai", "models": {
        "Yi-Large": "yi-large", "Yi-Medium": "yi-medium", "Yi-Lightning": "yi-lightning",
    }},
    "Baichuan AI": {"base_url": "https://api.baichuan-ai.com/v1", "protocol": "openai", "models": {
        "Baichuan 4 Turbo": "baichuan4-turbo", "Baichuan 3 Turbo": "baichuan3-turbo",
    }},
    "Perplexity": {"base_url": "https://api.perplexity.ai", "protocol": "openai", "models": {
        "Sonar Pro": "sonar-pro", "Sonar": "sonar",
    }},
    "Groq": {"base_url": "https://api.groq.com/openai/v1", "protocol": "openai", "models": {
        "Llama 4 Maverick": "llama-4-maverick-17b-128e-instruct", "Llama 4 Scout": "llama-4-scout-17b-16e-instruct",
        "DeepSeek R1 Distill Llama 70B": "deepseek-r1-distill-llama-70b",
    }},
    "Stability AI": {"base_url": "https://api.stability.ai/v2beta", "protocol": "image", "models": {
        "Stable Image Ultra": {"api_model": "stable-image-ultra", "modality": "image", "unit": "image", "acu_per_unit": 900},
        "Stable Image Core": {"api_model": "stable-image-core", "modality": "image", "unit": "image", "acu_per_unit": 450},
        "Stable Diffusion 3.5 Large": {"api_model": "sd3.5-large", "modality": "image", "unit": "image", "acu_per_unit": 700},
    }},
    "Runway": {"base_url": "https://api.dev.runwayml.com/v1", "protocol": "video", "models": {
        "Gen-4 Turbo": {"api_model": "gen4_turbo", "modality": "video", "unit": "second", "acu_per_unit": 550},
        "Gen-3 Alpha Turbo": {"api_model": "gen3a_turbo", "modality": "video", "unit": "second", "acu_per_unit": 420},
    }},
    "Kling AI": {"base_url": "https://api.klingai.com/v1", "protocol": "video", "models": {
        "Kling 2.5 Turbo": {"api_model": "kling-v2-5-turbo", "modality": "video", "unit": "second", "acu_per_unit": 450},
        "Kling 2.1 Master": {"api_model": "kling-v2-1-master", "modality": "video", "unit": "second", "acu_per_unit": 520},
        "Kolors": {"api_model": "kolors", "modality": "image", "unit": "image", "acu_per_unit": 400},
    }},
    "Luma AI": {"base_url": "https://api.lumalabs.ai/dream-machine/v1", "protocol": "video", "models": {
        "Ray 2": {"api_model": "ray-2", "modality": "video", "unit": "second", "acu_per_unit": 500},
        "Photon": {"api_model": "photon-1", "modality": "image", "unit": "image", "acu_per_unit": 500},
    }},
    "Pika": {"base_url": "https://api.pika.art/v1", "protocol": "video", "models": {
        "Pika 2.2": {"api_model": "pika-2.2", "modality": "video", "unit": "second", "acu_per_unit": 400},
    }},
    "Midjourney": {"base_url": "https://api.midjourney.com/v1", "protocol": "image", "models": {
        "Midjourney V7": {"api_model": "midjourney-v7", "modality": "image", "unit": "image", "acu_per_unit": 1100},
        "Niji 7": {"api_model": "niji-v7", "modality": "image", "unit": "image", "acu_per_unit": 900},
    }},
}
MIMO_PAYG_URL = "https://api.xiaomimimo.com/v1"
MIMO_TOKEN_PLAN_URL = "https://token-plan-cn.xiaomimimo.com/v1"


def now():
    return int(time.time())


def local_clock(offset_minutes, timestamp=None, timezone_name=None):
    instant = timestamp or now()
    if timezone_name:
        zone = tz.gettz(timezone_name)
        if zone is not None:
            value = datetime.fromtimestamp(instant, timezone.utc).astimezone(zone)
            return value.strftime("%Y-%m-%d"), value.hour * 60 + value.minute
    value = time.gmtime(instant + offset_minutes * 60)
    return time.strftime("%Y-%m-%d", value), value.tm_hour * 60 + value.tm_min


def schedule_allows(start, end, minute):
    if start == end:
        return True
    if start < end:
        return start <= minute < end
    return minute >= start or minute < end


def model_rate(model):
    exact = MODEL_WEIGHT_PER_MILLE.get(model)
    if exact is not None:
        return exact, "exact", "published"
    name = str(model or "").lower()
    if any(word in name for word in ("opus", "o3", "fable")):
        return 1800, "capability", "frontier"
    if any(word in name for word in ("max", "pro", "sonnet", "large", "reasoning", "coder")):
        return 1200, "capability", "flagship"
    if any(word in name for word in ("flash", "lite", "nano", "small", "ministral")):
        return 350, "capability", "efficient"
    if any(word in name for word in ("mini", "haiku")):
        return 600, "capability", "compact"
    if any(word in name for word in ("plus", "medium", "command r", "mimo")):
        return 700, "capability", "standard"
    return 800, "capability", "balanced"


def model_api_model(entry):
    return entry.get("api_model") if isinstance(entry, dict) else entry


def model_modality(entry):
    return entry.get("modality", "text") if isinstance(entry, dict) else "text"


def model_unit(entry):
    if isinstance(entry, dict):
        return entry.get("unit") or ("second" if entry.get("modality") == "video" else "image")
    return "token"


def model_acu_per_unit(entry):
    if isinstance(entry, dict):
        return int(entry.get("acu_per_unit") or 0)
    return 0


def market_profile(provider, model, modality="text"):
    name = ("%s %s" % (provider, model)).lower()
    popularity = 70
    if any(word in name for word in ("openai", "gpt", "sora", "anthropic", "claude", "gemini", "veo", "midjourney")):
        popularity = 95
    elif any(word in name for word in ("kimi", "qwen", "deepseek", "doubao", "minimax", "kling", "runway")):
        popularity = 88
    elif any(word in name for word in ("mistral", "grok", "llama", "stability", "luma")):
        popularity = 82
    preference = 72
    if any(word in name for word in ("opus", "sonnet", "gpt-5", "gpt-4o", "kimi", "qwen", "midjourney", "veo", "sora")):
        preference = 92
    elif any(word in name for word in ("flash", "mini", "lite", "turbo", "core")):
        preference = 78
    scarcity = 65
    if modality == "video":
        scarcity = 92
    elif modality == "image":
        scarcity = 78
    elif any(word in name for word in ("opus", "sora", "veo", "midjourney", "gen-4")):
        scarcity = 88
    quality = 75
    if any(word in name for word in ("opus", "sonnet", "pro", "max", "ultra", "large", "sora", "veo", "midjourney")):
        quality = 94
    elif any(word in name for word in ("flash", "mini", "lite", "turbo", "core", "scout")):
        quality = 72
    composite = round(popularity * 0.30 + preference * 0.25 + scarcity * 0.20 + quality * 0.25)
    return {
        "popularity": popularity,
        "preference": preference,
        "scarcity": scarcity,
        "quality": quality,
        "composite": composite,
        "method": "market_behavior_v1",
    }


def market_adjusted_acu(base_acu, profile):
    multiplier = 0.75 + (profile["composite"] / 100.0) * 0.5
    return max(1, int(round(base_acu * multiplier)))


def token_hash(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def new_public_uid():
    return PUBLIC_UID_PREFIX + uuid.uuid4().hex[:10].upper()


def normalize_phone(value):
    phone = str(value or "").strip().replace(" ", "").replace("-", "")
    if not phone:
        return ""
    digits = phone[1:] if phone.startswith("+") else phone
    if not digits.isdigit() or len(digits) < 6 or len(digits) > 20:
        raise ApiError(400, "INVALID_PHONE", "手机号格式不正确")
    return phone


def transfer_hash(payload):
    encoded = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def slug(value):
    return re.sub(r"[^a-z0-9._-]+", "-", value.strip().lower()).strip("-")


def estimate_input_tokens(prompt, request_payload=None):
    if request_payload:
        source = json.dumps(request_payload, ensure_ascii=False, separators=(",", ":"))
    else:
        source = prompt
    # UTF-8 字节数是无需绑定特定模型 tokenizer 的保守上界；结算后会释放多余预占。
    return len(source.encode("utf-8"))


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


class SecretCipher(object):
    def __init__(self, key=None):
        if key is None and MASTER_KEY_FILE:
            with open(MASTER_KEY_FILE, "rb") as handle:
                key = base64.urlsafe_b64decode(handle.read().strip())
        self.key = key

    def encrypt(self, value, context):
        if not self.key or len(self.key) != 32:
            raise ApiError(503, "KEY_VAULT_UNAVAILABLE", "密钥保险库未配置")
        nonce = os.urandom(12)
        ciphertext = AESGCM(self.key).encrypt(nonce, value.encode("utf-8"), context.encode("utf-8"))
        return base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")

    def decrypt(self, value, context):
        raw = base64.urlsafe_b64decode(value.encode("ascii"))
        return AESGCM(self.key).decrypt(raw[:12], raw[12:], context.encode("utf-8")).decode("utf-8")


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
            CREATE TABLE IF NOT EXISTS hosted_credentials (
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
            CREATE TABLE IF NOT EXISTS access_keys (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                token_hash TEXT NOT NULL UNIQUE,
                prefix TEXT NOT NULL,
                name TEXT NOT NULL,
                status TEXT NOT NULL,
                last_used INTEGER,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS secret_events (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                credential_id TEXT,
                action TEXT NOT NULL,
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
                started_at INTEGER,
                capacity_reserved_tokens INTEGER NOT NULL DEFAULT 0,
                request_json TEXT,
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
            CREATE TABLE IF NOT EXISTS user_transfers (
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
            CREATE TABLE IF NOT EXISTS membership_events (
                event_id TEXT PRIMARY KEY,
                event_type TEXT NOT NULL,
                user_id TEXT,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS membership_checkout_sessions (
                session_id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                price_id TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                completed_at INTEGER
            );
            CREATE INDEX IF NOT EXISTS ledger_user_pool ON ledger_entries(user_id, pool, created_at);
            CREATE INDEX IF NOT EXISTS transfers_sender ON user_transfers(sender_id, created_at);
            CREATE INDEX IF NOT EXISTS transfers_recipient ON user_transfers(recipient_id, created_at);
            CREATE INDEX IF NOT EXISTS request_queue ON inference_requests(status, pool, created_at);
            CREATE INDEX IF NOT EXISTS hosted_pool_status ON hosted_credentials(status, node_id);
            CREATE INDEX IF NOT EXISTS access_key_hash ON access_keys(token_hash, status);
            CREATE UNIQUE INDEX IF NOT EXISTS one_signup_grant ON ledger_entries(user_id, pool) WHERE kind = 'signup_grant';
        """)
        columns = {row["name"] for row in connection.execute("PRAGMA table_info(inference_requests)").fetchall()}
        if "capacity_reserved_tokens" not in columns:
            connection.execute("ALTER TABLE inference_requests ADD COLUMN capacity_reserved_tokens INTEGER NOT NULL DEFAULT 0")
        if "request_json" not in columns:
            connection.execute("ALTER TABLE inference_requests ADD COLUMN request_json TEXT")
        if "started_at" not in columns:
            connection.execute("ALTER TABLE inference_requests ADD COLUMN started_at INTEGER")
        if "rate_per_mille" not in columns:
            connection.execute("ALTER TABLE inference_requests ADD COLUMN rate_per_mille INTEGER NOT NULL DEFAULT 1000")
        if "rate_version" not in columns:
            connection.execute("ALTER TABLE inference_requests ADD COLUMN rate_version TEXT NOT NULL DEFAULT 'legacy'")
        credential_columns = {row["name"] for row in connection.execute("PRAGMA table_info(hosted_credentials)").fetchall()}
        if "timezone_name" not in credential_columns:
            connection.execute("ALTER TABLE hosted_credentials ADD COLUMN timezone_name TEXT NOT NULL DEFAULT 'UTC'")
        if "authorization_reference" not in credential_columns:
            connection.execute("ALTER TABLE hosted_credentials ADD COLUMN authorization_reference TEXT NOT NULL DEFAULT ''")
        transfer_columns = {row["name"] for row in connection.execute("PRAGMA table_info(user_transfers)").fetchall()}
        if "idempotency_key" not in transfer_columns:
            connection.execute("ALTER TABLE user_transfers ADD COLUMN idempotency_key TEXT")
        connection.execute(
            """CREATE UNIQUE INDEX IF NOT EXISTS transfers_sender_idempotency
               ON user_transfers(sender_id, idempotency_key)
               WHERE idempotency_key IS NOT NULL AND idempotency_key != ''"""
        )
        if "sharing_mode" not in credential_columns:
            connection.execute("ALTER TABLE hosted_credentials ADD COLUMN sharing_mode TEXT NOT NULL DEFAULT 'exclusive'")
        connection.execute(
            "UPDATE hosted_credentials SET timezone_name = '' WHERE timezone_name = 'UTC' AND timezone_offset != 0"
        )
        for model, weight in MODEL_WEIGHT_PER_MILLE.items():
            connection.execute(
                "UPDATE inference_requests SET rate_per_mille = ?, rate_version = 'pre-versioned' WHERE rate_version = 'legacy' AND pool LIKE ?",
                (weight, "%/" + slug(model) + "/%"),
            )
        user_columns = {row["name"] for row in connection.execute("PRAGMA table_info(users)").fetchall()}
        if "public_uid" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN public_uid TEXT")
        if "phone" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN phone TEXT")
        if "display_name" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN display_name TEXT NOT NULL DEFAULT ''")
        if "avatar_color" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN avatar_color TEXT NOT NULL DEFAULT ''")
        if "avatar_data" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN avatar_data TEXT NOT NULL DEFAULT ''")
        if "role" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'member'")
        if "membership_plan" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN membership_plan TEXT NOT NULL DEFAULT 'free'")
        if "membership_status" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN membership_status TEXT NOT NULL DEFAULT 'inactive'")
        if "membership_period_end" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN membership_period_end INTEGER NOT NULL DEFAULT 0")
        if "stripe_customer_id" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN stripe_customer_id TEXT")
        if "stripe_subscription_id" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN stripe_subscription_id TEXT")
        for row in connection.execute("SELECT id FROM users WHERE public_uid IS NULL OR public_uid = ''").fetchall():
            while True:
                public_uid = new_public_uid()
                exists = connection.execute("SELECT 1 FROM users WHERE public_uid = ?", (public_uid,)).fetchone()
                if not exists:
                    break
            connection.execute("UPDATE users SET public_uid = ? WHERE id = ?", (public_uid, row["id"]))
        connection.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_public_uid_unique ON users(public_uid)")
        connection.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_phone_unique ON users(phone) WHERE phone IS NOT NULL AND phone != ''")
        connection.commit()
        connection.close()

    def balance(self, connection, user_id, pool=None):
        row = connection.execute(
            "SELECT COALESCE(SUM(credits), 0) AS balance FROM ledger_entries WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        return int(row["balance"])


class ApiError(Exception):
    def __init__(self, status, code, message, provider_status=None):
        Exception.__init__(self, message)
        self.status = status
        self.code = code
        self.message = message
        self.provider_status = provider_status


class CapacityMeshApp(object):
    def __init__(self, db_path=DB_PATH, master_key=None, provider_configs=None, signup_grant_pool=SIGNUP_GRANT_POOL, signup_grant_credits=SIGNUP_GRANT_CREDITS, owner_email=PLATFORM_OWNER_EMAIL, inference_retention_days=INFERENCE_RETENTION_DAYS):
        self.db = Database(db_path)
        self.cipher = SecretCipher(master_key)
        self.provider_configs = provider_configs or PROVIDER_CONFIGS
        self.inference_retention_days = max(0, int(inference_retention_days))
        self.retention_cleanup_lock = threading.Lock()
        self.last_retention_cleanup = 0
        self.owner_email = str(owner_email or "").strip().lower()
        self.signup_grant_pool = signup_grant_pool
        self.signup_grant_credits = max(0, int(signup_grant_credits))
        self.promote_platform_owner()
        self.backfill_signup_grants()
        self.normalize_hosted_credentials()
        self.cleanup_sensitive_inference_data()

    def cleanup_sensitive_inference_data(self):
        if self.inference_retention_days <= 0:
            return 0
        cutoff = now() - self.inference_retention_days * 86400
        connection = self.db.connect()
        try:
            changed = connection.execute(
                """UPDATE inference_requests
                   SET prompt = '[已按保留策略清理]', request_json = NULL,
                       response_json = NULL, error = CASE WHEN error IS NULL THEN NULL ELSE '[已按保留策略清理]' END
                   WHERE status IN ('succeeded', 'failed') AND completed_at IS NOT NULL AND completed_at < ?
                     AND (prompt != '[已按保留策略清理]' OR request_json IS NOT NULL OR response_json IS NOT NULL
                          OR (error IS NOT NULL AND error != '[已按保留策略清理]'))""",
                (cutoff,),
            ).rowcount
            connection.commit()
            self.last_retention_cleanup = now()
            return changed
        finally:
            connection.close()

    def maybe_cleanup_sensitive_inference_data(self):
        if self.inference_retention_days <= 0 or now() - self.last_retention_cleanup < RETENTION_CLEANUP_INTERVAL:
            return
        if not self.retention_cleanup_lock.acquire(False):
            return
        try:
            if now() - self.last_retention_cleanup >= RETENTION_CLEANUP_INTERVAL:
                self.cleanup_sensitive_inference_data()
        finally:
            self.retention_cleanup_lock.release()

    def provider_base_url(self, provider, api_key, default_url):
        if provider == "Xiaomi MiMo":
            if api_key.startswith("tp-"):
                return MIMO_TOKEN_PLAN_URL
            if api_key.startswith("sk-"):
                return MIMO_PAYG_URL
            raise ApiError(400, "INVALID_PROVIDER_KEY", "MiMo 按量 API 需要 sk- Key，Token Plan 需要 tp- Key")
        return default_url

    def normalize_hosted_credentials(self):
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            invalid_rows = connection.execute(
                "SELECT id, key_ciphertext FROM hosted_credentials WHERE status = 'invalid'"
            ).fetchall()
            for invalid in invalid_rows:
                try:
                    already_retired = self.cipher.decrypt(invalid["key_ciphertext"], invalid["id"]) == "retired"
                except Exception:
                    already_retired = False
                if not already_retired:
                    connection.execute(
                        "UPDATE hosted_credentials SET key_ciphertext = ? WHERE id = ?",
                        (self.cipher.encrypt("retired", invalid["id"]), invalid["id"]),
                    )
            rows = connection.execute(
                """SELECT hosted_credentials.id, hosted_credentials.node_id, hosted_credentials.key_ciphertext,
                          hosted_credentials.protocol, hosted_credentials.base_url, nodes.provider
                   FROM hosted_credentials JOIN nodes ON nodes.id = hosted_credentials.node_id
                   WHERE hosted_credentials.status != 'invalid'"""
            ).fetchall()
            for row in rows:
                try:
                    api_key = self.cipher.decrypt(row["key_ciphertext"], row["id"])
                    base_url = self.provider_base_url(row["provider"], api_key, row["base_url"])
                    connection.execute("UPDATE hosted_credentials SET base_url = ? WHERE id = ?", (base_url, row["id"]))
                except ApiError as error:
                    if error.code != "INVALID_PROVIDER_KEY":
                        raise
                    retired = self.cipher.encrypt("retired", row["id"])
                    connection.execute("UPDATE hosted_credentials SET status = 'invalid', key_ciphertext = ? WHERE id = ?", (retired, row["id"]))
                    connection.execute("UPDATE nodes SET status = 'invalid' WHERE id = ?", (row["node_id"],))
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def grant_signup_credit(self, connection, user_id):
        if not self.signup_grant_pool or not self.signup_grant_credits:
            return
        connection.execute(
            "INSERT OR IGNORE INTO ledger_entries VALUES (?, ?, ?, 'signup_grant', ?, NULL, NULL, ?)",
            ("led_" + uuid.uuid4().hex, user_id, self.signup_grant_pool, self.signup_grant_credits, now()),
        )

    def promote_platform_owner(self):
        if not self.owner_email:
            return
        connection = self.db.connect()
        connection.execute("UPDATE users SET role = 'member' WHERE role = 'platform_owner' AND lower(email) <> ?", (self.owner_email,))
        connection.execute("UPDATE users SET role = 'platform_owner' WHERE lower(email) = ?", (self.owner_email,))
        connection.commit()
        connection.close()

    def backfill_signup_grants(self):
        if not self.signup_grant_pool or not self.signup_grant_credits:
            return
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            for row in connection.execute("SELECT id FROM users").fetchall():
                self.grant_signup_credit(connection, row["id"])
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def user_payload(self, row):
        email = row["email"]
        active_pro = row["membership_plan"] == "pro" and row["membership_status"] in ("active", "trialing") and int(row["membership_period_end"] or 0) > now()
        return {
            "id": row["id"],
            "uid": row["public_uid"],
            "email": email,
            "phone": row["phone"] or "",
            "role": row["role"],
            "display_name": row["display_name"] or email.split("@")[0],
            "avatar_color": row["avatar_color"] or "",
            "avatar_data": row["avatar_data"] or "",
            "membership": {
                "plan": "pro" if active_pro else "free",
                "status": row["membership_status"] if active_pro else "inactive",
                "current_period_end": int(row["membership_period_end"] or 0),
                "strict_model_routing": bool(active_pro),
                "free_tier_pool_access": bool(active_pro),
            },
        }

    def is_pro(self, user):
        return user.get("membership_plan") == "pro" and user.get("membership_status") in ("active", "trialing") and int(user.get("membership_period_end") or 0) > now()

    def membership_offer(self, user=None):
        active = bool(user and self.is_pro(user))
        return {
            "plan": "pro",
            "active": active,
            "status": user.get("membership_status", "inactive") if user else "inactive",
            "current_period_end": int(user.get("membership_period_end") or 0) if user else 0,
            "currency": "usd",
            "list_price_cents": PRO_LIST_PRICE_USD_CENTS,
            "offer_price_cents": PRO_OFFER_PRICE_USD_CENTS,
            "billing_period": "month",
            "benefits": ["strict_model_routing", "free_tier_pool_access", "full_verified_acu_rate"],
            "checkout_available": bool(STRIPE_SECRET_KEY and STRIPE_PRO_PRICE_ID and PUBLIC_URL),
        }

    def create_membership_checkout(self, user):
        if self.is_pro(user):
            raise ApiError(409, "ALREADY_PRO", "当前账户已是 Pro 会员")
        if not STRIPE_SECRET_KEY or not STRIPE_PRO_PRICE_ID or not PUBLIC_URL:
            raise ApiError(503, "PAYMENTS_NOT_CONFIGURED", "会员支付尚未完成生产配置")
        form = urlencode({
            "mode": "subscription",
            "line_items[0][price]": STRIPE_PRO_PRICE_ID,
            "line_items[0][quantity]": "1",
            "customer_email": user["email"],
            "client_reference_id": user["id"],
            "subscription_data[metadata][capacitymesh_user_id]": user["id"],
            "success_url": PUBLIC_URL + "/?membership=success",
            "cancel_url": PUBLIC_URL + "/?membership=cancelled",
            "allow_promotion_codes": "false",
        }).encode("utf-8")
        request = Request("https://api.stripe.com/v1/checkout/sessions", data=form, method="POST")
        request.add_header("Authorization", "Bearer " + STRIPE_SECRET_KEY)
        request.add_header("Content-Type", "application/x-www-form-urlencoded")
        try:
            with urlopen(request, timeout=15) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            raise ApiError(502, "PAYMENT_PROVIDER_ERROR", "支付服务暂时不可用", error.code)
        if not payload.get("url") or not payload.get("id"):
            raise ApiError(502, "INVALID_CHECKOUT_RESPONSE", "支付服务返回无效")
        connection = self.db.connect()
        try:
            connection.execute(
                "INSERT INTO membership_checkout_sessions VALUES (?, ?, ?, 'pending', ?, NULL)",
                (str(payload["id"]), user["id"], STRIPE_PRO_PRICE_ID, now()),
            )
            connection.commit()
        finally:
            connection.close()
        return {"checkout_url": payload["url"], "checkout_session_id": payload["id"]}

    def handle_stripe_webhook(self, raw_body, signature):
        if not STRIPE_WEBHOOK_SECRET:
            raise ApiError(503, "WEBHOOK_NOT_CONFIGURED", "支付回调尚未配置")
        fields = {}
        for item in str(signature or "").split(","):
            key, _, value = item.partition("=")
            fields.setdefault(key, []).append(value)
        try:
            timestamp = int((fields.get("t") or [""])[0])
        except ValueError:
            raise ApiError(400, "INVALID_WEBHOOK_SIGNATURE", "支付回调签名无效")
        if abs(now() - timestamp) > 300:
            raise ApiError(400, "STALE_WEBHOOK", "支付回调已过期")
        expected = hmac.new(STRIPE_WEBHOOK_SECRET.encode(), (str(timestamp) + ".").encode() + raw_body, hashlib.sha256).hexdigest()
        if not any(hmac.compare_digest(expected, candidate) for candidate in fields.get("v1", [])):
            raise ApiError(400, "INVALID_WEBHOOK_SIGNATURE", "支付回调签名无效")
        try:
            event = json.loads(raw_body.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            raise ApiError(400, "INVALID_JSON", "支付回调内容无效")
        event_id = str(event.get("id", ""))
        event_type = str(event.get("type", ""))
        obj = ((event.get("data") or {}).get("object") or {})
        if not event_id or not event_type:
            raise ApiError(400, "INVALID_WEBHOOK", "支付回调缺少事件信息")
        user_id = ""
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            if connection.execute("SELECT 1 FROM membership_events WHERE event_id = ?", (event_id,)).fetchone():
                connection.commit()
                return {"received": True, "duplicate": True}
            checkout_paid = obj.get("payment_status") in ("paid", "no_payment_required") and str(obj.get("currency", "")).lower() == "usd" and int(obj.get("amount_total") or 0) == PRO_OFFER_PRICE_USD_CENTS
            subscription_items = (((obj.get("items") or {}).get("data")) or [])
            subscription_prices = [str(((item.get("price") or {}).get("id") or "")) for item in subscription_items]
            valid_subscription = not STRIPE_PRO_PRICE_ID or STRIPE_PRO_PRICE_ID in subscription_prices
            checkout = None
            if event_type == "checkout.session.completed" and obj.get("id"):
                checkout = connection.execute(
                    "SELECT * FROM membership_checkout_sessions WHERE session_id = ? AND status = 'pending'",
                    (str(obj.get("id")),),
                ).fetchone()
                if checkout and checkout["price_id"] == STRIPE_PRO_PRICE_ID:
                    user_id = checkout["user_id"]
            if event_type == "checkout.session.completed" and checkout and user_id and checkout_paid and obj.get("subscription"):
                connection.execute(
                    "UPDATE users SET membership_plan = 'pro', membership_status = 'active', membership_period_end = MAX(membership_period_end, ?), stripe_customer_id = COALESCE(?, stripe_customer_id), stripe_subscription_id = COALESCE(?, stripe_subscription_id) WHERE id = ?",
                    (now() + 31 * 86400, obj.get("customer"), obj.get("subscription"), user_id),
                )
                connection.execute(
                    "UPDATE membership_checkout_sessions SET status = 'completed', completed_at = ? WHERE session_id = ?",
                    (now(), checkout["session_id"]),
                )
            elif event_type.startswith("customer.subscription."):
                if obj.get("id"):
                    row = connection.execute("SELECT id FROM users WHERE stripe_subscription_id = ?", (obj.get("id"),)).fetchone()
                    user_id = row["id"] if row else ""
                if user_id and valid_subscription:
                    status = str(obj.get("status", "inactive"))
                    item_period_ends = [int(item.get("current_period_end") or 0) for item in subscription_items]
                    period_end = max([int(obj.get("current_period_end") or 0)] + item_period_ends)
                    plan = "pro" if status in ("active", "trialing") else "free"
                    connection.execute(
                        "UPDATE users SET membership_plan = ?, membership_status = ?, membership_period_end = ?, stripe_customer_id = COALESCE(?, stripe_customer_id), stripe_subscription_id = COALESCE(?, stripe_subscription_id) WHERE id = ?",
                        (plan, status, period_end, obj.get("customer"), obj.get("id"), user_id),
                    )
            connection.execute("INSERT INTO membership_events VALUES (?, ?, ?, ?)", (event_id, event_type, user_id or None, now()))
            connection.commit()
            return {"received": True, "duplicate": False}
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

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

    def access_key_user(self, headers):
        authorization = headers.get("Authorization", "")
        if not authorization.startswith("Bearer cm_"):
            raise ApiError(401, "INVALID_API_KEY", "缺少或无效的 CapacityMesh API Key")
        connection = self.db.connect()
        row = connection.execute(
            "SELECT users.*, access_keys.id AS access_key_id FROM access_keys JOIN users ON users.id = access_keys.user_id WHERE access_keys.token_hash = ? AND access_keys.status = 'active'",
            (token_hash(authorization[7:].strip()),),
        ).fetchone()
        if row:
            connection.execute("UPDATE access_keys SET last_used = ? WHERE id = ?", (now(), row["access_key_id"]))
            connection.commit()
        connection.close()
        if not row:
            raise ApiError(401, "INVALID_API_KEY", "CapacityMesh API Key 无效或已撤销")
        return dict(row)

    def register(self, body):
        email = str(body.get("email", "")).strip().lower()
        phone = normalize_phone(body.get("phone", ""))
        password = str(body.get("password", ""))
        if len(email) > 254 or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            raise ApiError(400, "INVALID_EMAIL", "邮箱格式不正确")
        if len(password) < 10 or len(password) > 128:
            raise ApiError(400, "WEAK_PASSWORD", "密码需要 10–128 位")
        user_id = "usr_" + uuid.uuid4().hex
        public_uid = new_public_uid()
        connection = self.db.connect()
        try:
            role = "platform_owner" if self.owner_email and email == self.owner_email else "member"
            connection.execute(
                "INSERT INTO users (id, public_uid, email, phone, password_hash, created_at, role) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (user_id, public_uid, email, phone or None, password_encode(password), now(), role),
            )
            self.grant_signup_credit(connection, user_id)
            connection.commit()
        except sqlite3.IntegrityError as error:
            message = str(error).lower()
            if "phone" in message:
                raise ApiError(409, "PHONE_EXISTS", "该手机号已注册")
            if "public_uid" in message:
                raise ApiError(409, "UID_EXISTS", "UID 生成冲突，请重试")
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
        return {"user": self.user_payload(row), "session_token": raw_token}

    def update_profile(self, user, body):
        display_name = str(body.get("display_name", "")).strip()
        avatar_color = str(body.get("avatar_color", "")).strip()
        avatar_data = str(body.get("avatar_data", "")).strip()
        if len(display_name) > 40:
            raise ApiError(400, "DISPLAY_NAME_TOO_LONG", "昵称不能超过 40 个字符")
        if avatar_color and not re.match(r"^#[0-9a-fA-F]{6}$", avatar_color):
            raise ApiError(400, "INVALID_AVATAR_COLOR", "头像颜色格式不正确")
        if avatar_data and (len(avatar_data) > 300000 or not re.match(r"^data:image/(png|jpeg|jpg|webp);base64,", avatar_data)):
            raise ApiError(400, "INVALID_AVATAR", "头像图片格式不正确或过大")
        connection = self.db.connect()
        try:
            connection.execute(
                "UPDATE users SET display_name = ?, avatar_color = ?, avatar_data = ? WHERE id = ?",
                (display_name, avatar_color, avatar_data, user["id"]),
            )
            connection.commit()
            row = connection.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
            return {"user": self.user_payload(row)}
        finally:
            connection.close()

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

    def create_hosted_credential(self, user, body):
        provider = str(body.get("provider", "")).strip()
        model = str(body.get("model", "")).strip()
        plan = str(body.get("plan", "")).strip()
        license_name = str(body.get("license", "")).strip()
        scope = str(body.get("scope", "")).strip()
        api_key = str(body.get("api_key", "")).strip()
        authorization_reference = str(body.get("authorization_reference", "")).strip()
        sharing_mode = str(body.get("sharing_mode", "exclusive")).strip()
        config = self.provider_configs.get(provider)
        if not config or model not in config["models"] or not plan:
            raise ApiError(400, "UNSUPPORTED_PROVIDER_MODEL", "该供应商或模型暂不支持托管调度")
        if model_modality(config["models"][model]) != "text":
            raise ApiError(400, "MEDIA_ROUTING_UNAVAILABLE", "图片和视频 API 尚未接通真实执行与回执，暂不能贡献到公共池")
        if license_name not in ("personal-api", "personal-authorized", "organization-authorized") or scope not in ("network", "workspace"):
            raise ApiError(403, "LICENSE_NOT_SHAREABLE", "该容量许可证不允许共享调度")
        if license_name == "personal-authorized" and plan != "authorized-plan":
            raise ApiError(403, "AUTHORIZATION_REQUIRED", "授权许可与容量来源不匹配")
        if plan == "authorized-plan" and (license_name != "personal-authorized" or len(authorization_reference) < 6):
            raise ApiError(403, "AUTHORIZATION_REQUIRED", "授权共享套餐需要填写供应商授权或合同标识")
        if sharing_mode not in ("shared", "exclusive"):
            raise ApiError(400, "INVALID_SHARING_MODE", "调度模式无效")
        if len(api_key) < 8 or len(api_key) > 512:
            raise ApiError(400, "INVALID_PROVIDER_KEY", "请输入有效的供应商 API Key")
        start = int(body.get("window_start", 0))
        end = int(body.get("window_end", 0))
        offset = int(body.get("timezone_offset", 0))
        timezone_name = str(body.get("timezone_name", "UTC")).strip() or "UTC"
        if tz.gettz(timezone_name) is None:
            raise ApiError(400, "INVALID_TIMEZONE", "请选择有效的 IANA 时区")
        daily_cap = int(body.get("daily_cap", 0))
        if plan == "free-tier":
            if not self.is_pro(user):
                raise ApiError(403, "PRO_REQUIRED", "接入免费额度模型池需要有效的 CapacityMesh Pro 会员")
            daily_cap = min(daily_cap, 1000000)
        if start < 0 or start > 1439 or end < 0 or end > 1439 or offset < -720 or offset > 840:
            raise ApiError(400, "INVALID_SCHEDULE", "共享时间配置无效")
        if daily_cap < 1 or daily_cap > 100000000:
            raise ApiError(400, "INVALID_DAILY_CAP", "每日上限需在 1–100M token 之间")
        credential_id = "cred_" + uuid.uuid4().hex
        node_id = "nod_" + uuid.uuid4().hex
        pool = "%s/%s/%s" % (slug(provider), slug(model), slug(plan))
        base_url = self.provider_base_url(provider, api_key, config["base_url"])
        protocol = config["protocol"]
        encrypted = self.cipher.encrypt(api_key, credential_id)
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute(
                "INSERT INTO nodes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?)",
                (node_id, user["id"], token_hash(secrets.token_urlsafe(32)), provider, model, plan, pool, license_name, scope, now()),
            )
            connection.execute(
                """INSERT INTO hosted_credentials
                   (id, node_id, user_id, key_ciphertext, protocol, base_url, api_model,
                    window_start, window_end, timezone_offset, timezone_name, authorization_reference, sharing_mode, daily_cap,
                    used_date, used_tokens, status, last_used, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 'active', NULL, ?)""",
                (credential_id, node_id, user["id"], encrypted, protocol, base_url, model_api_model(config["models"][model]), start, end, offset, timezone_name, authorization_reference, sharing_mode, daily_cap, now()),
            )
            connection.execute("INSERT INTO secret_events VALUES (?, ?, ?, 'created', ?)", ("sec_" + uuid.uuid4().hex, user["id"], credential_id, now()))
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
        return {"id": credential_id, "node_id": node_id, "pool": pool, "status": "active", "key_hint": api_key[:3] + "…" + api_key[-4:]}

    def list_hosted_credentials(self, user):
        connection = self.db.connect()
        rows = connection.execute(
            """SELECT hosted_credentials.id, nodes.provider, nodes.model, nodes.plan, nodes.pool, nodes.license, nodes.scope,
                      hosted_credentials.window_start, hosted_credentials.window_end, hosted_credentials.timezone_offset, hosted_credentials.timezone_name,
                      hosted_credentials.authorization_reference,
                      hosted_credentials.sharing_mode,
                      hosted_credentials.daily_cap, hosted_credentials.used_date, hosted_credentials.used_tokens,
                      hosted_credentials.status, hosted_credentials.last_used, hosted_credentials.created_at
               FROM hosted_credentials JOIN nodes ON nodes.id = hosted_credentials.node_id
               WHERE hosted_credentials.user_id = ? AND hosted_credentials.status IN ('active', 'paused')
               ORDER BY hosted_credentials.created_at DESC""",
            (user["id"],),
        ).fetchall()
        connection.close()
        return {"credentials": [dict(row) for row in rows]}

    def set_hosted_status(self, user, credential_id, paused):
        status = "paused" if paused else "active"
        connection = self.db.connect()
        row = connection.execute("SELECT node_id FROM hosted_credentials WHERE id = ? AND user_id = ?", (credential_id, user["id"])).fetchone()
        if not row:
            connection.close()
            raise ApiError(404, "CREDENTIAL_NOT_FOUND", "托管凭据不存在")
        connection.execute("UPDATE hosted_credentials SET status = ? WHERE id = ?", (status, credential_id))
        connection.execute("UPDATE nodes SET status = ? WHERE id = ?", (status, row["node_id"]))
        connection.execute("INSERT INTO secret_events VALUES (?, ?, ?, ?, ?)", ("sec_" + uuid.uuid4().hex, user["id"], credential_id, status, now()))
        connection.commit()
        connection.close()
        return {"id": credential_id, "status": status}

    def create_access_key(self, user, body):
        name = str(body.get("name", "默认调用密钥"))[:64]
        raw = "cm_" + secrets.token_urlsafe(32)
        key_id = "key_" + uuid.uuid4().hex
        connection = self.db.connect()
        connection.execute("INSERT INTO access_keys VALUES (?, ?, ?, ?, ?, 'active', NULL, ?)", (key_id, user["id"], token_hash(raw), raw[:11], name, now()))
        connection.commit()
        connection.close()
        return {"id": key_id, "name": name, "api_key": raw, "prefix": raw[:11], "status": "active"}

    def list_access_keys(self, user):
        connection = self.db.connect()
        rows = connection.execute("SELECT id, prefix, name, status, last_used, created_at FROM access_keys WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC", (user["id"],)).fetchall()
        connection.close()
        return {"keys": [dict(row) for row in rows]}

    def capacity_pools(self, connection, owner_user_id=None):
        query = """SELECT nodes.pool, nodes.provider, nodes.model, nodes.plan,
                      hosted_credentials.window_start, hosted_credentials.window_end,
                      hosted_credentials.timezone_offset, hosted_credentials.timezone_name, hosted_credentials.daily_cap,
                      hosted_credentials.used_date, hosted_credentials.used_tokens
               FROM hosted_credentials JOIN nodes ON nodes.id = hosted_credentials.node_id
               WHERE hosted_credentials.status = 'active'"""
        params = ()
        if owner_user_id:
            query += " AND hosted_credentials.user_id = ?"
            params = (owner_user_id,)
        rows = connection.execute(query + " ORDER BY nodes.pool", params).fetchall()
        grouped = {}
        for row in rows:
            pool = row["pool"]
            item = grouped.setdefault(pool, {
                "id": pool, "provider": row["provider"], "model": row["model"],
                "plan": row["plan"], "available_nodes": 0, "total_nodes": 0,
                "daily_capacity": 0, "used_tokens": 0, "available_tokens": 0,
            })
            day, minute = local_clock(row["timezone_offset"], timezone_name=row["timezone_name"])
            used = row["used_tokens"] if row["used_date"] == day else 0
            remaining = max(0, row["daily_cap"] - used)
            item["total_nodes"] += 1
            item["daily_capacity"] += row["daily_cap"]
            item["used_tokens"] += used
            if schedule_allows(row["window_start"], row["window_end"], minute) and remaining > 0:
                item["available_nodes"] += 1
                item["available_tokens"] += remaining
        return grouped

    def available_pools(self, user):
        connection = self.db.connect()
        grouped = self.capacity_pools(connection)
        universal_balance = self.db.balance(connection, user["id"])
        for item in grouped.values():
            item["balance"] = universal_balance
        connection.close()
        return {"balance_scope": "universal", "balance": universal_balance, "pools": list(grouped.values())}

    def model_rates(self):
        rates = []
        media_rates = []
        for provider, config in self.provider_configs.items():
            for model, entry in config["models"].items():
                modality = model_modality(entry)
                if modality == "text":
                    weight, rate_source, capability_tier = model_rate(model)
                    profile = market_profile(provider, model, "text")
                    adjusted_weight = market_adjusted_acu(weight, profile)
                    rates.append({
                        "provider": provider,
                        "model": model,
                        "api_model": model_api_model(entry),
                        "modality": "text",
                        "token_basis": 1000,
                        "base_acu_per_basis": weight,
                        "acu_per_basis": weight,
                        "reference_acu_per_basis": adjusted_weight,
                        "million_tokens_acu": weight * 1000,
                        "tokens_per_acu_numerator": 1000,
                        "tokens_per_acu_denominator": weight,
                        "rate_source": rate_source,
                        "capability_tier": capability_tier,
                        "market_profile": profile,
                    })
                else:
                    acu_per_unit = model_acu_per_unit(entry)
                    profile = market_profile(provider, model, modality)
                    adjusted_acu = market_adjusted_acu(acu_per_unit, profile)
                    media_rates.append({
                        "provider": provider,
                        "model": model,
                        "api_model": model_api_model(entry),
                        "modality": modality,
                        "unit": model_unit(entry),
                        "base_acu_per_unit": acu_per_unit,
                        "acu_per_unit": acu_per_unit,
                        "reference_acu_per_unit": adjusted_acu,
                        "rate_source": "media_unit",
                        "market_profile": profile,
                        "source_url": MEDIA_MODEL_SOURCES.get(provider, MODEL_CATALOG_SOURCES.get(provider, "")),
                    })
        catalog = []
        for provider, model, api_model, input_price, output_price, currency, status in MODEL_CATALOG:
            reference_acu = None
            if input_price is not None and output_price is not None:
                blended_usd = ((float(input_price) * 3 + float(output_price)) / 4) * CATALOG_FX_TO_USD[currency]
                reference_acu = max(1, round(blended_usd * 1000))
            catalog.append({
                "provider": provider,
                "model": model,
                "api_model": api_model,
                "input_price_per_million": input_price,
                "output_price_per_million": output_price,
                "currency": currency,
                "status": status,
                "reference_acu_per_thousand": reference_acu,
                "source_url": MODEL_CATALOG_SOURCES[provider],
            })
        return {
            "version": RATE_VERSION,
            "catalog_version": CATALOG_VERSION,
            "unit": "ACU",
            "balance_scope": "universal",
            "source": "platform_settlement_weight",
            "non_monetary": True,
            "rounding": "ceil",
            "free_tier_earn_ratio": {"numerator": FREE_TIER_EARN_NUMERATOR, "denominator": FREE_TIER_EARN_DENOMINATOR, "basis": "verified_provider_tokens_only"},
            "rates": sorted(rates, key=lambda item: (item["provider"], item["model"])),
            "media_rates": sorted(media_rates, key=lambda item: (item["modality"], item["provider"], item["model"])),
            "hosted_models": {
                provider: [
                    {
                        "name": name,
                        "api_model": model_api_model(entry),
                        "modality": model_modality(entry),
                        "unit": model_unit(entry),
                        **({"acu_per_unit": model_acu_per_unit(entry)} if model_modality(entry) != "text" else {}),
                    }
                    for name, entry in config["models"].items() if model_modality(entry) == "text"
                ]
                for provider, config in self.provider_configs.items()
            },
            "catalog": sorted(catalog, key=lambda item: (item["provider"], item["model"])),
            "plans": PLAN_CATALOG,
            "catalog_methodology": {
                "workload_mix": "75% input + 25% output",
                "usd_index": "1 USD per million blended tokens = 1000 reference ACU per 1000 tokens",
                "market_behavior_index": "final ACU = base ACU * (0.75 + market_score / 200); market_score = 30% popularity + 25% preference + 20% scarcity + 25% quality",
                "fx_to_usd": CATALOG_FX_TO_USD,
                "settlement_unchanged": True,
            },
        }

    def reserve_health(self, user):
        connection = self.db.connect()
        capacity = self.capacity_pools(connection)
        liability_row = connection.execute(
            """SELECT COALESCE(SUM(CASE WHEN balance > 0 THEN balance ELSE 0 END), 0) AS outstanding_acu
               FROM (SELECT user_id, SUM(credits) AS balance FROM ledger_entries GROUP BY user_id)"""
        ).fetchone()
        pending = {
            row["pool"]: int(row["pending_acu"])
            for row in connection.execute(
                """SELECT pool, COALESCE(SUM(reserved_credits), 0) AS pending_acu
                   FROM inference_requests WHERE status IN ('queued', 'running') GROUP BY pool"""
            ).fetchall()
        }
        issuance = {
            row["pool"]: dict(row)
            for row in connection.execute(
                """SELECT pool,
                          COALESCE(SUM(CASE WHEN kind = 'credit' AND credits > 0 THEN credits ELSE 0 END), 0) AS verified_earned_acu,
                          COALESCE(SUM(CASE WHEN kind = 'signup_grant' AND credits > 0 THEN credits ELSE 0 END), 0) AS promotional_issued_acu,
                          COALESCE(SUM(CASE WHEN kind = 'pilot_credit' AND credits > 0 THEN credits ELSE 0 END), 0) AS pilot_issued_acu
                   FROM ledger_entries GROUP BY pool"""
            ).fetchall()
        }
        metadata = {
            row["pool"]: dict(row)
            for row in connection.execute(
                """SELECT pool, MIN(provider) AS provider, MIN(model) AS model, MIN(plan) AS plan
                   FROM nodes GROUP BY pool"""
            ).fetchall()
        }
        pool_ids = sorted(set(capacity) | set(pending) | set(issuance))
        pools = []
        for pool_id in pool_ids:
            available = capacity.get(pool_id, {})
            meta = metadata.get(pool_id, {})
            model = available.get("model") or meta.get("model") or ""
            weight = model_rate(model)[0]
            redeemable = int(available.get("available_tokens", 0)) * weight // 1000
            issued = issuance.get(pool_id, {})
            pools.append({
                "id": pool_id,
                "provider": available.get("provider") or meta.get("provider") or "",
                "model": model,
                "plan": available.get("plan") or meta.get("plan") or "",
                "available_nodes": int(available.get("available_nodes", 0)),
                "available_tokens": int(available.get("available_tokens", 0)),
                "redeemable_acu": None,
                "configured_estimate_acu": redeemable,
                "pending_acu": pending.get(pool_id, 0),
                "verified_earned_acu": int(issued.get("verified_earned_acu", 0)),
                "promotional_issued_acu": int(issued.get("promotional_issued_acu", 0)),
                "pilot_issued_acu": int(issued.get("pilot_issued_acu", 0)),
            })
        outstanding = int(liability_row["outstanding_acu"]) + sum(pending.values())
        estimated = sum(item["configured_estimate_acu"] for item in pools)
        verified = sum(item["verified_earned_acu"] for item in pools)
        promotional = sum(item["promotional_issued_acu"] + item["pilot_issued_acu"] for item in pools)
        connection.close()
        return {
            "as_of": now(),
            "unit": "ACU",
            "reserve_basis": "network_wide_universal_acu",
            "liability_scope": "universal",
            "provider_reconciled": False,
            "transferable": False,
            "cash_redeemable": False,
            "summary": {
                "outstanding_acu": outstanding,
                "redeemable_acu": None,
                "configured_estimate_acu": estimated,
                "coverage_bps": None,
                "verified_earned_acu": verified,
                "promotional_issued_acu": promotional,
            },
            "pools": pools,
        }

    def company_overview(self, user):
        if user.get("role") != "platform_owner":
            raise ApiError(403, "PLATFORM_OWNER_REQUIRED", "仅平台最高管理员可以访问公司控制台")
        connection = self.db.connect()
        try:
            owner = connection.execute("SELECT id, email FROM users WHERE role = 'platform_owner' LIMIT 1").fetchone()
            owner_id = owner["id"] if owner else user["id"]
            company_capacity = self.capacity_pools(connection, owner_id)
            promo_rows = connection.execute(
                """WITH promo AS (
                       SELECT user_id, pool, SUM(credits) AS issued
                       FROM ledger_entries
                       WHERE kind = 'signup_grant' AND credits > 0 AND user_id <> ?
                       GROUP BY user_id, pool
                   ), spent AS (
                       SELECT user_id, -SUM(credits) AS spent
                       FROM ledger_entries
                       WHERE kind = 'debit' AND credits < 0
                       GROUP BY user_id
                   )
                   SELECT promo.pool, SUM(promo.issued) AS issued,
                          SUM(CASE WHEN promo.issued > COALESCE(spent.spent, 0)
                              THEN promo.issued - COALESCE(spent.spent, 0) ELSE 0 END) AS outstanding
                   FROM promo LEFT JOIN spent ON spent.user_id = promo.user_id
                   GROUP BY promo.pool""",
                (owner_id,),
            ).fetchall()
            promotions = {row["pool"]: dict(row) for row in promo_rows}
            treasury = {
                row["pool"]: int(row["balance"])
                for row in connection.execute(
                    "SELECT pool, COALESCE(SUM(credits), 0) AS balance FROM ledger_entries WHERE user_id = ? GROUP BY pool",
                    (owner_id,),
                ).fetchall()
            }
            pool_ids = sorted(set(company_capacity) | set(promotions) | set(treasury))
            pools = []
            for pool_id in pool_ids:
                capacity = company_capacity.get(pool_id, {})
                promo = promotions.get(pool_id, {})
                model = capacity.get("model") or ""
                weight = model_rate(model)[0]
                company_redeemable = int(capacity.get("available_tokens", 0)) * weight // 1000
                outstanding = int(promo.get("outstanding", 0) or 0)
                pools.append({
                    "id": pool_id,
                    "provider": capacity.get("provider", ""),
                    "model": model,
                    "available_nodes": int(capacity.get("available_nodes", 0)),
                    "company_redeemable_acu": None,
                    "configured_estimate_acu": company_redeemable,
                    "promotional_issued_acu": int(promo.get("issued", 0) or 0),
                    "promotional_outstanding_acu": outstanding,
                    "treasury_acu": treasury.get(pool_id, 0),
                    "coverage_bps": None,
                })
            counts = connection.execute(
                """SELECT
                       (SELECT COUNT(*) FROM users) AS users,
                       (SELECT COUNT(*) FROM nodes WHERE status = 'active') AS active_nodes,
                       (SELECT COUNT(*) FROM hosted_credentials WHERE status = 'active') AS active_credentials,
                       (SELECT COUNT(*) FROM access_keys WHERE status = 'active') AS active_access_keys,
                       (SELECT COUNT(*) FROM inference_requests) AS requests"""
            ).fetchone()
            return {
                "as_of": now(),
                "owner_email": owner["email"] if owner else user["email"],
                "role": "platform_owner",
                "reserve_basis": "owner_configured_active_capacity",
                "provider_reconciled": False,
                "counts": dict(counts),
                "pools": pools,
            }
        finally:
            connection.close()

    def revoke_access_key(self, user, key_id):
        connection = self.db.connect()
        changed = connection.execute("UPDATE access_keys SET status = 'revoked' WHERE id = ? AND user_id = ?", (key_id, user["id"])).rowcount
        connection.commit()
        connection.close()
        if not changed:
            raise ApiError(404, "ACCESS_KEY_NOT_FOUND", "调用密钥不存在")
        return {"id": key_id, "status": "revoked"}

    def create_inference(self, user, body, idempotency_key):
        pool = str(body.get("pool", "")).strip()
        prompt = str(body.get("prompt", ""))
        max_tokens = int(body.get("max_tokens", 512))
        request_payload = body.get("request_payload")
        if not pool:
            raise ApiError(400, "MISSING_POOL", "请选择容量池")
        if not prompt:
            raise ApiError(400, "MISSING_PROMPT", "请求消息中没有可发送的文本")
        if max_tokens < 1 or max_tokens > MAX_COMPLETION_TOKENS:
            raise ApiError(400, "INVALID_MAX_TOKENS", "max_tokens 必须在 1–%d 之间" % MAX_COMPLETION_TOKENS)
        model = pool.split("/")[1] if len(pool.split("/")) == 3 else ""
        resolved_model = next((name for config in self.provider_configs.values() for name in config["models"] if slug(name) == model), model)
        weight = model_rate(resolved_model)[0]
        estimated_tokens = max_tokens + estimate_input_tokens(prompt, request_payload) + 4096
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
            if self.db.balance(connection, user["id"]) < reserved:
                raise ApiError(402, "INSUFFICIENT_ACU", "通用 ACU 余额不足")
            connection.execute(
                """INSERT INTO inference_requests
                   (id, requester_id, pool, prompt, max_tokens, reserved_credits, status, idempotency_key,
                    created_at, request_json, rate_per_mille, rate_version)
                   VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, ?, ?, ?, ?)""",
                (request_id, user["id"], pool, prompt, max_tokens, reserved, idempotency_key, now(),
                 json.dumps(request_payload, ensure_ascii=False) if request_payload else None, weight, RATE_VERSION),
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

    def resolve_pool(self, requested_model):
        if requested_model.count("/") == 2:
            return requested_model
        connection = self.db.connect()
        rows = connection.execute(
            "SELECT nodes.pool, nodes.model FROM hosted_credentials JOIN nodes ON nodes.id = hosted_credentials.node_id WHERE hosted_credentials.status = 'active' ORDER BY hosted_credentials.created_at"
        ).fetchall()
        connection.close()
        wanted = slug(requested_model)
        matches = [row["pool"] for row in rows if slug(row["model"]) == wanted]
        if not matches:
            raise ApiError(404, "MODEL_POOL_UNAVAILABLE", "没有可用的同模型容量池")
        return matches[0]

    def claim_hosted(self, request_id):
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            request = connection.execute("SELECT * FROM inference_requests WHERE id = ? AND status = 'queued'", (request_id,)).fetchone()
            if not request:
                connection.rollback()
                return None, None
            stale_cutoff = now() - HOSTED_RUNNING_TIMEOUT
            stale_rows = connection.execute(
                """SELECT inference_requests.*, hosted_credentials.id AS hosted_id,
                          hosted_credentials.timezone_offset, hosted_credentials.timezone_name,
                          hosted_credentials.used_date, hosted_credentials.used_tokens
                   FROM inference_requests
                   LEFT JOIN hosted_credentials ON hosted_credentials.node_id = inference_requests.node_id
                   WHERE inference_requests.status = 'running'
                     AND COALESCE(inference_requests.started_at, inference_requests.created_at) < ?""",
                (stale_cutoff,),
            ).fetchall()
            for stale in stale_rows:
                if stale["hosted_id"] and stale["capacity_reserved_tokens"]:
                    day, _ = local_clock(stale["timezone_offset"], timezone_name=stale["timezone_name"])
                    used = stale["used_tokens"] if stale["used_date"] == day else 0
                    connection.execute(
                        "UPDATE hosted_credentials SET used_date = ?, used_tokens = ? WHERE id = ?",
                        (day, max(0, used - stale["capacity_reserved_tokens"]), stale["hosted_id"]),
                    )
                connection.execute(
                    "INSERT INTO ledger_entries VALUES (?, ?, ?, 'release', ?, ?, NULL, ?)",
                    ("led_" + uuid.uuid4().hex, stale["requester_id"], stale["pool"], stale["reserved_credits"], stale["id"], now()),
                )
                connection.execute(
                    "UPDATE inference_requests SET status = 'failed', error = ?, completed_at = ? WHERE id = ?",
                    ("托管节点执行超时，已自动释放容量锁", now(), stale["id"]),
                )
            rows = connection.execute(
                """SELECT hosted_credentials.*, nodes.provider, nodes.model, nodes.plan, nodes.pool,
                          nodes.license, nodes.scope, nodes.token_hash, nodes.created_at AS node_created_at
                   FROM hosted_credentials JOIN nodes ON nodes.id = hosted_credentials.node_id
                   WHERE hosted_credentials.status = 'active' AND nodes.status = 'active'
                   ORDER BY COALESCE(hosted_credentials.last_used, 0), hosted_credentials.created_at"""
            ).fetchall()
            requested_model = request["pool"].split("/")[1] if request["pool"].count("/") == 2 else ""
            route_meta = connection.execute(
                "SELECT license, scope FROM nodes WHERE pool = ? ORDER BY created_at LIMIT 1", (request["pool"],)
            ).fetchone()
            requested_provider = request["pool"].split("/")[0] if request["pool"].count("/") == 2 else ""
            rows = [
                row for row in rows
                if row["pool"] == request["pool"] and slug(row["model"]) == requested_model and slug(row["provider"]) == requested_provider
                and model_modality(self.provider_configs.get(row["provider"], {}).get("models", {}).get(row["model"], "")) == "text"
                and (not route_meta or (row["license"] == route_meta["license"] and row["scope"] == route_meta["scope"]))
            ]
            selected = None
            request_payload = json.loads(request["request_json"]) if request["request_json"] else None
            estimated = request["max_tokens"] + estimate_input_tokens(request["prompt"], request_payload)
            for row in rows:
                day, minute = local_clock(row["timezone_offset"], timezone_name=row["timezone_name"])
                used = row["used_tokens"] if row["used_date"] == day else 0
                if row["plan"] == "free-tier":
                    completed_calls = connection.execute(
                        "SELECT COUNT(*) FROM receipts WHERE node_id = ? AND created_at >= ?",
                        (row["node_id"], now() - 86400),
                    ).fetchone()[0]
                    running_calls = connection.execute(
                        "SELECT COUNT(*) FROM inference_requests WHERE node_id = ? AND status = 'running'",
                        (row["node_id"],),
                    ).fetchone()[0]
                    if completed_calls + running_calls >= FREE_TIER_DAILY_CALL_LIMIT:
                        continue
                if row["sharing_mode"] == "exclusive":
                    busy = connection.execute(
                        "SELECT 1 FROM inference_requests WHERE node_id = ? AND status = 'running' LIMIT 1",
                        (row["node_id"],),
                    ).fetchone()
                    if busy:
                        continue
                if schedule_allows(row["window_start"], row["window_end"], minute) and used + estimated <= row["daily_cap"]:
                    selected = row
                    break
            if not selected:
                connection.rollback()
                return None, None
            changed = connection.execute(
                "UPDATE inference_requests SET status = 'running', node_id = ?, pool = ?, started_at = ? WHERE id = ? AND status = 'queued'",
                (selected["node_id"], selected["pool"], now(), request_id),
            ).rowcount
            if changed:
                day, _ = local_clock(selected["timezone_offset"], timezone_name=selected["timezone_name"])
                used = selected["used_tokens"] if selected["used_date"] == day else 0
                connection.execute(
                    "UPDATE hosted_credentials SET used_date = ?, used_tokens = ?, last_used = ? WHERE id = ?",
                    (day, used + estimated, now(), selected["id"]),
                )
                connection.execute("UPDATE inference_requests SET capacity_reserved_tokens = ? WHERE id = ?", (estimated, request_id))
                connection.execute(
                    "UPDATE ledger_entries SET pool = ? WHERE request_id = ? AND kind = 'hold'",
                    (selected["pool"], request_id),
                )
            connection.commit()
            if not changed:
                return None, None
            node = {"id": selected["node_id"], "user_id": selected["user_id"], "provider": selected["provider"], "model": selected["model"], "plan": selected["plan"], "pool": selected["pool"], "license": selected["license"], "scope": selected["scope"]}
            return dict(selected), node
        finally:
            connection.close()

    def has_compatible_hosted_route(self, request_id):
        connection = self.db.connect()
        request = connection.execute("SELECT pool FROM inference_requests WHERE id = ?", (request_id,)).fetchone()
        if not request:
            connection.close()
            return False
        requested_model = request["pool"].split("/")[1] if request["pool"].count("/") == 2 else ""
        route_meta = connection.execute(
            "SELECT license, scope FROM nodes WHERE pool = ? ORDER BY created_at LIMIT 1", (request["pool"],)
        ).fetchone()
        rows = connection.execute(
            """SELECT nodes.provider, nodes.model, nodes.pool, nodes.license, nodes.scope FROM hosted_credentials JOIN nodes ON nodes.id = hosted_credentials.node_id
               WHERE hosted_credentials.status = 'active' AND nodes.status = 'active'"""
        ).fetchall()
        connection.close()
        return any(
            row["pool"] == request["pool"] and slug(row["model"]) == requested_model and slug(row["provider"]) == request["pool"].split("/")[0]
            and model_modality(self.provider_configs.get(row["provider"], {}).get("models", {}).get(row["model"], "")) == "text"
            and (not route_meta or (row["license"] == route_meta["license"] and row["scope"] == route_meta["scope"]))
            for row in rows
        )

    def is_hosted_proxy_request(self, request_id):
        connection = self.db.connect()
        row = connection.execute("SELECT request_json FROM inference_requests WHERE id = ?", (request_id,)).fetchone()
        connection.close()
        return bool(row and row["request_json"])

    def call_provider(self, credential, prompt, max_tokens, request_payload=None):
        api_key = self.cipher.decrypt(credential["key_ciphertext"], credential["id"])
        base_url = self.provider_base_url(credential["provider"], api_key, credential["base_url"])
        if credential["protocol"] == "anthropic":
            incoming = (request_payload or {}).get("messages") or []
            messages = [{"role": item["role"], "content": item["content"]} for item in incoming
                        if isinstance(item, dict) and item.get("role") in ("user", "assistant") and isinstance(item.get("content"), str)]
            payload = {"model": credential["api_model"], "messages": messages or [{"role": "user", "content": prompt}], "max_tokens": max_tokens}
            system_messages = [item["content"] for item in incoming if isinstance(item, dict) and item.get("role") == "system" and isinstance(item.get("content"), str)]
            if system_messages:
                payload["system"] = "\n".join(system_messages)
            url = base_url + "/messages"
            headers = {"Content-Type": "application/json", "x-api-key": api_key, "anthropic-version": "2023-06-01"}
        else:
            token_field = "max_completion_tokens" if credential["provider"] == "Xiaomi MiMo" else "max_tokens"
            allowed = {
                "messages", "tools", "tool_choice", "temperature", "top_p", "stop",
                "frequency_penalty", "presence_penalty", "response_format", "parallel_tool_calls",
            }
            payload = {key: value for key, value in (request_payload or {}).items() if key in allowed}
            payload["model"] = credential["api_model"]
            payload["messages"] = payload.get("messages") or [{"role": "user", "content": prompt}]
            payload[token_field] = max_tokens
            payload["stream"] = False
            url = base_url + "/chat/completions"
            headers = {"Content-Type": "application/json", "Authorization": "Bearer " + api_key}
        request = Request(url, data=json.dumps(payload, ensure_ascii=False).encode("utf-8"), headers=headers)
        try:
            with urlopen(request, timeout=180) as response:
                result = json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            detail = error.read(2048).decode("utf-8", "replace")
            raise ApiError(502, "PROVIDER_ERROR", "供应商返回 %s：%s" % (error.code, detail[:400]), provider_status=error.code)
        finally:
            api_key = None
        usage = result.get("usage") or {}
        input_tokens = int(usage.get("prompt_tokens", usage.get("input_tokens", 0)))
        output_tokens = int(usage.get("completion_tokens", usage.get("output_tokens", 0)))
        if input_tokens + output_tokens <= 0:
            raise ApiError(502, "USAGE_MISSING", "供应商回应未包含 token 用量，已拒绝结算")
        return result, input_tokens, output_tokens

    def retry_hosted_assignment(self, credential, node, request_id, action):
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            request = connection.execute("SELECT * FROM inference_requests WHERE id = ? AND status = 'running'", (request_id,)).fetchone()
            hosted = connection.execute("SELECT id, timezone_offset, timezone_name, used_date, used_tokens FROM hosted_credentials WHERE id = ?", (credential["id"],)).fetchone()
            if not request or not hosted:
                connection.rollback()
                return False
            day, _ = local_clock(hosted["timezone_offset"], timezone_name=hosted["timezone_name"])
            used = hosted["used_tokens"] if hosted["used_date"] == day else 0
            connection.execute(
                "UPDATE hosted_credentials SET status = 'invalid', key_ciphertext = ?, used_date = ?, used_tokens = ? WHERE id = ?",
                (self.cipher.encrypt("retired", hosted["id"]), day, max(0, used - request["capacity_reserved_tokens"]), hosted["id"]),
            )
            connection.execute("UPDATE nodes SET status = 'invalid' WHERE id = ?", (node["id"],))
            connection.execute(
                "UPDATE inference_requests SET status = 'queued', node_id = NULL, capacity_reserved_tokens = 0 WHERE id = ?",
                (request_id,),
            )
            connection.execute(
                "INSERT INTO secret_events VALUES (?, ?, ?, ?, ?)",
                ("sec_" + uuid.uuid4().hex, credential["user_id"], credential["id"], action, now()),
            )
            connection.commit()
            return True
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def run_hosted(self, request_id):
        assignment_deadline = time.time() + HOSTED_ASSIGNMENT_WAIT
        while True:
            credential = node = None
            try:
                credential, node = self.claim_hosted(request_id)
                if not credential:
                    compatible = self.has_compatible_hosted_route(request_id)
                    if compatible and time.time() < assignment_deadline:
                        time.sleep(0.5)
                        continue
                    if compatible:
                        self.fail_unassigned(request_id, "同模型节点持续繁忙或当前时段不可用，排队等待已超时")
                    elif self.is_hosted_proxy_request(request_id):
                        self.fail_unassigned(request_id, "没有可用的同模型托管节点")
                    return
                connection = self.db.connect()
                request = connection.execute("SELECT prompt, max_tokens, request_json FROM inference_requests WHERE id = ?", (request_id,)).fetchone()
                connection.close()
                request_payload = json.loads(request["request_json"]) if request["request_json"] else None
                result, input_tokens, output_tokens = self.call_provider(credential, request["prompt"], request["max_tokens"], request_payload)
                self.complete_node(node, {"request_id": request_id, "provider_receipt_id": str(result.get("id") or ("provider_" + uuid.uuid4().hex)), "input_tokens": input_tokens, "output_tokens": output_tokens, "response": result})
                return
            except ApiError as error:
                if node and error.code == "PROVIDER_ERROR" and error.provider_status in (401, 403):
                    if self.retry_hosted_assignment(credential, node, request_id, "provider_auth_failed"):
                        continue
                if node:
                    try:
                        self.fail_node(node, {"request_id": request_id, "error": error.message})
                    except Exception:
                        pass
                return
            except Exception as error:
                if node:
                    try:
                        self.fail_node(node, {"request_id": request_id, "error": str(error)})
                    except Exception:
                        pass
                return

    def fail_unassigned(self, request_id, message):
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            request = connection.execute("SELECT * FROM inference_requests WHERE id = ? AND status = 'queued'", (request_id,)).fetchone()
            if not request:
                connection.rollback()
                return
            connection.execute("INSERT INTO ledger_entries VALUES (?, ?, ?, 'release', ?, ?, NULL, ?)", ("led_" + uuid.uuid4().hex, request["requester_id"], request["pool"], request["reserved_credits"], request_id, now()))
            connection.execute("UPDATE inference_requests SET status = 'failed', error = ?, completed_at = ? WHERE id = ?", (message, now(), request_id))
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def start_hosted(self, request_id):
        thread = threading.Thread(target=self.run_hosted, args=(request_id,))
        thread.daemon = True
        thread.start()

    def openai_chat(self, user, body, idempotency_key):
        if body.get("stream"):
            raise ApiError(422, "STREAMING_NOT_SUPPORTED", "当前尚无实时逐块流式输出，请使用 stream=false")
        messages = body.get("messages") or []
        model = str(body.get("model", "")).strip()
        try:
            requested_max_tokens = int(body.get("max_tokens", body.get("max_completion_tokens", 512)))
        except (TypeError, ValueError):
            raise ApiError(400, "INVALID_MAX_TOKENS", "max_tokens 必须是整数")
        if requested_max_tokens < 1:
            raise ApiError(400, "INVALID_MAX_TOKENS", "max_tokens 必须大于 0")
        max_tokens = min(requested_max_tokens, MAX_COMPLETION_TOKENS)
        def content_text(content):
            if isinstance(content, str):
                return content
            if isinstance(content, list):
                return "\n".join(
                    str(part.get("text") or part.get("content") or "")
                    for part in content if isinstance(part, dict) and isinstance(part.get("text") or part.get("content"), str)
                )
            return str(content or "")
        prompt = next((content_text(item.get("content")) for item in reversed(messages) if isinstance(item, dict) and item.get("role") == "user"), "")
        pool = self.resolve_pool(model)
        created = self.create_inference(user, {
            "pool": pool, "prompt": prompt, "max_tokens": max_tokens, "request_payload": body,
        }, idempotency_key)
        self.start_hosted(created["id"])
        deadline = time.time() + 185
        while time.time() < deadline:
            connection = self.db.connect()
            row = connection.execute("SELECT status, response_json, error FROM inference_requests WHERE id = ?", (created["id"],)).fetchone()
            connection.close()
            if row["status"] == "succeeded":
                response = json.loads(row["response_json"])
                connection = self.db.connect()
                identity = connection.execute(
                    "SELECT provider, model FROM nodes WHERE pool = ? LIMIT 1", (pool,)
                ).fetchone()
                connection.close()
                actual = {
                    "pool": pool,
                    "provider": identity["provider"] if identity else pool.split("/")[0],
                    "model": identity["model"] if identity else pool.split("/")[1],
                }
                if "choices" in response:
                    response["model"] = actual["model"]
                    response["capacitymesh"] = actual
                    return response
                text = "".join(part.get("text", "") for part in response.get("content", []) if isinstance(part, dict))
                return {"id": response.get("id", created["id"]), "object": "chat.completion", "model": actual["model"], "choices": [{"index": 0, "message": {"role": "assistant", "content": text}, "finish_reason": "stop"}], "usage": response.get("usage", {}), "capacitymesh": actual}
            if row["status"] == "failed":
                raise ApiError(502, "INFERENCE_FAILED", row["error"] or "供应商请求失败")
            time.sleep(0.25)
        raise ApiError(504, "INFERENCE_TIMEOUT", "未在限定时间内匹配到可用容量")

    def openai_models(self):
        connection = self.db.connect()
        rows = connection.execute(
            "SELECT DISTINCT nodes.pool FROM hosted_credentials JOIN nodes ON nodes.id = hosted_credentials.node_id WHERE hosted_credentials.status = 'active' ORDER BY nodes.pool"
        ).fetchall()
        connection.close()
        return {"object": "list", "data": [{"id": row["pool"], "object": "model", "owned_by": "capacitymesh"} for row in rows]}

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
                   COALESCE(receipts.input_tokens, 0) AS input_tokens,
                   COALESCE(receipts.output_tokens, 0) AS output_tokens,
                   COALESCE(receipts.input_tokens + receipts.output_tokens, 0) AS tokens,
                   transfers.id AS transfer_id,
                   transfers.memo AS transfer_memo,
                   transfers.tx_hash AS transfer_hash,
                   transfers.previous_hash AS transfer_previous_hash,
                   sender.public_uid AS transfer_sender_uid,
                   sender.email AS transfer_sender_email,
                   recipient.public_uid AS transfer_recipient_uid,
                   recipient.email AS transfer_recipient_email
            FROM ledger_entries
            LEFT JOIN receipts ON receipts.id = ledger_entries.receipt_id
            LEFT JOIN user_transfers transfers
                ON transfers.sender_entry_id = ledger_entries.id
                OR transfers.recipient_entry_id = ledger_entries.id
            LEFT JOIN users sender ON sender.id = transfers.sender_id
            LEFT JOIN users recipient ON recipient.id = transfers.recipient_id
            WHERE ledger_entries.user_id = ?
            ORDER BY ledger_entries.created_at DESC LIMIT 200
            """,
            (user["id"],),
        ).fetchall()
        summary_row = connection.execute(
            """SELECT
                   COALESCE(SUM(credits), 0) AS balance,
                   COALESCE(SUM(CASE WHEN kind IN ('credit', 'signup_grant', 'pilot_credit') AND credits > 0 THEN credits ELSE 0 END), 0) AS earned,
                   COALESCE(SUM(CASE WHEN kind = 'credit' AND credits > 0 THEN credits ELSE 0 END), 0) AS verified_earned,
                   COALESCE(SUM(CASE WHEN kind IN ('signup_grant', 'pilot_credit') AND credits > 0 THEN credits ELSE 0 END), 0) AS promotional,
                   COALESCE(-SUM(CASE WHEN kind = 'debit' AND credits < 0 THEN credits ELSE 0 END), 0) AS spent,
                   COALESCE(-SUM(CASE WHEN kind = 'transfer_out' AND credits < 0 THEN credits ELSE 0 END), 0) AS transferred_out,
                   COALESCE(SUM(CASE WHEN kind = 'transfer_in' AND credits > 0 THEN credits ELSE 0 END), 0) AS transferred_in,
                   COALESCE(-SUM(CASE WHEN kind IN ('hold', 'release') THEN credits ELSE 0 END), 0) AS reserved
               FROM ledger_entries WHERE user_id = ?""",
            (user["id"],),
        ).fetchone()
        summary = {key: int(summary_row[key]) for key in summary_row.keys()}
        universal_balance = summary["balance"]
        connection.close()
        return {"balance_scope": "universal", "balance": universal_balance, "summary": summary, "balances": [{"pool": UNIVERSAL_ACU_ACCOUNT, "balance": universal_balance}], "entries": [dict(row) for row in rows]}

    def resolve_transfer_recipient(self, connection, identifier):
        raw = str(identifier or "").strip()
        if not raw:
            raise ApiError(400, "RECIPIENT_REQUIRED", "请填写收款人 UID、手机号或邮箱")
        if "@" in raw:
            row = connection.execute("SELECT * FROM users WHERE lower(email) = ?", (raw.lower(),)).fetchone()
        elif raw.lower().startswith("usr_"):
            row = connection.execute("SELECT * FROM users WHERE id = ?", (raw,)).fetchone()
        elif raw.upper().startswith(PUBLIC_UID_PREFIX):
            row = connection.execute("SELECT * FROM users WHERE upper(public_uid) = ?", (raw.upper(),)).fetchone()
        else:
            row = connection.execute("SELECT * FROM users WHERE phone = ?", (normalize_phone(raw),)).fetchone()
        if not row:
            raise ApiError(404, "RECIPIENT_NOT_FOUND", "收款账号不存在")
        return row

    def transfer_payload(self, row):
        return {
            "id": row["id"],
            "amount": int(row["amount"]),
            "memo": row["memo"],
            "sender": {"id": row["sender_id"], "uid": row["sender_uid"], "email": row["sender_email"]},
            "recipient": {
                "id": row["recipient_id"],
                "uid": row["recipient_uid"],
                "email": row["recipient_email"],
                "phone": row["recipient_phone"] or "",
            },
            "sender_balance": int(row["sender_balance"]),
            "recipient_balance": int(row["recipient_balance"]),
            "previous_hash": row["previous_hash"],
            "tx_hash": row["tx_hash"],
            "created_at": row["created_at"],
            "network": "capacitymesh_internal_hash_chain",
        }

    def transfer_credits(self, user, body, idempotency_key=""):
        recipient_identifier = body.get("recipient", body.get("recipient_id", ""))
        idempotency_key = str(idempotency_key or "").strip()
        if len(idempotency_key) > 128:
            raise ApiError(400, "INVALID_IDEMPOTENCY_KEY", "幂等键不能超过 128 个字符")
        try:
            amount = int(body.get("amount", 0))
        except (TypeError, ValueError):
            raise ApiError(400, "INVALID_AMOUNT", "转账数量必须是整数")
        memo = str(body.get("memo", "")).strip()
        if amount <= 0 or amount > 1_000_000_000:
            raise ApiError(400, "INVALID_AMOUNT", "转账数量必须在 1 到 1,000,000,000 ACU 之间")
        if len(memo) > 200:
            raise ApiError(400, "MEMO_TOO_LONG", "备注不能超过 200 字")

        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            if idempotency_key:
                existing = connection.execute(
                    """SELECT transfers.*, sender.public_uid AS sender_uid, sender.email AS sender_email,
                              recipient.public_uid AS recipient_uid, recipient.email AS recipient_email,
                              recipient.phone AS recipient_phone,
                              (SELECT COALESCE(SUM(credits), 0) FROM ledger_entries WHERE user_id = transfers.sender_id) AS sender_balance,
                              (SELECT COALESCE(SUM(credits), 0) FROM ledger_entries WHERE user_id = transfers.recipient_id) AS recipient_balance
                       FROM user_transfers transfers
                       JOIN users sender ON sender.id = transfers.sender_id
                       JOIN users recipient ON recipient.id = transfers.recipient_id
                       WHERE transfers.sender_id = ? AND transfers.idempotency_key = ?""",
                    (user["id"], idempotency_key),
                ).fetchone()
                if existing:
                    connection.commit()
                    return self.transfer_payload(existing)
            sender = connection.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
            recipient = self.resolve_transfer_recipient(connection, recipient_identifier)
            if recipient["id"] == sender["id"]:
                raise ApiError(400, "SELF_TRANSFER", "不能给自己转账")
            if self.db.balance(connection, sender["id"]) < amount:
                raise ApiError(409, "INSUFFICIENT_BALANCE", "ACU 余额不足")

            created_at = now()
            transfer_id = "trf_" + uuid.uuid4().hex
            sender_entry_id = "led_" + uuid.uuid4().hex
            recipient_entry_id = "led_" + uuid.uuid4().hex
            previous = connection.execute(
                "SELECT tx_hash FROM user_transfers ORDER BY rowid DESC LIMIT 1"
            ).fetchone()
            previous_hash = previous["tx_hash"] if previous else "GENESIS"
            tx_hash = transfer_hash({
                "id": transfer_id,
                "sender_id": sender["id"],
                "recipient_id": recipient["id"],
                "amount": amount,
                "memo": memo,
                "created_at": created_at,
                "previous_hash": previous_hash,
            })
            connection.executemany(
                "INSERT INTO ledger_entries VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)",
                [
                    (sender_entry_id, sender["id"], UNIVERSAL_ACU_ACCOUNT, "transfer_out", -amount, created_at),
                    (recipient_entry_id, recipient["id"], UNIVERSAL_ACU_ACCOUNT, "transfer_in", amount, created_at),
                ],
            )
            connection.execute(
                """
                INSERT INTO user_transfers (
                    id, sender_id, recipient_id, sender_entry_id, recipient_entry_id,
                    amount, memo, previous_hash, tx_hash, idempotency_key, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    transfer_id,
                    sender["id"],
                    recipient["id"],
                    sender_entry_id,
                    recipient_entry_id,
                    amount,
                    memo,
                    previous_hash,
                    tx_hash,
                    idempotency_key or None,
                    created_at,
                ),
            )
            sender_balance = self.db.balance(connection, sender["id"])
            recipient_balance = self.db.balance(connection, recipient["id"])
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
        return {
            "id": transfer_id,
            "amount": amount,
            "memo": memo,
            "sender": {"id": sender["id"], "uid": sender["public_uid"], "email": sender["email"]},
            "recipient": {"id": recipient["id"], "uid": recipient["public_uid"], "email": recipient["email"], "phone": recipient["phone"] or ""},
            "sender_balance": sender_balance,
            "recipient_balance": recipient_balance,
            "previous_hash": previous_hash,
            "tx_hash": tx_hash,
            "created_at": created_at,
            "network": "capacitymesh_internal_hash_chain",
        }

    def transfer_chain(self, user):
        connection = self.db.connect()
        try:
            rows = connection.execute(
                """
                SELECT transfers.*,
                       sender.public_uid AS sender_uid,
                       sender.email AS sender_email,
                       recipient.public_uid AS recipient_uid,
                       recipient.email AS recipient_email
                FROM user_transfers transfers
                JOIN users sender ON sender.id = transfers.sender_id
                JOIN users recipient ON recipient.id = transfers.recipient_id
                WHERE transfers.sender_id = ? OR transfers.recipient_id = ?
                ORDER BY transfers.rowid ASC
                """,
                (user["id"], user["id"]),
            ).fetchall()
            all_rows = connection.execute("SELECT * FROM user_transfers ORDER BY rowid ASC").fetchall()
        finally:
            connection.close()

        previous_hash = "GENESIS"
        valid_by_id = {}
        for row in all_rows:
            expected_hash = transfer_hash({
                "id": row["id"],
                "sender_id": row["sender_id"],
                "recipient_id": row["recipient_id"],
                "amount": row["amount"],
                "memo": row["memo"],
                "created_at": row["created_at"],
                "previous_hash": row["previous_hash"],
            })
            valid_by_id[row["id"]] = row["previous_hash"] == previous_hash and row["tx_hash"] == expected_hash
            previous_hash = row["tx_hash"]

        chain = []
        for row in rows:
            direction = "out" if row["sender_id"] == user["id"] else "in"
            chain.append({
                "id": row["id"],
                "direction": direction,
                "amount": int(row["amount"]),
                "memo": row["memo"],
                "previous_hash": row["previous_hash"],
                "tx_hash": row["tx_hash"],
                "created_at": row["created_at"],
                "chain_valid": bool(valid_by_id.get(row["id"])),
                "sender": {"uid": row["sender_uid"], "email": row["sender_email"]},
                "recipient": {"uid": row["recipient_uid"], "email": row["recipient_email"]},
            })
        return {
            "network": "capacitymesh_internal_hash_chain",
            "decentralized_ready": True,
            "settlement_scope": "internal_acu_only",
            "chain_valid": all(item["chain_valid"] for item in chain),
            "transfers": chain,
        }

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
        receipt_id = "rcp_" + uuid.uuid4().hex
        connection = self.db.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            request = connection.execute("SELECT * FROM inference_requests WHERE id = ?", (request_id,)).fetchone()
            if not request or request["node_id"] != node["id"]:
                raise ApiError(404, "ASSIGNMENT_NOT_FOUND", "节点未获分配该请求")
            weight = int(request["rate_per_mille"] or MODEL_WEIGHT_PER_MILLE.get(node["model"], 1000))
            actual = ((input_tokens + output_tokens) * weight + 999) // 1000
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
            earned = actual
            entries = [
                ("led_" + uuid.uuid4().hex, request["requester_id"], request["pool"], "release", request["reserved_credits"], request_id, receipt_id, now()),
                ("led_" + uuid.uuid4().hex, request["requester_id"], request["pool"], "debit", -actual, request_id, receipt_id, now()),
                ("led_" + uuid.uuid4().hex, node["user_id"], node["pool"], "credit", earned, request_id, receipt_id, now()),
            ]
            connection.executemany("INSERT INTO ledger_entries VALUES (?, ?, ?, ?, ?, ?, ?, ?)", entries)
            connection.execute(
                "UPDATE inference_requests SET status = 'succeeded', response_json = ?, actual_credits = ?, completed_at = ? WHERE id = ?",
                (json.dumps(response, ensure_ascii=False), actual, now(), request_id),
            )
            hosted = connection.execute("SELECT id, timezone_offset, timezone_name, used_date, used_tokens FROM hosted_credentials WHERE node_id = ?", (node["id"],)).fetchone()
            if hosted:
                day, _ = local_clock(hosted["timezone_offset"], timezone_name=hosted["timezone_name"])
                used = hosted["used_tokens"] if hosted["used_date"] == day else 0
                actual_tokens = input_tokens + output_tokens
                reconciled = max(0, used - int(request["capacity_reserved_tokens"] or 0) + actual_tokens)
                connection.execute("UPDATE hosted_credentials SET used_date = ?, used_tokens = ?, last_used = ? WHERE id = ?", (day, reconciled, now(), hosted["id"]))
            connection.commit()
            return {"status": "settled", "receipt_id": receipt_id, "credits": earned}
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
            hosted = connection.execute("SELECT id, timezone_offset, timezone_name, used_date, used_tokens FROM hosted_credentials WHERE node_id = ?", (node["id"],)).fetchone()
            if hosted and request["capacity_reserved_tokens"]:
                day, _ = local_clock(hosted["timezone_offset"], timezone_name=hosted["timezone_name"])
                used = hosted["used_tokens"] if hosted["used_date"] == day else 0
                connection.execute(
                    "UPDATE hosted_credentials SET used_date = ?, used_tokens = ? WHERE id = ?",
                    (day, max(0, used - request["capacity_reserved_tokens"]), hosted["id"]),
                )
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

    def raw_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length > 1024 * 1024:
            raise ApiError(413, "BODY_TOO_LARGE", "请求体过大")
        return self.rfile.read(length) if length else b""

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
        try:
            self.wfile.write(data)
        except BrokenPipeError:
            pass

    def send_openai_stream(self, result):
        choice = (result.get("choices") or [{}])[0]
        message = choice.get("message") or {}
        chunk_id = result.get("id") or ("chatcmpl_" + uuid.uuid4().hex)
        model = result.get("model") or "capacitymesh"
        created = int(result.get("created") or now())
        chunks = [{"id": chunk_id, "object": "chat.completion.chunk", "created": created, "model": model, "choices": [{"index": 0, "delta": {"role": "assistant"}, "finish_reason": None}]}]
        for key in ("reasoning_content", "content", "tool_calls", "function_call"):
            if message.get(key) is not None:
                chunks.append({"id": chunk_id, "object": "chat.completion.chunk", "created": created, "model": model, "choices": [{"index": 0, "delta": {key: message[key]}, "finish_reason": None}]})
        chunks.append({"id": chunk_id, "object": "chat.completion.chunk", "created": created, "model": model, "choices": [{"index": 0, "delta": {}, "finish_reason": choice.get("finish_reason") or "stop"}], "usage": result.get("usage") or {}})
        data = "".join("data: %s\n\n" % json.dumps(chunk, ensure_ascii=False, separators=(",", ":")) for chunk in chunks)
        data += "data: [DONE]\n\n"
        encoded = data.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache, no-store")
        self.send_header("Connection", "close")
        self.send_header("X-Accel-Buffering", "no")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        try:
            self.wfile.write(encoded)
        except BrokenPipeError:
            pass

    def handle_openai_chat(self, request_id):
        body = self.json_body()
        app = self.server.app
        key = self.headers.get("Idempotency-Key", "").strip() or ("sdk_" + uuid.uuid4().hex)
        result = app.openai_chat(app.access_key_user(self.headers), body, key)
        if body.get("stream"):
            self.send_openai_stream(result)
            return
        result["request_id"] = request_id
        self.send_json(200, result)

    def dispatch(self):
        path = urlparse(self.path).path
        body = self.json_body() if self.command in ("POST", "PUT", "PATCH") else {}
        app = self.server.app
        if self.command == "GET" and path == "/api/health":
            return 200, {"status": "ok", "service": "capacitymesh-api", "time": now()}, {}
        if self.command == "GET" and path == "/api/rates":
            return 200, app.model_rates(), {}
        if self.command == "GET" and path == "/api/membership":
            try:
                user = app.session_user(self.headers)
            except ApiError as error:
                if error.status != 401:
                    raise
                user = None
            return 200, app.membership_offer(user), {}
        if self.command == "POST" and path == "/api/membership/checkout":
            return 201, app.create_membership_checkout(app.session_user(self.headers)), {}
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
            return 200, {"user": app.user_payload(user)}, {}
        if self.command == "POST" and path == "/api/profile":
            return 200, app.update_profile(app.session_user(self.headers), body), {}
        if self.command == "POST" and path == "/api/nodes/enroll":
            raise ApiError(403, "EXTERNAL_NODE_DISABLED", "外部节点回执尚无法验证，已暂停接入")
        if self.command == "GET" and path == "/api/nodes":
            return 200, app.list_nodes(app.session_user(self.headers)), {}
        if self.command == "POST" and path == "/api/credentials":
            return 201, app.create_hosted_credential(app.session_user(self.headers), body), {}
        if self.command == "GET" and path == "/api/credentials":
            return 200, app.list_hosted_credentials(app.session_user(self.headers)), {}
        credential_match = re.match(r"^/api/credentials/(cred_[a-f0-9]+)/status$", path)
        if self.command == "POST" and credential_match:
            return 200, app.set_hosted_status(app.session_user(self.headers), credential_match.group(1), bool(body.get("paused"))), {}
        if self.command == "POST" and path == "/api/access-keys":
            return 201, app.create_access_key(app.session_user(self.headers), body), {}
        if self.command == "GET" and path == "/api/access-keys":
            return 200, app.list_access_keys(app.session_user(self.headers)), {}
        if self.command == "GET" and path == "/api/pools":
            return 200, app.available_pools(app.session_user(self.headers)), {}
        if self.command == "GET" and path == "/api/reserve-health":
            return 200, app.reserve_health(app.session_user(self.headers)), {}
        if self.command == "GET" and path == "/api/admin/overview":
            return 200, app.company_overview(app.session_user(self.headers)), {}
        access_match = re.match(r"^/api/access-keys/(key_[a-f0-9]+)/revoke$", path)
        if self.command == "POST" and access_match:
            return 200, app.revoke_access_key(app.session_user(self.headers), access_match.group(1)), {}
        if self.command == "POST" and path == "/api/nodes/poll":
            raise ApiError(403, "EXTERNAL_NODE_DISABLED", "外部节点任务领取已暂停")
        if self.command == "POST" and path == "/api/nodes/complete":
            raise ApiError(403, "EXTERNAL_NODE_DISABLED", "外部节点自报回执不可用于结算")
        if self.command == "POST" and path == "/api/nodes/fail":
            raise ApiError(403, "EXTERNAL_NODE_DISABLED", "外部节点状态接口已暂停")
        if self.command == "GET" and path == "/api/ledger":
            return 200, app.ledger(app.session_user(self.headers)), {}
        if self.command == "GET" and path == "/api/transfers/chain":
            return 200, app.transfer_chain(app.session_user(self.headers)), {}
        if self.command == "POST" and path == "/api/transfers":
            key = self.headers.get("Idempotency-Key", "").strip()
            return 201, app.transfer_credits(app.session_user(self.headers), body, key), {}
        if self.command == "POST" and path == "/api/inference":
            key = self.headers.get("Idempotency-Key", "").strip()
            if not key:
                raise ApiError(400, "IDEMPOTENCY_KEY_REQUIRED", "缺少 Idempotency-Key")
            result = app.create_inference(app.session_user(self.headers), body, key)
            app.start_hosted(result["id"])
            return 202, result, {}
        if self.command == "GET" and path == "/v1/models":
            app.access_key_user(self.headers)
            return 200, app.openai_models(), {}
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
            self.server.app.maybe_cleanup_sensitive_inference_data()
            if self.command == "POST" and urlparse(self.path).path == "/api/webhooks/stripe":
                result = self.server.app.handle_stripe_webhook(self.raw_body(), self.headers.get("Stripe-Signature", ""))
                result["request_id"] = request_id
                self.send_json(200, result)
                return
            if self.command == "POST" and urlparse(self.path).path == "/v1/chat/completions":
                self.handle_openai_chat(request_id)
                return
            status, payload, headers = self.dispatch()
            payload["request_id"] = request_id
            self.send_json(status, payload, headers)
        except ApiError as error:
            sys.stderr.write("%s api_error %s status=%s\n" % (request_id, error.code, error.status))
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
