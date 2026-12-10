# 调度器边界：`core/scheduler.ts` ↔ `core/charter/scheduler.ts`

署名：support-ext（`TASK-STRUCTURE-SUPPORT-20261206` / S4）。一页写死两个同名件的职责、输入、输出与开关，
机检：`node app/selfcheck/check-scheduler-boundary.mjs`（末行 `SCHEDULER-BOUNDARY PASS/FAIL`）。

---

## 一、两个「调度器」分别是什么

| 项 | `core/scheduler.ts`（心跳／日历作业调度） | `core/charter/scheduler.ts`（记忆章程调度） |
|---|---|---|
| 职责 | 按心跳间隔回填到点的「作业调用」，按日历切点产出跨日／周／月／生日／年节／欠账到期的作业调用 | 按一本章程的**写死步骤表**发请求、收响应、记台账、断电续跑；失败只执行章程给的 `onError` |
| 输入 | `BeatInput`（`now`／`lastBeatAt`／心跳配置）与 `TimerInput`（`now`／`SchedulerState.fired`／日历切点／生日年节／欠账） | `CharterSchedulerOptions`（`registry`／`runsDir`／`io`／`now`／`sleep`／`log`）＋ `registerCharter(raw)` 的章程定义 |
| 输出 | `JobCall[]`（`job`／`idempotencyKey`／`dueAt`／`cause`／`detail`），**不排信号、不落盘** | `RunOutcome`（`runId`／`status`／`executed`／`attempts`／`stoppedAtStepId`／`errorCode`／`stateFile`）；台账落 `charter-runs/<runId>/` |
| 谁驱动 | `main.jobs.beat`／`main.jobs.timer`（`core/modules/due-settlement.ts:runDriver` 经 `main` 调） | `adapters/charter-runtime.ts` 的常驻 runtime（`serve.ts` 建），或测试直接调 `start`／`run` |
| 幂等 | 每条作业带 `idempotencyKey`；`timer` 收／交 `SchedulerState.fired` | 已 `completed` 的 run 直接回 `completed`；重启从最后一条 `ok` 行下一步续（`resumeIndexOf`） |
| 作业 id 域 | **固定四件**：`settle`／`compress`／`diary`／`creed-rearrange`（`JOB_IDS`） | **章程步骤表**：`belief.round`／`chain.settle`／`expectation.continue`／`merge.periods`／`chain.expire`／`tidy.plan`／`peg.index`／`record.append`／`block.pack`／`index.chain` 等（各 `*_STEP_IDS` 常量） |

**共同纪律**：两边都只交「该跑什么」，都不接信号（业务信号只由 `core/events.ts` 的清单来）；
时间都由调用方给，两边都不读系统钟；业务值都不在这里定。

---

## 二、`MEMORY_RUNTIME` 开关：二选一

开关定义与硬闸在 `adapters/charter-runtime.ts`（`memoryRuntimeGateOf`）：

| 取值 | 行为 |
|---|---|
| 未设／其它（**legacy 默认**） | `memoryRuntime = null`：**不建**章程 runtime，`serve.ts` 里那段后续一行不执行；产品行为与改前逐字相同 |
| `v2`／`charter` | 建**一个** `CharterRuntime` 并 `installCharterRuntime`＋`start()`（起泵、扫台账续跑） |
| `MEMORY_RUNTIME_LEGACY=1` 与上面同时开 | **当场抛**（双跑即错，不静默选一边） |

**同一进程里互斥的判据**（机检静态核，见 §三）：`serve.ts` 里 `createCharterRuntime` **只出现一次**，
且它在 `memoryRuntimeGate.mode === 'charter'` 的三元真分支上；另一分支是 `null`。因此「legacy 分支」与
「charter 分支」不可能在同一进程里各构造一个章程调度器。

⚠️ 如实交代一点：`core/scheduler.ts` **不受** `MEMORY_RUNTIME` 控制——它是 `main` 自己的作业调度，
两种模式下都在。所以「二选一」指的是**章程 runtime 建或不建**，不是「两个 scheduler 抢同一批活」。
「同一件活不会被两边各跑一遍」的硬证据是**作业 id 集合不相交**：`JOB_IDS` 是
`settle`／`compress`／`diary`／`creed-rearrange`，章程步骤是另一套点号 id（`chain.settle` ≠ `settle`，
判据是**集合相等**，不是子串）。两边没有一格同名，所以不存在「同一件活两边各跑一次」。

---

## 三、机检（`app/selfcheck/check-scheduler-boundary.mjs`）

只读源码，不启动服务、不调模型：

1. 从 `core/scheduler.ts` 扫 `JOB_IDS`；从 `core/charter/memory-*.ts` 扫 `*_STEP_IDS`。**扫不到 ⇒ 真红并点名文件**（不真空通过）。
2. 两个 id 集合求交 ⇒ **必须为空**；非空则点名全部同名作业。
3. 读 `cli/serve.ts`：`createCharterRuntime` 构造点必须恰 1 处、位于 `memoryRuntimeGate.mode === 'charter'`
   真分支、另一分支为 `null`；另读 `adapters/ui-api-wired.ts`，不得有第二处构造。
4. **负控制（仪器内部复用同一判据）**：造「两边同名作业 `settle`」的假样本 ⇒ 必须红；造假 `serve` 双构造 ⇒ 必须红；
   造缺 `JOB_IDS` 的假样本 ⇒ 必须红。任一条不红 ⇒ 仪器自身 FAIL。

末行固定 `SCHEDULER-BOUNDARY PASS/FAIL`；exit 0/1。
