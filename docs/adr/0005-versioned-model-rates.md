# ADR-0005：版本化 Token / ACU 模型换算率

- 状态：已接受
- 日期：2026-09-15（2026-09-19 修订：按模型能力 + 大众认可度扩为 8 档，覆盖 80 个模型）

## 决策

1. 模型换算率以“每 1,000 token 兑换多少 ACU”的整数权重表示，结算使用向上取整。
2. 后端 `MODEL_WEIGHT_PER_MILLE` 是唯一结算数据源；前端从 `/api/rates` 读取，不再维护独立常量。
3. 每笔请求创建时写入 `rate_per_mille` 和 `rate_version`，完成时继续使用该冻结比率。
4. 换算率用于归一化不同模型的服务消耗，不表示利率、赔率、投资收益、供应商售价或与任何法币的兑换价。
5. 比率变更必须同时更新版本号、测试和变更说明，已创建请求不受影响。

## 权重档位（2026-09-19 起）

权重 = 每 1,000 token 兑换的 ACU，按「模型能力强度 + 大众认可度」分 8 档：

| 档位 | 权重范围 | 代表模型 |
|---|---|---:|---|
| S+ 顶流旗舰 | 3,000–3,200 | GPT-5.6 Cyber、GPT-6 Astra、Claude Fable 5.1 |
| S 旗舰 | 2,200–2,500 | Claude Opus 5、Grok 4.6、Gemini 3.1 Pro、Doubao Seed Evolving |
| A+ 高端 | 1,800–2,200 | GPT-5.6 Sol、Claude Sonnet 5、Qwen3.8 Max、DeepSeek V4 Pro、Kimi K3 |
| A 主流 | 1,100–1,800 | GPT-5.6 Terra、GPT-4o、GLM-5 Turbo、MiMo-V2.5-Pro |
| B 标准 | 800–1,500 | Claude Haiku 4.5、Mistral Large 3、Command A+ |
| C 轻量 | 500–900 | GPT-4o mini、Gemini 3.5 Flash、DeepSeek V4 Flash |
| D 经济 | 300–600 | GPT-5.6 Luna、Qwen3 Coder Flash、Ministral 3 14B |
| E 超轻 | 250–450 | Qwen3-Flash、Ministral 3 3B、Gemini 1.5 Flash |

完整 80 模型牌价由后端 `MODEL_WEIGHT_PER_MILLE` 维护，通过 `/api/rates` 对外发布。
