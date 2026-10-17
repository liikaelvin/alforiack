# fix-copy —— C4（服务端去 Markdown）＋ C6（手机页以服务端为准）

单件：`fix-copy`（swarm run `run-mvb3mvyl-mzf4`）。只动两处**代码侧**不一致；不动文本口径、不动数据、不新增写入口。

## 一、C4 —— 服务端拒绝语去掉 Markdown 记号

- 文件：`app/src/core/compile/world.ts`（`validateWorld()` 的 `message`，唯一产生地）。
- **替换**（不是补一行）：`**世界两维是强制必选、无默认值**（所有者裁：「…」）——缺：…` ⇒ `世界两维是强制必选、无默认值（所有者裁：「…」）——缺：…`。
  即去掉内容两侧的 `**` **与**外面的全角括号（两者同属 Markdown 强调记号：`**X**` ＋ `（…）`）。
- 同文件 `validateWorld` 的文档注释补一句：`message` 是**明文**（无 Markdown 记号）。
- 未动：**拒绝码三取值**、缺失维顺序、`WORLD_REQUIRED_BY_OWNER`（`app/src/core/compile/world.ts:59` 那个常量）、选项串。

## 二、C6 —— 手机页以服务端为准

- 文件：`app/src/adapters/ui-api-mobile.ts`（页内脚本段）。
- **删**页内自拟句（改前那半句 `—— 还缺：` ＋ 写死的「所有者裁…」全文）。
- **改引用**：拒绝语只从**服务端渲染进页面的** `#world-refusal`（`ui-api-mobile-form.ts` 用
  `validateWorld().message` 渲的同一段明文）里取；页内只按当前所缺维，在 `——缺：` 与
  `。请各挑一类：` 两个锚之间换掉维名，头尾一字不动。
- 新增三个**锚**常量（`REFUSAL_MISSING_ANCHOR`／`REFUSAL_SUFFIX_ANCHOR`／`REFUSAL_COMPLETE_TEXT`）：
  前两个只用于**切**服务端那段明文；第三个＝服务端「两维齐」时那句（`ui-api-mobile-form.ts` 的兜底文案）。
- 取不到 `#world-refusal` 或锚 ⇒ **不静默**：走既有失败面 `showError`，返回 `null`（不发请求）。

## 三、自验（命令 ＋ 退出码 ＋ 尾读数）

| # | 命令 | 退出码 | 尾读数 |
|---|---|---|---|
| 0 | `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无诊断输出（`dist` 按本改动重出） |
| 1 | `"$n" app/selfcheck/check-refusal-copy.mjs` | 0 | `判据=4/4 通过`（① 三档无 Markdown 记号；②③ 页面不含自拟句锚、且含服务端明文；N1／N2 负控**必红有效**） |
| 2 | `"$n" app/selfcheck/check-all.mjs` | 0 | `{"total":121,"passed":102,"failed":0,"skipped":19,"exit":0}` |
| 2 | `"$n" app/selfcheck/check-all.mjs` | 0 | `{"total":121,"passed":102,"failed":0,"skipped":19,"exit":0}` |
| 3 | `"$n" app/selfcheck/check-init-world.mjs` | 0 | 12/12；含「世界门细分码」三档与活链路 |
| 4 | `"$n" app/selfcheck/check-mobile-client.mjs` | 0 | `判据：5/5 通过` |
| 5 | `"$n" app/selfcheck/check-ui-shell.mjs` | 0 | `判据：7/7 通过` |
| 6 | `"$n" app/selfcheck/check-refusal-visible.mjs` | 0 | 负控 A／B／C 全「FAIL（有效）」 |

负控（`check-refusal-copy.mjs` 内置，**必须真红**）：
- **N1**：把 `**` 放回服务端文本 ⇒ 判据① 报 FAIL（`mark=bold(**)`）。
- **N2**：把自拟句锚放回页面文本 ⇒ 判据② 报 FAIL。

## 四、未决项（如实申报）

1. **构建**：`tsc -p app/tsconfig.build.json` 本次**退出码 0**、无诊断输出（编译期约 23:07 曾撞上
   别的 agent 正在改的 `app/src/adapters/ui-api.ts` 而短暂报错，其后彼处已自解；本单两文件始终零报错）。
2. **旧留档未重生**：`app/data/ui-shell-view.html`／`ui-shell-session.json` 是**上一轮实跑的快照**，
   里面那段拒绝语仍是带 `**` 的旧文本。重生要跑 `ui-shell --out-dir app/data`（**不在本单写域**，且会覆盖共享留档）
   ⇒ 留作后续一单，本单不碰。
3. 判据只覆盖「两页都不出现自拟句锚＋页面带服务端明文＋服务端三档无 Markdown 记号」；
   **不**主张「别处没有别的拒绝语副本」—— 未做全仓穷举。
