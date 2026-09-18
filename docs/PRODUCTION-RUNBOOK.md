# CapacityMesh 生产运行手册

## 服务

- 静态站点：`/var/www/capacitymesh`
- API 程序：`/opt/capacitymesh/server/app.py`
- SQLite 数据库：`/var/lib/capacitymesh/capacitymesh.db`
- 托管密钥主密钥：`/etc/capacitymesh/master.key`
- systemd 服务：`capacitymesh-api.service`
- 内部监听：`127.0.0.1:8787`

## 健康检查

```bash
systemctl is-active capacitymesh-api
curl -fsS http://127.0.0.1:8787/api/health
journalctl -u capacitymesh-api -n 100 --no-pager
```

## 安全开关

裸 IP 的 HTTP 环境只开放 `/api/health`。`/api/auth/*`、`/api/nodes/*`、`/api/inference/*` 和 `/api/ledger` 在 Nginx 层返回 `426 HTTPS_REQUIRED`。只能在正式域名、可信 TLS 证书和 HTTPS 强制跳转完成后开放。

供应商 API Key 经 HTTPS 进入服务端，使用独立主密钥做 AES-GCM 加密后才写入数据库。页面不回显明文，应用日志也不得记录 Authorization 头或请求体。应用在调用供应商时必须短暂解密，因此不应宣称“平台管理员绝对无法取得密钥”。上线扩容前应将主密钥迁移至 KMS/HSM，并对解密动作做独立审计。

主密钥必须是 32 字节随机值的 URL-safe Base64 编码，权限建议为 `root:capacitymesh 0640`。不得提交到 Git；如果遗失，已托管密文将无法恢复，用户需重新输入供应商 Key。

## 备份

先让 SQLite 生成一致性备份，再复制到异地存储：

```bash
sqlite3 /var/lib/capacitymesh/capacitymesh.db ".backup '/var/lib/capacitymesh/backup.db'"
```

不要在服务运行时直接复制正在写入的 `.db` 文件。

## 数据不变量

- 余额只由 `ledger_entries` 求和得出。
- 每个请求必须有幂等键。
- `(provider, provider_receipt_id)` 全局唯一。
- 容量节点只能领取与自身 `provider/model/plan` 完全匹配的请求。
- 预占、释放、扣款和贡献贷记在同一数据库事务内完成。
- 托管节点在请求执行前预占当日 token 上限，成功后按真实用量调整，失败则释放。
- 消费者 API Key 只保存 SHA-256 摘要，明文仅在创建时显示一次。
- `CAPACITYMESH_SIGNUP_GRANT_CREDITS=70000000`：每位注册用户仅发放一次通用 ACU 注册赠送；由公司账户承担并在 `signup_grant` 只追加账本与储备健康接口中单独披露，不计作真实贡献收入。
- `CAPACITYMESH_OWNER_EMAIL` 指定唯一平台所有者。服务启动时将匹配账户升级为 `platform_owner`，其他旧所有者会回收为普通成员。变更该配置必须按特权转移事件审计。
- MiMo 凭据按官方前缀选择入口：`sk-` 使用按量 API，`tp-` 使用 Token Plan API。非官方前缀或供应商返回 401/403 的凭据会自动隔离，同一容量池的请求继续尝试下一个节点。
