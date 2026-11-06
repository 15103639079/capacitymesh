# wtosi.com 完整站接入 Cloudflare Tunnel
     
Cloudflare Tunnel 运行在源站机器上；Cloudflare 托管 DNS 和访客 HTTPS。Python API、SQLite 和游戏进程继续运行在源站。香港源站需要单独提供。

将 nginx.conf 用于仅允许 Tunnel 访问的容器网络。配置依赖 api:8787、game:8790 及 /srv/site 静态目录。不要将 8080、8787、8790 发布到公网。若 cloudflared 在宿主机运行，仅将 8080 映射到 127.0.0.1；如果同属容器网络，直接指向 http://web:8080。

根域名路由设为 wtosi.com，保留原始 Host。生产 API 使用独立持久卷保存 SQLite 和主密钥，不复用本地预览数据。房间服务的 CAPACITYMESH_API_HOST 设置为 api，HOST 设置为 0.0.0.0，仅在内部网络开放。

切换域名前验证首页、/api/health、同源登录及 Secure cookie、/game/ 资源、/ws 升级、多人匹配和数据库备份恢复。真实支付和 ACU 押注不属于本次开放范围。

构建最新版游戏后，在平台仓库运行 `deploy/tunnel/package.sh`。将输出的归档上传到已验证的源站，解压后执行 `docker compose up -d --build`。在服务器执行 `curl -fsS -H 'Host: wtosi.com' http://127.0.0.1:8080/api/health` 检查 API；再将 Cloudflare Tunnel 的服务地址指向该机的 `http://127.0.0.1:8080`。备份 platform-data 卷时须同时保留数据库与主密钥。
