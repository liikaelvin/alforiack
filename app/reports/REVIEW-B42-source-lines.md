# B-42 · `/init/profile` 在成品必崩（运行时读源码查行号）⇒ 改「行号清单」

## 一 · 根因（已复现）

`app/src/adapters/init-profile.ts` 的 `functionLineOf(file, needle)` 用 `readFileSync` **运行时读源码**算行号
（三个文件 `PRESET_GEN_FILE`／`PERSONA_FILE`／`SELF_FILE`）。成品不含 `app/src` ⇒ `product/` 里
`POST /init/profile` 必 `500 {"code":"ENOENT", …product/app/src/core/init/preset-gen.ts}`（改前实测，`_tmp/b42/product.md`）。
这条路径是建档第 ② 步 ⇒ **成品建不了档**。

## 二 · 改法（不把 `app/src` 打进成品）

1. **新增 `app/scripts/gen-source-lines.mjs`**：用与运行时**同一个公式**扫三个源文件的 6 条签名串，算 1 起行号，
   写 `app/data/source-lines.json`（顶层 `generatedAt`／`source:'脚本现算'` ＋ `<file>: {<needle>: <line>}`）；
   签名串查不到 ⇒ exit 1（清单不许悄悄失效）。
2. **新增 `app/src/adapters/source-lines.ts`**：行号解析三步 —— 源码在 ⇒ 现查（开发期不变）；源码不在 ⇒ 读清单；
   两处都无 ⇒ `line:null` ＋ `lineWhy:'产品版无源码且无清单'`（**不编行号、不 0 顶**）。
   `init-profile.ts` 的 `functionLineOf` 改为薄转发；读数摊成 `line/lineWhy/lineFrom`，其中 `lineFrom:'清单'`
   **只在行号来自清单时出现** ⇒ 开发期响应不多一个字段。`ReadingSource extends LineFields`（行号类型 `number|null`）。
3. **`app/scripts/build-product.mjs`**：新增 `[2/9] genSourceLines()`（打包前现算；镜像时随 `app/data` 进成品）；
   `REQUIRED_DATA_FILES` 加 `app/data/source-lines.json`（必需件 5→6）；对账里点名该清单（体积／`generatedAt`／条数）；
   步骤编号 8→9 同步。

## 三 · 三份读数（`_tmp/b42/`）

| 读数 | 关键证据 |
|---|---|
| `dev.md`（①） | 七处来源行号改前＝改后（98／213／314／253／314／233／54）；两份响应 `JSON.stringify` **全等**（13981 字节）。 |
| `product.md`（②③） | 改前 500 ENOENT；改后 **200**（`line=98/213/314…` ＋ `lineFrom:"清单"`）；临时删清单 ⇒ 仍 **200**，七处 `line:null` ＋ `lineWhy:"产品版无源码且无清单"`，值照算（10 维／5 维）。 |
| `ledger.md`（④） | `build-product` exit 0；对账行：`source-lines.json 在（app/data/source-lines.json，467 B；generatedAt=…；source=脚本现算；3 个文件／6 条行号）`。 |
| `gate.md`（⑤⑥） | `check-routes` ROUTES PASS 38/38（含 `POST /init/profile` 200）；`gate.mjs --all` 七步全 PASS、末行 `GATE PASS`。 |

## 四 · 纪律自查

- 成品无 `app/src`（`ls product/app` ⇒ `data dist runtime`）：清单是**数据件**，不是源码。
- 行号查不到 ⇒ `null` ＋ 原因；无编造、无 0 顶。
- 未动 `~/.dsh`；探针真起服务在随机端口，跑完即杀（`kill` ＋ `taskkill /T /F` 兜底）；未写 `app/runtime`。
- 改 `init-profile.ts` 时保持行号净零位移：`axisIdsOf`／`bitsOfProfileAxes`／`personaPositionsOf` 三条签名串的
  首次出现行仍是 54／98／233（开发期读数因此逐字不变）。

## 五 · 一句话

行号从「运行时读源码」改成「打包前现算 ＋ 运行时读清单 ＋ 两处都无则 `null` 带因」：成品能建档，开发期读数逐字不变。
