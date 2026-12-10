# 拆分报告 · split-main（批次二第 5 项：`core/main.ts`）

| 项 | 内容 |
|---|---|
| 执行方 | `split-main`（署名＝实际执行者） |
| 日期 | 2026-12-06 |
| 任务 | `TASK-structure-support-20261206` 批次二 **第 5 项**（`core/main.ts`：光标／序号／原子写＋分派表＋总装） |
| 提交 | `9f3ca330e7b001d171820ba793b1dd873570567e`（`refactor(core): 拆 main.ts 为职责模块（光标/序号/原子写+分派表+总装；行为不变）`） |
| 性质 | 纯拆分：不动数值／行为、不动 `app/data/**`、不改 `check-code-health` 判据；基线只删两条陈旧登记 |
| 结论 | **P1 全过**：`main.ts` 3136 → **250 行**；31 个新件全部 ≤390 行；**全部函数 ≤61 行**（TS AST 真值，含箭头／方法）；门禁／冒烟／真装配全绿 |

---

## 一 · 长什么样（before／after）

| | 拆前 | 拆后 |
|---|---|---|
| `core/main.ts` | **3136 行**（基线登记 3137） | **250 行**（纯汇总出口：101 行文件头 ＋ 模块层职能转交 ＋ 93 个对外名字的 re-export） |
| 最大函数 | `createMain` **746 行** | `worldDialogueModule` **61 行**（TS AST 真值，含箭头／方法）；`check-code-health` 朴素口径最大 **52 行** |
| 最大新文件 | — | `main-pump.ts` **390 行** |
| 对外契约 | 93 个名字（TS 编译器导出面） | **93 个名字逐一相同**（逐名比对见 §五.2）；运行时值导出 41 个，亦逐一相同 |
| 写入口 | 5 条 | 5 条（`check-code-health ⑥` PASS） |
| `app/data/**` | — | 0 diff（仅既存的 `source-lines.json` `generatedAt` M，未提交） |

---

## 二 · 新文件清单（行数 ＋ 职责）

| 文件 | 行数 | 职责（文件头一句话） |
|---|---:|---|
| `main.ts` | 250 | 汇总出口：模块层职能转交＋对外契约 re-export＋`JOB_RUNNER_KEYS`／`createWiredMain` 入口 |
| `main-contract.ts` | 104 | 模块接口契约（缓存端口／处理器／登记模块），只立形状 |
| `main-write-queue.ts` | 68 | 单写队列：越界拒收、按入队序执行、失败记第一件并在 drain 抛 |
| `main-cursor.ts` | 82 | 游标：最后处理完的信号（原子写＋回读校验、只前移）与 `at` 倒流证据名 |
| `main-seq.ts` | 73 | 号发生器：信号号与游标解耦、发号前先落盘、盘上号低于起点时取起点 |
| `main-shared.ts` | 7 | 游标／号发生器共用的窄化小工具（`isObject`） |
| `main-errors.ts` | 94 | 缺注入／缺本轮时刻的抛错与校验（点名即止），以及泵内 `requireRoundAtValue` |
| `main-io-types.ts` | 106 | 落盘口类型面（产物落点／路径／分类／回执／排队口） |
| `main-io-atomic.ts` | 52 | 原子写与两个追加口（补换行／不补换行，逐字保持改前字节） |
| `main-io-build.ts` | 160 | `MainIo` 装配：五类持久件唯一写手；排队口只入队、同步口当场写 |
| `main-types.ts` | 215 | 对外读数类型面（阻塞门／信号／泵／清理／时间贯穿）与 `Main` 口 |
| `main-request-types.ts` | 94 | 请求队列类型面（请求／信号／收据／装配注入） |
| `main-deps.ts` | 72 | `createMain` 注入面（钟／缓存／游标／号发生器／产物落点／门／钩子／trace） |
| `main-dispatch.ts` | 98 | 登记校验、分派表（由 `on[]` 反向生成）、产出校验、清理读数与扫描根 |
| `main-runtime.ts` | 61 | main 运行态（一个 main 的全部可变格与共享句柄的唯一载体） |
| `main-run.ts` | 191 | `createMain` 总装：建运行态＋register／enqueue／pump／请求队列这组口 |
| `main-enqueue.ts` | 44 | 入队：领号（先落盘再发号）与把一条信号放进指定队列 |
| `main-pump.ts` | 390 | 泵本体：分派顺序、两条道、单写队列落盘、游标只前移、清理与时间贯穿读数 |
| `main-requests.ts` | 117 | 请求队列：一条请求＝入队它的信号＋一次 pump；串行、迟到照跑、满则真拒 |
| `main-stubs.ts` | 26 | 六个业务模块的空桩（只有 id 与所听信号） |
| `main-trigger-signals.ts` | 84 | 触发器名 ↔ 承载信号折表、收窄，以及「这条信号说的是哪个触发器事件」 |
| `main-dialogue.ts` | 90 | 对话链唯一入参形状（`user.said`／`world.said` 同链同形；缺项当场抛） |
| `main-trigger-types.ts` | 111 | 触发器接线类型面（模块 spec／接线读数）与 `WiredMain` 口 |
| `main-job-types.ts` | 36 | 作业执行体与收据（调度器四件＋结算五件的键集与调用形状） |
| `main-trigger-options.ts` | 135 | `triggers` 装配键集：选项面、必填键清单、缺／多键读数、少传即红 |
| `main-self-act.ts` | 80 | `self-act` 模块：打开即起算冷却＋感情段后判是否开口 |
| `main-trigger-wire.ts` | 89 | 按触发器名监听的模块 → main 可登记模块（折叠／改名／过滤）＋两张接线表 |
| `main-dialogue-module.ts` | 108 | 世界消息的对话模块（缺截止时刻当场拒收并落显式回执） |
| `main-time-step.ts` | 60 | `s14.time` 时间步监听者（未注入端口时的 `unimplemented` 回执） |
| `main-assembly.ts` | 272 | 装配自检：requires 有提供者／provides 有人消费／runner 非空；缺则拒启点名 |
| `main-wired.ts` | 210 | `createWiredMain` 编排：建 main＋结算钩子＋键集断言＋装配自检＋trigger／jobs |
| `main-wired-register.ts` | 127 | 登记清单：扩展点／休眠／对话／自主行动／日记／8 段链／extra／时间步逐条登记 |

---

## 三 · `createMain`（746 行）拆成的子函数

运行态先行：拆件前 `createMain` 的全部局部变量搬进 `MainRuntime`（`main-runtime.ts`，字段赋值点＝原声明点），
再把原闭包逐个抽成具名函数；**顺序／分支／错误文案／返回值形状未改**。

| 函数 | 行数 | 位置 | 职责 |
|---|---:|---|---|
| `createMain` | 23 | `main-run.ts` | 只做「建运行态 → 返回 15 个口」 |
| `buildMainRuntime` | 52 | `main-run.ts` | 建运行态并挂落盘口 |
| `gateOf` | 6 | `main-run.ts` | 门校验（本地串行写死／云端两档） |
| `buildCacheRuntime` | 16 | `main-run.ts` | 缓存端口与过期清理（端口清或 main 自扫） |
| `buildCursorRuntime` | 19 | `main-run.ts` | 游标／号发生器／倒流证据／时间贯穿落点 |
| `registerModule` | 7 | `main-run.ts` | 登记校验＋分派表现算 |
| `enqueueInto` | 3 | `main-run.ts` | 前台／后台共用入队口 |
| `takeSeq` | 11 | `main-enqueue.ts` | 领号：锁内重读、先落盘、显式旧号只发不推进 |
| `enqueueSignal` | 9 | `main-enqueue.ts` | 一条信号入队（校验＋取号＋push） |
| `runPump` | 11 | `main-pump.ts` | 前台优先闸＋取对应队列 |
| `pumpBody` | 36 | `main-pump.ts` | 泵主循环＋maxSteps＋错误折成 report |
| `pumpOneSignal` | 46 | `main-pump.ts` | 一条信号的完整顺序（钩子→派发→落盘→清理→时间贯穿→游标→收据→emits→processed） |
| `runBeforeSignal` | 14 | `main-pump.ts` | `beforeSignal` 钩子与逐步 trace |
| `dispatchListeners` | 52 | `main-pump.ts` | 本地串行／云端并行两条道的派发 |
| `sweepAfter` | 26 | `main-pump.ts` | 过期清理读数（端口／自扫） |
| `advanceCursor` | 31 | `main-pump.ts` | 游标只前移＋`at` 倒流留证 |
| `sealSignalTimeTrace` | 20 | `main-pump.ts` | 时间贯穿只增件落盘读数 |
| `assertRoundReceipts` | 10 | `main-pump.ts` | R4 本轮落盘件核对 |
| `enqueuePendingEmits` | 6 | `main-pump.ts` | emits 追加到队尾（前台／后台各回各队） |
| `pumpReport` | 13 | `main-pump.ts` | 泵读数装配 |
| `waitMainPumpIdle` / `leaveMainPump` | 4／5 | `main-pump.ts` | 同一 main 的「前台优先」闸 |
| `pumpBackgroundOf` | 4 | `main-pump.ts` | 后台泵一次一个 |
| `executeRequest` | 28 | `main-requests.ts` | 一条请求＝入队信号＋一次 pump |
| `submitRequest` | 15 | `main-requests.ts` | 请求入队（先验 `roundAt`／signals／id） |
| `pumpRequests` | 41 | `main-requests.ts` | 抽干请求队列并拼收据 |
| `createMainIo` | 36 | `main-io-build.ts` | `MainIo` 装配（只排队） |
| `writeTextNow` | 21 | `main-io-build.ts` | 同步原子写口（含分片追加） |
| `drainIo` / `enqueueIo` / `ioPathsOf` / `artifactsNow` | 9／3／10／7 | `main-io-build.ts` | 落盘队列与路径解析 |

`createWiredMain`（222 行，`check-code-health` 因对象类型参数未计长）另拆为：
`createWiredMainImpl`（25）、`createMainWithSettlement`（10）、`buildWiredSpecs`（20）、
`addHibernateSpec`／`addDialogueSpec`／`addSelfActSpec`／`addDiarySpec`／`addTurnChainSpecs`／`addExtraSpecs`／`addTimeStepSpec`、
`registerWiredSpecs`（9）、`checkWiredAssembly`（12）、`wiringReportOf`（24）、`createTriggerHandler`（34）、`createJobsApi`（13）、`runJobCalls`（20）。

**支持库扩展点那 4 行一字未改**（只随文件搬到 `main-wired-register.ts`）：

```ts
const support = registerSupportEntries(main, SUPPORT_BINDINGS, SUPPORT_ACTIONS, options);            // :31
specs.push(...support.active.map((b) => { notes.set(b.id, b.note ?? ''); return { … }; }));            // :32
if (!support.active.some((b) => b.module.id === spec.id)) main.register(wired);                        // :123
// import { SUPPORT_BINDINGS, registerSupportEntries } from './support-dispatch.js';                  // 原样
```

---

## 四 · 验证（5 条命令，原文）

### 4.1 `tsc`

```text
$ export PATH="/c/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"
$ node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
（无输出）
$ echo $?
0
```

### 4.2 `check-code-health --json _tmp/ch-main.json`

```text
PASS  ① 单文件 ≤ 400 行（棘轮：新超线／变长／陈旧登记 ⇒ FAIL；登记表可读）  —  文件=1027;越线=78;新超线=[];变长=[];陈旧登记=[];登记表可读=true
PASS  ② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／变长⇒FAIL／陈旧登记⇒FAIL；债额只许减）  —  函数=4583;**债额=78**;新超线=[];变长=[];陈旧登记=[];登记表条数=78
PASS  ③ 显式 any = 0  —  文件=1027;命中=[]
PASS  ④ TODO/FIXME/HACK = 0  —  文件=1027;命中=[]
PASS  ⑤ 依赖方向单向（core/** 不 import cli/adapters/selfcheck/verify）  —  core 文件=747;违例=[]
PASS  ⑥ 写入口恰 5 条  —  条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]
PASS  ⑦ app/src/** 不得 import testkit  —  文件=1027;命中=[]
PASS  ⑧ 生产代码无拨钟 API（setClock/useTestClock/overrideClock = 0）  —  文件=1027;命中=[]
[check-code-health] 口径＝app/src/**/*.ts（不含 .d.ts）；取数日＝2026-12-06；文件=1027；函数=4583；写入口=5
[check-code-health] 负控制：500 行假文件（空表） ⇒ FAIL（有效）；……；src 里出现 setClock ⇒ FAIL（有效）
$ echo $?
0
```

### 4.3 `gate-fast.mjs`

```text
PASS check-support-extension（…）｜SUPPORT-EXTENSION PASS
PASS check-scheduler-boundary（…）｜SCHEDULER-BOUNDARY PASS

GATE-FAST PASS（76.7s；26 步）
$ echo $?
0
```

### 4.4 `build-product.mjs`（未加 `--fresh`）

```text
[10/10] 冒烟：起服务 product/app/dist/cli/serve.js（127.0.0.1:59134）；日志 _tmp\b10\smoke-2026-12-06T12-04-26-442Z.log
[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）；服务已杀；日志 _tmp\b10\smoke-2026-12-06T12-04-26-442Z.log
[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。
$ echo $?
0
```

### 4.5 `check-wiring.ts --product`

```text
ok   P5  GET /tick 响应回交键集读数：triggerKeys=7 键／missingTriggerKeys=[]
[wiring] mode=product verdict=PASS missing=[] modules=["lifecycle","hibernate","dialogue","self-act","diary","wall","appraisal","emotion","affection","expression","speech","turn-write","memory-write","turn-chain","blank","schedule-action","idle","time-step"] failed=0/6
$ echo $?
0
```

---

## 五 · 行为不变的额外证据（临时仪器，未提交）

### 5.1 拆前／拆后逐字节对拍

把拆前原件临时并入 `app/src/core/main-orig.ts`（编译到 `app/dist`，**对拍后删除、未提交**），
同一夹具分别喂拆前／拆后两份实现，比较**返回 JSON＋缓存片区＋落盘文件（含逐字节内容）＋错误原文**：

- **`createMain` 11/11 `SAME`**：① 本地道＋emits＋五类 io 写（state／step／diary ledger／diary text／turn）② 云端并行
  ③ 云端道默认门（单监听者）④ 处理器抛错（error 原文、`landed`、丢弃写活、游标）⑤ 后台泵（不推游标）⑥ 请求队列
  （含满队列拒收原文）⑦ 重放跳过（`seq <= cursor.seq`）⑧ `at` 倒流（游标不后退＋证据文件）⑨ `steps.jsonl` 分片追加
  ＋`wire-log`／`memory` 同步写 ⑩ 缺 `cacheRoot` 抛错原文 ⑪ `pump`／`enqueue`／`maxSteps` 校验与空路径写口抛错。
- **`createWiredMain` 6/6 `SAME`**：`wiring()`＋`assembly()` 全量 JSON；`trigger(app.open)`＋pump（含
  `world.blank.begin/end`、lifecycle 交接载荷、`processed[]`、游标、io 收据）；`trigger(app.close)`；
  `strictTriggers` 缺键抛错原文；`dialogue===undefined` 抛错原文；作业读数（`jobs`／`jobRunnerKeys`／`lastReceipts`）。

### 5.2 对外契约逐名比对

- 用 TS 编译器 API 取拆前 `main.ts` 与拆后 `main.ts` 的导出符号集：**两边各 93 个名字，集合完全相同**
  （`createMain`／`createWiredMain`／`Main` 等类型／`CURSOR_*`／`SEQ_*`／`BUILD_DISPATCH` 读数相关／`TRIGGER_*`／
  `JOB_*`／`STUB_MODULES`／`assertAssembly` 相关……）。
- 运行时值导出：拆后 `dist/core/main.js` 的 `Object.keys` 共 **41 个**，与拆前值导出集合逐一相同。

---

## 六 · 基线（只收紧）

| 条目 | 改前 | 改后 | 动作 |
|---|---|---|---|
| `core/main.ts`（文件，3137 行） | 在表 | **删除** | 现 250 行，回到线内 ⇒ 必须删陈旧登记 |
| `core/main.ts::createMain`（746 行） | 在表 | **删除** | 现 23 行，回到线内 ⇒ 必须删陈旧登记 |

登记表条数：文件 **79 → 78**，函数 **79 → 78**；阈值与判据一字未动，新件**未回填登记**。

---

## 七 · 静态读口径跟进（单列）

- **`app/scripts/check-support-extension.mjs` 的 `TEST_ENTRY.anchor`**：原指
  `app/src/core/main.ts:1462`（`const register = …`）；`register` 已搬成 `main-run.ts` 的 `registerModule`。
  只改这个**路径指针**（`file`／`text`／`line`）到 `app/src/core/main-run.ts:181`，断言与判据未动；
  该 anchor 本身不被脚本读取（`registerSupportEntries` 不读 anchor），改它只为数据不撒谎。
- **未改**（都不是断言，只是读数／文档／快照命令）：`h49-consumers.mjs`（打印 `main.ts` sha／行数）、
  `h110-support-lib.mjs`（snapshot 读数）、`build-code-map.mjs`（`[main]` 标签映射）、
  `run-chain-sample.mjs`／`smoke-chain.mjs`／`r58-window-tidy-check.mjs` 的注释与报告文字。

---

## 八 · 未做到／需要 Lead 知道的地方

1. **`check-wiring.ts` 的非 `--product` 正控模式仍红 3 条（既存，与本项无关）**：
   夹具 `depsFor()` 仍没给 `MainDeps.cacheRoot` ⇒ `W1.6／W1.7／W2.3` 三条 `FAIL`（错误发生在 `createMain` 的注入校验，
   早于本项改的登记段）。本项要求的 `--product` 是 **6/6 PASS**（§4.5）。P0a 若应由本单收口，需在 `app/scripts/check-wiring.ts`
   的 `depsFor` 补 `cacheRoot`；不在本项写域，未动。
2. **`app/data/source-lines.json` 的 M（仅 `generatedAt`）是既存脏点**：`build-product` 重新生成后仍在，
   按纪律**未提交**；`product/**` 由 `build-product` 生成、git 未跟踪，也未提交。
3. **对拍仪器留在 `_tmp/split-main/`**（`eq.mjs`／`eq-wired.mjs`／`gen_pure.py`／`fnlen.cjs`／日志），未提交；
   `app/src/core/main-orig.ts` 与 `app/dist/core/main-orig.*` 已删除并重建 dist（`check-dist-sync` PASS）。
4. **`check-code-health` 的朴素函数解析按原样保留**（只认 `function name(`）；本件另外用 TS AST 复核了
   **全部 `main*.ts` 的函数（含箭头／方法）最大 61 行**，比 80 的线更紧，不依赖解析器的漏计。

## 九 · 回滚

```bash
git revert 9f3ca33
```

单提交、只含 `app/src/core/**`＋`app/selfcheck/code-health-baseline.json`＋`app/scripts/check-support-extension.mjs`
的锚点跟进；`main.ts` 恢复原 3136 行，新件一并删除。
