# F3：去 6 处上屏 `**`

状态：已完成（源件去记号，6 处；未在渲染层加解析）

## 1. 位置清单（6 处，均已改）

| # | 文件:行 | 原文（记号） | 改后 | 处置 |
| --- | --- | --- | --- | --- |
| 1 | `app/src/core/compile/world.ts`:62 | `**不产生新参数**`（`WORLD_DESCRIPTION_NOTE` 常量值） | `不产生新参数` | 删记号 |
| 2 | `app/src/adapters/ui-api-mobile-form.ts`:45 | `两维**无默认值**` | `两维无默认值` | 删记号 |
| 3 | `app/src/adapters/ui-api-mobile.ts`:118 | `只读查看类**另起一段**` | `只读查看类另起一段` | 删记号 |
| 4 | `app/src/adapters/ui-api-mobile.ts`:120 | `点样例**一键填入**` | `点样例一键填入` | 删记号 |
| 5 | `app/src/adapters/ui-api-mobile.ts`:133 | `页面用**相对路径**调接口` | `页面用相对路径调接口` | 删记号 |
| 6 | `app/src/adapters/ui-api-mobile.ts`:134 | `**不自动回退**` | `不自动回退` | 删记号 |

口径：只删 `**` 字符本体（`replace` 单条 edit，无整行重排、无新增文件）；**未**改成 `<strong>`／**未**在渲染层加 Markdown 解析；页面其余 `<strong>` 标记与文案一字未动。

## 2. 自检件字面匹配预检（改前已做）

- 三个检件 `check-ui-shell.mjs`／`check-debug-page.mjs`／`check-dist-sync.mjs` 里 `**` 只出现在**它们自己的注释**里，**没有**任何断言按字面匹配这 6 处常量。
- 按字面匹配**同段文案**的检件在 `app/verify/check-mobile-samples.mjs`：匹配的是 `一键填入`／`当前选中`／`id="cur"`（正则 `/一键填入/`），**不含** `**` ⇒ 去记号不影响其匹配。改后跑：①「含"一键填入"=true」仍 PASS。

## 3. 渲染面自验（`_tmp/f3/render-check.mjs`，经 `_tmp/f3/build` 临时构建读改后源码）

去掉 `<script>`／`<style>`（其内 JS 注释不上屏）后会渲染的文本面里数 `**`：

```
mobilePage: 命中**=0
worldSection: 命中**=0
stepHeading: 命中**=0
sampleNotice: 命中**=0
worldDescriptionNote: 命中**=0
合计命中**=0   exit=0
```

（未剥 script 时 `mobilePage` 有 19 处 `**`，逐行核对全部落在 `<script>` 内的 JS 注释行 —— 不上屏，未改。）

## 4. 三个检件读数（改后跑，cwd＝工作区根）

```
$ node app/selfcheck/check-ui-shell.mjs     → exit=0  [check-ui-shell] 判据：7/7 通过
$ node app/selfcheck/check-debug-page.mjs   → exit=0  （含负控制 5 条均「FAIL（有效）」）
$ node app/selfcheck/check-dist-sync.mjs    → exit=0  源 .ts=281;dist .js=281;.d.ts=281;.js.map=281 → 一一对应=true
```

写入口仍恰 5 条：`check-debug-page` 第 ⑤ 项「写入口仍恰 5 条（源码取数）」PASS 且其负控制（申报 4 条 ⇒ 必红）报「FAIL（有效）」；`app/src/adapters/ui-api.ts`:112 的 `WRITE_ACTIONS` 未改（5 条）。

## 5. 指纹（改后 sha256）

```
dea8cd1ed82c44ed0d74395cff48584dbce07c9fdbf848494696ab595bacb444  app/src/core/compile/world.ts
9fa0e096a47c47c9dea50b60d4c4f2b279ecbe69875814f4644b3a8ec3f04577  app/src/adapters/ui-api-mobile-form.ts
d479b70e22da0fad3b7372e227d62b98b4073cb87c17b666b52cfe00cb7e38d9  app/src/adapters/ui-api-mobile.ts
```

## 6. 未决项（如实申报，本任务不动）

1. **`app/dist/` 的编译副本仍是旧文本**（`dist/adapters/ui-api-mobile.js` 等仍含这 6 处 `**`）。`app/dist` 不在本任务写域，本任务**未跑构建**；要上屏真干净需跑一次 `tsc -p app/tsconfig.build.json`（归构建／核验方）。`check-dist-sync` 只核文件一一对应（已 PASS），不核内容。
2. **同批文件里另有字面 `**` 出现在 JSON `note` 字段**（`app/src/adapters/ui-api.ts` 175/195/200/205/210/219/226/254/266/274/277/318/351、`app/src/cli/ui-shell.ts` 304/312/331/333/335/345/353）—— 这些行是否上屏取决于各呈现面怎么渲染 `note`，且**不在本任务写域**（F3 单点名 6 处）。**此处缺依据**：是否要把这些一并去记号，需 Lead 裁定。
3. `app/verify/check-mobile-samples.mjs` 现有 2 项 FAIL（⑤ APK 载荷 `client.js:✗`；⑥ 交叉哈希：`ui-api.ts`／`cli/ui-shell.ts`／`cli/mobile-client-smoke.ts`／`cli/stage107.ts` 异值）。该件不在本任务证据契约内；⑥ 的比对集合**不含**本任务改的三个文件，⑤ 与文案无关。失败原因归属不属本任务判断。
