# texas-holdem

零差错德州扑克规则引擎 + 好友局服务器。TypeScript，纯内存，可直接跑。

## 快速开始

```bash
npm install
npm test              # 75 项单测（牌力/边池/下注/守恒/e2e）
npm run test:full     # 加上全量 2,598,960 组合对拍（约 15s）
npm run cli           # 终端跑 1 手随机局
npm run cli 50        # 跑 50 手
npm run server        # 启动 REST API（:3111）
```

## 验收状态

| 门禁 | 状态 |
|---|---|
| 牌力评估全量 2,598,960 五张组合双实现对拍 | ✅ 全过 |
| 20 陷阱牌例（轮子顺/三对/两组三条/踢脚链） | ✅ 全过 |
| 边池 12 用例 + 筹码守恒 fuzz 500 组 | ✅ 全过 |
| 下注规则 10 用例（min-raise/短加注/BB option） | ✅ 全过 |
| 3000 手随机局筹码守恒（含 6max/HU/全下） | ✅ 全过 |
| e2e 完整牌局 | ✅ 全过 |

## 架构

```
src/domain/   纯规则核心（零 I/O）
  cards.ts          牌/牌堆（crypto 洗牌）
  evaluator.ts      牌力评估（C(n,5) 枚举 × 定宽 base-14 分数）
  evaluator-scan.ts 独立扫描实现（对拍规格书）
  pot.ts            边池分层 + 死钱 + 超额退还
  betting.ts        下注合法性（min-raise/短加注/不能加注自己）
  player.ts         玩家状态机
src/engine/   游戏流程
  gamestate.ts      状态 + 发牌/盲注/街道
  hand.ts           一局完整流程（下注圈 + 摊牌）
src/api/      REST 接入（薄壳）
src/cli.ts    终端调试
examples/bots 示例机器人
```

## 规则基准（Robert's Rules）

- 按钮轮转（Simplified Moving Button）；单挑按钮 = 小盲
- 最小加注 = 上次加注额（首次 = BB）；短 all-in 不重开下注权
- 不能加注自己；BB option（盲注不算"已行动"）
- 边池递归剥离；超额全压退还；死钱归活跃赢家
- 平分奇数筹码 → 按钮位起第一个赢家
- A-2-3-4-5 轮子顺（5-high）；Q-K-A-2-3 不是顺子

## REST API

```
POST /create        { players:[{id,name,bot?:"rock"|"station"|"random"}], settings?, tableId? }
POST /hands/play    { tableId, hands? }     → 连打 N 手
GET  /gamestatus    ?tableId=               → 桌面状态
GET  /tables
GET  /ping
```

## 代码溯源

| 模块 | adapted from |
|---|---|
| 边池递归/死钱/超额退还 | PokerServer `PlayerUtil` |
| 下注规则/BB option | poker-holdem-engine `payBet` |
| 牌型判定树/边界处理 | Poker-Hand-Evaluator `Room.cs` |
| 盲注结构/按钮轮转 | PokerServer `PokerHandServiceImpl` |
| 洗牌 | ggpoker `deck`（升级为 CSPRNG） |
| REST 资源 | PokerServer `GameController` |
