# CapacityMesh 使用者 API

## 如何获得调用权

1. 用邮箱注册并登录 `https://8-210-123-2.sslip.io/`。
2. 进入“智能路由”，点击“生成 API Key”。
3. 立即保存 `cm_...` 密钥；服务端只保存摘要，之后无法再查看明文。
4. 通过已验证贡献获得通用 ACU。贡献任意受支持 API 容量赚到的 ACU，都可以按目标模型的 Token / ACU 牌价调用平台内任意当前可用模型；新账户不再自动发放无储备支撑的 ACU。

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

`model` 建议使用 `/v1/models` 返回的完整容量池 ID。供应商、模型和套餐三者在执行容量上严格隔离，但扣费统一使用账户的通用 ACU 余额：你可以用 Qwen 贡献赚来的 ACU 去调用 Claude / OpenAI / Gemini 等可用模型，实际消耗按目标模型请求创建时冻结的 `rate_per_mille` 与 `rate_version` 计算。

## 当前限制

- 兼容 OpenAI Chat Completions 的非流式与 `stream: true` SSE 流式请求。当前流式响应会在上游请求完成后输出标准 `chat.completion.chunk`，并以 `[DONE]` 结束。
- 通用 ACU 余额不足时返回 `402 INSUFFICIENT_ACU`。
- 当前时段无可用贡献节点时返回 `502 INFERENCE_FAILED`。
- 调用密钥可在网页中随时撤销。
