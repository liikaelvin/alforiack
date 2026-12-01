# CHAIN-CODE · 九环链接线核查（翻代码，不跑长跑）

> B-13（重定义）。口径来自所有者：「端到端长跑没有意义，要翻代码才能得出答案。」
> 全部结论只依据**代码原文**；没有任何一条来自运行读数。命令与输出见 `_tmp/b13/evidence.md`。
> 仓库根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；九环的实际落点都在 `app/src/**`。

## 判定口径（三条同时满足才算「通」）

1. **有人调它** —— 调用方给出 `文件:行`；
2. **它写的东西有人读** —— 写入物 → 读取方 `文件:行`；
3. **在能被驱动的路径上** —— 由产品路由／产品装配（`buildAllRoutes` → `createWiredMain` → `/turn`、`/app/open`…）驱动，
   而不是只被 `app/scripts/**`、`_tmp/**` 里的检件脚本调。

三者全满足＝**通**；缺第 2 或第 3 条＝**半通**；缺第 1 条（连调用方都没有）＝**断**。

---

## 一 · 九环表

| # | 环节 | 代码位置（被调用方） | 调用方（文件:行） | 写入物 | 被谁读 | 结论 |
|---|---|---|---|---|---|---|
| ① | 建档 ⇒ 时间轴起点 t0 | `app/src/core/init/init-snapshot-complete.ts:197`（`at: input.atEpochSeconds`） | `app/src/adapters/ui-api.ts:649,659`（`POST /init/confirm` → `completeInitSnapshot`） | `app/runtime/snapshot.json` 顶层 `at`（epoch 秒） | `app/src/core/derive/snapshot-view.ts:194,212`（`world.daypart`／`section`）；经 `preset-feed.ts:20`／`derived-read.ts:23`／`slim.ts:14` | **半通** |
| ② | 触发器 | `app/src/core/trigger/wire.ts:66` `createTriggerRunner` | **无产品调用方**；唯一调用＝`_tmp/b17/selfdrive.mjs:77`（检件） | `trigger-config.json` 派生的内存状态格（`lastAt`／`seen`） | 只有该脚本 | **断** |
| ③ | 空闲判定（软件开着＋他没说话） | `app/src/core/idle/gate.ts:40` `idleGate`；循环 `app/src/core/idle/cycle.ts:156` `runIdleCycle` | **零调用方**；装配侧 `app/src/adapters/idle-wire.ts` 在产品源码里零 import（只有 `app/scripts/b27-*`／`b28-*` 动态 import） | 本该写 `turns/*.json`（`origin:'idle'`）＋`memory.json`（`kind:'action'`） | `core/absence/trace.ts:40` 等着读 `origin:'idle'` —— 从没等到 | **断** |
| ④ | 空白通知（`world.blank.begin/end`） | `app/src/core/events.ts:84-85`（`SIGNAL_IDS`）；`app/src/core/catchup/blank.ts:33-34`（同值常量） | **无发送方**（`app/src` 内 `emits`／`enqueue` 零命中） | 无 | `core/catchup/blank.ts:206 settleBlank` 想吃这两条 —— 没人喂 | **断** |
| ⑤ | 补演 `catchUp(t1,t2)` | `app/src/core/catchup/run.ts:186` | 只被 `app/src/core/catchup/blank.ts:219` 调；`settleBlank` 本身零调用方；`core/catchup/**` 产品源码零 import | `CatchUpResult`（纯内存对象，不落盘） | 只有检件脚本 | **断** |
| ⑥ | 内容闸（`noop`／`executed`） | `app/src/core/catchup/content.ts:209`（分叉那一行）；判定函数 `:184` `gateOfMoment` | `app/src/core/catchup/run.ts:106` | `gate` 计数＋`noopRows`（纯内存） | 无产品读者 | **半通** |
| ⑦ | 动作留痕（`world.sleep`／`world.wake`／日记写口） | `app/src/adapters/absence-wire.ts:98` `recordScheduleAction` → `:59 appendAbsenceAction` | 睡／醒：**零调用方**；日记：`app/src/core/modules/due-settlement.ts:887` → `core/memory/diary-write.ts:386` | `memory.json` 里 `kind:'action'` 一行（`写了日记。`） | `app/src/adapters/absence-wire.ts:119` `readAbsenceActionRows` → 端点 | **半通** |
| ⑧ | 痕迹面板 `/absence/traces` | `app/src/adapters/ui-api-absence.ts:70` | 注册：`app/src/adapters/ui-api-all.ts:270`；页面：`app/src/adapters/ui-api-mobile-absence.ts:98` | 只读（不写） | **手机页**（`ui-api-mobile.ts:87` 挂载）；`product/ui/chat.html` 零命中 | **半通** |
| ⑨ | 三类记忆写入 | 对话 `app/src/adapters/turn-assembly.ts:85,90`；动作见⑦；结论 `app/src/core/subconscious/thinking-memory.ts:182` | 对话：`app/src/adapters/snapshot-entry.ts:624`（每轮）；动作：见⑦；结论：**零调用方** | `app/runtime/turns/<n>.json`／`memory.json` | `absence-wire.ts:149`／读取器等 | **半通**（三类里只有「对话」真通） |

---

## 二 · 逐环证据（每环 ≥3 行代码原文）

### ① 建档 ⇒ 时间轴起点 t0 ｜ 半通

t0 在确认那一刻定下来，并落进断面顶层 `at`：

```ts
// app/src/adapters/ui-api.ts:649
const resolvedAt = Number.isFinite(at) && at > 0 ? at : config.clock.now().epochSeconds;
// app/src/adapters/ui-api.ts:661
atEpochSeconds: resolvedAt,
// app/src/core/init/init-snapshot-complete.ts:197
at: input.atEpochSeconds, turn: 0,
// app/src/core/init/init-snapshot-complete.ts:206
mergeSnapshot(input.snapshotPath, slim);
```

有人读它（派生视图的 `world.daypart`／`section` 就靠它）：

```ts
// app/src/core/derive/snapshot-view.ts:194
if (!isFiniteNumber(inputs.at)) {
// app/src/core/derive/snapshot-view.ts:195
  throw new Error(`[derive/snapshot-view] 缺 at（epoch 秒）：world.daypart／section 无从现算（不默认时段），收到 ${String(inputs.at)}`);
// app/src/core/derive/snapshot-view.ts:212
const brief = worldBriefOf({ nature: shape.nature, civ: shape.civ, seed, atEpochSeconds: inputs.at, weatherWeights: shape.weatherWeights });
```

**为什么只判半通**：②「它写的东西有人读」对派生视图成立，但对**补演／离线判定的时间轴**不成立——那条轴的起点是
`cache/lifecycle.lastSeenAt`，初值是 `null`，只由第一次 `app.open` 写：

```ts
// app/src/core/lifecycle.ts:97
lastSeenAt: null,
// app/src/core/modules/due-settlement.ts:1113
if (lastSeenAt === null) {
// app/src/core/modules/due-settlement.ts:1114
  return { status: 'missing', … reason: '缺最后在场时刻：不判入睡、不判复苏（不猜）' };
```

⇒ **建档的 t0 没有成为「时间轴起点」**；两者是两个数，谁也不喂谁。（另有一个 `session.confirmedAtEpochSeconds`
（`ui-api.ts:712`）只在会话内存里，不落盘，`GET /init/state` 读（`adapters/init-state.ts`），与补演无关。）

### ② 触发器 ｜ 断（与 B-17／B-20／B-21 一致）

```ts
// app/src/core/trigger/wire.ts:66
export function createTriggerRunner(options: {
// app/src/core/trigger/index.ts:40
export { createTriggerRunner, wireRequests, type TriggerRunner, type TriggerSink, type WiredTriggerRow } from './wire.js';
```

`grep -rn "createTriggerRunner" app/src` 全仓命中 **2 条**，就是上面这两行（定义＋再导出）。
`app/scripts/**` 里零命中；`_tmp/b17/selfdrive.mjs:77` 是唯一调用点：

```js
// _tmp/b17/selfdrive.mjs:77
const runner = createTriggerRunner({ trigger, registry, sink: main });
```

⇒ 缺第 1 条（产品调用方）⇒ **断**。B-17 报告自称「静置自发出 12 条请求」，那 12 条来自检件脚本，不是产品路径。

### ③ 空闲判定 ｜ 断

唯一判定函数（`due = idleSeconds >= idleLimitSeconds`）：

```ts
// app/src/core/idle/gate.ts:40
export function idleGate(input: IdleGateInput): IdleGateReading {
// app/src/core/idle/gate.ts:52
const due = idleSeconds >= idleLimitSeconds;
```

循环本体与它的读写口：

```ts
// app/src/core/idle/cycle.ts:156
export async function runIdleCycle(deps: IdleCycleDeps): Promise<IdleCycleResult> {
// app/src/adapters/idle-wire.ts:52
export const IDLE_TRIGGER_SECONDS: IdleTriggerSeconds = {
// app/src/adapters/idle-wire.ts:53
  value: 1800,
```

**没有任何东西起它**：`runIdleCycle` 在 `app/src` 内只有定义与再导出；`idle-wire` 的产品侧零 import
（`grep -rn "idle-wire" app/src` 只有自身与两条注释），只有 `app/scripts/b27-idle-check.mjs:32`／`b28-idle-struct.mjs:36`
动态 import `dist`。

最近的活体近似物是**回合末**的「上一次活动多久」判定，但它不以空闲为驱动：

```ts
// app/src/adapters/snapshot-entry.ts:790
const due = compressDue(previousWhen ?? now, now, false);
```

⇒ 缺第 1 条 ⇒ **断**。「软件开着但用户未说话」这条路径上，一拍都不会响。

### ④ 空白通知的发送方 ｜ 断

两条信号只在清单里登记，`emitter` 一栏写的是「世界」，而**代码里没有那个世界**：

```ts
// app/src/core/events.ts:84
'world.blank.begin',
// app/src/core/events.ts:85
'world.blank.end',
// app/src/core/events.ts:169
id: 'world.blank.begin', title: '空白开始（上一次的时间戳）', emitter: '世界（软件关闭→回来那一刻，与 `world.blank.end` **几乎同时**发）', lane: 'local',
// app/src/core/catchup/blank.ts:33
begin: 'world.blank.begin',
```

`grep -rn "world\.blank" app/src` 全部命中＝上面这几处＋注释，**零 `emits`／零 `enqueue`／零路由**。
B-23 报告说「世界发」，代码侧的实际情况是：**这一对信号没有人发**；产品真正在用的那一对是 `app.open`／`app.close`：

```ts
// app/src/adapters/ui-api-wired.ts:1295
{ method: 'GET', path: '/app/open', event: 'app.open', note: 'app.open＝打开应用（开一轮＋启动回溯：可能产出入睡／复苏两条世界消息，经同一装配进对话链）' },
// app/src/adapters/ui-api-wired.ts:1296
{ method: 'GET', path: '/app/close', event: 'app.close', note: 'app.close＝关掉应用（收一轮；hibernate 只保存最后在场）' },
```

而这两条路由在本仓内**没有任何调用方**（`app/src`／`product/ui/*.html`／`app/src/clients` 全零命中 fetch），
是留给「宿主」的接口。⇒ 缺第 1 条 ⇒ **断**（连带把 ⑤ 的入口也切断了）。

### ⑤ 补演 ｜ 断（B-23 自己已写「零调用方」，复核：仍是零）

```ts
// app/src/core/catchup/run.ts:186
export function catchUp(t1: number, t2: number, state: CatchUpState, options: CatchUpOptions = {}): CatchUpResult {
// app/src/core/catchup/blank.ts:206
export function settleBlank(input: {
// app/src/core/catchup/blank.ts:219
const catchup = catchUp(gap.from, gap.to, input.state);
```

三层调用链，每一层的调用方都在**同一个死目录**里：
`catchUp` ← `settleBlank`（`blank.ts:219`）；`settleBlank` ← 无；`core/catchup/**` 被产品源码 import ← 无
（`grep -rn "catchup/" app/src --include=*.ts | grep -E "from ['\"]"` 空）。`t1`／`t2` 的来路是两条通知的载荷
（`BLANK_AT_KEY='at'`），而那两条通知没人发（见④）。

产品里真正会跑的「补演」是**另一份实现**，走 `app.open` 而不是 `world.blank.*`：

```ts
// app/src/core/hibernate.ts:488
const plan = planCatchUp({ lastSeenAt, fallAsleepAt, now, params });
// app/src/core/main.ts:2513
if (options.hibernate !== false) {
// app/src/core/main.ts:2515
  const module = hibernateModule(config);
// app/src/adapters/ui-api-wired.ts:1132
hibernate: {
```

⇒ `core/catchup/**` 这一环缺第 1 条 ⇒ **断**；同时如实登记：产品有**另一条**活补演（`hibernate.ts:376 planCatchUp`），
但它只跑 `wait` 段漂移＋两条世界提示，与 B-23 设计的「逐时刻补演」不是同一份东西。

### ⑥ 内容闸 ｜ 半通

分叉点只有一处，判断谁都写得很清楚：

```ts
// app/src/core/catchup/content.ts:209
gate: answer.hasContent ? 'executed' : 'noop',
// app/src/core/catchup/content.ts:184
export function gateOfMoment(input: {
// app/src/core/catchup/run.ts:106
const verdict = gateOfMoment({ kind: moment.kind, unprocessedTurns: pendingTurns, unprocessedEvents: pendingEvents, minItems });
// app/src/core/catchup/run.ts:107
if (verdict.gate === 'noop') {
```

闸是**先于处理器**的（`noop` 一次处理器都不调），这点代码说得死。但它只挂在 `catchup/run.ts` 上，而那条链零调用方（见⑤）；
产品那条活补演（`hibernate.ts`）**不过这道闸**：

```ts
// app/src/core/hibernate.ts:65（注释里提到这一格，函数体里没有 import、没有调用）
   * 「有内容」⇒ 执行；否则 `noop`（不写摘要、不写轮档、不进界面痕迹）。所有者原话「没内容就不做事」，
// app/src/core/catchup/run.ts:30（唯一的 import 方）
import { CONTENT_MIN_ITEMS, gateOfMoment } from './content.js';
```

⇒ ①通（有调用方、有判断）、②无产品读者、③不在可驱动路径上 ⇒ **半通**。真链上「没内容就不做事」目前**没有执行点**。

### ⑦ 动作留痕 ｜ 半通

三句动作、两条信号，映射表在：

```ts
// app/src/core/absence/action.ts:53
sleep: 'world.sleep',
// app/src/core/absence/action.ts:54
wake: 'world.wake',
// app/src/adapters/absence-wire.ts:98
export function recordScheduleAction(input: {
// app/src/adapters/absence-wire.ts:105
const receipt = appendAbsenceAction({ action, at: input.at, origin: 'world', … });
```

`recordScheduleAction` **零调用方**（`grep` 只有定义那一行），`world.sleep`／`world.wake` 也**零发送方**（同④）
⇒ 「去睡觉了。」「醒了。」两句在真盘上永远不会出现。

日记那一支是活的，但**绕开了** `appendAbsenceAction` 的幂等写口，直接在同一个文档里拼条目：

```ts
// app/src/core/memory/diary-write.ts:386
const actionEntry = actionRecordOf({ action: 'diary', at: input.dayEndSeconds }) as unknown as Record<string, unknown>;
// app/src/core/memory/diary-write.ts:395
if (appended.added === 'added') writes.writeMemoryDocument(appended.doc);
// app/src/core/modules/due-settlement.ts:887
const run = await writeDiary({
```

而且产品装配**没给日记模型口**（`SETTLEMENT_INJECTION_KEYS` 十一格里没有 `diaryModel`），有材料的日子会当场阻塞：

```ts
// app/src/core/modules/due-settlement.ts:883
const model = options.diaryModel;
// app/src/core/modules/due-settlement.ts:885
fail(`日切写日记缺模型口（DueSettlementOptions.diaryModel 未给；${day} 有材料 …条）⇒ 阻塞：日切这一刻写不完日记就不往下走（禁止整轮结束后补写）`);
```

⇒ ①半（日记支有、睡醒支无）、②通（`readAbsenceActionRows` 读 `kind:'action'`）、③通（日切由 `settlement.run` 驱动）
⇒ **半通**。

### ⑧ 痕迹面板 `/absence/traces` ｜ 半通

路由实体与注册：

```ts
// app/src/adapters/ui-api-absence.ts:29
export const ABSENCE_TRACES_PATH = '/absence/traces';
// app/src/adapters/ui-api-absence.ts:70
jsonRoute(ABSENCE_TRACES_PATH, (request) => {
// app/src/adapters/ui-api-all.ts:270
...buildAbsenceRoutes({
```

**页面这一格与简报不一致**：调它的是**手机页**，不是 `chat.html`：

```js
// app/src/adapters/ui-api-mobile-absence.ts:98
api('/absence/traces', { method: 'GET' }).then(function (result) {
// app/src/adapters/ui-api-mobile.ts:87
import { absenceBlockHtml, mobilePageScriptAbsence } from './ui-api-mobile-absence.js';
```

```
$ grep -c "absence" product/ui/chat.html
0
```

且它读的对话行只认 `origin==='idle'`，而那个 origin 只有零调用方的 `idle-wire` 会写：

```ts
// app/src/core/absence/trace.ts:40
export const ABSENCE_DIALOGUE_ORIGIN = 'idle';
```

⇒ ①通、②通（面板读得到 `kind:'action'` 的日记行）、③通（路由在 `buildAllRoutes` 里，真服务会挂）
——但「面板显示她主动说的话」这一半永远是空的，主对话页也没有入口 ⇒ **半通**。

### ⑨ 三类记忆写入 ｜ 半通（只有「对话」真通）

**① 对话**（活）：每轮末写轮档，走 main 的落盘口。

```ts
// app/src/adapters/turn-assembly.ts:85
export function recordTurnAtom(ctx: TurnContext, files?: { readonly memoryFile?: string; readonly turnsDir?: string }): TurnAtomRecord {
// app/src/adapters/turn-assembly.ts:90
const turn = writeTurnContext(files?.turnsDir ?? RUNTIME_TURNS_DIR, ctx);
// app/src/adapters/snapshot-entry.ts:624
const turnAtom = recordTurnAtom(turnContextOf(after, run.result, input.sentence), deps.turnFiles);
// app/src/core/trace-store.ts:316
export function writeTurnFile(dir: string, json: unknown, landing?: TurnLanding): TurnWriteReceipt {
```

**② 动作**：见⑦（日记支活但受阻；睡／醒支零写入者）。

**③ 结论**：「她思考得出的结论」有一个写口，但全仓没人调：

```ts
// app/src/core/subconscious/thinking-memory.ts:182
export function storeThinkingConclusion(request: ThinkingConclusionRequest): ThinkingMemoryReading {
// app/src/core/subconscious/thinking-memory.ts:14（文件头自述它是「入口」）
 * 2. **入口**：`storeThinkingConclusion(request)` —— 周期结束时把那**一句结论**作为一条细节写进心云库。
```

```
$ grep -rn "storeThinkingConclusion" app/src --include=*.ts | grep -v thinking-memory.ts
（空）
```

⇒ **结论类零写入者**（与 `DECISIONS #66` ③ 对得上：那一类当时就标了「另案，不进本单」）。

---

## 三 · 收发图（谁发 → 谁收 → 谁写盘 → 谁读出来给人看）

```mermaid
flowchart TD
  subgraph host[宿主（本仓外）]
    H1["GET /app/open<br/>GET /app/close<br/>（本仓内零调用方）"]
    H2["GET /tick"]
  end

  subgraph 触发层
    T["createTriggerRunner<br/>core/trigger/wire.ts:66<br/>★ 产品调用方 0"]
    I["core/idle/**<br/>idleGate gate.ts:40<br/>runIdleCycle cycle.ts:156<br/>★ 调用方 0"]
    B["world.blank.begin/end<br/>events.ts:84-85<br/>★ 发送方 0"]
  end

  subgraph 装配["buildAllRoutes（ui-api-all.ts:140）"]
    S["createSignalBridge → createWiredMain<br/>ui-api-wired.ts:1142"]
    LC["lifecycle 模块<br/>main.ts:2509"]
    HI["hibernate 模块<br/>main.ts:2513-2517"]
  end

  subgraph 死链["B-23 设计的补演链（零外部 import）"]
    SB["settleBlank<br/>catchup/blank.ts:206"]
    CU["catchUp<br/>catchup/run.ts:186"]
    GT["内容闸 gateOfMoment<br/>catchup/content.ts:184"]
  end

  subgraph 写盘
    TURNS[("app/runtime/turns/&lt;n&gt;.json")]
    MEM[("app/runtime/memory.json<br/>kind:'action' / kind:'diary'")]
    CACHE[("app/runtime/cache/<br/>lifecycle.json / hibernate.json / trace-turn.json")]
    SNAP[("app/runtime/snapshot.json<br/>at = t0")]
  end

  subgraph 读出来给人看
    CHAT["product/ui/chat.html<br/>POST /turn（不调 /absence/traces）"]
    MOB["手机页 ui-api-mobile.ts:87<br/>GET /absence/traces ← ui-api-mobile-absence.ts:98"]
    ABS["/absence/traces<br/>ui-api-absence.ts:70<br/>注册 ui-api-all.ts:270"]
  end

  H1 -->|app.open / app.close| S
  H2 -->|s14.time| S
  S --> LC
  S --> HI
  LC -->|lastSeenAt| CACHE
  HI -->|planCatchUp:488 → 两条世界提示| S
  S -->|world.said| CHAT
  HI -->|writeTurn? 否；仅 patch| CACHE
  T -.->|写 0 次| S
  I -.->|写 0 次| TURNS
  B -.->|从不发出| SB
  SB --> CU --> GT
  CU -.->|不落盘| MEM
  CHAT -->|POST /turn| S
  S -->|s8.memory-write 段仍 missing| MEM
  S -->|turn-write 段| TURNS
  S -->|settlement.run 日切| MEM
  MOB --> ABS
  ABS -->|读 kind:'action'| MEM
  ABS -->|读 origin:'idle'（永远空）| TURNS
  CACHE -->|lastSeenAt| ABS
  SNAP -.->|只喂派生 world.daypart| S

  classDef dead fill:#fdd,stroke:#c33,stroke-dasharray:4 3;
  classDef live fill:#dfd,stroke:#3a3;
  class T,I,B,SB,CU,GT dead;
  class LC,HI,S,ABS,MOB,CHAT live;
```

图例：红＝断（零调用方／零发送方）；绿＝在可驱动路径上。

---

## 四 · 两张清单

### 断的环（4 条）

| 环节 | 位置 | 一句最小修法 |
|---|---|---|
| ② 触发器 | `core/trigger/wire.ts:66` 零调用方 | 在 `adapters/ui-api-wired.ts:1142` 建 main 之后加一处 `createTriggerRunner({trigger, registry, sink: main})`，并把 `tick()` 挂到 `/tick` 或 `settlement.run` 之前。 |
| ③ 空闲判定 | `core/idle/gate.ts:40`＋`core/idle/cycle.ts:156` 零调用方 | 在 `adapters/idle-wire.ts` 之上加一个「回合末判空闲」的模块（挂 `turn.close` 或 `s14.time`），`due` 时才 `runIdleCycle`。 |
| ④ 空白通知 | `core/events.ts:84-85` 零发送方 | 在 `main.ts:2621`（`if (name === 'app.open')` 那段「入队前先读片区」）的同一处，把读到的 `prevLastSeenAt`／`now` 直接翻成 `world.blank.begin`／`end` 两条 `enqueue`（不新造 id）。 |
| ⑤ 补演 | `core/catchup/run.ts:186` 只被死文件调 | 把 `settleBlank` 注册成 `world.blank.*` 的监听模块（`main.ts` 的 `specs` 里加一格），让它接住④那两条通知。 |

### 半通的环（5 条）

| 环节 | 位置 | 一句最小修法 |
|---|---|---|
| ① 建档 t0 | `init-snapshot-complete.ts:197` 写的 `at` 与 `lifecycle.ts:97` 的 `lastSeenAt:null` 不连通 | `POST /init/confirm` 落完断面后，顺手把 `at` 写进 `cache:lifecycle.lastSeenAt`（一次写，此后由 `app.open` 刷新）。 |
| ⑥ 内容闸 | `catchup/content.ts:184` 只被 `catchup/run.ts:106` 调 | ⑤接线后自动生效；若短期就让真链过闸，最小改法是让 `hibernate.ts:488` 之前先问 `gateOfMoment`（但 hibernate 只跑 wait 段，等价物是「无新内容则不产世界提示」）。 |
| ⑦ 动作留痕 | `absence-wire.ts:98` 零调用方；`due-settlement.ts:883` 缺 `diaryModel` | 在 `world.sleep`／`world.wake` 的发送点后接一句 `recordScheduleAction`；并在 `SETTLEMENT_INJECTION_KEYS` 与装配里补 `diaryModel`。 |
| ⑧ 痕迹面板 | 路由在 `ui-api-all.ts:270`，读侧认 `origin:'idle'`（`trace.ts:40`） | 主对话页 `product/ui/chat.html` 加一次 `GET /absence/traces` 的可折叠块（复用 `ui-api-mobile-absence.ts` 的渲染）；`origin:'idle'` 的写入依赖③。 |
| ⑨ 记忆三类 | 结论类 `thinking-memory.ts:182` 零调用方 | 在「周期结束」（`due-settlement` 的 `consolidate` runner 或 `sleep-settle`）后调一次 `storeThinkingConclusion`，正文由模型给、本层不编。 |

---

## 五 · 一句话结论

**按代码，她现在不会过日子。**

一通到底的只有「你说一句 → 一轮 → 落盘 → 面板读回来」这条**被人推着走**的链（`/turn`、`turn-assembly.ts:90`、
`ui-api-absence.ts:70`）；「她自己过日子」所需的三个入口全部悬空：

- 时间不会自己走（②触发器零调用方，`tick` 没人敲）；
- 空闲不会自己判（③`idleGate` 零调用方，1800 秒那个数只活在常量里）；
- 空白不会自己报（④`world.blank.*` 零发送方；产品改用的 `app.open`／`app.close` 在本仓内也零调用方）。

连带后果：⑤补演、⑥内容闸、⑦「去睡觉了。／醒了。」、⑨结论，全都挂在这条断掉的上游上——
代码写得很完整、注释很老实（`events.ts:170` 自己就写着「分派表注册归装配层，本件不接线」），
但**接线那一步没有做**。唯一活着的是 `hibernate` 模块（`main.ts:2513`，它走 `app.open` 而非 `world.blank.*`），
而它连的也是一条没人敲的路由。

---

## 六 · 与既有结论交叉核对

| 既有结论 | 本单复核 | 判定 |
|---|---|---|
| B-17／B-20／B-21：`createTriggerRunner` 全仓零调用方 | 复核：`app/src` 命中 2 条＝定义＋再导出；唯一调用在 `_tmp/b17/selfdrive.mjs:77` | **一致** |
| B-23：`catchUp`／`settleBlank` 在 `core/catchup/**` 与检件之外零调用方；`main.ts` 分派表未注册 `world.blank.*` | 复核：`core/catchup/**` 产品源码 import 空集；`main.ts` 无 `world.blank` 命中 | **一致** |
| B-23：世界发两条空白通知 | **不一致**：代码里没有任何发送点（只有 `SIGNAL_IDS` 登记与 `emitter` 说明文字）。B-23 报告把「应然」写成了「实然」，该报告 §二-④ 的「发送方＝世界」应按本单更正为「发送方＝无（待接线）」 | **点名：B-23 措辞需订正** |
| B-24：痕迹面板挂 mobile 页；端点只读 | 复核：`ui-api-mobile-absence.ts:98` 调用、`ui-api-all.ts:270` 注册 | **一致** |
| B-24：写侧＝`absence-wire.ts:appendAbsenceAction`（原话在 `app/src/adapters/ui-api-all.ts:53` 的注释里） | **不一致**：日记那条活路绕开了它，直接 `writes.writeMemoryDocument`（`diary-write.ts:395`）；`appendAbsenceAction` 的活调用方只有零导入的 `idle-wire.ts:324` | **点名：`ui-api-all.ts:53` 的注释应改成「写侧＝`core/memory/diary-write.ts:386`（日记支，直接拼条目）＋`adapters/absence-wire.ts:59`（幂等写口，当前仅检件可达）」** |
| B-25：内容闸在处理器之前、`noop` 不调处理器 | 复核：`run.ts:106-107` 成立 | **一致**；但补充：该闸所在的 `catchup/run.ts` 零调用方 ⇒ 真链上无执行点 |
| B-27／B-28：空闲循环结构齐、只差材料／接线 | 复核：`idle-wire` 产品侧零 import，`runIdleCycle` 零调用方 | **一致**（并加重：连触发判定 `idleGate` 都零调用方） |
| B-16：`/turn` 首尾 19 条线外步骤的归属；`s8.memory-write` 未喂 | 复核：`ui-api-wired.ts:151-163` `MEMORY_WRITE_INJECTION_BLOCKERS` 三格仍在 | **一致**（⑨「对话」写的是轮档 `turns/`，不是记忆库条目；记忆库条目那一格仍缺） |

---

## 七 · 只读与读数

- 本单只写三个文件：`docs/CHAIN-CODE.md`（本文件）、`_tmp/b13/evidence.md`、`app/reports/REVIEW-B13-chain-code.md`；
  另加 `_tmp/b13/*` 底账分片。**代码与数据件零改动**。
- 未跑测试、未起服务（按所有者指令：翻代码，不跑长跑）。
- 命令与输出逐条见 `_tmp/b13/evidence.md`。
