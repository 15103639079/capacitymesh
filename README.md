# 🎰 游戏大厅 · Game Lounge

一个统一入口的在线棋牌大厅，包含三个完整游戏，中英双语界面。

**一个大厅 · 三张桌子 · 打开即玩**

| 游戏 | 玩法 | 特性 |
|---|---|---|
| 🀄 **麻将** | 四人对战 | 6 套地方规则可定制 · 吃碰杠胡 · 定缺 · 血战 · 包牌 · 断线续局 |
| ♦️ **德州扑克** | 6 人桌 · 盲注 5/10 | 实时牌力与胜率 · 跟注加注 · 自动计时 · 全下 |
| 🃏 **掼蛋** | 四人两队 · 从 2 打到 A | 进贡还贡 · 抗贡 · 接风 · 万能牌 · 同花顺 · 联机房间 |

## 快速开始

```bash
# 麻将 / 大厅 Web（含三个游戏）
cd mahjong/web
npm install
npm run dev          # http://localhost:5173

# 联机房间服务（三个游戏共用）
npm run server       # http://localhost:8790/game/ · ws://localhost:8790/ws

# 一键起 Web + 房间服务
npm run serve
```

## 运行测试

```bash
cd mahjong && npm install && npm test     # 麻将引擎 102 个用例
cd guandan && npm install && npm test     # 掼蛋规则引擎
cd texas-holdem && npm install && npm test # 德州引擎（评估/边池/筹码守恒）
```

## 目录结构

```
mahjong/         麻将引擎 + 游戏大厅 Web（三合一入口）
  src/domain/    牌型 / 向听 / 和牌判定
  src/engine/    地方规则 RuleSet · 番种 · 对局状态 · AI
  web/src/       游戏大厅 App.tsx + 三个游戏的 UI
  web/server/    联机房间 WebSocket 服务
guandan/         掼蛋规则引擎（types / deck / rules / arrange / bot / engine）
texas-holdem/    德州扑克引擎（cards / evaluator / equity / betting / pot）
```

三合一大厅的 UI 直接复用 `guandan/` 与 `texas-holdem/` 的引擎源码（零重复），因此三个目录需保持同级。

## 亮点

- **地方规则即配置**：麻将的每一处地方玩法（花牌、定缺、血战、包牌…）都是 `RuleSet` 里的一个开关/数字/番表，换一个地方 = 换一份配置，UI 里可任意微调
- **断线续局**：麻将与掼蛋通过序列化/回放实现刷新页面精确恢复牌局；德州用「发牌种子 + 操作录像」重建同一手牌
- **实时辅助**：德州扑克显示牌力等级与 Monte Carlo 胜率；麻将与掼蛋有出牌提示
- **好友房与匹配**：三个游戏共用 WebSocket 房间大厅，支持房间条件、准备状态、自动匹配和邀请链接
- **断线恢复**：异常断线保留座位 45 秒，以随机恢复凭证续接玩家身份、动作序号和最新牌面快照
- **中英文牌桌语音**：逐动作播报摸打、吃碰杠胡、下注、炸弹和结算；优先本地自然语音，并为不同动作生成匹配音效与 WAV 回退
- **统一显示模式**：与 CapacityMesh 共用 `capacitymesh:theme`，护眼浅色、深色和跟随设备会跨页面、跨标签同步
- **ACU 安全边界**：当前可运行 0 ACU 休闲局；非零 ACU 房在服务端权威引擎与赛前托管完成前禁止开局和扣款

## 与 CapacityMesh 同源运行

生产环境把游戏大厅挂在 CapacityMesh 的 `/game/`，并把 `/ws` 转发到房间服务。游戏通过同源 `cm_session` 读取平台登录状态，不需要再次登录：

```text
CapacityMesh /api/*  → 8787
游戏 /game/*         → 8790
房间 /ws             → 8790
```

## 致谢

- 掼蛋规则引擎改编自 [LiUshin/GuanDanInOffice](https://github.com/LiUshin/GuanDanInOffice)，界面风格参考 [Algovate/guandan](https://github.com/Algovate/guandan)，规则参考《竞技掼蛋竞赛规则（试行）》
- 麻将牌面素材见 `mahjong/web/public/tiles/CREDIT.md`

## License

MIT
