# fix-lines2 —— 修 400 行红线（`ui-api-mobile.ts`／`registry.ts`）

取数日／改后（本机实测）：`app/src` 共 283 个 `.ts`，`check-code-health` 六条全 PASS、负控制全有效。

## 一、两件改后行数（改前 → 改后）

| 文件 | 改前 | 改后 | 处置 |
|---|---|---|---|
| `app/src/adapters/ui-api-mobile.ts` | 426 | **372** | 搬出 §⑥ 段构件 53 行 → 新文件 `ui-api-mobile-boot.ts`（62 行），原文件改 `import` |
| `app/src/core/protection/registry.ts` | 408 | **395** | 搬出「口径声明」13 行 → 新文件 `registry-notes.ts`（20 行），原文件改 `export … from` 再出口 |

`wc -l` 口径（含末尾换行）与 `check-code-health` 的 `split(/\r?\n/).length` 口径一致（后者＝行数+1，均 < 400）。

## 二、sha256 指纹（改后）

```
4b445b7bea54900041a5793fb8da11419919d6bba022ca29feee0d6861ba0214  app/src/adapters/ui-api-mobile.ts
6c0040a707040fef179f2a52f5adc1170e15d03d985c2b6e82519da654ad64f9  app/src/adapters/ui-api-mobile-boot.ts
7a606717ede799b1e84f6c86ef479f4a2b8c5a9054ef2c34b7d2a99fcd34fb92  app/src/core/protection/registry.ts
24029a92b9e9c829df6e847e8a2b872c9ed8bc6b7d52cb3566a98414563fa68e  app/src/core/protection/registry-notes.ts
```

## 三、拆分口径（**只搬不写**：逐行机械搬运，一字未改）

- `ui-api-mobile.ts`：原 373–425 行（`mobilePageScriptActionsAndBoot`，53 行）**整块逐字**搬到 `ui-api-mobile-boot.ts`（头部 6 行说明 ＋ 原块 ＋ `export`）。
  原文件 `import { mobilePageScriptActionsAndBoot } from './ui-api-mobile-boot.js';` **顶替原第 87 行那个空行**（净增 0 行）⇒ **1–372 行行号与内容一个都没动**。
- `registry.ts`：原 395–407 行（`REGISTRY_FIELD_NOTE`／`REGISTRY_NOTE` 两条**说明文本**）**整块逐字**搬到 `registry-notes.ts`；原文件 395 行改为
  `export { REGISTRY_FIELD_NOTE, REGISTRY_NOTE } from './registry-notes.js';` ⇒ 1–394 行行号与内容未动，对外出口（含 `core/protection/index.ts`）一个没少。
- 为什么这样切（受既有「读源文本」的自检约束，不是自由选择）：`registry.ts` 被 `check-miss-safety2/3/4`、`check-invariants-safety` 等**按文本**断言登记项 id；
  `ui-api-mobile.ts` 被 `check-mobile-client` ⑥（隧道后缀正则）、`check-mobile-samples`（`一键填入`／`id="cur"`／`当前选中`）、`check-init-world`（`env_nature` 命中）、
  `check-static`（`…ui-api-mobile.ts:140`）**按文本/行号**断言 ⇒ 只搬这两处不动这些判据的文本，且行号保持原位。

## 四、自验命令与读数（均为本机实跑，命令都在工作区根执行；`$n`＝捆绑 Node）

| # | 命令 | 退出码 | 末段读数 |
|---|---|---|---|
| 1 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --outDir <abs>/_tmp/fix-lines2/out-after --declaration false --sourceMap false` | **0** | 无诊断输出（类型检查全过；含两个新文件的 NodeNext 解析） |
| 2 | `$n app/selfcheck/check-code-health.mjs --json _tmp/fix-lines2/code-health.json` | **0** | `① 越线=[]`（文件=283）／`② 债额=3`、新超线=[]、陈旧例外=[]／`③ any=[]`／`④ TODO=[]`／`⑤ 违例=[]`／`⑥ 写入口=5`；负控制 7 项全「有效」 |
| 3 | `$n _tmp/fix-lines2/verify-bytes.mjs` | **0** | `PASS ×4`：搬迁块逐字节一致（53／13 行）＋「原文件仅第 87／395 行换行、其余行号内容不变」 |
| 4 | `$n _tmp/fix-lines2/golden.mjs` ＋ `diff before/after` | **0** | `HTML_IDENTICAL`／`REG_IDENTICAL`：`mobilePageHtml()` 14231 字节完全相同；登记表导出（`REGISTRY_NOTE`／`REGISTRY_FIELD_NOTE`／`PROTECTION_MECHANISMS` 15 条）JSON 完全相同 |
| 5 | `$n app/selfcheck/check-mobile-client.mjs` | **0** | 5/5 通过，含 `⑥ 隧道域名判据同源 … 手机页后缀=".trycloudflare.com"`；负控制两项有效 |

改前基准（`_tmp/fix-lines2/*.before.ts` ＋ `before-mobile.html`／`before-registry.json`）来自**改前源码**同一份 tsc 编译产物的现场渲染，改后用同法再渲染后 `diff`。

## 五、未决项（如实申报，未自行判定影响）

1. **新增两个源文件在任务书 `Exclusive write scope` 列出的四个路径之外**：`app/src/adapters/ui-api-mobile-boot.ts`、`app/src/core/protection/registry-notes.ts`。
   任务正文要求「新建文件＋re-export」，而拆分不可能只在两个原文件内完成 ⇒ 按正文执行并在此登记；未改动任何**他人写域**文件，也未在 `app/dist` 落任何产物（自验编译输出到 `_tmp/fix-lines2/out-after`）。
2. `team/spec-ui-answers.md:68` 对 `ui-api-mobile.ts:217` 的引用（`var nature = …`，`worldSelection()` 内）在本轮**仍指向原行原内容**（行号未移动）；该处 BARE 引用是否补符号名归「锚不回」那单，本单未碰。
3. 重建（`app/dist`）归「重建」那单；本单只保证源码可编译且输出同构，`dist` 现状未由本单刷新。
