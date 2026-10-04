import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// 反代部署：生产挂在 CapacityMesh 同源 /game/ 下（nginx location /game/ → 8790），
// 因此 build 时 base 用 /game/，让打包资源 /game/assets/* 与 /game/tiles/* 命中反代。
// 开发期 base 仍为 /，零干扰本地 npm run dev。
// CM_API 指向 CapacityMesh 服务端；开发默认本地 8787（避免误写生产），需要真连生产时
// CM_API=https://8-210-123-2.sslip.io npm run dev
const CM_API = process.env.CM_API || "http://127.0.0.1:8787";

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  base: command === "build" ? "/game/" : "/",
  server: {
    port: 5190,
    proxy: {
      // 掼蛋联机房间 WebSocket → 游戏房间服务（挪到 8790，避开 CapacityMesh 的 8787）
      "/ws": { target: "ws://localhost:8790", ws: true },
      // CapacityMesh API 同源代理：开发期走本地服务，登录/余额/转账不触发 CORS
      "/api": { target: CM_API, changeOrigin: true },
      "/v1": { target: CM_API, changeOrigin: true },
    },
  },
}));
