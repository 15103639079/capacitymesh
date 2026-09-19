# CapacityMesh 领域上下文

## 一句话定义

CapacityMesh 是面向个人开发者、企业与组织的 AI 容量清算网络：把已经完成并可验证的贡献用量结算为 ACU，再用网络当前可用容量兑付未来推理请求。

## 核心术语

- **容量节点（Capacity Node）**：运行在容量提供方环境中的连接器。密钥留在节点本地，只在授权时间、模型与上限内接收请求。
- **贡献窗口（Contribution Window）**：节点允许 CapacityMesh 调度的时间范围，随时可以暂停或撤回。
- **用量事件（Usage Event）**：一次已经完成的模型调用，包含工作区、节点、模型、输入/输出 token、时间与供应商回执。
- **验证回执（Verified Receipt）**：通过真实性、幂等性与授权范围校验的用量事件，是唯一可以生成 ACU 的依据。
- **ACU（AI Capacity Unit）**：长期有效、全模型通用、不可在用户间转让、不可提现，只能兑换 CapacityMesh 模型推理服务的内部记账单位。
- **模型换算率（Model Rate）**：每 1,000 token 对应的 ACU 整数权重，按「模型能力强度 + 大众认可度」分 8 档（250–3,200）。它是模型服务归一化比率，不是利率、赔率、法币汇率或投资价格。
- **账本分录（Ledger Entry）**：只追加的 ACU 增减记录。贡献产生贷记，兑付产生借记；余额必须由分录汇总得出。
- **兑付请求（Redemption Request）**：使用通用 ACU 发起的推理请求。容量必须路由到请求模型的匹配池；无可用节点时失败并释放预占。
- **容量储备（Capacity Reserve）**：平台为 ACU 兑付准备的已签约或预付容量，不包含未经验证的未来闲置额度。
- **覆盖率（Coverage Ratio）**：全网当前活跃可兑付 ACU ÷ 通用 ACU 未兑付余额；逐池容量同时披露，用于发现具体模型供给短缺。
- **路由决策（Routing Decision）**：在质量、授权、价格、到期时间、时区窗口和风险限制下选出的执行节点与模型。

## 不变量

1. 未完成或无法验证的用量不得生成 ACU。
2. 同一供应商回执只能结算一次。
3. ACU 余额只能由只追加账本计算，不能直接覆盖修改。
4. 余额不足时不得创建已确认的兑付借记。
5. 个人订阅窗口（5 小时 / 7 天 / 月度）可接入公共池，但只在真实用量被消耗后才结算 ACU，不预支未来额度；账号密码及绕过供应商限制的容量不得接入；个人 API 账户只有在条款允许代理调度时才可进入公共清算池。
6. 节点撤回后停止接收新请求，但已完成请求仍需完成核验与结算。
7. 所有金额、token 与 ACU 计算在服务端使用整数最小单位，禁止浮点记账。
8. 每笔兑付请求必须保存创建时的换算率与版本，完成结算时禁止改用新版比率。

## 容量来源与调度路由

贡献节点必须声明容量来源（容量来源类型），服务端据此决定许可证与路由目标：

| 来源类型 | 含义 | 许可证 | 可否进公共清算池 |
| --- | --- | --- | --- |
| prepaid | 官方 API 预付余额 | personal-api / organization-authorized | 是 |
| billing | 官方 API 后付费账户 | personal-api / organization-authorized | 是 |
| personal-plan | 个人 Token Plan 套餐（阿里百炼 / 小米 MiMo） | personal-api | 是 |
| authorized-plan | 供应商授权共享套餐（需授权/合同标识） | personal-authorized | 是 |
| team-plan | 团队 Token Plan / 席位套餐 | organization-authorized | 企业工作区内 |

### 供应商端点自动路由

按 API Key 前缀自动选择供应商端点，密钥全程加密托管、永不回显明文：

- 阿里百炼：`sk-sp-` → Token Plan 专属端点 `token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1`；其它 Key → `dashscope.aliyuncs.com/compatible-mode/v1`。
- 小米 MiMo：`tp-` → `token-plan-cn.xiaomimimo.com/v1`；`sk-` → `api.xiaomimimo.com/v1`。

### 调度模式（sharing_mode）

- 路由通道（exclusive）：同一节点同时只承接一个请求（通道锁），适配个人 Token Plan 的限流窗口。
- 公共并发池（shared）：允许同一节点并发承接多个请求。

### 调度范围（scope）

- network（平台公共清算池）：他人发起调用时平台自动匹配节点，密钥不对使用者显示，仅对真实 token 结算 ACU。
- workspace（企业工作区）/ private（仅本人节点）：不进入公共池。

### 实验沙盒

沙盒通道（`sandbox-only` 许可证）默认关闭（`CAPACITYMESH_PERSONAL_PLAN_SANDBOX=0`）。沙盒仅用于测试公共池、自动路由、通道锁与 ACU 结算，使用模拟 token 计量，不提交、不保存、不调用真实密钥。

## 首发边界

- 客户：拥有可授权官方 API 容量的个人开发者、AI 创业公司、代理商和开发团队。
- 支持：明确授权且供应商条款允许调度的 API 或签约算力。
- 支持：个人订阅窗口共享（按真实消耗结算 + 窗口内自动路由）；不支持：账号密码、额度转卖、ACU 现金化、用户间转让、链上发行或公开交易。
- 失败策略：当前没有匹配节点时立即失败并释放预占 ACU；持久排队仍待实现。
