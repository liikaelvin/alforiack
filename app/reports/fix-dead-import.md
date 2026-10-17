# fix-import —— 清多余 import（`app/src/cli/ui-shell.ts:59`）

任务：清核验报的那 1 处偏差。只清多余 import，不动其它。

## 1. 改前（先确认是否真未使用）

- 偏差原文（核验件 `app/reports/verify-batch-lines-init.md` 第 28 行）逐字片段：「**`buildRequiredItems` 是死 import**」（该行全句大意：`ui-shell.ts:59` 的这行 import 里该名除 import 行外出现 0 次）。
- 我自己复查（`rg -n buildRequiredItems app/src/cli/ui-shell.ts`）：**唯一命中即第 59 行本身**，函数体内 0 次引用 ⇒ 确认未使用（V1–V8 与在场数由 L212–222 的内联副本在算，与核验件说法一致）。
- 改前第 59 行逐字：
  `import { buildReadings, buildRequiredItems, resultOf } from './ui-shell-readings.js';`
- 改前指纹（按改前第 59 行复原同一目录副本后求哈希）：`sha256 e24b79bd3086260886d1e3b567a394a6cf91b2f0cda4ba80da8ed95176432614`。

## 2. 改后

- 第 59 行改为（删掉 `buildRequiredItems` 一个名字，其余逐字不动）：
  `import { buildReadings, resultOf } from './ui-shell-readings.js';`
- 改后指纹：`sha256 acf33ba49b1d3bee4de15858f267adf5557bb2539da24abba447719a38ec1fd1`，行数 397。
- `buildRequiredItems` 的**导出实现**（`app/src/cli/ui-shell-readings.ts:44`）**未删**——本单只清调用侧的引用名，不动被导出方。
- 副作用：按简报给定的构建命令重跑 tsc，`app/dist/cli/ui-shell.js` 随之重生成（构建产物，非手改）。

## 3. 回归读数

命令均在工作区根 `C:\Users\lenovo\Documents\deepseek-harness\default-workspace` 下执行，`$n` ＝ 简报给定的捆绑 Node。

| 命令 | 退出码 | 读数 |
|---|---|---|
| `& $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出（干净） |
| `& $n app/dist/cli/ui-shell.js --out-dir _tmp/fix-import/out` | 0 | `smoke=true;步骤=handshake:200,archive:200,compile:200,radar:200,confirm:200;写入口=5(其它=0);V1–V8 在场=8/8;确认后重来=frozen-cannot-restart;对话=200;她自己的东西=diary:200,memory:200,relation:200(writes=0);世界两维=必选;四步=4` |
| `& $n app/selfcheck/check-ui-shell.mjs --record _tmp/fix-import/out/ui-shell-session.json` | 0 | `判据：7/7 通过`；负控制 6 条**逐条真报红**（删不可逆提示／塞越权写入口／往呈现面塞写入口／日记面塞 POST／记忆面塞改动作／去掉 relation 的 editable） |
| `& $n app/selfcheck/check-all.mjs` | 0 | `{"total":105,"passed":87,"failed":0,"skipped":18,"exit":0}` |

- **改前基线**（同一命令，动手前跑）：`{"total":105,"passed":87,"failed":0,"skipped":18,"exit":0}` —— 与改后**读数相同**（此为本机实测对照，非“无损失”断言）。
- **并发观察（如实记，非本单所致）**：本单收尾前又跑了一次 `check-all`，读数为
  `{"total":107,"passed":87,"failed":1,"skipped":18,"exit":1}`，失败项 `{"file":"check-injection-redteam.mjs","code":1}`；
  该文件 mtime `19:16`（我开工后才出现，属并行单在写），单跑输出末行为
  `FAIL(预期红) 负控2 伪造格式夹带` ＋ `异常 1`。它不在本单写域内、与本单改动（删一个 import 名）无因果关系；
  两次 `total` 差异（105→107）来自并行单**新增**检查件。0 失败的那次读数时间点＝本单重建+单跑之后（改后）。
- 写入口数：改前后均为 **5（其它=0）** —— 本单未新增写入口、未改任何判据。

## 4. 引用核验

- 本件所有 `文件:行号` 引用按逐字口径自查：`app/src/cli/ui-shell.ts:59`、`app/reports/verify-batch-lines-init.md:28`、`app/src/cli/ui-shell-readings.ts:44`。
- 用 `app/selfcheck/check-citations.mjs` 的**逐字节副本**（仅把输出路径改到 `_tmp/fix-import/citation-audit.md`，扫描逻辑一字未动）跑工作区根，退出码 0：
  `CITATIONS total=1169 exact=403 lineoff=474 textmismatch=0 undecided=292`；
  本件那一条被判**逐字命中**（`textmismatch=0`，问题表里无本件行）。
- 本轮**未**改动 `app/reports/citation-audit.md`（该件不在本单写域）。

## 5. 未决项

- 核验件同时提到：抽取不彻底（`ui-shell-readings.ts:44` 的 `buildRequiredItems` 无人调用）。本单只清多余 import，**未删该函数、未把内联副本换成抽取件**——那属功能改动，超出「只清多余 import」的任务边界，留给派发方裁。
