# weavetoken Cloudflare 免费迁移版

已发布到 https://wtosi.com/ ，测试地址为 https://preview.wtosi.com/ 。使用目标账户内的亚太 D1 和 SQLite Durable Objects，关闭 workers.dev。现有 Python 和 Node 本地版本继续独立运行。

2026-11-06 正式域名验收：HTTPS 首页、游戏大厅、健康检查返回 200；随机测试账户注册、读取零余额账本、退出、旧会话拒绝、重新登录均通过；四客户端分档匹配、开局、快照隔离、断线恢复、动作防重放通过。线上转账接口已部署，扣款并发与回滚使用本地 D1 合成额度验证，未向正式账本注入额度。

已验证：
- 邮箱注册、登录、退出和会话轮换；账本只允许当前账户读取。
- D1 转账在同一批次事务提交借贷和审计记录。并发超额请求被拒绝，幂等键重复使用不会二次扣款。
- Durable Objects 运行好友房和分档匹配，存储房间状态及重连信息。四客户端测试验证匹配、开局、快照隔离、重连和动作防重放。房主仍运行游戏引擎，不支持真实 ACU 押注。
- 同源静态首页、游戏大厅、API 与 WebSocket 路由已在本地 Wrangler 检查。

## 本地验收

先在游戏目录执行 `npm run build`，再在平台仓库执行 `deploy/cloudflare/prepare-assets.sh`。
从 `deploy/cloudflare` 运行以下命令（仅使用本地数据）：

```sh
npm exec --yes --package=wrangler@4.158.0 -- wrangler d1 migrations apply weavetoken --local --persist-to /tmp/weavetoken-d1-local
npm exec --yes --package=wrangler@4.158.0 -- wrangler dev --local --port 8798 --persist-to /tmp/weavetoken-d1-local
```

从平台仓库运行 `node --test deploy/cloudflare/worker.test.mjs` 和 `node deploy/cloudflare/transfers.smoke.mjs`。
房间测试：`SMOKE_WS_MODULE="$HOME/Desktop/game-lounge/mahjong/web/node_modules/ws" node deploy/cloudflare/rooms.smoke.mjs`。

## 发布验收门槛

1. 发布前运行 check-account.sh，验证 wtosi.com 所在账户。禁止使用其他账户发布。
2. 已用 preview.wtosi.com 验证注册与联机后绑定正式域名；密码使用服务端独立 pepper + PBKDF2 100000 次。AUTH_PEPPER 保存在 Worker Secret，不得重置，否则已有密码无法校验。
3. 目前容量贡献、真实模型调度、会员支付等 API 未迁移，返回明确的 501，不可作为完整版宣称开放。
4. 切换正式域名之前检查现有解析和回滚方案。不得将本地测试账户、测试数据、密钥或 Wrangler 缓存上传生产。

## 邀请内测

2026-11-06 启用 BETA_MODE=closed。邮箱名单存放 Worker Secret BETA_EMAILS（逗号分隔），名单外注册、登录、会话读取与联机均拒绝。静态页面与单机练习仍可查看。国际手机号使用 +国家区号格式，支持 00 前缀归一化；格式校验不代表短信验证。

官方邮箱登记在 official_designations，未注册时为 pending；只有核对用户本人注册后的 UID 才绑定 user_id 与管理角色，不以邮箱文本自动授予权限。任务发布和福利发放后台尚未实现。

## 模型目录与参考 ACU

Worker 每 6 小时从 OpenRouter 公共模型接口同步一次，D1 记录最后一次成功的结果。首次部署使用随代码发布的目录快照；上游失败保留旧目录，超过 12 小时提示上次成功同步时间。目录中的 OpenRouter 路由报价不是直连厂商报价，缺价不生成比例。新模型显示为参考，换算以原目录的 3:1 输入/输出加权公式估算，不能用来自动更新已有结算权重。真实模型调度仍未开放。

模型试跑：目录中带 OpenRouter 路由 ID 的文本模型可以用内测用户自己的 OpenRouter 密钥发起一次调用。试跑需要有效会话和同源请求，密钥只在该次请求使用，不写数据库或日志。该功能不扣 ACU、不向共享池贡献额度；供应商端可能按自身规则收费。

游戏构建来源：game-lounge 提交 `e2a523e`。联机只允许满桌真人，练习筹码可自定义，10 万起、不设业务上限，整桌总额须能精确表示；匹配按游戏及精确数额分队列。

## 联机 ACU 自动结算（本地开发，未启用）

`game-escrow.mjs` 是内部账本事务，不接受浏览器提交赛果。开局锁定所有玩家确认的额度，任一余额不足整桌回滚。裁判提交零和净额时，解锁与实际输赢同批写入，并在 `game_escrows` 保存可核对赛果；每人最多损失自己的锁定额。同一赛果重试返回原结果，结算与取消不能同时成功。`node --test deploy/cloudflare/game-escrow.test.mjs` 使用隔离 SQLite 测试数据验证这些条件。

仍需实现服务端牌局裁判和每位玩家确认、超时解锁、账本展示与云端 D1 端到端验收。房主端提交的快照不能作为扣款依据；未完成前不得将真实 ACU 档位开放给线上用户。0006 尚未部署。
