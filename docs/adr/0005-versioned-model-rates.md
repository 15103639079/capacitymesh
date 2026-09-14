# ADR-0005：版本化 Token / ACU 模型换算率

- 状态：已接受
- 日期：2026-09-15

## 决策

1. 模型换算率以“每 1,000 token 兑换多少 ACU”的整数权重表示，结算使用向上取整。
2. 后端 `MODEL_WEIGHT_PER_MILLE` 是唯一结算数据源；前端从 `/api/rates` 读取，不再维护独立常量。
3. 每笔请求创建时写入 `rate_per_mille` 和 `rate_version`，完成时继续使用该冻结比率。
4. 换算率用于归一化不同模型的服务消耗，不表示利率、赔率、投资收益、供应商售价或与任何法币的兑换价。
5. 比率变更必须同时更新版本号、测试和变更说明，已创建请求不受影响。

## 初始版牌价

| 供应商 | 模型 | 1,000 token 兑换 ACU |
|---|---|---:|
| Alibaba Cloud | Qwen3-Flash | 350 |
| Alibaba Cloud | Qwen3-Max | 1,200 |
| Xiaomi MiMo | MiMo-V2.5 | 700 |
| Xiaomi MiMo | MiMo-V2.5-Pro | 1,100 |
| Google | Gemini 1.5 Flash | 450 |
| Anthropic | Claude 3.5 Sonnet | 1,600 |
| OpenAI | GPT-4o mini | 600 |
| OpenAI | GPT-4o | 1,800 |
| Mistral | Mistral Large | 900 |
| Cohere | Command R+ | 700 |
