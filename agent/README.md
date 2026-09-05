# CapacityMesh 本地容量节点

节点程序从 CapacityMesh 领取与自己容量池完全匹配的请求，在本机调用供应商 API，然后回传模型输出和 token 用量。供应商 API Key 只存在本机环境变量中。

## 启动

```bash
export CAPACITYMESH_SERVER="https://你的域名"
export CAPACITYMESH_NODE_TOKEN="节点注册时只显示一次的令牌"
export PROVIDER_PROTOCOL="openai" # Anthropic 原生协议填 anthropic
export PROVIDER_BASE_URL="供应商 Base URL"
export PROVIDER_MODEL="供应商真实模型 ID"
export PROVIDER_API_KEY="你自己的 API Key"
python3 capacitymesh_agent.py
```

单次验证可加 `--once`。供应商请求失败时，节点会回报失败并释放该请求预占的 ACU。节点仅支持已经在平台注册且许可证允许的 API 容量；个人网页套餐和禁止代理的个人 Token Plan 不得连接。

## 密钥原则

- 不要把 `PROVIDER_API_KEY` 输入网页。
- 不要把密钥写进 Git、截图或日志。
- 节点令牌泄漏后必须立即撤销并重新注册。
