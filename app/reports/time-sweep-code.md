# 时间清算·代码侧（`app/**`，只看不改）

**口径**（所有者 2026-10-16 逐字）：**全部清干净，按我说的做。不留隐患** ⇒ **所有时间严格与现实同步**。
判据：**事件入口读钟一次 ＋ 真实 Δt 推进 ＋ 只增锚点**；冲突＝自走定时／数格子／固定步长（凭空造时刻、按调用序号取时间决定物）。

## 0. 扫描范围与方法
- 对象：`app/**`（**排除** `app/dist`、`app/node_modules`）＝813 文件；**产品判读面＝`app/src/**`（154 文件）**，
  `app/selfcheck/**`／`app/verify/**` 只作既有判据件引用（不承载产品时间逻辑）。
- 关键字 14 个：`setTimeout／setInterval／Date.now／new Date／tick／TICK／elapsed／anchor／deadline／cooldown／retry／poll／interval／duration`。
- 命中：**含注释 901 行（214 文件）**；剔注释后 **362 行**。
- 计数单位：**位点＝一个「文件＋行」单元，一单元一条判定**（同一行多关键字不重复计）。
- 复算脚本（本单写域内，只读）：`_tmp/time-sweep-c/scan.mjs`（量体＋指纹）、`count.mjs`（逐条列名）、`pick.mjs`（抽原样句）。
- **零自走定时器**：`app/src` 全树 `setInterval` 命中 **0**；`setTimeout` 仅 `turn-local.ts:179／224`（下 §3）。

## 1. 符合（符合「入口读钟＋真实 Δt＋只增锚点」）：**46 处**
| 位点 | 原样句 | 判据 |
|---|---|---|
| `app/src/core/time.ts:60` | `static between(from: Timestamp, to: Timestamp): DeltaT {` | 唯一 Δt 入口 |
| `app/src/core/time.ts:71` | `export type IntervalRule = (elapsed: DeltaT) => boolean;` | 规则＝Δt 的函数 |
| `app/src/core/time.ts:94` | `export function elapsedBetweenMarks(from: TimeBaseMark, to: TimeBaseMark): DeltaT {` | 时基换算唯一入口 |
| `app/src/types/time.ts:34` | `export interface Timestamp {` | 判别字段挡住裸数字 |
| `app/src/core/event/entry.ts:45` | `const at = clock.now();` | 入口读钟恰一次 |
| `app/src/core/event/entry.ts:50` | `return { at, anchor, elapsed: elapsedSinceAnchor(previous, anchor) };` | Δt 由锚点推进得出 |
| `app/src/core/event/anchor.ts:34` | `return now.epochSeconds >= previous.epochSeconds ? now : previous;` | 只增锚点（倒流不倒扣） |
| `app/src/core/event/anchor.ts:44` | `return DeltaT.between(previous, now);` | Δt＝两时刻相减 |
| `app/src/core/event/anchor.ts:76` | `out.push({ atEpochSeconds: advanced.epochSeconds, elapsedSeconds: elapsedSinceAnchor(anchor, advanced).seconds });` | 锚点链逐事件带真实 Δt |
| `app/src/core/state.ts:33` | `readonly elapsed: DeltaT;` | 更新显式带 Δt |
| `app/src/core/state.ts:87` | `return DeltaT.between(from.at, to.at);` | 跨记录可还原 Δt |
| `app/src/core/turn.ts:113` | `const startedAt = deps.clock.now();` | 本回合起始＝读钟 |
| `app/src/core/turn.ts:114` | `const budget = DeltaT.between(startedAt, input.deadline);` | 预算＝两时刻相减 |
| `app/src/core/turn.ts:121` | `deadline: input.deadline,` | 截止时刻按数据下传 |
| `app/src/core/world/world.ts:100` | `atEpochSeconds: event.atEpochSeconds,` | 世界只用事件给的真实时刻 |
| `app/src/core/world/world.ts:117` | `const firstAt = observations[0].atEpochSeconds - observations[0].elapsedSeconds;` | 窗口起点由时刻反推 |
| `app/src/core/world/world.ts:118` | `const elapsedWindowSeconds = last.atEpochSeconds - firstAt;` | 窗口跨度＝时刻相减 |
| `app/src/core/world/daypart.ts:49` | `export function hourOfDay(epochSeconds: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): number {` | 时刻 → 墙上小时 |
| `app/src/core/world/daypart.ts:60` | `export function daypartOf(epochSeconds: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): DaypartName {` | 时刻 → 段名 |
| `app/src/core/world/time-trace.ts:158` | `if (atEpochSeconds <= state.lastAppliedAnchorAt) return state;` | 留痕锚点只增 |
| `app/src/core/perception/perceive.ts:46` | `elapsedSeconds: observation.elapsedSeconds,` | 感知带真实 Δt |
| `app/src/core/numeric/decay.ts:32` | 「/** 离散步数(原为 ticks;tick 已删 ⇒ 事件驱动改名,2026-10-15 所有者裁定)。 */」 | 离散步数（**非时间量**）｜命中落在**注释**里（可求值代码 0） |
| `app/src/core/numeric/regression.ts:28` | 同上（`regression.ts` L28） | 同上｜注释留痕 |
| `app/src/core/numeric/window-stats.ts:85` | `return samples.filter((sample) => sample.roundIndex >= roundFloor || sample.atEpochSeconds >= epochFloor);` | 24h 侧＝真实时刻比较 |
| `app/src/core/memory/activation.ts:51` | `const hoursSinceUse = (atEpochSeconds - usedAt) / 3600;` | 距今小时＝真实时刻相减 |
| `app/src/core/authority/ascension-flow.ts:129` | `return atEpochSeconds - attempt.cooldownStartedAtEpochSeconds >= attempt.cooldownSeconds;` | 冷静期＝时刻差 ≥ 秒数 |
| `app/src/core/diary/library.ts:27` | `const shifted = new Date((epochSeconds + offsetHours * 3600) * 1000);` | 日界＝真时刻切日 |
| `app/src/core/model/wiring.ts:52` | `const startedAt = deps.clock.nowMilliseconds();` | 毫秒源注入：起点 |
| `app/src/core/model/wiring.ts:61` | `const endedAt = deps.clock.nowMilliseconds();` | 毫秒源注入：终点 |
| `app/src/adapters/fixed-clock.ts:18` | `export function timestampFromEpochSeconds(epochSeconds: number): Timestamp {` | 测试钟（非真实钟） |
| `app/src/adapters/model-local-endpoint.ts:50` | `if (config.nowMilliseconds() >= deadlineMs) {` | 发起前比对绝对截止 |
| `app/src/adapters/model-remote.ts:52` | `const deadlineMs = request.deadline.epochSeconds * 1000;` | 截止换算（不设定时器） |
| `app/src/adapters/node-builtins.d.ts:66` | `declare function setTimeout(handler: (value?: unknown) => void, ms: number): unknown;` | 仅 declare 形状 |
| `app/src/cli/main.ts:162` | `const clock = createFixedClock(opts.now);` | 宿主给时刻 → 固定钟 |
| `app/src/cli/debug-page.ts:84` | `const clock: ClockSource = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };` | CLI：固定钟常量 |
| `app/src/cli/ui-shell.ts:86` | `const clock: ClockSource = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };` | CLI：固定钟常量 |
| `app/src/cli/mobile-client-smoke.ts:60` | `const clock: ClockSource = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };` | CLI：固定钟常量 |
| `app/src/cli/turn-local.ts:153` | `const opening = openEvent({ now: () => ({ __kind: 'timestamp' as const, epochSeconds: Math.floor(Date.now() / 1000) }) }, null);` | 事件入口读钟一次 |
| `app/src/cli/turn-local.ts:155` | `const clock = { now: () => ({ __kind: 'timestamp' as const, epochSeconds: nowSeconds }) };` | 本轮内钟值不再变 |
| `app/src/cli/turn-local.ts:188` | `const llm = modelKind === 'local' ? createLocalEndpointModel({ url: endpoint, model: 'Qwen2.5-7B-Instruct-Q5_K_M', httpPost: createHostHttpPost(), nowMilliseconds: () => Date.now() }) : createStubModel();` | 适配器毫秒源 |
| `app/src/cli/turn-local.ts:198` | `const stamp = new Date().toISOString().replace(/[:.]/gu, '-');` | 归档文件名用墙钟 |
| `app/src/cli/extract-real.ts:130` | `const nowMs = Date.now();` | CLI 入口读钟一次 |
| `app/src/cli/extract-real.ts:136` | `nowMilliseconds: () => Date.now(),` | 适配器毫秒源 |
| `app/src/cli/probe-local.ts:73` | `const hostWallClock = { nowMilliseconds: () => Date.now() };` | 探活入口的宿主墙钟 |
| `app/src/cli/export-prompt.ts:78` | `deadline: { __kind: 'timestamp', epochSeconds: deadlineSeconds },` | 截止时刻由命令行给 |
| `app/src/cli/world.ts:165` | 「[world] 事件=${String(record.eventCount)} · 窗口总 Δt=${String(record.elapsedWindowSeconds)}s · 末个事件 Δt=${String(events[events.length - 1].elapsedSeconds)}s · 天气取值=${record.weatherValueSet.join('/')} · 模型调用计数=${record.modelCallCount}\n」 | 只打印真实 Δt |

## 2. 冲突（单列）：**8 处**
| 位点 | 原样句 | 为何冲突 | 拟改法 |
|---|---|---|---|
| `core/turn.ts:81` | `const nextEpochSeconds = last === undefined ? 0 : last.atEpochSeconds + 1;` | **凭空造时刻**：上一轮 `+1` 秒当本轮 Timestamp（B1「不许把次数当时戳」；本层不是时间来源） | 由调用方把**本回合事件时刻**（`openEvent().at`）随样本传入；无时刻 ⇒ 该字段留「未定」，不造 `+1` |
| `core/world/world.ts:110` | `const rng = createPrng(inputs.anchor.seed);` | **数格子**：一条**连续** PRNG 流从锚点种子起，按事件到达次序出数 | 改 `createPrngForStep(seed, 事件时刻派生的 k, 域)`（文件内已有函数），使「同一个 k 恒得同一结果」 |
| `core/world/world.ts:96` | `const weather = selectWeather(rng.nextFloat(), inputs.weatherWeights);` | 天气取自上面那条连续流 ⇒ 天气由**调用顺序**决定（资产：天气由**时间**决定） | 同上：天气子流＝`("wx", k)`，k 由事件时刻给 |
| `core/world/world.ts:113` | `observations.push(advanceToEvent(index, event, rng, inputs));` | 把**事件序号 `index`** 当「段序号」：间隔不等即被同号（1 h 一格＝每事件一格） | k 由 `atEpochSeconds` 算（如 `floor(at/3600)`）；`index` 只留在产出里作事件序号 |
| `ports/scheduler.ts:27` | `* - **世界** —— 每小时` | **自走定时留痕**：端口注释仍写「世界 —— 每小时」，而 `TICK_SECONDS`／每小时一格已删；`scheduleAt` 调用点 0（W11：不得接） | 注释改为「世界：事件边界结算」；并写明 `trigger24h` 不得接 `scheduleAt` |
| `adapters/ui-api.ts:326` | `const result = await runTurn({ llm: config.llm, clock: config.clock }, { archive: config.session.archive as never, state: readStateFile(config.statePath) as never, sentence, constraint: '只输出台词', deadline: { __kind: 'timestamp', epochSeconds: now.epochSeconds + 60 } });` | **固定步长**：真钟读到了，却不用它的 Δt，改插 `+60` 秒当预算（超时秒数「文档未载 ⇒ 不发明默认值」） | 预算由**两端真钟**给：请求入口读钟 → 收口再读一次，或由配置/调用方给绝对截止；不写常数 |
| `core/authority/permissions.ts:131` | `input: { readonly gate: string; readonly reason: string; readonly atEpochSeconds: number },` | 闸门时刻**纯由调用方给**（测试里传 `0` 也过）⇒ 时间可被凭空声明为 0（不是事件入口读钟） | 时刻必须来自事件入口读数（`Timestamp` 而非裸 number），并加「不得早于上次锚点」的守卫 |
| `adapters/ui-api.ts.bak:319` | `const result = await runTurn({ llm: config.llm, clock: config.clock }, { archive: config.session.archive as never, state: readStateFile(config.statePath) as never, sentence, constraint: '只输出台词', deadline: { __kind: 'timestamp', epochSeconds: now.epochSeconds + 60 } });` | **同上（.bak 残件）**：同一处 `+60` 固定步长留在 `app/src` 内，易被当现行实现抄走 | 与 `ui-api.ts` 同改；或按「残件」清出写域（由清理单裁） |

## 3. 允许的等待（M15／W4／W9 已裁定为「入口内等待」）：**2 处**
| 位点 | 原样句 | 裁定 |
|---|---|---|
| `cli/turn-local.ts:179` | `await new Promise((resolve) => setTimeout(resolve, 500));` | 本机模型就绪轮询：只在「跑一轮」触发边界内运行，空闲期不跑 ⇒ 非自走路径 |
| `cli/turn-local.ts:224` | `await new Promise((resolve) => setTimeout(resolve, 1500));` | 跑完收尾等待（单进程内起停 llama-server），同上 |

## 4. 计数与指纹
- 位点合计 **56** 处 ＝ 符合 **46** ／ 冲突 **8** ／ 允许等待 **2**（逐条见上三表；`count.mjs` 可复算）。
- 冲突处数：**8**。
- **报告指纹（内容哈希）**：定稿由 `scan.mjs` 算出，写在交付回执里；本文件内**不自指**（指纹写进正文会改变指纹本身）。
  复算口径：`node _tmp/time-sweep-c/scan.mjs` ⇒ 打印本文件 sha256 ＋ 扫描量体（含注释 901 行／剔注释 362 行／813 文件）。
- 附：指纹回填前的中间态 sha256 ＝ `2ff34cb07adb47350c7458a3d506f80af4353a07b78492b6557c251f9b958cf5`（仅供比对，非定稿值）。
- 本单**只写这一份报告**与 `_tmp/time-sweep-c/**`：`app/src/**` 一字未改（冲突处**只列拟改法**，不动码）。
