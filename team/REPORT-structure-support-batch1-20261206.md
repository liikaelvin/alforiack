# 批次报告 · 支持库做成 main 的真扩展点（S1–S5）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-SUPPORT-20261206`（**第一批 S1–S5**；第二批 9 项拆件不在本批） |
| 执行者 | **support-ext** |
| 日期 | 2026-12-06 |
| 结论 | **S1–S5 全部完成**；`main.ts` 0 行改动；54 条目录零行为变化；`gate-fast` 24 步全绿（当时口径；〔TASK-SUPPORT-GAPS〕后为 **26 步**） |

---

## 一、交付与提交

| 提交 | 内容 |
|---|---|
| `a59e45e` | `feat(core): 支持库做成 main 的扩展点（S1/S2）＋修 3 条过期锚点（S3）` |
| `45accbe` | `feat(selfcheck): 两个 scheduler 的边界文档＋机检（S4）` |
| 本报告提交 | `docs(team): 支持库扩展点批次报告（S1–S5）` |

`git show --stat`：

```
a59e45e feat(core): 支持库做成 main 的扩展点（S1/S2）＋修 3 条过期锚点（S3）
 app/scripts/check-support-extension.mjs | 133 ++++++++++++++++++++++++++++++++
 app/selfcheck/code-health-baseline.json |  12 +--
 app/src/adapters/ui-api-wired.ts        |   2 +
 app/src/core/support-catalog.ts         |   8 +-
 app/src/core/support-dispatch.ts        | 111 ++++++++++++++++++++++++++
 5 files changed, 257 insertions(+), 9 deletions(-)

45accbe feat(selfcheck): 两个 scheduler 的边界文档＋机检（S4）
 app/selfcheck/check-scheduler-boundary.mjs | 191 +++++++++++++++++++++++++++++
 team/spec-scheduler-boundary.md            |  57 +++++++++
 2 files changed, 248 insertions(+)
```

**动了哪些文件、为什么**：

- `app/src/core/support-dispatch.ts`（新，111 行）：支持库扩展点的唯一登记口；`registerSupportEntries`
  按 `SupportHandlerBinding` 把 `extensible: true` 的条目交给 `main.register`，并在登记前逐条核形状。
  只 `import type { Main, RegisteredModule } from './main.js'`（L-R5 不成环）。
- `app/src/core/support-catalog.ts`：只加可选字段 `extensible?: true`（54 条历史动作一条都不加）＋修
  S08／S13／P08 三条过期 `anchor.text`（换成 `main.ts` 当前原样句，逐字子串，`grep -F` 唯一）。
- `app/src/adapters/ui-api-wired.ts`：**只加 1 行 import ＋ 1 行钩子**
  （`registerSupportEntries(main, SUPPORT_BINDINGS)`，在 `createWiredMain` 之后）。这就是一次性钩子：
  以后加功能＝加目录条目＋加一张 binding，不再改本文件与 `main.ts`。
- `app/scripts/check-support-extension.mjs`（新）：S1／S2 证据脚本（真 `createMain` 跑通 ＋ 7 条负向）。
- `app/selfcheck/check-scheduler-boundary.mjs`（新）：S4 机检（作业 id 集合不相交＋开关单一构造＋负控制）。
- `team/spec-scheduler-boundary.md`（新）：S4 边界文档。
- `app/selfcheck/code-health-baseline.json`：只上调本单改长的 3 条（见 §六），其余条目未动。

---

## 二、S1 正向与负向证据（派单 §四.2）

### 2.1 `main.ts` diff = `0 0`

```
$ git diff --numstat HEAD -- app/src/core/main.ts
0	0
```

（`git diff --stat` 无输出；`core/main.ts` 一行未改。装配钩子只落在 `ui-api-wired.ts`。）

### 2.2 脚本原文

`$ node app/scripts/check-support-extension.mjs`

```
  NEG OK 缺 binding：[support] 条目「S99」缺处理者：extensible: true 的条目必须有一条 SupportHandlerBinding
  NEG OK 未知 id：[support] 条目「S98」的处理者绑定不在支持库目录里（未知编号，不自动登记）
  NEG OK 重复 binding：[support] 条目「S99」有两条处理者绑定（一个条目只有一个执行者）
  NEG OK 空 on：[support] 条目「S99」的处理者 on 为空（至少声明一条信号）
  NEG OK handle 不是函数：[support] 条目「S99」的处理者缺 handle（契约必须有 handle）
  NEG OK 非扩展点条目被绑定：[support] 条目「S99」不是扩展点条目（没有 extensible: true）却有处理者绑定（历史动作由 main 内联执行，再登记即双跑）
  NEG OK main.register 自己抛：[support] 条目「S99」的处理者登记失败：模块 id 重复登记
  POS 假 main：register 调用=1；调度表 turn.open=["S99"]
  POS 真 createMain：dispatchTable=["S99"]；pump stopped=drained；handler 次数=1
SUPPORT-EXTENSION PASS
```

说明：`S99` 与测试 handler **只在脚本里构造**，生产目录仍为 `entries=54 extensible=0`：

```
$ cd app && node -e "import('./dist/core/support-catalog.js').then(c=>console.log('entries='+c.SUPPORT_ACTIONS.length,'extensible='+c.SUPPORT_ACTIONS.filter(e=>e.extensible===true).length))"
entries=54 extensible=0
```

---

## 三、S3 锚点（派单 §四.3）

`$ node app/scripts/h110-support-lib.mjs anchors`

```
ANCHORS ok=54 unresolved=0 total=54 dup=0
```

三条修法（均先 `grep -F` 确认唯一，然后逐字复制 `main.ts` 原句；未改仪器脚本）：

| 条目 | 新 `anchor.text` | 现在行 |
|---|---|---|
| S08 | `if (!background && signal.trace.seq <= cursor.seq) continue;` | 1595 |
| S13 | `const emitRequest: EnqueueRequest = { id: emit.id, trigger: emit.trigger ?? \`emit:${moduleId}\`, roundAt: now, ...(emit.payload === undefined ? {} : { payload: emit.payload }) };` | 1752 |
| P08 | `const written = appendShardedLine(file, JSON.stringify(row), { day: shardDayOf() });` | 1314 |

---

## 四、S4 边界文档与机检（派单 §四.4）

文档：`team/spec-scheduler-boundary.md`（职责／输入／输出／`MEMORY_RUNTIME` 二选一，一页写死）。

**「同一件活不双跑」的证据**：
1. **作业 id 集合不相交**（集合相等判据，不是子串）：
   `main` 的 `JOB_IDS`＝`settle,compress,diary,creed-rearrange`；
   章程步骤＝`belief.round,chain.settle,expectation.continue,merge.periods,chain.expire,tidy.plan,peg.index,record.append,block.pack,index.chain`；
   交集＝空（`chain.settle ≠ settle`）。
2. **开关单一构造**：`serve.ts` 里 `createCharterRuntime` 恰 1 处，位于
   `memoryRuntimeGate.mode === 'charter'` 三元真分支，另一分支 `null`；`ui-api-wired.ts` 无第二处构造。
3. 如实交代：`core/scheduler.ts` **不受** `MEMORY_RUNTIME` 控制（两种模式下都在），所以「二选一」指
   **章程 runtime 建或不建**；防双跑靠上面的 id 集合不相交，不靠开关顺手关掉 main 的作业调度。

机检原文：

```
$ node app/selfcheck/check-scheduler-boundary.mjs
[boundary] main 作业（app/src/core/scheduler.ts）= settle,compress,diary,creed-rearrange
[boundary] 章程步骤（app/src/core/charter/memory-*.ts）= belief.round,chain.settle,expectation.continue,merge.periods,chain.expire,tidy.plan,peg.index,record.append,block.pack,index.chain
[boundary] 交集 = （空）
[boundary] MEMORY_RUNTIME 分支 = 恰 1 处构造，真分支 charter／假分支 null，wired 无第二处
[boundary] 负控制 = 两边同名作业 settle:红；serve 双构造:红；缺 JOB_IDS:红
[boundary] 负控制样本「两边同名作业 settle」⇒ 红：同名作业在两边各有一份：settle
[boundary] 负控制样本「serve 双构造」⇒ 红：fake:serve 里 createCharterRuntime 构造点 2 处（要求恰 1：单一分支）
[boundary] 负控制样本「缺 JOB_IDS」⇒ 红：扫不到 JOB_IDS：fake:missing（机检不能真空通过）
SCHEDULER-BOUNDARY PASS
```

负控制复用**同一判据**（`overlapOf`／`branchIssuesOf`／`jobIdsOfScheduler`），因此「红」不是另一套判据造出来的。

---

## 五、S5 门禁与行为不变

`$ node app/scripts/gate-fast.mjs`（当时 24 步，现 26 步）：

```
GATE-FAST PASS（77.4s；24 步）
```

`check-code-health` ①② 两行（同一取数）：

```
PASS  ① 单文件 ≤ 400 行（棘轮：新超线／变长／陈旧登记 ⇒ FAIL；登记表可读）  —  文件=882;越线=87;新超线=[];变长=[];陈旧登记=[];登记表可读=true
PASS  ② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／变长⇒FAIL／陈旧登记⇒FAIL；债额只许减）  —  函数=4344;**债额=95**;新超线=[];变长=[];陈旧登记=[];登记表条数=95
```

**54 条行为不变**：`main.ts` 0 行改动；`SUPPORT_ACTIONS` 仍 54 条、仍由 `main.ts` 内联执行，
一条都没被搬到扩展点（`SUPPORT_BINDINGS` 默认空，钩子实际不登记任何东西）；
`app/data/**` 0 diff；写入口仍恰 5 条（`check-code-health` ⑥：`条数=5`）。

---

## 六、baseline 上调清单（显式动作）

只上调本单**确实改长**的 3 条，其余 85 文件／94 函数条目未动：

| 表 | 条目 | 旧 → 新 | 原因 |
|---|---|---|---|
| `files` | `adapters/ui-api-wired.ts` | 2240 → **2242** | 1 行 import ＋ 1 行一次性钩子 |
| `files` | `core/support-catalog.ts` | 731 → **733** | 2 行 `extensible?: true` 字段＋注释 |
| `functions` | `adapters/ui-api-wired.ts::createSignalBridge` | 479 → **480** | 钩子那一行落在该函数体内 |

`reason` 里的行数/最大函数数同步改为实际值；未新增/删除条目，未改判据（`check-code-health.mjs` 0 diff）。

---

## 七、边界与遗留

- **第二批 9 项拆件未做**（`ui-api.ts`／`charter-*`／`main.ts`／`pipeline.ts`／`topic-agent.ts`／
  `daypart-close-tidy.ts`／`creed-induction-wire.ts` 均未碰；`ui-api-wired.ts` 只加 import＋钩子）。
- 未碰 `product/**`，未跑 `build-product --fresh`；`app/data/**` 0 diff；写入口 5 条。
- 新件 `support-dispatch.ts` 111 行、函数均 ≤80；新脚本 `check-support-extension.mjs` 133 行、
  `check-scheduler-boundary.mjs` 191 行（脚本不在 `app/src` 结构红线扫描面，仍按团队口径写短）。
- 已知限制：`check-support-extension.mjs` 读 `app/dist`，须先 `tsc -p app/tsconfig.build.json`
  （与 `check-dist-sync` 同口径；本批已构建并全绿）。该脚本**当时未**加进 `gate-fast` 的 24 步（〔TASK-SUPPORT-GAPS〕已补进，现 **26 步**）
  （派单只要求独立可跑、末行 `SUPPORT-EXTENSION PASS/FAIL`），是否常设由 Lead 决定。
