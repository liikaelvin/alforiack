# impl-miss-debug —— 未见211·调试页（只读面三条）执行报告

写域：`app/src/adapters/ui-api-debug.ts`、`app/src/adapters/ui-api-debug-dict.ts`、`app/selfcheck/check-miss-debug.mjs`、本文件、
`_tmp/miss-debug/**`。**只读面：不加路由、不加写入口、不动数值**（服务端写入口仍恰 5 条，另算见 §4）。

**指纹（sha256，报告落盘时）**：`ui-api-debug.ts`＝`19c0ef9a23f4a651c7468efa23cef0229e5e3c46371150a50eea418e01873aed`；
`ui-api-debug-dict.ts`＝`79f0aaf17302debc3b9a595900de021ef42dbc6025952c33d32657f5e40774db`；
`check-miss-debug.mjs`＝`9bf7914630aa459332ce034cf806eaec3e75e728cfaf450a8266d49ea2672660`。

## 1 · 落了哪三条（每条：是什么 ｜ 出处 ｜ 为什么不取值）

| 键 | 是什么（只读面） | 出处（逐字对齐的行） | 为什么不取值 |
|---|---|---|---|
| `modelError` | ① 模型与行号引用校准：调试页出处列逐条对行，四栏＝「键｜原报引用｜该行原样文本｜本单订正为」 | `app/src/adapters/ui-api-debug-dict.ts` L17／L23／L46／L47（订正前原句） | 只呈报引用与行文本，**不判对错** |
| `fieldError` | ② 字段口径的路径引用：原报 `app/src/core/compile/activation.ts` ⇒ 按此路径**读不到文件**；实读 `app/src/core/memory/activation.ts` | `app/src/core/memory/activation.ts` L13–L14 半衰归位句／L20–L22 数值纪律句 | 只报路径与现成行，**不补数值、不改口径** |
| `routeError` | ③ 字段摊平表键序与位点：`recordFields` 摊平 18 项，`prompt` 落第 12 项、`parametersJson` 第 13 项、`sourcePath` 第 18 项 | `app/src/adapters/ui-api-debug-records.ts` L88 函数／L106 `prompt` 项 | 只报位点与来源，**不重排、不改写** |

页面位置：`ui-api-debug.ts` 新增 `<h2>调试页·未见三条</h2>` ＋ `<h3 id="missdebug">` 段（每条一行 说明＋出处＋`[只读]`＋本机读数）。

## 2 · 同批订正的引用（原文**指向空行／别句**，按「逐字对齐」订正 —— 只订正行号，**口径与数值一字未动**）

- `expression`：原 `file-inputs.ts` L138＝`/**`（JSDoc 首行）⇒ 改为 L139–L141 契约句 ＋ L143 `readStateFile`。
- `currentStage`：原 `eight-steps.ts` L167＝`  5: (state) => {`（与关系阶段无关）⇒ 改为 `structure.ts` L52 `ratchetStage`
  （`eight-steps.ts` L24 只是 import）。
- `retrievalThreshold`：原 `library.ts` L41–L48＝`writeMemory` 入参／字段 ⇒ 改为 L86 比较行。
- `thresholdKind`：原 `library.ts` L33＝`  inputs: {` ⇒ 改为 L20 `THRESHOLD_KIND` 常量。
- `halfLifeHours`：原路径 `app/src/core/compile/activation.ts`（**该路径不存在**）⇒ 改为 `app/src/core/memory/activation.ts`。
- **另报（不在本单写域，未改）**：`app/src/cli/debug-page.ts` L112 仍写 `landsOn: 'core/numeric/eight-steps.ts ratchetStage(L167)'`，同属第 2 条的错引用。

## 3 · 自验（命令 ＋ 退出码 ＋ 尾巴）

1. `$n app/selfcheck/check-miss-debug.mjs` ⇒ **exit 0**；`4/4 passed；负控制有效 3/3`
   （负控制：A 改坏①的订正串 ⇒ ① FAIL；B 结构件 `ratchetStage` 改名 ⇒ ② FAIL；C 键名改坏 ⇒ ③④ FAIL）。
2. `$n app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` ⇒ **exit 0**（无输出）。
3. `$n app/dist/cli/debug-page.js --out-dir _tmp/miss-debug --records app/data` ⇒ **exit 0**；
   `GET=7（POST=0）；状态=200×7；html=201308 字节；记录层=stored 34 条；写入口=0／服务端仍 5`。
4. `$n app/selfcheck/check-debug-page.mjs --dir _tmp/miss-debug`（**既有**调试页机检，未改本档）⇒ **exit 0**；`判据=7/7 通过`；
   数据行=639、带出处=639、带只读标=639；负控制 6 条全 FAIL（有效）。页里 `modelError/fieldError/routeError` 三行已渲染。
5. `$n app/verify/check-layer-capabilities.mjs` ⇒ **exit 0**；④「服务端写入口仍恰 5 条、其它 0」PASS（解析数=5）。
6. `$n app/selfcheck/check-all.mjs --filter miss-debug` ⇒ **exit 0**（本单机检被总闸收编）。
7. 总闸 `$n app/selfcheck/check-all.mjs` ⇒ **exit 1**：`total 84／passed 67／failed 1／skipped 16`，
   唯一失败＝`check-miss-sense.mjs`（**他人写域**，属同批另一单；本单开工前基线 `81/65/0/16` 未见该件）。本单未碰该件。

## 4 · 未决 / 风险（不自证）

- 三条只登记「引用与位点」，**对错由核验方判**；本报告不含「无影响／等价」类断言。
- `cli/debug-page.ts` L112 的同源错引用**未改**（越出写域）；若要与本单口径一致，需另开一单。
- 总闸存在 **非本单** 的失败项（`check-miss-sense.mjs`），本单不对其负责，也未修改。
