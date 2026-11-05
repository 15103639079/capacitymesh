# CapacityMesh 部署说明

- 站点目录：`/var/www/capacitymesh`
- Nginx 配置：`/etc/nginx/conf.d/capacitymesh.conf`
- 配置检查：`nginx -t`
- 重载服务：`systemctl reload nginx`
- 健康检查：`curl -I http://127.0.0.1/`
- 推理敏感内容默认保留 30 天，可通过 `CAPACITYMESH_INFERENCE_RETENTION_DAYS` 调整；设为 `0` 可关闭自动清理。
- `capacitymesh-backup.timer` 每日使用 SQLite 在线备份生成压缩文件，默认保留 14 天。

## Pro 会员支付

在 Stripe 创建 USD 8.00/月循环价格（页面同时展示原价 USD 20），把以下变量写入 `/etc/capacitymesh/capacitymesh.env`：

```text
CAPACITYMESH_PUBLIC_URL=https://你的正式域名
CAPACITYMESH_STRIPE_SECRET_KEY=sk_live_...
CAPACITYMESH_STRIPE_WEBHOOK_SECRET=whsec_...
CAPACITYMESH_STRIPE_PRO_PRICE_ID=price_...
```

Stripe Webhook 地址设为 `https://你的正式域名/api/webhooks/stripe`，订阅事件至少勾选 `checkout.session.completed`、`customer.subscription.updated` 和 `customer.subscription.deleted`。服务端会校验 Stripe 签名、8 美元金额、USD 币种和 Price ID；未完成这些配置时前端只展示方案，不会伪造开通成功。

部署脚本不包含默认服务器地址，必须显式传入 SSH 目标和正式域名。正式环境应先申请 TLS 证书并强制跳转 HTTPS；证书和域名未就绪前不要提交真实 API Key、密码或敏感业务数据。

对应游戏版本：[`db3fc39`](https://github.com/15103639079/game-lounge/commit/db3fc3926e136d49b4c756aec9d0908ecbae7ca7)。发布时使用该提交构建游戏。
