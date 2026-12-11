# 掼蛋 · GuanDan

一个完整的单机掼蛋小游戏：你 + AI 搭档 vs 两个 AI，从 2 打到 A。

## 玩法与规则

- 四人两队（你和北家一队），两副牌 108 张
- **升级**：头游所在队升 1 级（保级）/ 2 级（三游）/ 3 级（双扣）；打到 A 并连胜两局获胜
- **牌型**：单张、对子、三张、三带二、顺子、三连对、钢板、炸弹（4+）、同花顺、天王炸
- **大小**：天王炸 > 同花顺 > 6+炸 > 5炸 > 4炸 > 其他牌型（同型比大小）
- **万能牌**：红心级牌可当任意牌
- **进贡/还贡**：双下时末游进贡最大牌给头游（三游给二游）；还贡须 ≤10 且非级牌
- **抗贡**：进贡方手握双大王可免贡
- **接风**：出完牌的玩家的对家获得先手

## 开发

```bash
npm install
npm run dev      # http://localhost:5199
npm test         # 规则引擎单元测试
npm run build    # 产出 dist/
```

## 代码来源

核心规则引擎（牌型判定、比较、理牌、AI）改编自
[LiUshin/GuanDanInOffice](https://github.com/LiUshin/GuanDanInOffice)
（`src/shared/rules.ts` / `arrange.ts` / `bot.ts` / `deck.ts`），
对局流程改编自其 `src/server/game.ts` + `match.ts`，
界面风格参考 [Algovate/guandan](https://github.com/Algovate/guandan)。
规则参考《竞技掼蛋竞赛规则（试行）》。

## 结构

```
src/game/        规则引擎（types/deck/rules/arrange/bot/engine）
src/components/  扑克牌 UI
src/App.tsx      主界面与操作
```
