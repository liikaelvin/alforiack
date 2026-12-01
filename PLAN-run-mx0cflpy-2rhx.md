# PLAN-run-mx0cflpy-2rhx —— 修 S4 smoke-chain 红（证据复核后的定稿）

> 架构评审产物。提案的方向（保住读数、别让临时目录红）保留；**提案对"红因"的判断被证据推翻**，
> 因此任务落点、写域、判据全部重写。以下每条结论都带可复核的证据路径。

---

## 0. 一句话结论

**S4 红不是进度单写盘引起的**：那一次红发生在 `S4c（压缩执行层）`，抛的是
`第S4c步：atoms 未下降（2 → 2）`；同一轮里 8 处 `[worker] 判定` 全是 `considered=false`，
**收集器那段代码一次都没执行**（它在 `considered=true` 的返回路径末尾），且全仓
`readSheets`／`progressSummaryOf` **零调用方**，进度单与回合链根本不连通。
真正的红因：第三轮压缩的**云模型回了空串**，产品按契约记 `ok=false`、小抄留池 ⇒ 净数没降。

所以这个 run 要做的事是两件，不是一件：
1. **把 S4c 的测量做稳、把红因做可读**（它的判据本身没错，错在"一轮模型抖动＝红"）；
2. **把收集器按可验证的形态钉死**（可注入落点、原子写、失败只一行），并给出**确定性**证据，
   而不是继续靠"模型愿不愿意派活"来撞运气。

---

## 1. 已核实的事实（每条都能自己复跑）

| # | 事实 | 证据 |
|---|---|---|
| F1 | `gate` 的 S4 红点＝`S4c`，抛错原文 `第S4c步（压缩执行层）：atoms 未下降（2 → 2）⇒ 三轮到期却没有小抄被压掉；GATE FAIL` | `_tmp/gate-fc.log:653-660`，`[gate] ◀ S4 FAIL exit 1`、`GATE FAIL at S4 smoke-chain` |
| F2 | 同一棵树，同一份收集器，另有两次 S4 是绿的（atoms Δ-2、entries Δ+2） | `_tmp/gate-col.log:667`、`_tmp/gate-wc.log:721`、`_tmp/repro-arch/s4.log`（架构本次自跑，EXIT=0，`SMOKE PASS … atoms Δ-2`） |
| F3 | 红的那一轮里，收集器写盘**没有执行**：8 处 `[worker] 判定：considered=false dispatched=false`，而进度单写盘位于 `workerDispatchOnce` 的 `considered=true` 末端 | `_tmp/gate-fc.log:316/378/435/489/541/592/648`；`app/src/adapters/worker-dispatch-wire.ts:335-336`（预筛 false 即 return）、`:452-470`（写盘块位置） |
| F4 | 进度单**没有读者**：`readSheets`／`progressSummaryOf` 全仓 0 调用方（只有定义与 `handleWorkerEvent` 内部用 `readSheets`），所以它不可能影响断面、提示词或压缩判定 | `grep -rn "progressSummaryOf\|readSheets" app/src --include=*.ts` ⇒ 仅 `worker-events.ts:65/71/89` |
| F5 | 真红因＝压缩模型**空回复**：失败副本里最后一条 `kind=compress` 记录为 `model=deepseek-flash, inputChars=481, ms=3000, raw="" , ok=False, error=[prompt] compress 输出不合规：不是纯 JSON 数组（空或含坏行）` | `_tmp/g4/smoke-run-compress/app/runtime/cache/prompts.json` 的 `entries[].data`（本次用 python 直接读出来） |
| F6 | 该轮 `kind=compress` 新增 2 条、`ok=1`，与 F5 完全对上（M1 成功压掉 2 张小抄、M3 失败留池） | `_tmp/gate-fc.log:545/652`（M1 `atoms 2→0`、M3 `atoms 1→2`）、`:653`（`新增 2 条（ok=1）`） |
| F7 | `S4c` 的诊断打印**是死代码**：`[S4c Mx·compress] 读数里没有 compress 格` 在**绿的那几次也照打**——产品把压缩读数放在 `runSnapshotTurn` 的返回里（`snapshot-entry.ts:645-646` 的 `writeSide`），`/turn` 的响应体里没有这一格，所以红的时候门禁**给不出原因** | `app/scripts/smoke-chain.mjs:557-564`（探测 `body.readings`／`readings.writeSide`）；`_tmp/gate-col.log:551`（绿的那一轮也打同一行） |
| F8 | `S4`／`S4c`／`S4d` 的副本**从真盘 `app/runtime` 抄**，而真盘 `app/runtime` 正被活进程写（`build-product` 对账显示 `app/runtime/cache/*.json`、`app/runtime/settlement/*` 大小在变）⇒ S4c 的起点（`atoms=2/entries=98`、`kind=compress` 已有 12 条）不是常量 | `app/scripts/smoke-chain.mjs:786-792`；`[S4c 附注] 起点 prompts 里已有 kind=compress 记录 12 条`；`_tmp/build-fc.log` 对账段 |
| F9 | 进度单落点**写死在代码里**（`const progressFile = 'app/runtime/worker/progress.json'`），没有像 `worklogFile`／`chatLogFile` 那样的注入口 ⇒ 想验证"临时 cwd 能写／坏路径不抛"只能污染真实 `app/runtime` | `app/src/adapters/worker-dispatch-wire.ts:463` vs 同文件 `WorkerWireOptions` 里的可选 `worklogFile`／`legacyWorklogFile`／`chatLogFile` |
| F10 | 写盘不是原子的（`writeFileSync` 直写），而同一文件的既有惯例是 `<file>.tmp` → `rename`；进程死在写中间 ⇒ 文件被截断 ⇒ 下次 `JSON.parse` 失败被吞成 `{sheets:[]}` ⇒ **读数静默丢失**（违反需求②"不丢读数"） | `app/src/adapters/worker-dispatch-wire.ts:468-469` vs `:296-310`（`writeWorklog` 的原子写） |
| F11 | 产品侧压缩判据与阈值有明文口径：`compressDue` 严格大于 `TOPIC_GAP_SECONDS`；`localCompressModel` 缺 `deadline` ⇒ 不压、小抄留池（C1 的原病） | `app/src/core/memory/compress.ts:123`；`app/src/adapters/snapshot-entry.ts:742`、`:631-640` |
| F12 | 真盘 `app/runtime/worker/` **不存在**（所以"真实 cwd 已落盘"这个说法在仓里没有对应物，之前那次落盘是在别的 cwd 做的） | `ls app/runtime/worker/` ⇒ No such file or directory |
| F13 | **工作树开工即脏，而且脏得很广**：`git status --porcelain` 在 `app/data/**` 有几十条（`M`／`D` 混杂），**`app/src`＋`app/scripts` 也有 538 条**（前人多次改动未提交） | 架构开工时 `git status --porcelain -- app/src app/scripts \| wc -l` = **538**；⇒ "写域清白"与"复核差异"都必须按**开工快照的差集**判，`git diff`／`git status` 单独看完全无用 |

---

## 2. 对提案的判断（逐条）

| 提案内容 | 判定 | 理由 |
|---|---|---|
| "S4 红是进度单写盘引起，改 `worker-dispatch-wire.ts`（必要时 `worker-events.ts`）即可" | **错（F1/F3/F4）** | 写盘块在 `considered=false` 时不可达；进度单无读者；红点是 `S4c` 的压缩断言 |
| "smoke 临时目录里不能因进度单写盘让 S4 红" | **对，但要换个证法** | 现在只能靠"模型恰好不派活"才不红（F3），这等于没有判据。要改成可控注入下的确定性证据 |
| "真实 cwd 仍能落盘（不丢读数）" | **对，且现在不成立** | 落点写死（F9）＋非原子写（F10）⇒ 崩溃即丢读数 |
| "失败只记一行、不打断本轮对话" | **基本成立** | 已是单行 `trace`；但没有负控制能证明"坏路径也只一行"，因为落点不可注入（F9） |
| fix-s4 写域 `worker-dispatch-wire.ts` + `worker-events.ts` | **不够** | 不碰 `smoke-chain.mjs` 的 S4c 测量，gate 仍会在云模型抖动时判红（F5/F6） |
| verify-s4 "另起真后端派一件活，断言 progress.json 生成" | **不可判** | 派活与否由云端模型决定；`considered=false` 时什么都不会发生，"没派"会被误记成失败（F3） |

---

## 3. 定稿任务 DAG（一个 DAG，不拆 run）

```
T1 fix-s4 (builder)  ──▶  T2 verify-s4 (reviewer)
     写 app/src + app/scripts（见写域）        只写 _tmp/verify-s4/**，不改产品文件
```

- 唯一依赖边 `T2 blockedBy T1`，**真实**：T2 要复跑 T1 改过的三关，且必须读到 T1 的读数。
- **禁止并行**：`gate` 的 S4/S4b/S4c/S4d 用固定目录 `_tmp/g4/smoke-run*` 且脚本内 `rmSync(RUN)` 后 `chdir`
  （`smoke-chain.mjs:790-803`）。两个 agent 同时跑 gate ⇒ 互删对方副本 ⇒ 假红。
  同一 workspace 里其它 run 也可能跑 gate（`PLAN-run-mx092bz7-*.md` 就在做同仓验证）⇒
  **任何时刻只允许一个 gate 在跑**；跑之前先 `_tmp/g4` 里没有别的进程在写（看目录 mtime 是否在 60s 内变化）。
- T1 与 T2 之间的交接物：卡 `t-mx092814-tuu2x7` 的**评论**（读数原文）＋ `_tmp/<dir>/` 下的原始日志。

---

## 4. T1 —— fix-s4（builder）

### 4.1 写作用域（超出即违规，复核可据此退回）

| 文件 | 允许改什么 |
|---|---|
| `app/src/adapters/worker-events.ts` | 新增 `writeProgressSheet(file, taskId, sheet): {ok, bytes, file, line}`（读旧表→合并同 taskId→原子写），导出面只增不改；`ProgressSheet` 形状一字不动（`schema:'worker-progress/v1'` 不变） |
| `app/src/adapters/worker-dispatch-wire.ts` | `WorkerWireOptions` 增可选 `progressFile?`（缺省仍是 `app/runtime/worker/progress.json`）；写盘块改为调 `writeProgressSheet`，失败仍只 `options.trace(...)` 一行；**其余逻辑一字不动** |
| `app/scripts/smoke-chain.mjs` | **只准动 S4c 这一段**：`turnOf`／量测循环／末态判据／读数行。S4、S4b、S4d、负控制、`--run-dir` 语义、末行 `SMOKE PASS` 格式**一字不改** |
| `_tmp/s4/**` | 探针脚本与日志（自建，允许） |

**禁止**：`app/data/**` 任何数值；`app/scripts/gate.mjs`；`check-*.mjs`；`ui-api.ts`（`/worker/events` 的 body 读法是另一张卡的事）；`WRITE_ACTIONS`；`~/.dsh/**`（含 profile、credentials）；`product/desktop/worker-plugin/**`；真实 `app/runtime/**` 除 4.4-d 那一次明示的落盘。

### 4.2 改动项（4 项，缺一不可）

- **A1 落点可注入**：`progressFile` 走 `options.progressFile ?? 'app/runtime/worker/progress.json'`，与既有
  `worklogFile`／`chatLogFile` 同一写法（F9）。**不新增 HTTP 路由、不新增用户侧写入口**。
- **A2 原子写＋合并**：`writeProgressSheet` 内部 `mkdirSync(dirname)` → 写 `<file>.tmp` → `renameSync`；
  读旧表失败按空表（既有口径），但**写失败要能被调用方看见**（返回 `{ok:false, line}`），
  由调用方只 `trace` 一行（需求③）。复用 `writeWorklog` 的写法（F10，`worker-dispatch-wire.ts:296-310`）。
- **A3 S4c 的测量做稳**（对应需求①的实质：别让一次模型抖动冒充"压缩层没执行"）：
  量测三轮 `M1..M3` 之后，若**存在** `ok=false` 且 `error` 属模型输出类
  （匹配 `/输出不合规|不是纯 JSON|Unexpected token|空或含坏行/`）的压缩记录，则**再补测一轮**
  （`M4`，同样前推 `TOPIC_GAP_SECONDS+1`），最多补 2 轮；补测轮照常进读数。
  理由是产品口径本来就是"这一轮压不成，小抄留池，下一轮到期再压"（F11），门禁应当走产品真实的那条路，
  而不是把产品的一次抖动判成结构性缺陷。**判据本身（末态 `atoms < 起点`、`entries` 增）一字不改**。
- **A4 S4c 的红因可读**（补 F7 的死代码）：每轮从副本的 `app/runtime/cache/prompts.json`
  取 `kind=compress` 记录（既有 `compressRecords()` 已能读，`:536-540`），打印
  `[S4c Mx·compress] 新增 n 条｜ok=a/f=b｜{ok:true 的 atomIds 数}｜失败原文前 200 字`；
  末态行追加 `补测 n 轮｜失败原因类=模型输出|其它`。判红时**必须**在抛错句里带上这个摘要。

### 4.3 判据（每条都能判死，附负控制）

| 编号 | 判据（怎么算达标） | 负控制（故意做错 ⇒ 必须红/必须报错） |
|---|---|---|
| C1 | `tsc`：`product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` 输出为空且 `EXIT=0` | 故意把 `writeProgressSheet` 的返回类型写成 `string` ⇒ tsc 非 0 |
| C2 | `build-product`：末行 `[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。`，`EXIT=0` | 改完不 rebuild 直接跑 gate ⇒ S4 用的是旧 `app/dist`，C4 读数里的 `atomIds` 与源码新逻辑对不上（据此判"未构建即验证"） |
| C3 | `gate`：末行 `GATE PASS`，`EXIT=0`，且 S1–S6 全 PASS | 见 C6／C7／C8 的三条负控制各跑一次（跑完立即还原，还原后必须再次 `GATE PASS`） |
| C4 | **收集器写盘（正）**：`_tmp/s4/probe-write.mjs`（cwd＝`_tmp/s4/cwd/`，`worklogFile`／`chatLogFile`／`progressFile` 三者都显式指进 `_tmp/s4/cwd/`）用 stub `llm`（回 `{"dispatch":true,"what":"核对一遍读数"}`）＋ `baseUrl` 指向死端口（占后即释放）跑 `workerDispatchOnce`；断言 `progressFile` 指向 `_tmp/s4/cwd/app/runtime/worker/progress.json`，文件在、`JSON.parse` 通、`schema==='worker-progress/v1'`、`sheets[0].state==='failed'`、`blocker` 非空，且收尾后**无 `<file>.tmp` 残留** | 把 `progressFile` 注入口删掉（回到写死）⇒ 文件落到 `_tmp/s4/cwd/app/runtime/...` 以外、探针断言失败 |
| C5 | **失败只一行、不抛（需求③）**：同一探针第二次调用，`progressFile = 'app/runtime/worker/progress.json'` 但先把 `app/runtime/worker` 这个**路径做成普通文件**（`mkdir` 必抛 `ENOTDIR`/`EEXIST`）；断言：① 调用正常返回（`reading` 仍在、`dispatched` 字段仍在）；② `trace` 收到的行里匹配 `/进度单没写上（/` 的**恰好 1 行**；③ 没有任何异常逃出 | 把 catch 去掉 ⇒ 探针直接抛 ⇒ C5 红（这一条同时是"打断本轮对话"的负控制） |
| C6 | **压缩层"没执行"仍必红**：`node app/scripts/smoke-chain.mjs --run-dir _tmp/s4/nc-compress --negative-control drop-compress` ⇒ `EXIT=1`，且抛错原文含 `atoms 未下降`；读数里 `新增 compress 条数=0` | 这一步就是负控制本身；若它 `EXIT=0` ⇒ 说明 A3 的补测把"从不压"也放过了 ⇒ 判据无效，退回 |
| C7 | **补测不会把"永远不压"洗白**：同 C6，但断言"补测轮也全部没有 ok 记录"（读数里 `补测 n 轮｜ok=0`） | 见 C6 |
| C8 | **S4c 非压缩段判据不动**：`--negative-control drop-world-at` 仍 `EXIT=1`（S4b 红）；`--negative-control no-archive` 仍 `EXIT=1`（S4 红） | 任一变绿 ⇒ A3 的改动越界（动了 S4／S4b）⇒ 退回 |
| C9 | **真 cwd 仍落盘（需求②）**：`_tmp/s4/probe-real.mjs`（cwd＝`product/`）同一 stub 跑一次，**`worklogFile`／`chatLogFile` 显式指到 `_tmp/s4/`**（不许往她的真实对话记录里塞"派活／活干完了"两行），`progressFile` 走缺省 ⇒ `product/app/runtime/worker/progress.json` 在、结构合法；**读数留档**（这是唯一允许写真实运行态的一次，且只写这一个文件） | 只在临时 cwd 测、不测 `product/` ⇒ C9 无从成立（"真实 cwd 仍能落盘"这句就没人证过） |
| C10 | **不丢读数**：C4 跑两遍（同一 taskId 不同 `what`）⇒ 文件里 `sheets` 恰 1 条且 `what` 是第二次的；换一个 taskId 再跑 ⇒ `sheets` 2 条 | 把 `writeProgressSheet` 的"合并同 taskId"改成整表覆盖 ⇒ 第二遍断言 1 条仍成立但第一遍的记录被抹（用不同 taskId 那条抓住） |
| C11 | **写域清白**：开工第一件事把 `git status --porcelain` 存成 `_tmp/s4/status-before.txt`、并记下 §4.1 四个目标文件的 `sha256`（`_tmp/s4/hash-before.txt`）——**树开工即脏且脏得广**：`app/data/**` 几十条、`app/src`＋`app/scripts` 538 条（F13）。收尾时对 `_tmp/s4/status-after.txt` 做差集：**新增行**只许落在 §4.1 四类路径里；`app/data/**`、`app/runtime/**`、`app/src/adapters/ui-api.ts` 不得出现新增改动 | 顺手改 `ui-api.ts` ⇒ 差集里出现它 ⇒ C11 红并退回；用"绝对干净树"当判据 ⇒ 一开工就有 538 条 ⇒ 判据当场作废（这也是要抓的错） |

**执行顺序**（每步都自跑，不许攒到最后）：改 A1/A2 → C1+C4+C5+C10（探针级）→ 改 A3/A4 → C1+C2+C3（三关）→ 三条负控制 C6/C7/C8（各跑一次，跑完还原）→ 再 C1+C2+C3 → C9 → C11。

### 4.4 读数落卡

改完把「红因—修法—读数」写进卡 `t-mx092814-tuu2x7` 的**评论**：F1/F3/F5 三条证据原文、
A1–A4 各自一行、C1/C2/C3 的末行原文＋EXIT、C4–C11 的断言输出、以及"补测触发了几轮"。
**不要**认领／移动这张卡（它是另一件事的 `todo`，`update`／`move` 会越界）。

---

## 5. T2 —— verify-s4（reviewer），`blockedBy: fix-s4`

### 5.1 写作用域

只写 `_tmp/verify-s4/**`（脚本、日志、证据 json）＋卡评论。**不改任何产品／脚本文件**。
发现要改的地方**回 T1**，不在本任务里顺手改。

### 5.2 判据（不采信 builder 自述）

| 编号 | 判据 | 负控制 |
|---|---|---|
| V1 | 自己跑两轮 `tsc`＋`build-product`＋`gate`（串行，见 §3 的并发禁令）；两轮都 `EXIT=0`；两轮 `SMOKE PASS` 行都要抄进卡（含 `atoms Δ`／`entries Δ`／`补测 n 轮`） | 若只跑一轮就下结论 ⇒ 不达标（这一 run 的红本身就是"跑一次就红"的教训，F2） |
| V2 | 复算 T1 的 C4/C5/C10 探针（**用 T1 的脚本原文**，不许改） | 把探针的 `progressFile` 指向真实 `app/runtime` 再断言 `_tmp` ⇒ 抓到即退 |
| V3 | 亲读失败副本证据复现 F5：在 `_tmp/verify-s4/` 里跑 `--negative-control drop-compress` 的 S4c，断言 `EXIT=1` 且读数 `新增 compress 条数=0` | 若 `EXIT=0` ⇒ A3 把判据放水了，立即退回并点名 |
| V4 | 派活端到端（尽力而为、**不作判红依据**）：`product/` 下起后端（`--port 8065`，`PRODUCT_TOKEN` 自设），发一句含预筛词的话（`worker-dispatch-wire.ts` 的 `DISPATCH_HINTS`，如"帮我查一下昨天的读数"），看 `product/app/runtime/worker/progress.json`；**派了** ⇒ 断言文件在且结构合法；**没派**（`considered=false`／`dispatched=false`）⇒ 如实记"模型没判成派活"，**不算失败** | 把"没派"当失败记 ⇒ 与 F3 同一个错（误判），本项本身要反过来抓这种误判 |
| V5 | 插件端口只读核对：`19388` 未监听 ⇒ 记"worker 不可用"，不作失败（`product/desktop/worker-plugin` 不在本 run 写域） | 把"worker 不可用"当红 ⇒ 越界 |
| V6 | 交接清白：`git status --porcelain` 与 **T1 收尾时的快照**（`_tmp/s4/status-after.txt`）**逐字相同**（reviewer 未改产品文件），并对 §4.1 四个目标文件比 `sha256`；开工快照本身脏得离谱（F13：`app/src`＋`app/scripts` 538 条），所以比的是快照，不是"干净树"，也不是"看 git diff 眼熟" | 顺手"帮改一行" ⇒ V6 红 |

### 5.3 不合即退回

任一条不符 ⇒ 卡上写明"哪条、什么读数、期望什么、复现命令"，任务退回 `todo` 并 @ owner；
**不得**自己改产品码、不得把 `in_review` 当"已完"。

---

## 6. 影响面（改动会碰到谁、哪些读数会变、哪些旧结论失效）

**会变的读数**
- `gate` 打印的 `app/scripts/smoke-chain.mjs` 的 `sha256`（A3/A4 改了它）——这是明示的输入变更，不是异常。
- `S4c` 读数行新增 `补测 n 轮`／`失败原因类`；`SMOKE PASS` 末行**格式不变**（`gate` 只判 exit code，但下游引用这行的人很多）。
- `app/dist/adapters/{worker-events,worker-dispatch-wire}.js` 与其 `.map`（`build-product` 对账会列出来）。

**失效的旧结论**
- "S4 红＝进度单写盘"⇒ 失效（F1/F3/F4/F5）。
- "gate PASS 就等于收集器已验证"⇒ 失效：`gate` 从来没触发过 `considered=true` 的分支（F3），
  所以进度单在门禁里**零覆盖**——这正是要 C4/C5/C9/C10 四条探针的原因。
- "真 cwd 已落盘"⇒ 仓里无对应物（F12），改为 C9 现场取证。

---

## 7. 风险（按严重度）

1. **判据漂移**：A3 引入"补测轮"＝放宽了 `S4c` 的测量窗口。护栏＝C6/C7/C8 三条负控制必须仍红，
   且补测上限 2 轮、判据句（末态 `atoms<起点`、`entries` 增）一字不改。若复核认为护栏不足，
   备选方案是"判据 v2：`Σ ok 记录的 atomIds ≥1` ＋ `entries` 增"（同样要三条负控制）——这条**要 owner 点头**才可换。
2. **并发假红**：两个 agent 同时跑 `gate` ⇒ 互删 `_tmp/g4/smoke-run*`（§3）。本 run 用依赖边串行，
   但**同仓其它 run 不受我控制**；对策：跑前看 `_tmp/g4` 的 mtime、跑后核对 `run-dir` 是否被外人重建。
3. **云模型依赖**：S4 全链要把 `deepseek-flash`（`https://api.deepseek.com/v1`）走通；
   断网／限流／空回复都会红（F5 就是空回复）。这条不可消除，只能靠 A4 让红因一眼可读 ＋ V1 两轮取证。
4. **真盘 `app/runtime` 是活靶**（F8）：S4c 起点会漂。本 run 只记录不治理（改成自造起点＝改门禁前置，另开卡）。
5. **A2 的原子写会在 `app/runtime/worker/` 留 `<file>.tmp`**（崩溃时）；需在 C4 里断言"正常收尾后无 `.tmp` 残留"。
6. `DISPATCH_HINTS` 含 `打开`／`看看`／`总结` 等常用词 ⇒ 闲聊也可能触发一次 `post` 道模型调用，
   与整理段抢 `model-gate` 的 2 个槽位（`_tmp/gate-fc.log:318/320`）。这是**既有的**、与本 run 无关的时序风险，只记不改。
7. **树脏 538 条（F13）**：`git diff` 里混着历史改动，复核方**无法**靠肉眼分辨"这一 run 改了什么"。
   对策＝C11/V6 的快照＋哈希；若复核发现没有开工快照，本 run 的"写域清白"就**没有证据**，
   按未达标处理（不许用"看起来只有这几个文件"顶替）。

---

## 8. 与提案的偏离（逐条）

1. **红因改判**：提案说"进度单写盘引起"；证据指向"压缩模型空回复 + `S4c` 判据一轮定生死"（F1/F3/F5/F6）。
2. **写域扩到 `app/scripts/smoke-chain.mjs`（只 S4c 段）**：提案不碰它 ⇒ gate 仍会在云模型抖动时判红。
3. **写域去掉"必要时改 `worker-events.ts` 的收事件路径"**：`handleWorkerEvent` 一字不改（那是 `/worker/events` 路由那条链，和本 run 无关）。
4. **新增 `progressFile` 注入口**：提案没有；没有它就无从做"临时 cwd／坏路径／真实 cwd"三组确定性验证（F9）。
5. **verify 的"派一件活断言落盘"降级为尽力而为（V4）**：派不派由模型决定，拿它判红就是重复 F3 的误判。
6. **新增 11 条判据 + 6 条负控制**：提案只有"两轮三关"，判不死。
7. **读数落卡的方式改为评论**：卡 `t-mx092814-tuu2x7` 是另一个任务的 `todo`，认领／移动它＝越界。

---

## 9. 收尾口径

- T1 完成：`in_progress → in_review` 前先 `taskboard_execution_report`（摘要／改动文件／自验／风险），再评论 C1–C11 读数。
- T2 完成：同规格；**任何人不得把任务移到 `done`**——那是 owner 的确认动作。
- 本 run 的"通没通"只看三样：`gate` 末行 `GATE PASS`（两轮）、C4/C5/C10 三条探针的断言原文、C6/C7/C8 三条负控制仍然红。
