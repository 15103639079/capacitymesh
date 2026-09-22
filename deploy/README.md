# CapacityMesh 部署说明

- 站点目录：`/var/www/capacitymesh`
- Nginx 配置：`/etc/nginx/conf.d/capacitymesh.conf`
- 配置检查：`nginx -t`
- 重载服务：`systemctl reload nginx`
- 健康检查：`curl -I http://127.0.0.1/`

当前使用公网 IP 提供 HTTP 预览。绑定正式域名后，应申请 TLS 证书并强制跳转 HTTPS；在此之前不要在页面中提交真实 API Key、密码或敏感业务数据。
