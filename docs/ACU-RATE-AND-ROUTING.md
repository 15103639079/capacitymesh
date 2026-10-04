# ACU 换算与智能路由说明

本文档说明 CapacityMesh 最核心的两件事：不同大模型 token 如何换算成统一 ACU，以及一次模型请求如何路由到合适的容量池。

## 1. ACU 是什么

ACU 是 CapacityMesh 平台内的统一模型调用权记账单位，不是现金、不是供应商余额，也不承诺提现或交易。它的目标是让不同供应商、不同模型、不同 token 单价的容量可以在平台里公平互换：

- 贡献者把明确授权的 API Key / 企业容量接入平台；
- 平台只在真实请求完成、拿到可审计用量后记账；
- 系统把该模型的 input/output token 按冻结的模型权重折算成 ACU；
- 用户之后可以用通用 ACU 调用任意可用模型，实际消耗按目标模型的冻结权重扣除。

## 2. 结算权重的数据源

后端 `server/app.py` 是唯一结算数据源：

- `MODEL_WEIGHT_PER_MILLE`：显式配置的模型 ACU 权重；
- `model_rate(model)`：没有显式权重时，根据模型能力层级给出默认权重；
- `RATE_VERSION`：当前结算版本；
- `/api/rates`：前端、文档页、路由页统一读取的公开换算牌价。

前端不维护独立结算常量。页面上看到的“Token / ACU 模型换算率”来自 `/api/rates`。

## 3. 换算公式

文本、代码、推理模型目前以 1,000 token 为基础单位：

```text
ACU = ceil(total_tokens * rate_per_mille / 1000)
```

其中：

- `total_tokens = input_tokens + output_tokens`；
- `rate_per_mille` 是请求创建时冻结的模型权重；
- `ceil` 表示向上取整，避免小额请求被四舍五入成 0；
- 每笔请求写入 `rate_per_mille` 和 `rate_version`，后续即使平台更新牌价，也不改变这笔账。

示例：

```text
Qwen3.8 Flash: 350 ACU / 1000 token
Claude Opus 5: 1800 ACU / 1000 token

如果请求实际使用 2,500 token：
Qwen3.8 Flash 消耗 ceil(2500 * 350 / 1000) = 875 ACU
Claude Opus 5 消耗 ceil(2500 * 1800 / 1000) = 4500 ACU
```

图片和视频模型不强行伪装成 token：

```text
图片 ACU = image_count * acu_per_image
视频 ACU = video_seconds * acu_per_second
```

例如：

```text
GPT Image 1: 1600 ACU / 张
Veo 3: 700 ACU / 秒
Sora 2: 900 ACU / 秒
Wan 2.2 Video: 420 ACU / 秒
```

也就是说，ACU 是统一余额，但不同媒体类型有自己的计量单位：文本按 token，图片按张，视频按秒。

## 4. 参考价格目录和真实结算的关系

`MODEL_CATALOG` 是公开参考目录，用来展示主流大模型的价格指数和模型覆盖面。它不是自动结算源。

参考 ACU 的计算口径：

```text
blended_price = 75% * input_price + 25% * output_price
reference_acu_per_thousand = round(blended_price_usd * 1000)
```

含义：

- 参考目录帮助外部理解“为什么这个模型更贵/更便宜”；
- 真实扣费仍由 `MODEL_WEIGHT_PER_MILLE` / `model_rate()` 决定；
- 图片/视频扣费由 `/api/rates.media_rates` 中的 `acu_per_unit` 决定；
- 缺少稳定公开 token 单价的模型，参考 ACU 可以为空，但仍可按能力层级设置平台结算权重；
- 人民币价格会先按 `CATALOG_FX_TO_USD` 转成美元指数，只用于参考展示。

## 4.1 市场行为指数

为了让 ACU 更接近真实世界的模型价值，而不是只按供应商标价死算，平台会给每个模型生成一个 `market_profile`：

```text
market_score = 30% 市场热度 + 25% 用户喜爱程度 + 20% 供需稀缺度 + 25% 质量层级
最终 ACU = 基础 ACU * (0.75 + market_score / 200)
```

解释：

- 市场热度：参考主流聚合目录、排行榜、开发者生态曝光度；
- 用户喜爱程度：偏好强、复用率高、口碑明显的模型会更高；
- 供需稀缺度：视频、旗舰、受限高质量模型稀缺度更高；
- 质量层级：前沿推理、代码、视频一致性、多模态质量越强越高。

这个指数只影响新请求的当前版本换算；历史流水仍保留创建时冻结的 `rate_version` 和 `rate_per_mille`。

## 5. 主流供应商覆盖策略

供应商目录参考网络主流模型聚合目录、排行榜和官方 API 生态，当前下拉已覆盖：

- 国际闭源前沿：OpenAI、Anthropic、Google、xAI；
- 国际开源/开放权重与托管：Meta/Llama 生态（通过 Groq 等托管）、Mistral、Cohere；
- 中国主流模型：Alibaba Cloud/Qwen、DeepSeek、Zhipu AI/GLM、Moonshot AI/Kimi、MiniMax、Volcano Ark/豆包、Baidu AI Cloud/文心、Tencent Hunyuan、01.AI、Baichuan AI、Xiaomi MiMo；
- 搜索/专用模型：Perplexity；
- 高速推理平台：Groq。
- 图片/视频生成：OpenAI GPT Image / Sora、Google Imagen / Veo、Alibaba Qwen Image / Wan、Volcano Seedream / Seedance、MiniMax Hailuo、Stability AI、Runway、Kling、Luma、Pika、Midjourney。

新增供应商时，只需要在后端 `PROVIDER_CONFIGS` 加入 OpenAI-compatible endpoint、协议和模型表。前端会从 `/api/rates.hosted_models` 自动生成供应商和模型下拉。

## 6. 智能路由原则

一次请求不是简单随机选模型，而是分两层：

### 6.1 用户选择目标模型

消费者 API 推荐使用 `/v1/models` 返回的完整 pool id，例如：

```text
alibaba-cloud/qwen3.8-flash/prepaid
anthropic/claude-sonnet-5/billing
```

池 ID 由三部分组成：

```text
provider / model / plan
```

供应商、模型和套餐在执行容量上严格隔离，避免拿 A 模型容量兑付 B 模型请求。

### 6.2 同模型容量池内自动择优

当某个 pool 当前节点不可用或供应商返回认证错误时，服务端会寻找兼容的同模型节点：

- 必须同 provider/model/plan 或同请求池约束；
- 授权范围和 license 兼容；
- 节点处于 active；
- 当前时间在贡献者允许共享窗口内；
- 当日剩余 token 足够；
- 优先选择剩余额度更充足、可立即执行的节点。

这样可以做到：用户调用的是同一个模型池，平台内部自动在多个贡献者节点之间接力，提高可用性，但不跨模型偷换。

## 7. 通用 ACU 与独立容量池的边界

ACU 余额是通用的，容量兑付是分池的：

- 你可以用 Qwen 贡献赚来的 ACU 去调用 Claude、Gemini、OpenAI 等任意可用模型；
- 但真实执行时，Claude 请求只能落到 Claude 对应容量池；
- 如果目标模型没有活跃容量池，路由会失败或排队，而不是拿别的模型冒充；
- 每次消费按目标模型权重扣通用 ACU。

这就是“全平台通用但公平”的关键：账本通用，执行隔离，汇率冻结。

## 8. 对外可讲的一句话

CapacityMesh 把不同大模型的 token 用量折算成统一、可审计、不可提现的 ACU：贡献时按真实用量入账，消费时按目标模型冻结汇率扣账，路由只在授权且同模型的容量池内调度。

## 9. Pro 免费 API 额度（2026-09-29）

有效 Pro 选择 `free-tier` 的官方 API Key 后，仅在真实请求成功并带回供应商 token 用量时入账。贡献与其它合规节点使用同一公开模型换算率；消费者也按目标模型冻结结算率扣费。每天最多调度 20 次，最多 100 万 token；次数不能预先兑换 ACU。使用方须确认供应商允许该免费 API 的第三方调度，不能接入网页账号、赠品账号或规避速率限制。平台目前不能独立核验 API Key 的免费/付费性质，来源类型由贡献者选择，供应商限额仍以实际 API 返回为准。

Pro 只改变接入资格和路由服务等级，不改变历史或当前模型换算率。路由仍严格匹配供应商、模型和容量池，不允许静默替换为低能力模型。

注意：网站的市场行为指数是公开展示参考，现有实际文本结算仍以请求内冻结的 `rate_per_mille` 为准；图片/视频目前只有目录和参考换算，尚无可用的真实媒体执行与回执结算接口，不能通过聊天接口兑付。外部发布时不能把这些目录模型称为已经接通。
