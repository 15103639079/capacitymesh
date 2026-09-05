# CapacityMesh 生产运行手册

## 服务

- 静态站点：`/var/www/capacitymesh`
- API 程序：`/opt/capacitymesh/server/app.py`
- SQLite 数据库：`/var/lib/capacitymesh/capacitymesh.db`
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
