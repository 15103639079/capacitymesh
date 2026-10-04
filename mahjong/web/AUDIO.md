# 牌桌语音与音效

游戏使用浏览器原生能力，不上传录音，也不依赖第三方语音账户：

- `SpeechSynthesisUtterance` 播报中英文动作，优先选择同语言、本地运行且自然度较高的系统声音。
- `Web Audio API` 为摸牌、落牌、过牌、碰杠、轮次、炸弹和胜利生成不同的短音色。
- 浏览器未提供 Web Audio 时，使用运行时生成的 WAV 作为音效回退；两种方式都不包含外部音频文件。
- 声音按钮按“完整播报 → 仅音效 → 静音”循环，选择通过 `cm-game-voice` 在游戏和标签页间同步。
- 中英文严格跟随当前界面语言；切换语言会立即清空上一种语言的待播队列，系统内置机器人名也随语言切换。
- 首次进入牌桌不会补播历史日志，只提醒当前需要玩家处理的出牌、进贡等操作；队列过长时自动丢弃过期播报。

事件覆盖：

- 麻将：摸牌、打牌、过、吃、碰、明杠、暗杠、补杠、立直、补花、自摸、点胡、抢杠胡、流局和包牌。
- 德州扑克：开局、盲注、翻牌、转牌、河牌、过牌、跟注、加注、弃牌、全下和赢取底池。
- 掼蛋：开局、各牌型、不要、炸弹、同花顺、四王、出完、进贡、还贡、轮次结果和整场胜负。

参考资料：

- MDN Web Speech API：https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance
- MDN Web Audio API：https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- Kenney Interface Sounds（CC0，可作为未来录制音效的替换来源）：https://kenney.nl/assets/interface-sounds

当前仓库没有复制 Kenney 或其他第三方音频，因此没有额外素材授权文件或网络加载依赖。
