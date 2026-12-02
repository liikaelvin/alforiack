# 计划：章程式调度 ＋ 文件保底（记忆 V2 试点）

> 2026-12-01。**这是计划，不动代码。**
> 先把你那句话翻译对：你要的不是“文件当总线”，而是——
> **断电/崩溃时别把一大截因果丢掉；章程写死在代码里，调度器不做决定；模块只对调度器负责；
> 以后新支持库能直接装进来。** 文件是保底，时间链是唯一可信的锚。

## 〇、先把“要什么”说明白

| 你说的 | 我理解成 |
|---|---|
| 请求式通信、模块边界不连接 | 模块之间不调用、不传对象；只接调度器请求，写文件，回信号 |
| 数据落盘、从文件来到文件去 | **每一步的产出先落文件，再回信号**；不靠内存里的对象/因果链 |
| 没有决策，都是章程 | 步骤、分支、失败处理**写死在代码**；运行时不判断、不选路 |
| 支持库＝飞行员检查单 | 一个代码模块：操作步骤＋事故处理＋检查对象（读哪些/写哪些文件） |
| 微智能 | 不需要；只是“兼容性好、以后的新库吃得下”的说法 |
| 因果链很脆，只有时间链保护 | 所有产出带时间/runId/stepId；顺序信时间链，因果从文件重建 |

**保底的具体含义**：整理一段记忆，不是“全跑完才写一次盘”；而是**每完成一步就落一步**。
断电后从“最后一次完成的步骤”接着跑，不丢整段、不重复写。

## 一、查证：现在的形状（为什么沙盒没有 loop）

- 每个 HTTP 请求新建一套 main（`ui-api.ts:3092 createSignalBridge`），请求结束 main 就没了；
- 整理是 `turn.post` 一条信号，靠 `/turn` 返回后同请求闭包里的 `setImmediate` 跑；
- 触发器没有定时器（`trigger-wire.ts` 文件头逐字：「没有定时器、没有自转循环」）；
- 记忆 V2 的写/整理/合并全在入口与 `turn.post`，main 里 `memory` 还是 stub；
- ⇒ 沙盒只能“手动推时钟→发一轮→逼一拍”，**证不了常驻 loop**；也证不了断电保底。

## 二、目标形状

```
触发(类型) → 调度器取对应章程(代码模块)
  → 第 1 步：请求模块 A
       A 读检查对象文件 → 干活 → 原子写产出文件 → 回信号
       调度器把“第 1 步完成”写进 run 台账（文件）
  → 第 2 步 …（章程写死的顺序）
  失败：章程里写死的处理（阻塞 / 重试 / 静默重试 / 跳过等下一批）
```

四个角色：

| 角色 | 做什么 | 不做什么 |
|---|---|---|
| **调度器** | 按章程发请求、收信号、记台账、重启后续跑 | 不判断业务、不选路、不碰数据内容 |
| **章程（代码）** | 固定步骤、检查对象、失败处理 | 不临时改步骤、不“看情况” |
| **模块（工作者）** | 接请求；读声明过的文件；写声明过的文件；回信号 | 不调用别的模块、不传对象、不写别人文件 |
| **文件** | 唯一数据面；原子写；带 schema/版本 | 不是“消息队列”，是保底与真相 |

## 三、断电保底：具体怎么做

这是本计划的核心，不是“顺手写个文件”。

1. **每步一个提交点**
   - 模块先写产出文件（`.tmp` → `rename` → 读回校验）；
   - 再回信号；
   - 调度器收到信号后，往 `charter-runs/<runId>/steps.jsonl` **追加一行**（stepId、状态、产出文件、时间、尝试次数），再走下一步。
2. **run 台账**
   - `charter-runs/<runId>/state.json`：这一轮跑到第几步、当前尝试、失败原因；
   - 重启时扫未完成的 run：从最后一条成功 step 的下一步接着跑。
3. **幂等**
   - 模块按 `(runId, stepId)` 幂等：产出已在且版本对 ⇒ 直接回成功，不重写；
   - 同一批块/索引/信念不会因重跑写两遍。
4. **因果从文件重建**
   - 每条产出带 `at`、`runId`、`stepId`、`prev`（上一步产出文件的引用/哈希）；
   - 不靠内存里的对象引用；断电后按时间链＋台账把因果链重新接起来。
5. **失败处理在章程里**
   - 章程每一步写死：`阻塞`／`重试 N 次`／`静默重试`／`跳过，等下一批一起`；
   - 调度器只执行章程给的动作，不自己发明策略。
6. **保底测试（必须做）**
   - 在整理每一步之后 `kill -9`；重启；
   - 断言：不丢整段、不重复块/信念、台账能续跑、文件哈希对得上。

## 四、新支持库“吃得下”的条件

- **章程调“能力”，不调“模块名”**：`memory.pack`／`memory.tidy`／`memory.merge`；
  新库实现同一能力，换模块不换调度器。
- **请求/响应形状固定**：请求带 runId/stepId/参数/输入文件；响应带状态/错误码/可重试/产出文件。
- **未知项明确拒绝**：章程用到系统没有的能力/版本 ⇒ 加载时点名拒绝，不静默跳过。
- **唯一例外**：新库要一种“系统根本没有的步骤类型” ⇒ 才需要改调度器；其余只加模块。
- **验收**：加一本新章程＋一个新模块，调度器一行不改，能跑。

## 五、试点：记忆 V2（不碰 16 段对话链）

| 章程（代码模块） | 步骤（写死） | 触发 | 模型 |
|---|---|---|---|
| `charter.memory-write` | 记录落盘 → 打包成块 → 索引链引用 | 每轮结束后 | 无 |
| `charter.daypart-tidy` | 读该段 → 整理/挂桩 → 期待段点 → 信念门/汇总 → 结账 | 时段收尾 | 有（走注入端口） |
| `charter.memory-maintain` | 周期合并 → 期待链过期 → 补账 | tick/启动后 | 无 |

- 回忆/遗忘投影是**同步支持库**（出话前要读，等不了请求）：读文件、投影、返回；不是章程。
- 先替换 `turn.post` 里的记忆调用；旧路径留 `MEMORY_RUNTIME=legacy`，禁止双跑。
- 16 段对话链、creed、scribe 这轮**不动**。

## 六、实施顺序（每步可回滚）

1. **P0 契约**：请求/响应、章程接口、能力表、文件声明、台账格式；先写判据，不写业务。
2. **P1 骨架**：`serve.js` 起一个常驻调度器；空章程跑通；停服/重启/台账读数。
3. **P2 写章程**：记录→块→索引；接管 `/turn` 里的记录写入与整理链里的打包；legacy 对比指纹。
4. **P3 整理章程**：挂桩/期待/信念；从 `turn.post` 摘出；逐步落盘。
5. **P4 维护章程**：合并/过期；从 `turn.post` 摘出。
6. **P5 同步支持库**：遗忘投影/按块回忆/涌现；`ui-api` 不再直接调实现。
7. **P6 换件验收**：新增一本章程与模块，调度器零改动。
8. **P7 断电测试**：每步 kill -9；重启续跑；不丢不重。
9. **P8 真机**：产品常驻跑跨天/跨段，读台账/文件/信号。

## 七、兼容性

- 数据：v8 不变；不迁旧 v6/v7；旧档案不动。
- 入口：`/turn` 请求/响应字段、`WRITE_ACTIONS`、路由表不变。
- 旧路径：`turn.post`/`creed.post` 保留到 P3/P4 完成；flag 硬闸，双跑即红。
- 进程：调度器随 `serve.js` 起停；关窗杀后端 ⇒ 下次 `/app/open` 按台账续跑，不假装跨关机持续。
- 模型：整理章程经注入端口调模型（模型仍在 adapters），模块只交结果。

## 八、验收

- **换件**：新章程＋新模块，调度器零改动。
- **保底**：整理中任意一步断电，重启后续跑；不丢整段、不重复写。
- **无决策**：步骤/失败处理全在章程代码；调度器日志里没有“看情况”。
- **兼容**：legacy 模式读数与现在逐字相同；v8 文件形状不变。
- **门禁**：tsc 0、gate PASS；新增“台账续跑/幂等/换件”判据。

## 九、我按这个默认推进（你可改）

- 一个常驻调度器（`serve.js` 内），先跑记忆三本章程；
- 章程＝代码模块，不用 JSON/YAML；
- 每步原子写＋台账；模块按 `(runId, stepId)` 幂等；
- 因果靠 `runId/stepId/prev` ＋时间链，不在内存里存；
- 模型调用留在 adapters，经端口注入；
- 16 段对话链这一轮不动。

你点头，我从 P0 契约开始；不点头就继续只写文档、不动代码。

## 十、批次与写域（交实现者用）

按依赖顺序，前一批不过不跑后一批：

| 批次 | 内容 | 写域（新文件为主） | 证据 |
|---|---|---|---|
| B0 | 契约＋台账＋调度器骨架（无行为变化） | `app/src/core/charter/**`、`app/src/adapters/charter-wire.ts`、`app/scripts/check-charter-contract.mjs` | `tsc --noEmit`、`check-charter-contract.mjs`、`_tmp/charter-contract/readings.json` |
| B1 | memory-write 章程（记录→块→索引） | `app/src/core/charter/memory-write.ts`、`app/src/adapters/charter-memory-write-wire.ts`、`app/src/adapters/ui-api.ts`、`app/scripts/check-charter-memory-write.mjs` | `tsc --noEmit`、该 check、`_tmp/charter-memory-write/readings.json` |
| B2 | tidy／maintain 章程（挂桩→期待→信念；合并/过期） | `app/src/core/charter/memory-tidy.ts`、`memory-maintain.ts`、`app/src/adapters/charter-memory-tidy-wire.ts`、`app/src/adapters/ui-api.ts`、`app/scripts/check-charter-tidy-maintain.mjs` | `tsc --noEmit`、该 check、`_tmp/charter-tidy/readings.json` |
| B3 | 同步回忆/遗忘支持库＋入口瘦身 | `app/src/core/memory/read-support.ts`、`app/src/adapters/charter-runtime.ts`、`app/src/adapters/ui-api.ts`、`app/scripts/check-charter-recall.mjs` | `tsc --noEmit`、该 check、`_tmp/charter-recall/readings.json` |
| B4 | 常驻调度器启动/停服＋legacy 闸＋换件/断电判据 | `app/src/cli/serve.ts`、`app/src/adapters/charter-runtime.ts`、`app/src/adapters/ui-api.ts`、`app/scripts/check-charter-integration.mjs` | `tsc --noEmit`、该 check、`_tmp/charter-integration/readings.json` |

纪律：

- 默认 `MEMORY_RUNTIME=legacy`，新路径必须在 flag 后；旧路径逐字可跑；
- 不迁数据、不动 `product/**`／`app/runtime/**`、不跑 `build-product`、不碰提示词展示；
- 每步先原子写文件、再追加 run 台账、再回信号；模块按 `(runId, stepId)` 幂等；
- 章程是代码模块，不做运行时决策；失败策略写死在章程；
- 新文件为主，复用现有 pack/tidy/belief/merge 函数，不复制第二套；
- 证据命令只跑 tsc 与目标 check，不把整条 gate 当 evidence（会超时）；gate 由调度台最后跑。

## 十一、修订：三条独立链（期待不读桩）

> 2026-12-02 所有者口径。前面 B2 的“tidy→peg→expectation→belief 五步串行”作废；
> 改成三条独立链 ＋ 信念汇总。旧 B2 代码由 B5 批次重构。

### 11.1 三条链

| 链 | 输入（源头） | 产物 | 写域 | 触发 |
|---|---|---|---|---|
| **抄写** | 对话/记录 | 抄写产物 | `cognition-lexicon` 等 | 有对话材料 |
| **整理挂桩** | 块/记录 | 指定条目挂到桩＋索引 pegs；**不产摘要** | 桩表、`memory-index` | 时段打包完成 |
| **期待** | **块原文/记录（不读桩）** | 事件段点、闭合状态 | `expectation-chains` | 时段打包完成，独立 |
| **信念** | 继承：挂桩产物（peg/ref/索引）＋期待链（id/状态/段点 refs）；回源：块原文/tokens、索引情绪/标记/次数、链的段点细节 | 信念库 | `beliefs` | 挂桩与期待都完成 ＋ 代码门开 |

### 11.2 期待链的判据（所有者原文）

- 独立链路，直接从原文抽取；每次直接看库中的材料；
- 判据：**是不是同一件事的后续发展**；
- 模型把材料当**客观事实**推理，不补写、不推测；
- **闭合条件**：原文里能不能体现**角色被满足**；体现才闭合，没体现就开着；
- 任务性质：**单纯的阅读理解**，不做计划、不给建议。

实现口径：
- 输入＝新段原始条目（ref/at/说话人/text）＋每条开链的段点 refs（回块取原文）＋事件标签（只作索引，不当事实）；
- 输出＝每条开链续不续、闭合不闭合、新事件；段点带 `entryRefs`，闭合带原文证据 refs；
- 不读 peg、不读摘要、不读别的链的解释；
- 复用 `core/memory/expectation-chain.ts` 的 `withPointOf`/`closeChainOf`/30 天过期，不重写链结构；
- 幂等：同一段同一 run 只判一次，按 refs/at 去重，不重复接段点。

### 11.3 继承规则（噪声不平方）

| 消费者 | 只继承（无损） | 必须回源 | 绝不继承 |
|---|---|---|---|
| 抄写 | 无 | 对话/记录 | 整理、期待、信念 |
| 整理挂桩 | 块的 ref（定位） | 块原文/记录 | 抄写、期待 |
| 期待 | 无（连 peg 都不读） | 块原文/记录 | 桩、摘要、信念 |
| 信念 | peg/ref、链 id/状态、索引读数 | 块原文/tokens、索引情绪/标记/次数、链段点细节 | 其它链的解释/理由 |

### 11.4 B5 批次（接 B0–B4）

| 批次 | 内容 | 写域 | 证据 |
|---|---|---|---|
| B5a | 期待独立链：批式判续接/闭合/新事件；固定“阅读理解者”角色提示词；不读 peg | `app/src/core/memory/expectation-continuation.ts`、`app/src/adapters/expectation-continuation-wire.ts`、`prompts/expectation-continuation.v1.md`、`app/scripts/check-expectation-continuation.mjs` | tsc 0、check 全过、`_tmp/expectation-continuation/readings.json` |
| B5b | 拆章程：tidy+peg／expectation／belief 三本独立章程；从 B2 tidy 章程移除 expectation/belief；runtime 按“打包→挂桩＋期待→信念”编排 | `app/src/core/charter/memory-tidy.ts`、`memory-expectation.ts`、`memory-belief.ts`、`app/src/adapters/charter-memory-tidy-wire.ts`、`charter-runtime.ts`、`ui-api.ts`、`app/scripts/check-charter-three-chains.mjs` | tsc 0、check 全过、`_tmp/charter-three-chains/readings.json` |
| B5c | 集成：serve/runtime 触发与依赖；legacy 仍走旧路；信念只继承结构化产物＋回源细节；断电/幂等 | `app/src/adapters/charter-runtime.ts`、`app/src/cli/serve.ts`、`app/src/adapters/ui-api.ts`、`app/scripts/check-charter-expectation-e2e.mjs` | tsc 0、check 全过、`_tmp/charter-expectation-e2e/readings.json` |
| B5d | 独立复核 | 只写 `_tmp/charter-review3/` | `REVIEW.md` |
| B5e | 修红项 | 按复核点名 | `FIXES.md` |

纪律照旧：默认 `MEMORY_RUNTIME=legacy`；不迁数据；不动 `product/**`／`app/runtime/**`；不跑 `build-product`；不碰 16 段；复用现有函数；证据命令用产品 node 绝对路径；不把整条 gate 当 evidence。
