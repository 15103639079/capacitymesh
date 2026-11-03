# CapacityMesh MVP API 契约

生产接口统一使用 `/v1`，JSON 字段使用 `snake_case`。所有写操作必须提供 `Idempotency-Key`；访问令牌只能对应一个工作区。

## 身份与工作区

- `POST /v1/auth/session`：创建登录会话。
- `GET /v1/workspaces/current`：获取当前工作区、角色和策略。
- `GET /v1/ledger/balance`：返回已确认余额、预占余额和可用余额。
- `GET /v1/ledger/entries?cursor=&type=`：游标分页读取只追加账本。
- `GET /api/membership`：公开读取 Pro 方案价格；已登录时同时返回当前会员状态与到期时间。
- `POST /api/membership/checkout`：已登录用户创建 Stripe 月订阅结账会话。当前促销价 USD 8/月，页面标示原价 USD 20；未配置正式支付密钥时返回 `PAYMENTS_NOT_CONFIGURED`。
- `POST /api/webhooks/stripe`：Stripe 签名回调。服务端同时校验签名时效、USD 币种、8 美元金额、指定 Price ID，以及 Checkout Session 是否由平台为该用户签发且尚未消费；按 Stripe event id 幂等处理。
- `POST /api/transfers`：当前试运行接口；已登录用户用 `recipient`（公开 UID、手机号或邮箱）、`amount`、可选 `memo` 发起站内 ACU 转账。成功后返回双方账户、余额、上一笔哈希和本笔 `tx_hash`。
- 游戏结算和网页转账应发送 `Idempotency-Key`。同一付款账户重复提交同一个键时返回原转账与原 `tx_hash`，不重复写入双方账本；键最长 128 个字符。
- `GET /api/transfers/chain`：读取当前用户相关的站内转账哈希链记录，返回每笔 `previous_hash`、`tx_hash` 和 `chain_valid` 校验结果，便于后续扩展为多节点见证或外部审计。

站内转账只改变 CapacityMesh 内部通用 ACU 账本，不提供提现、法币兑换、稳定币锚定、链上发行可转让资产或公开交易能力。未来如果做链上能力，只能先做内部账本哈希锚定与储备证明，不改变 ACU 的闭环服务属性。常见错误包括 `RECIPIENT_NOT_FOUND`、`SELF_TRANSFER`、`INSUFFICIENT_BALANCE`、`INVALID_AMOUNT` 和 `INVALID_PHONE`。

## 容量节点

- `POST /v1/nodes/enroll`：生成一次性节点注册令牌，不接收供应商 API Key。
- `POST /v1/nodes/{node_id}/heartbeat`：报告可用状态、允许模型、速率和贡献窗口。
- `POST /v1/nodes/{node_id}/pause`：停止分配新请求。
- `DELETE /v1/nodes/{node_id}`：撤回节点；保留审计与历史回执。

## 用量核验与贡献结算

- `POST /v1/usage-events`：节点提交已完成调用和供应商回执摘要。
- `GET /v1/usage-events/{event_id}`：读取 `pending/verified/rejected/settled` 状态。
- `POST /v1/usage-events/{event_id}/settle`：内部接口；验证成功后原子写入 ACU 贷记。

用量事件至少包含：`node_id`、`provider`、`model`、`input_tokens`、`output_tokens`、`started_at`、`completed_at`、`provider_receipt_id`、`request_hash`。
贡献任意支持模型都会按该模型当前版本换算率进入同一个通用 ACU 余额；账本分录仍保留来源池，便于审计贡献来自哪个供应商、模型和套餐。

有效 Pro 可以接入供应商条款允许共享的 `free-tier` 官方免费 API。免费额度不会预先生成 ACU；只有真实请求完成并取得供应商用量回执后，才按该模型公开换算率完整入账。非 Pro 创建 `free-tier` 节点返回 `PRO_REQUIRED`。会员身份不会改变模型换算率，也不会产生无回执奖励。

## 路由与兑付

- `GET /api/rates`：公开返回当前模型换算牌价、版本、整数分母与取整规则；返回值明确标记 `non_monetary: true`。
- `POST /v1/routes/quote`：返回候选模型、预计 ACU、预计成本和报价有效期，不扣余额。
- `POST /v1/redemptions`：按报价预占 ACU 并创建请求。
- `GET /v1/redemptions/{redemption_id}`：读取 `queued/running/succeeded/failed/expired` 状态。
- `POST /v1/redemptions/{redemption_id}/cancel`：仅排队状态可取消并释放预占。

成功时把预占转为确认借记；失败或超时写入释放分录。客户端重试同一幂等键必须得到同一个结果。
每个兑付请求还必须写入 `rate_per_mille` 与 `rate_version`，实际回执按冻结比率结算。
ACU 余额不按模型拆分：请求 Claude、OpenAI、Qwen、Gemini、MiMo、Mistral 等任意平台可用模型时，都检查同一个通用 ACU 余额，再按目标模型冻结牌价扣减。底层执行容量仍必须匹配目标模型池；没有真实可用节点时请求失败并释放预占。

## 储备与健康度

- `GET /v1/reserve/health`：返回覆盖率、可用容量、未兑付负债、排队量和数据时间戳。
- 当前试运行实现为已登录会话调用 `GET /api/reserve-health`，按容量池返回 `redeemable_acu`、`outstanding_acu`、`coverage_bps`、已验证入账与历史试用发行。
- 覆盖率低于政策阈值时，新 ACU 生成应降速或暂停，不能只在界面显示警告。
- `GET /api/admin/overview`：仅 `platform_owner` 可读，返回公司储备、历史赠送剩余负债、公司自有 ACU 和全局数量指标；不返回密钥或密文。

## 统一错误

```json
{
  "error": {
    "code": "INSUFFICIENT_ACU",
    "message": "可用 ACU 不足",
    "request_id": "req_...",
    "retryable": false
  }
}
```

必须区分可重试错误、永久拒绝和需要人工审核三类状态；不得把供应商原始密钥或完整敏感响应写入日志。
