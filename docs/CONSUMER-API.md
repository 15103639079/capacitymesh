# CapacityMesh 使用者 API

## 如何获得调用权

1. 用邮箱注册并登录 `https://8-210-123-2.sslip.io/`。
2. 进入“智能路由”，点击“生成 API Key”。
3. 立即保存 `cm_...` 密钥；服务端只保存摘要，之后无法再查看明文。
4. 每个账户注册时获得一次性 `70,000,000 ACU`，只能在 `xiaomi-mimo/mimo-v2.5-pro/prepaid` 容量池使用。

## 查看当前容量池

```bash
curl https://8-210-123-2.sslip.io/v1/models \
  -H "Authorization: Bearer cm_YOUR_KEY"
```

## 调用聊天接口

```bash
curl https://8-210-123-2.sslip.io/v1/chat/completions \
  -H "Authorization: Bearer cm_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: your-unique-request-id" \
  -d '{
    "model": "xiaomi-mimo/mimo-v2.5-pro/prepaid",
    "messages": [{"role": "user", "content": "你好"}],
    "max_tokens": 512,
    "stream": true
  }'
```

`model` 建议使用 `/v1/models` 返回的完整容量池 ID。供应商、模型和套餐三者严格隔离，不会跨池扣费。

## 当前限制

- 兼容 OpenAI Chat Completions 的非流式与 `stream: true` SSE 流式请求。当前流式响应会在上游请求完成后输出标准 `chat.completion.chunk`，并以 `[DONE]` 结束。
- 没有对应池余额时返回 `402 INSUFFICIENT_ACU`。
- 当前时段无可用贡献节点时返回 `502 INFERENCE_FAILED`。
- 调用密钥可在网页中随时撤销。
