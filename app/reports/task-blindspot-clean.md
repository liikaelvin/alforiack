# 收口盲区三清（实现者 dev-core 留痕）：A5 枚举差 · check-turn-model local 分支 · 12 个孤儿 dist 产物

- 单据：`blindspot-clean`（run `run-mv86s7d9-vuou`／attempt `att-ca99cb9b-8ba1-427d-9095-faf5ec7bb0f3`）
- 环境：`$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0）；工作区根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`
- 本单取数时点：**2026-10-14T22:10:20+08:00 ~ 2026-10-14T22:11:15+08:00**（逐条带时刻）。行数口径＝`$n team/tools/ctx-probe.mjs <文件>`（**本件自身不内嵌自指指纹**——写入后指纹必然变化，故本件指纹以交件回报与 `T-346` 后续登记为准）。
- **写域**：本单只写 `app/reports/task-blindspot-clean.md` 与 `_tmp/task-blindspot-clean/**`。**未改 `app/src/**`、未改 `team/**` 一字、未删除／移动任何既有文件**。
- 三态用词：**通过／不通过／无法判定**。**「未核」不写成「通过」**。

## 0 · 窗口观察（规约第 25 条）

- 取数窗口内我自己跑的三件写入型动作落在：`check-turn-model --with-local`（22:10:40→22:10:53）＋`check-all`（22:11:09）＋`check-dist-sync`（22:11:15）。
- 窗口 `2026-10-14 22:00:00` 之后 `app/**` 的**全部**改动只有 3 件，**均可归因到本单自己的运行**：
  - `app/data/turn-local-local-2026-10-14T14-10-48-407Z.json` 22:10:48（本单 ② 真跑写出，sha256_16=`5f764f58ef627ff8`）
  - `app/data/code-health.json` 22:10:43（`check-all` 运行中被跑件 `check-code-health.mjs` 写出，sha256_16=`45b2c58a98558cf2`；写出时刻晚于 ② 的 stub 时刻 22:10:42.99、早于 ③ 负控制）
  - `app/data/turn-local-stub-2026-10-14T14-10-42-989Z.json` 22:10:42（① 写出）
- `app/src/**`／`app/dist/**`／`app/selfcheck/**` 在窗口内**零改动**（`find app -newermt '2026-10-14 22:00:00'` 全量命中仅上列 3 件）。⇒ 本单所有读数**未被第三方改写**，**不触发规约第 25 条的「无法判定」**。
- 工作区**不是 git 仓库**（`git status --porcelain` ⇒ `fatal: not a git repository`），故无法用 diff 佐证；上列 `find -newermt` 即本单的窗口证据。

---

## ① A5 静态枚举「12 件」vs 实跑「9 件」——差异点名与差因

### 1.1 本单当场重算（不是照抄）

- **总数**＝`app/selfcheck/*.mjs` **38 件**（与 L39「共 38 件」一致；`check-*.mjs.bak` 两个 `.bak` 不计入 `.mjs` 枚举）。
- **本单按 `check-all.mjs` 自身判据的正则**（原文 L62／L66：`/child_process|spawnSync|spawn\(/` ＋ `/writeFileSync|writeRecordFile|mkdirSync|rmSync|unlinkSync|appendFileSync|copyFileSync/`）静态扫描 ⇒ **命中 10 件**（含 `check-all` 自身）⇒ **盲区 9 件**。
- **本单当场真跑 `check-all`**（2026-10-14T22:11:09／退出码 **0**）原样汇总行：
  `{"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[],"skipList":[check-all, check-apk-build, check-code-health, check-init-world, check-stage3b, check-stage4, check-turn-model, convert-standard-sample, extract-real-model-record, import-graph]}`
  ⇒ `skipped=10`（含自身）⇒ **实跑盲区 9 件**。
- **对账结论**：本单静态判定（10 件/9 盲区）**与本次实跑 `skipList` 逐名完全一致**；**与 `T-343` 实跑 9 件名单逐名完全一致**（T-343 的 9 件＝`check-apk-build`／`check-code-health`／`check-init-world`／`check-stage3b`／`check-stage4`／`check-turn-model`／`convert-standard-sample`／`extract-real-model-record`／`import-graph`）。⇒ **实跑口径可复现（本单独立复算一次，通过）**。
- **与 L39「12 件」对照**：L39 的 12 件名单＝实跑 9 件 ＋ `check-all` ＋ **`check-stage1-loop`** ＋ **`check-time-contract`**。⇒ **差 2 件（除去口径内的 `check-all`）**：`check-stage1-loop.mjs`、`check-time-contract.mjs`。

### 1.2 差因（本单证据，非推测）

- 这两件的 `spawn` 字样**只出现在注释里**，且语义是「**不** spawn」：
  - `app/selfcheck/check-stage1-loop.mjs:11` → `* 硬约束:单进程、**不 spawn 子进程**、**零真实定时器**。`
  - `app/selfcheck/check-time-contract.mjs:6` → `* - **单进程直接执行** —— 不用测试运行器(\`--test\`),**不 spawn 子进程**(本环境禁止管道式子进程)。`
  - `app/selfcheck/check-time-contract.mjs:31` → `  // 动态 import:dist 是 ESM 还是 CJS 都能吃(单进程,不 spawn)。`
- 两件**都不 import `node:child_process`**、**不含 `spawnSync`／`spawn(` 调用**、**不含任何写操作符号**（本单 `grep` 实测）⇒ 总闸**真的会跑**它们（本次 `passed=28` 内含它们）。
- **量化差因（三条枚举口径对照，本单实测）**：
  - (a) 按**字面 `child_process|spawn`**扫 ⇒ **6 件**：`check-all`／`check-apk-build`／`check-init-world`／`check-stage1-loop`／`check-time-contract`／`check-turn-model`。
  - (b) 按**写操作字面**扫 ⇒ **8 件**：`check-all`／`check-code-health`／`check-init-world`／`check-stage3b`／`check-stage4`／`convert-standard-sample`／`extract-real-model-record`／`import-graph`。
  - (c) (a)∪(b) 去重 ⇒ **11 件**；(c)∪{`check-all` 自身} 恰为 **L39 的 12 件**；去掉 (a) 里那两件注释误命中 ⇒ **9 件盲区**。
  - ⇒ **差因判定＝单一差因（注释误命中）**：L39 的静态枚举把「注释里出现 spawn 字样」当成「含 spawn」，多算 2 件；**不是** `check-all` 自身是否计入的问题（L39 的 12 件**已含** `check-all`，其口径与实跑 10=9+自身 同构，只差那 2 件误命中）。
- 附注（照实记，不改判据）：`T-332`（2026-10-13）留档的旧 `skipList` 是 **9 项**，不含 `check-init-world`；本次与 `T-343`（19:29:28）均为 **10 项且含 `check-init-world`**。`check-init-world.mjs` 现含 `import { spawnSync } from 'node:child_process'`（L67）＋ `writeFileSync`／`mkdirSync`／`rmSync`（L534／539／540／641），mtime `2026-10-14 19:20:13`、sha256_16=`b3d0afa087ae0cd5`、764 行。⇒ **12 vs 9 这组差异与 `check-init-world` 无关**（它在本单与 T-343 两轮实跑里都**在**跳过清单内）。

### 1.3 逐件对照表（38 件全列；判据＝`check-all.mjs` L62／L66 正则）
| 件名 | 本单静态判定(总闸判据正则) | 在 L39「12」名单 | 在实跑盲区「9」 |
|---|---|---|---|
| check-all.mjs | 命中(应跳过) | 是 | 否 |
| check-apk-build.mjs | 命中(应跳过) | 是 | 是 |
| check-code-health.mjs | 命中(应跳过) | 是 | 是 |
| check-compile-chain.mjs | 不命中(会跑) | 否 | 否 |
| check-compile-determinism.mjs | 不命中(会跑) | 否 | 否 |
| check-connect.mjs | 不命中(会跑) | 否 | 否 |
| check-dist-sync.mjs | 不命中(会跑) | 否 | 否 |
| check-extract-nonempty.mjs | 不命中(会跑) | 否 | 否 |
| check-init-world.mjs | 命中(应跳过) | 是 | 是 |
| check-injection-form.mjs | 不命中(会跑) | 否 | 否 |
| check-lan-binding.mjs | 不命中(会跑) | 否 | 否 |
| check-layer-capabilities.mjs | 不命中(会跑) | 否 | 否 |
| check-local-service.mjs | 不命中(会跑) | 否 | 否 |
| check-mobile-client.mjs | 不命中(会跑) | 否 | 否 |
| check-mobile-package-prep.mjs | 不命中(会跑) | 否 | 否 |
| check-param-ranges.mjs | 不命中(会跑) | 否 | 否 |
| check-plugin-trace.mjs | 不命中(会跑) | 否 | 否 |
| check-q004.mjs | 不命中(会跑) | 否 | 否 |
| check-service-composition.mjs | 不命中(会跑) | 否 | 否 |
| check-shell.mjs | 不命中(会跑) | 否 | 否 |
| check-stage1-loop.mjs | 不命中(会跑) | 是 | 否 |
| check-stage3.mjs | 不命中(会跑) | 否 | 否 |
| check-stage35.mjs | 不命中(会跑) | 否 | 否 |
| check-stage3b.mjs | 命中(应跳过) | 是 | 是 |
| check-stage4.mjs | 命中(应跳过) | 是 | 是 |
| check-stage5.mjs | 不命中(会跑) | 否 | 否 |
| check-stage6.mjs | 不命中(会跑) | 否 | 否 |
| check-stage8.mjs | 不命中(会跑) | 否 | 否 |
| check-stage9-repeat.mjs | 不命中(会跑) | 否 | 否 |
| check-stage9.mjs | 不命中(会跑) | 否 | 否 |
| check-time-contract.mjs | 不命中(会跑) | 是 | 否 |
| check-turn-model.mjs | 命中(应跳过) | 是 | 是 |
| check-ui-shell.mjs | 不命中(会跑) | 否 | 否 |
| check-wall-emission.mjs | 不命中(会跑) | 否 | 否 |
| convert-standard-sample.mjs | 命中(应跳过) | 是 | 是 |
| extract-real-model-record.mjs | 命中(应跳过) | 是 | 是 |
| import-graph.mjs | 命中(应跳过) | 是 | 是 |
| tolerance.mjs | 不命中(会跑) | 否 | 否 |
TOTAL=38

### 1.4 口径差该不该裁「以实跑为准＋说明差因」——**只给证据，不代裁**

- 本单给出的、可支撑该裁定的证据三条（**结论留给 Lead／所有者**）：
  1. **实跑口径本身可复现**：本单独立重算（静态＋真跑）两轮均得 10 件跳过／9 件盲区，且与 `T-343` 逐名一致。
  2. **差因是确定的单一机制**（注释误命中），不是「谁多算了一件」的模糊争议：两件的 `spawn` 一律出现在「**不** spawn 子进程」这句注释里。
  3. **判据原文在 `team/eng-standards.md` §4.1 L81** 已写「看 `check-all` 的 `skipList` 逐条念出来」；**L39 那 12 件是该行自陈的「推断（本次只读静态枚举）」，本身不是判据文本**。
- ⇒ **一句话**：「12 与 9 的口径差**该不该**裁为『以实跑为准＋说明差因』，**由 Lead／所有者拍板**」；本单**只报证据，不代裁**。

---

## ② `check-turn-model --model local` 分支——**已核，通过**

### 2.1 只读核：前置是什么

- 入口：`app/selfcheck/check-turn-model.mjs`（sha256_16=`34f52682b182ae8e`／5145 B／`ctx-probe` 71 行）。分支 ② **只在显式 `--with-local` 时真跑**（mjs L42）；不带该旗标时 ② 记为 `skipped-without-flag`。
- 被调 CLI：`app/dist/cli/turn-local.js`（源 `app/src/cli/turn-local.ts`）。前置逐条（源码实测）：
  - **本地可执行体**＝常量 `SERVER = 'E:\local-ai\runtime\llama-server.exe'`（硬编码）；**模型**＝`MODEL = 'E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf'`（硬编码）。
  - **端口**＝默认 `8085`（`--port` 可改）；**端点**＝`http://127.0.0.1:<port>/v1/chat/completions`。
  - **必须真起服务**：`spawn('powershell.exe', Start-Process … -ngl 99 -c 4096 --host 127.0.0.1 --port 8085 -WindowStyle Hidden)`，随后**轮询 `/health` 最多 240×500ms＝120s**；**起不来 ⇒ `CliError(4)` 可见失败，绝不退回 stub**。
  - **跑完必停**：`Get-Process llama-server | Stop-Process -Force`；随后核 `before/after` 进程数，`after!==0` ⇒ `CliError(4)`。
  - ⇒ 分支 ② 的**硬前置＝本机 llama-server 可执行体 ＋ GGUF 模型在位 ＋ 8085 空闲**（端点**必须在线**，由脚本自起，不依赖外部已起服务）。
- **前置存在性（本单实测，2026-10-14T22:10:40）**：`E:\local-ai\runtime\llama-server.exe` 在位（9216 B，PE32+ x86-64，`--version` ⇒ `version: 0.6.0-dev (build 11560, commit b13a93a3d)`，sha256_16=`560c9e01e2f1a1a6`）；`E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf` 在位（5444831936 B，mtime 2025-10-12T13:19）。跑前 `llama-server` 进程＝0、8085 监听＝0。

### 2.2 真跑读数（命令＋退出码＋原样行＋指纹）

- 命令：`"$n" app/selfcheck/check-turn-model.mjs --with-local`（工作区根下）／窗口 **22:10:40→22:10:53**／**退出码 0**。原样输出：
  - `PASS  ① 默认行为未变（stub）：exit 0 ＋ 留档 isStub=true ＋ 应答非空  —  exit=0;留档=true;isStub=true;应答长度=48`
  - `PASS  ② \`--model local\`：exit 0 ＋ 留档齐（prompt／rawResponse／usage）＋ isStub=false ＋ 残留 0  —  exit=0;isStub=false;应答长度=57;usage={"inputTokens":91,"outputTokens":36};残留after=0`
  - `PASS  ③ 负控制：端点不通 ⇒ 必须可见失败（非 0 退出 ＋ 不写"冒充成功"的 stub 留档）  —  exit=4;新增留档=[];冒充成功=[]`
  - `[check-turn-model] 判据：3/3 通过（local 路径已真跑）` ⇒ **三态＝通过**（② 由 `T-343` 的「未核」改判为**已核·通过**）。
- ② 的留档指纹：`app/data/turn-local-local-2026-10-14T14-10-48-407Z.json`／722 B／sha256_16=`5f764f58ef627ff8`／mtime 22:10:48；内含 `modelKind:"local"`、`endpoint:"http://127.0.0.1:8085/v1/chat/completions"`、`isStub:false`、`usage{inputTokens:91,outputTokens:36}`、`rawResponse` 非空（57 字）。
- ③ 负控制：`exit=4`＋**未新增任何留档**（`新增留档=[]`）⇒ 「端点不通不静默回退」这条**当场验证通过**。

### 2.3 端口／进程残留核（红线口径：残留＝0）

- **跑后核（22:10:53 与 22:11:07 各一次）**：`llama-server` 进程数＝**0**；8085 **`Listen`＝0**、`Established`＝0；仅有 **6 条 `TimeWait`**（`OwningProcess=0`，源端口 51233–51238），系本次自起的服务被停掉后**已关闭连接的 TCP 状态残留**，**无任何监听者／无宿主进程**。⇒ **按「残留进程＝0＋无监听」记 0；`TimeWait` 6 条照实登记，不写成「端口全清零」**。
- **红线遵守（自陈，非自证无损失）**：本单**未改动 DSH 的任何接线**；**未向工作区投放接模型的脚本**；本单新增文件仅 `_tmp/task-blindspot-clean/**`（枚举／制表／本报告拼装件）。`app/data/**` 里本单新增的只有两个检查留档（`turn-local-stub-…989Z.json`、`turn-local-local-…407Z.json`），均由被跑检查自身写出，属该检查既有行为的产物；**工作区未新增任何「接模型」的脚本**。

---

## ③ 12 个孤儿 dist 产物——存在性／清单／`check-dist-sync` 现读数／处置建议

### 3.1 暂存区存在性与真实盘路径

- `/tmp` 在 Git-Bash 下**是映射**：`cygpath -w /tmp` ⇒ `C:\Users\lenovo\AppData\Local\Temp`。
- ⇒ 暂存区真实盘路径＝**`C:\Users\lenovo\AppData\Local\Temp\_orphan-stash-1052`**（目录 mtime `2026-10-14 18:52:13`；目录本身 0 B＝仅承载子文件）。
- **存在＝是**；内含文件数＝**12**（与 T-311 自陈一致）。

### 3.2 清单（12 件，逐件字节＋sha256 前 16）

| # | 文件（暂存区内名） | 字节 | sha256_16 |
|---|---|---|---|
| 1 | `ui-api-read.js` | 7109 | `e44e2cac82fb7c52` |
| 2 | `ui-api-read.d.ts` | 1167 | `5368d961869527f1` |
| 3 | `ui-api-read.js.map` | 3779 | `ba77dee68dc9c557` |
| 4 | `ui-api-write.js` | 8691 | `98042b222eb81ce6` |
| 5 | `ui-api-write.d.ts` | 1601 | `57d388a3fdba0fe4` |
| 6 | `ui-api-write.js.map` | 5701 | `69a7f1cdac49fb05` |
| 7 | `ui-api-types.js` | 991 | `85002e64f2eb4738` |
| 8 | `ui-api-types.d.ts` | 3939 | `b7773753006d7cb8` |
| 9 | `ui-api-types.js.map` | 148 | `62525b3a2e6c76b7` |
| 10 | `ui-api-shared.js` | 4584 | `9c14ec4caae9b79c` |
| 11 | `ui-api-shared.d.ts` | 2667 | `146eca18469b413e` |
| 12 | `ui-api-shared.js.map` | 2897 | `db034086411ececf` |

- 汇总指纹：12 件内容 sha256 清单的 sha256＝`985b28df628f6793071045433a0fc4341924d8c0d144142c5ee3f4b76d67859d`；文件名排序列表的 sha256＝`ce7538201610b5fbc176bf9a1dcfa6ba7d75078b2d1cec6f5dabba1b1507aa4a`（取数时点 2026-10-14T22:11:15）。
- 全部 12 件 mtime＝`2026-10-14 18:49`（与 T-311 自陈的挪移时段一致）。

### 3.3 `app/dist` 现状：这 12 件确实不在

- 逐件精确核（非前缀匹配）：`app/dist/adapters/ui-api-{read,write,types,shared}.{js,d.ts,js.map}` **12/12 全部 ABSENT**。
- `app/src/**` 亦**无**这四个基名（`ui-api-read|write|types|shared` 的 `.ts`）——现存的近名者是 `ui-api.ts`（23709 B／355 行／sha256_16=`d48f98260e2a6568`）、`ui-api-all/mobile/pair/self/world/world-types.ts`，**属不同基名**。
- ⇒ 与 T-311 自陈一致：**这 4 个基名的 `.ts` 源已不在盘上，其 12 件产物被原样挪到暂存区，`app/dist` 里已无残留**。

### 3.4 `check-dist-sync` 现读数（本单当场真跑）

- 命令：`"$n" app/selfcheck/check-dist-sync.mjs`（2026-10-14T22:11:15）／**退出码 0**（运行两次，读数相同）。原样输出：
  - `[dist-sync] 源 .ts=134;dist .js=134;.d.ts=134;.js.map=134`
  - `[dist-sync] PASS —— 一一对应=true`
- 口径（该脚本自带文档）：**孤儿＝有产物无源 ⇒ 不通过**；**缺失＝有源无产物 ⇒ 不通过**。⇒ 现读数下**无孤儿、无缺失**。

### 3.5 处置建议（**二选一＋代价；本单不删除／不移动任何东西，Lead 拍板**）

- **选项 A · 正式清理（删除暂存区 12 件）**
  - 该做的动作：`Remove-Item -Recurse 'C:\Users\lenovo\AppData\Local\Temp\_orphan-stash-1052'`。
  - 代价：**可逆性归零**——这 12 件是**盘上唯一副本**（`app/dist` 与 `app/src` 均无对应件，本单 3.3 实测）。要复原须回到当时构建状态（`outDir` 未清，需重建该 4 个基名的 `.ts` 才能再产出），**本单不评估其可行性**（无依据）。
  - 收益：暂存区消失，残留登记可闭合。
- **选项 B · 还原（把 12 件搬回 `app/dist/adapters/`）**
  - 代价（**立即且必然**）：`app/dist` 出现 **12 件孤儿产物**（有产物、无源）⇒ `check-dist-sync` 由现在的「一一对应=true／退出码 0」变为**不一致／退出码 1**，即**立刻破机器门**；且违反该脚本文档写明的那条团队规矩（「删除源码后 `dist` 会留下孤儿产物 ⇒ 后人会读错」）。
  - 收益：12 件内容重新可读（若确有人需要读它们）。
- **第三态（本单只报，不推荐与否）**：**维持现状**（暂存区原样保留、`app/dist` 不带孤儿）⇒ `check-dist-sync` 维持退出码 0，但「12 件残留」这条登记**继续挂着不闭合**。
- ⇒ **三选一的取舍由 Lead 拍板**；本单**未删除、未移动、未改名任何文件**（含暂存区 12 件）。

---

## 4 · 三态结论一览

| 件 | 三态 | 依据（本单当场读数） |
|---|---|---|
| ① A5 枚举差（12 vs 9） | **通过（清点完成）** | 静态命中 10 件／实跑 `skipped=10`（9 盲区），两口径逐名一致；差 2 件＝`check-stage1-loop`／`check-time-contract`，差因＝注释里「不 spawn」误命中 |
| ① 之「12 与 9 该不该裁『以实跑为准』」 | **不适用（留给 Lead）** | 本单只给证据，不代裁 |
| ② `check-turn-model --model local` | **通过（已核）** | `--with-local` 真跑 3/3、退出码 0、留档 `isStub=false`＋usage 在位；残留进程 0／无监听（`TimeWait` 6 条照实记） |
| ③ 暂存区 12 件存在性＋清单 | **通过** | 目录在位、12 件逐件字节与 sha256 已列 |
| ③ `app/dist` 无这 12 件＋`check-dist-sync` 现读数 | **通过** | 12/12 ABSENT；`一一对应=true`／退出码 0 |
| ③ 处置（清理／还原） | **不适用（留给 Lead）** | 本单不删除／不移动；代价已写明 |

## 5 · 本单边界与未决项（照实）

- **本单未核**：`T-346` 残留 ③（`INDEX §1` 三件指针层未挂行）**不在本单范围**；`T-343` 的其余读数（逐件原样行、写者快照）**本单未复算**（只引不重跑，除 `check-all` 与 `check-turn-model` 两件本单确实真跑）。
- **未决定项一条**：① 的口径裁定（以实跑为准＋说明差因）与 ③ 的处置（清理／还原／维持）**均待 Lead 拍板**。
- **本单不改判据、不为绿改数**：`check-all` 的跳过正则、`check-dist-sync` 的判据、`check-turn-model` 的判据**一字未动**。
- 本单**未整份读**任何 >32K 文件（`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md` 均按段／`grep` 取数）。
