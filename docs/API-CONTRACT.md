# CapacityMesh MVP API 契约

生产接口统一使用 `/v1`，JSON 字段使用 `snake_case`。所有写操作必须提供 `Idempotency-Key`；访问令牌只能对应一个工作区。

## 身份与工作区

- `POST /v1/auth/session`：创建登录会话。
- `GET /v1/workspaces/current`：获取当前工作区、角色和策略。
- `GET /v1/ledger/balance`：返回已确认余额、预占余额和可用余额。
- `GET /v1/ledger/entries?cursor=&type=`：游标分页读取只追加账本。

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

## 路由与兑付

- `GET /api/rates`：公开返回当前模型换算牌价、版本、整数分母与取整规则；返回值明确标记 `non_monetary: true`。
- `POST /v1/routes/quote`：返回候选模型、预计 ACU、预计成本和报价有效期，不扣余额。
- `POST /v1/redemptions`：按报价预占 ACU 并创建请求。
- `GET /v1/redemptions/{redemption_id}`：读取 `queued/running/succeeded/failed/expired` 状态。
- `POST /v1/redemptions/{redemption_id}/cancel`：仅排队状态可取消并释放预占。

成功时把预占转为确认借记；失败或超时写入释放分录。客户端重试同一幂等键必须得到同一个结果。
每个兑付请求还必须写入 `rate_per_mille` 与 `rate_version`，实际回执按冻结比率结算。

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
