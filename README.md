# 空箱计

手机竖屏的两队猜词游戏。一嗓子全码头都听见，只有自己人知道哪几箱是空的。喊一箱求稳，还是喊两箱赌一把？

打开 `index.html` 就能玩：你和 AI 搭档阿桨，对两个 AI 对手。不联网，不用构建，进度存在本机浏览器里。

- 玩法和另一个备选方案：[docs/设计.md](docs/设计.md)
- 每轮做了什么：[docs/每轮进展.md](docs/每轮进展.md)

## 文件

| 文件 | 作用 |
| --- | --- |
| `js/data.js` | 箱子上的词、吆喝，以及哪句沾哪几个词（`\|` 前是一听就算，后面是勉强算） |
| `js/why.js` | 每处“勉强算”凭什么算，一处一句 |
| `js/engine.js` | 规则。`view` 决定每个座位看得到什么 |
| `js/ai.js` | 内置 AI，只收 `view` 的结果 |
| `js/app.js` `style.css` | 界面和流程 |
| `test/` | 测试。`test/blind/` 是三位评审的盲评原始结果，`merge.js` 说明怎么合成词表 |

改词表时，`js/data.js` 里“勉强算”的词要在 `js/why.js` 补一句理由，否则测试不过。

## 测试

```bash
npm ci
npm test      # 规则、词库、不漏底
npm run sim   # AI 自对弈，看胜率和被截率
npm run play  # 用本机 Chrome 在四种屏幕上点完整局，截图在 test/shots
```

Chrome 不在 `/usr/bin/google-chrome` 时，用环境变量 `CHROME` 指定。
