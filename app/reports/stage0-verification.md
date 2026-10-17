# 阶段 0 独立验收报告（verifier）

- **验收者**：verifier（独立验证者；未参与 `app/src` 任何编写）
- **日期**：2026-10-12
- **判定依据**：`task-14` 任务单中冻结的验收标准（A1–A3、B1–B7、C1–C2、D1–D2），**不是**实现者自述，**不是**实现者自带脚本
- **验收对象**：`app/`（源码层 + 编译产物层），分层依据 Lead 裁定：C1/C2 类行为判定对**构建产物** `app/dist/` 执行；B 类类型层判定对**源码**执行
- **白名单声明**：本次只读了 `team/spec-stage0.md`、`team/dev-brief.md`、`team/verify-recipes.md`、`app/**`。未读 `harness/`、旧文档、`team/` 下其他文件
- **写入范围**：只写了 `app/verify/**` 与 `app/reports/**`；**未修改 `app/src/` 任何文件**（`app/dist/` 由构建命令重写，属允许的可再生产物）

## 0 · 环境与命令（逐字）

- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
- TypeScript 入口：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\harness\node_modules\.pnpm\typescript@5.9.3\node_modules\typescript\lib\tsc.js`
- 工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`

| 编号 | 命令 | 退出码 |
|---|---|---|
| D1 | `& <node> <tsc.js> --noEmit -p app\tsconfig.json` | **0**（无输出） |
| D2 | `& <node> <tsc.js> -p app\tsconfig.build.json` | **0**（无输出） |
| 静态 | `& <node> app\verify\check-static.mjs` | **0**（FAIL 项 = 无） |
| 运行时 | `& <node> app\verify\check-runtime.mjs` | **0**（FAIL 项 = 无） |
| B5/B6 | `& <node> app\verify\check-b5-b6.mjs` | **0**（FAIL 项 = 无） |
| 独立验收 | `& <node> app\verify\accept-time-contract.mjs` | **0**（8/8 通过） |
| C1 判定对象 | `& <node> app\selfcheck\check-time-contract.mjs` | **0**（5/5 通过） |
| 负控制 1–6 | `& <node> <tsc.js> --noEmit -p app\verify\neg\tsconfig.negN.json`（N=1..6） | **6 / 6 全部 2（报错）** |

验收脚本一律**单进程直接执行**，未用测试运行器、未 spawn 子进程（R-005）。全部脚本为 verifier 自写，与 `app/selfcheck/` 下实现者脚本不是同一份。

**最终复跑（在 verifier 全部写入完成之后）**：`FINAL_D1_EXIT=0`、`FINAL_D2_EXIT=0`。
**未触碰 `app/src/` 的自证**：全部 src 与 selfcheck 的最后写入时间仍为 2026-10-12 09:16:30–09:17:00（4 个未改动移植件为 2026-10-11 20:49–20:50），verifier 的写入只落在 `app/verify/` 与 `app/reports/`。

## 1 · 逐条判定

### A1 · `app/src/core` 导入图：0 裸包、0 引用适配层 —— **通过**

证据（静态脚本原始输出）：

```
[A1] core 导入明细: src\core\index.ts:8 -> ./time.js [relative] | src\core\index.ts:9 -> ./time.js [relative] | src\core\index.ts:10 -> ./state.js [relative] | src\core\index.ts:11 -> ./state.js [relative] | src\core\index.ts:12 -> ./phase.js [relative] | src\core\phase.ts:16 -> ../types/time.js [relative] | src\core\state.ts:11 -> ./time.js [relative] | src\core\state.ts:12 -> ../types/time.js [relative] | src\core\time.ts:11 -> ../types/time.js [relative]
PASS  A1  —  core 导入共 9 条；裸包 0 条；指向适配层/旧宿主的 0 条
```

运行时补证（加载核心入口到底拉起了什么）：

```
[A1-runtime] 加载 core 入口新载入模块数 = 3
[A1-runtime]   + dist\core\index.js
[A1-runtime]   + dist\core\time.js
[A1-runtime]   + dist\core\state.js
PASS  A1-runtime  —  新载入模块 3 个，其中落在 core/types 之外的 0 个，来自 node_modules / harness 的 0 个
```

（`phase.ts` 是纯类型文件，运行期不产生模块，故未出现，符合预期。）
退出码：`STATIC_EXIT=0`、`RUNTIME_EXIT=0`。

### A2 · `app` 依赖列表 0 宿主包 —— **通过（判定口已按 Lead 裁定改为导入图）**

- 现状：`app/package.json` **不存在**、`app/node_modules` **不存在**（脚本内实测：`app/package.json 存在? false  app/node_modules 存在? false`）。
- **不是空判，原口径是空判**：在无依赖清单的前提下「依赖列表里 0 个宿主包」是**同义反复**，不能作为判定口。Lead 已把判定口改为「全 `app/src` 0 裸包导入」，该口径有实际约束力。
- 我认为**更强的判定口**（本次一并执行，建议以后沿用）：①`app/src` 全量导入图 0 裸包；②编译产物加载图 0 外部模块（A1-runtime 已覆盖）；③`app/` 下无 `package.json`/`node_modules`，因此任何裸包导入在运行期**必然解析失败**——静态口径即为可执行口径，无需额外放宽。

证据：

```
[A2] app/src 导入共 17 条：相对 17 / node 内置 0 / 裸包 0
PASS  A2  —  app/src 全量导入图中裸包 = 0 条（app/package.json 不存在，无依赖清单可查）
```

### A3 · `app/src/ports`：0 处可求值语句（纯接口） —— **通过**

源码层（剔除注释后可求值关键词 `const/let/var/function/class/new/return/if/for/while/switch/throw/try/catch/await/yield`）：

```
[A3] ports 源码（已剔除注释）中的可求值关键词命中: (无)
PASS  A3  —  app/src/ports 共 5 个文件，剔除注释后可求值关键词命中 0 处
```

产物层（纯类型在编译后应当**没有**任何运行期导出）：

```
[A3-runtime] 各端口产物自有运行期导出 → ports/index.js: 0 | ports/clock.js: 0 | ports/store.js: 0 | ports/llm.js: 0 | ports/scheduler.js: 0
PASS  A3-runtime  —  app/dist/ports 下 5 个产物的运行期导出合计 0 个
```

### B1 · 时间戳量纲为秒，且与轮数/次数在类型上不可互换 —— **通过**

- 源码：`Timestamp = { readonly __kind: 'timestamp'; readonly epochSeconds: number }`（`app/src/types/time.ts`）。量纲秒是**注释与字段命名**约定的；类型层能强制的只有「与裸 `number` 不可互换」，本次判定口取后者。
- 另有编译期断言：`Timestamp extends number ? never : true` 与 `number extends Timestamp ? never : true`（`app/src/core/time.ts:17-20`）。
- 证据：D1 退出码 0（断言成立）+ 负控制 1 报错：

```
app/verify/neg/negative-1-bare-number-as-timestamp.ts(10,14): error TS2322: Type 'number' is not assignable to type 'Timestamp'.
app/verify/neg/negative-1-bare-number-as-timestamp.ts(14,3): error TS2322: Type 'number' is not assignable to type 'Timestamp'.
NEG1_EXIT=2
```

### B2 · `Δt` 只能由两时刻相减得出，不能凭空构造 —— **通过（类型层）**

- 源码：`class DeltaT` 带 `private readonly brand`、`private constructor`，唯一入口 `static between(from: Timestamp, to: Timestamp)`。
- 负控制 2（两条非法写法都报错）：

```
app/verify/neg/negative-2-fabricate-deltat.ts(10,14): error TS2741: Property 'brand' is missing in type '{ seconds: number; }' but required in type 'DeltaT'.
app/verify/neg/negative-2-fabricate-deltat.ts(13,32): error TS2673: Constructor of class 'DeltaT' is private and only accessible within the class declaration.
NEG2_EXIT=2
```

- 行为面补证（我的独立脚本）：`Δt = 9 天 = 777600 秒`，且方向为 `to − from`（反向 `-777600`）。
- **边界（如实记录，不构成失败）**：TS 的 `private` 编译后被擦除，运行期 `new DeltaT(5)` **可执行**（我的脚本实测并打印该备注）。故 B2 是**类型层**约束，行为层无法证明——这与冻结标准把 B2 定义为类型层判定一致。

### B3 · 「每次状态更新都带时间戳」在类型层成立 —— **通过**

- 源码：`StateUpdate` 的 `at` 与 `since` **均为必填**；`StateRecord` 的 `at` 必填。
- 负控制 3：

```
app/verify/neg/negative-3-update-without-timestamp.ts(16,14): error TS2741: Property 'at' is missing in type '{ since: Timestamp; elapsed: DeltaT; previous: { readonly v: number; }; next: { readonly v: number; }; payload: null; }' but required in type 'StateUpdate<unknown, { readonly v: number; }>'.
NEG3_EXIT=2
```

- **待确认口径**：`UpdateInput`（更新式输入）只带 `elapsed`，**不带** `at`/`since`。按 spec 1.3 字面口径，「一次状态更新」的承载体是 `StateUpdate`/`StateRecord`，故判定通过；若 Lead 认为 `UpdateInput` 也属「状态更新契约」，则该项需重判。见 §4。

### B4 · `Δt` 是更新式的显式输入 —— **通过**

- 源码：`UpdateInput.elapsed: DeltaT` 必填；`UpdateForm = (input: UpdateInput) => StateUpdate`，时间只能从 `input.elapsed` 进来。
- 负控制 5：

```
app/verify/neg/negative-5-update-input-without-deltat.ts(13,14): error TS2741: Property 'elapsed' is missing in type '{ state: unknown; stimulus: unknown; }' but required in type 'UpdateInput<unknown, unknown>'.
NEG5_EXIT=2
```

- 行为面（独立脚本）：同一 `Δt` 重复求值逐位一致（`0.36915091020343704 === 0.36915091020343704`），且 `Δt` 可被单独取出查看。

### B5 · 三种时基是同一条轴上的刻度，只能靠时间戳换算 —— **通过**

独立结构交叉检查（verifier 自写 `app/verify/check-b5-b6.mjs`）原始输出：

```
[B5] TimeBaseKind 出现位置：
      src\types\time.ts:52  export type TimeBaseKind = 'step' | 'turn' | 'tick';
      src\types\time.ts:64  readonly base: TimeBaseKind;
[B5] 第二换算入口候选命中：(无)
[B5] elapsedBetweenMarks 函数体：function elapsedBetweenMarks(from: TimeBaseMark, to: TimeBaseMark): DeltaT { return DeltaT.between(from.at, to.at); }
PASS  B5  —  TimeBaseKind 命中 2 处、其中出现在算式里的 0 处；第二换算入口 0 处；唯一换算函数只走 DeltaT.between = true
B5B6_EXIT=0
```

### B6 · 相位不是时基 —— **通过**

```
[B6] core/phase.ts 中的时基/Δt 词元命中：(无)
PASS  B6  —  core/phase.ts 剔除注释后 TimeBaseKind / IntervalRule / DeltaT / seconds 命中 0 处
```

- 源码另有编译期断言 `Phase extends TimeBaseMark ? never : true`（`app/src/core/phase.ts:33`）。
- 负控制 4 反证该隔离真的生效：

```
app/verify/neg/negative-4-phase-as-timebase.ts(13,14): error TS2739: Type 'Phase' is missing the following properties from type 'TimeBaseMark': base, at
NEG4_EXIT=2
```

### B7 · 不允许把 `Δt` 取不回来 —— **通过**

- 源码：`DeltaT.seconds` 是公开 `readonly`；`StateRecord.at` 必填，`elapsedBetweenRecords(from, to)` 由两条记录还原 `Δt`；核心层不存在轮次计数器。
- 负控制 6：

```
app/verify/neg/negative-6-record-without-timestamp.ts(12,14): error TS2741: Property 'at' is missing in type '{ state: unknown; }' but required in type 'StateRecord<unknown>'.
NEG6_EXIT=2
```

### C1 · 单进程自检脚本退出码 0，输出可被命令行读到 —— **通过**

- C1 的判定对象是交付物 `app/selfcheck/check-time-contract.mjs`（构建产物层）：

```
PASS  b · 拨 9 天 ⇒ Δt = 9 天的秒数  —  Δt = 777600 秒
PASS  B7 · Δt 可单独取出查看  —  elapsed.seconds = 777600
PASS  c · 同一输入重复求值逐位一致  —  两次都 = 0.22973967099940698
PASS  d · Δt 置零 ⇒ 结果不变  —  Δt=0 时 = 0.8,初始 = 0.8
PASS  机制 · 拨 9 天当场得衰减量(0 < 结果 < 初始)  —  衰减后 = 0.229740
[selfcheck] 5/5 通过 · 衰减量 = 0.229740(初始 0.8,Δt = 9 天,半衰期 5 天)
IMPL_SELFCHECK_EXIT=0
```

- **verifier 自写的独立脚本**（`app/verify/accept-time-contract.mjs`，假时钟与衰减函数均自写，非实现者脚本）：

```
PASS  a 时刻可注入（假时钟给出 t0/t1）  —  t0=1600000000 t1=1600777600
PASS  b Δt = 9 天 = 777600 秒  —  Δt.seconds=777600
PASS  b 方向为 to − from（反向为负）  —  反向 Δt=-777600
PASS  机制 拨 9 天当场得衰减量（0 < 结果 < 初始）  —  衰减后=0.369151（初始 0.9，半衰期 7 天，Δt=9 天）
PASS  c 同一 Δt 重复求值逐位一致  —  0.36915091020343704 === 0.36915091020343704
PASS  d Δt=0 ⇒ 结果不变  —  Δt=0 时=0.9
PASS  B7 Δt 可取回（seconds 为有限数）  —  elapsed.seconds=777600
PASS  B2 产生入口是静态方法 between  —  typeof DeltaT.between=function
[accept] 8/8 通过 · 衰减量=0.369151
ACCEPT_EXIT=0
```

两条路径的衰减量不同（0.229740 / 0.369151）是**预期**：半衰期参数各自自选（5 天 / 7 天），按 L-7「按机制解释、不按数值解释」，判的是「拨 9 天即得衰减量」这一能力，不是公式数值。

### C2 · 零真实定时器、零轮次计数 —— **通过（verifier 独立复算）**

**排除注释的方法**（可复核）：`app/verify/check-static.mjs` 内 `stripComments()` 是一台逐字符状态机（`code / // / /* */ / ' / " / \`` 六态），把注释内容整体替换为**空格**并**保留换行**（行号不漂移），随后在「已剔除注释」的文本上重扫；脚本同时打印每一个「原文命中、剔除注释后消失」的位置及该行原文，供人复核它确实是注释。

原始输出（扫描范围 = `app/src` 11 个 `.ts` + `app/selfcheck` 1 个 `.mjs`）：

```
[C2] 原文命中（含注释）= 6 处；剔除注释后命中 = 0 处
[C2] 原文命中但剔除注释后消失（即注释）: src\core\time.ts:8 模式=setTimeout 内容=* 也**没有任何真实定时器**(`setTimeout`/`Date.now` 在这里一次都不出现)。
[C2] 原文命中但剔除注释后消失（即注释）: src\core\time.ts:8 模式=Date.now 内容=* 也**没有任何真实定时器**(`setTimeout`/`Date.now` 在这里一次都不出现)。
[C2] 原文命中但剔除注释后消失（即注释）: selfcheck\check-time-contract.mjs:8 模式=setTimeout 内容=* - **零真实定时器、零轮次计数** —— 全文没有 `setTimeout` / `setInterval` / `Date.now` / `performance.now`;
[C2] 原文命中但剔除注释后消失（即注释）: selfcheck\check-time-contract.mjs:8 模式=setInterval 内容=...
[C2] 原文命中但剔除注释后消失（即注释）: selfcheck\check-time-contract.mjs:8 模式=Date.now 内容=...
[C2] 原文命中但剔除注释后消失（即注释）: selfcheck\check-time-contract.mjs:8 模式=performance.now 内容=...
PASS  C2  —  零真实定时器、零轮次计数：剔除注释后命中 0 处（原文含注释 6 处）
```

扫描的定时器模式：`setTimeout / setInterval / setImmediate / requestAnimationFrame / Date.now / performance.now / node:timers / hrtime`。
扫描的轮次计数模式：`turnCount / roundCount / tickCount / stepCount / counter / Xcount++ / turn|round|tick|step ++|-- / for(...) over turn|round|tick`。
**结论：代码层零命中；6 处原文命中全部位于注释，已逐条列出原文位置。**
**注**：实现者自述「命中 2 处」，与我的复算（6 处）数字不符——结论方向一致，差异记入 §3。

### D1 · 类型检查退出码 0 —— **通过**

```
=== D1: tsc --noEmit -p app/tsconfig.json ===
D1_EXIT=0
```

（输出 0 行，错误 0。）

### D2 · 构建退出码 0 —— **通过**

```
=== D2: tsc -p app/tsconfig.build.json ===
D2_EXIT=0
```

（输出 0 行，错误 0；`app/dist/` 被重写，产物 21 个文件：7 `.js` + 7 `.d.ts` + 7 `.map`。）

## 2 · 负控制（自备 6 项，全部「故意报错」实测）

| # | 故意注入的已知错误 | 对应判定 | 实测结果 |
|---|---|---|---|
| 1 | 把裸数字当 `Timestamp`（含把「轮数」当时刻返回） | B1 | `NEG1_EXIT=2`，2 条 `error TS2322` |
| 2 | 凭空构造 `Δt`（对象字面量 / 直接 `new`） | B2 | `NEG2_EXIT=2`，`TS2741` + `TS2673` |
| 3 | 状态更新不带时间戳（缺 `at`） | B3 | `NEG3_EXIT=2`，1 条 `error TS2741` |
| 4 | 把 `Phase` 当时基刻度用（附加） | B6 | `NEG4_EXIT=2`，`error TS2739` |
| 5 | 更新式输入不含 `Δt`（缺 `elapsed`，附加） | B4 | `NEG5_EXIT=2`，`error TS2741` |
| 6 | 记录不带时刻（缺 `at`，附加） | B7 | `NEG6_EXIT=2`，`error TS2741` |

**6/6 全部报错**，故 B1/B2/B3/B4/B6/B7 的类型约束**不是空约束**，判定有效（不是「通过坏构建」的假测试）。
合法形态可编译：D1 退出码 0，即正样本与负样本在**同一套类型配置**下分别通过 / 报错。
样本与独立 tsconfig 位于 `app/verify/neg/`（`tsconfig.neg1..6.json` 各自只 include 对应一个样本）。

## 3 · Lead 指定的三处重点核查

### (a) `IntervalRule` 是否有文档出处 —— **有出处，判定合格；但命名未标注「团队裁定」，记明**

源码（`app/src/core/time.ts:71`）：`export type IntervalRule = (elapsed: DeltaT) => boolean;`，其注释给出的依据是「判定 1.5 / B5」。

对照 `team/spec-stage0.md`：
- §1.1 的「出处」列**逐字记载**了 `刺激与接口` §5.13.0b 的原文一句：**「所有『多久一次』都写成 `Δt` 的函数」**；
- §1.5 的**通过口径**就是「能把任一『多久一次』的写法化为 `Δt` 的函数」；
- §1.8 五类作用（情绪衰减 / 遗忘巩固 / 主观时长 / 感情漂移 / 日记触发）全部以 `Δt` 为时间输入。

⇒ `IntervalRule= (Δt) => boolean` 正是该文档规则的直接编码，**有出处**，按 Lead 的裁定规则**不判不合格**。
**但记明**：`IntervalRule` 这个**具名类型本身**未出现在 `team/spec-stage0.md` 的字面里，代码内也**未**标注「团队裁定 · 文档未载」（对照 `ports/scheduler.ts` 是有标注的）。这属命名层的团队选择，不是无据发明；若 Lead 要求「凡新增具名契约一律标注来源」，此处需补标注。

### (b') `app/src/ports` 四个端口当前声明是否仍满足 spec §5 语义 —— **通过，四个端口成员集合与 §5 相符，无成员被删除**

当前成员集合（源码实测）：

| 端口 | 当前成员 | spec §5 要求 | 判定 |
|---|---|---|---|
| `clock.ts` `ClockSource` | `now(): Timestamp` | **同步**返回「现在几点」；是问时间、不是到点叫我；假实现＝塞一个受控的数 | **相符**（返回类型非 `Promise`，同步） |
| `store.ts` `Store` | `readArchive` / `readLongTerm` / `writeLongTerm` / `readCache` / `writeCache` / `readWorldAnchor` / `writeWorldAnchor` | 按**具名域**分方法，不给泛用读写；域至少四个：档案 / 长期记忆 / 缓存数据 / 世界锚点 | **相符**（四域齐备，方法名即域名，无泛 `get/set`；档案为只读，与「档案只有管理员能改」一致） |
| `scheduler.ts` `Scheduler` | `scheduleAt(dueAt: Timestamp, callback: () => void): Cancel` | **独立端口**，不并入时钟；职责是**到点触发**；形状文档未载 | **相符**（独立文件、未并入 `ClockSource`；语义＝到点触发 + 可撤销；接口注释**已显式标注**「团队裁定 · 文档未载」并登记 G-002） |
| `llm.ts` `Llm` | `complete(request: LlmRequest): Promise<string>` | **异步**；失败**只有一种表示**；超时策略由核心定、由适配器执行，核心不碰真实定时器；策略以数据形式（绝对时刻）下传 | **相符**（`Promise<string>` 异步；无结果联合类型，失败只有 reject 一条；`LlmRequest.deadline: Timestamp` 为绝对时刻） |
| 宿主 IO 端口 | **不存在**（`ports/index.ts` 明写「本目录里故意没有这个文件」） | 保留在正典表、接口推迟，现阶段故意缺席 | **相符** |

- `ports/index.ts` 为 `export type * from` 四条类型再导出，四个端口**一个未删**。`scheduler.ts` 的成员替换（增 1 删 1）经 Lead 裁定 L-11 授权，本次只核当前语义：**正确**。
- **未发现冻结契约被擅自删除或改义**。

### (c) C2「零真实定时器」独立复算 —— 见 §1 C2，结论：**通过**（代码层 0 命中；原文 6 处命中全部为注释，已逐条列出并说明剔除法）。

## 4 · 无法判定项 / 待确认项（不用推测补齐）

1. **`app/` 下是否存在除申报三处以外的其他改动 —— 部分无法判定**。
   - 可判定的部分：`app/src` 移植件的**行数**与 `app/PROVENANCE.md` 记录比对，只有 2 个文件漂移（`scheduler.ts` 40→52、`types/time.ts` 37→67），**恰好对应已申报的两处**（L-11 成员替换、时间契约补齐）；其余 5 个文件行数一致。`app/src/ports/index.ts` 行数 19 未变（申报为注释改动）。
   - **无法判定的部分**：我没有旧源（也不应读），**无法对内容层做字节或语义比对**，故「除申报三处外绝无其他改动」这一全称命题，我**无法判定**，只能说「未发现第四处证据」。
2. ~~`app/PROVENANCE.md` 的最后写入时间（2026-10-12 09:20:12）晚于全部 src 改动，来源无法判定~~ —— **已由 Lead 判定结案**：该次写入是**档案官（archivist）**依 Lead 指令新增「移植后改动清单」一节（登记 G-002 / L-11 / OBS-003），**不是 dev-core，也不是来源不明的第三方**。此项不再是未解异常。我起初判「无法判定」的根因是**没有任何地方登记谁写了哪个文件**，Lead 已据此立 **R-007（写入登记）**；属制度缺口，非本验收的失败项。
3. **`UpdateInput` 是否属 B3 的承载体**：`UpdateInput` 只有 `elapsed`，不带 `at`/`since`。按 spec 1.3 字面口径判定由 `StateUpdate`/`StateRecord` 承担，故 B3 通过；此口径归属**待 Lead 确认**。
4. **`B1` 的「量纲为秒」**：类型层无法强制单位，只能靠字段命名 `epochSeconds` 与注释。本次以「与裸 `number` 不可互换」为判定口。若要求更强的量纲约束（如 branded seconds），标准需另行冻结——**现状下无法判定「量纲确为秒」**，只能判定「命名与文档一致」。
5. **`B2` 的行为层不可证**：TS `private` 编译后被擦除，运行期 `new DeltaT(5)` 实测可执行。B2 只能作类型层判定，**行为层无法判定**。
6. **挂空引用（不影响验收结论）**：移植件注释引用的 `./README.md`、`harness/src/ports/README.md`、`core/README.md` 在 `app/` 下均不存在。

## 5 · 与实现者申报不符的观察（已在验收中途单独上报 Lead，并附 Lead 处置）

1. `app/PROVENANCE.md` 写入时间晚于 src 全部改动、且不在 task-13 申报写入范围内。
   → **Lead 处置：已结案**。系档案官依 Lead 指令所写（记录见 §4.2），非异常；根因「无写入登记」已立 **R-007**。
2. `app/PROVENANCE.md` 的逐文件行数表对 `scheduler.ts`（记录 40 / 现 52）、`types/time.ts`（记录 37 / 现 67）对不上，其余 5 个文件行数一致；漂移处的**恰好是已申报的改动**。
   → **Lead 处置：标签缺失，已处置，不记为失败项**。根因是那张表未标明自己是「移植时行数」；表头将标注「移植时行数，不随改动更新」并指向「移植后改动清单」一节，两份数字并存而不矛盾。
3. C2 复算数字与实现者自述不符：实现者自述「命中 2 处」，实测原文 **6 处**（`src/core/time.ts:8` × 2、`selfcheck/check-time-contract.mjs:8` × 4），剔除注释后双方均为 0，**代码层零命中结论一致**。
   → **Lead 处置：记为「统计口径未说明」，不记为失败项**，并据此立 **R-008**。我的完整口径如下（供对齐）：
   - 范围：`app/src/**/*.ts`（11 个）+ `app/selfcheck/**/*.mjs`（1 个）；不含 `app/dist/`、不含 `app/verify/`；
   - 扫描对象：文件原文（含注释）与「剔除注释后文本」各扫一遍，两个数字分别报出；
   - 模式：定时器 `setTimeout / setInterval / setImmediate / requestAnimationFrame / Date.now / performance.now / node:timers / hrtime`；轮次计数 `turnCount / roundCount / tickCount / stepCount / counter / Xcount++ / turn|round|tick|step ++|-- / for(...) over turn|round|tick`；
   - 判定口：以**剔除注释后**的命中数为准（0）；原文命中数仅作对照并逐条列出位置。
4. 未发现 `app/src` 存在与申报不符的**内容**改动；亦未发现第四处被改动的移植件（行数与 mtime 双重一致：4 个未改文件保持 2026-10-11 20:49–20:50，3 个已改文件为 2026-10-12 09:16）。
5. 注释中的挂空引用（见 §4.6）：`./README.md`、`harness/src/ports/README.md`、`core/README.md` 在 `app/` 下不存在。
   → **Lead 处置：记为待办**，验收结束后由 dev-core 一并清理（尤其中指向旧工程封存路径的指针）；**不在本轮 verifier 范围内**。

## 6 · 结论汇总

| 项 | 结论 |
|---|---|
| A1 | 通过 |
| A2 | 通过（判定口已按 Lead 裁定改为导入图；原「依赖列表」口径为空判，已指出并给出更强口径） |
| A3 | 通过（源码层 0 可求值语句 + 产物层 0 运行期导出） |
| B1–B7 | 全部通过（B1/B2/B3/B4/B6/B7 有负控制实测报错；B5 有结构交叉检查） |
| C1 | 通过（实现者自检脚本退出码 0、输出可读；verifier 独立脚本 8/8 通过） |
| C2 | 通过（代码层 0 命中，含注释 6 处已逐条列明） |
| D1 | 通过（退出码 0） |
| D2 | 通过（退出码 0） |
| 无法判定 | 4 项已显式列出（§4.1 内容层全称命题、§4.3 `UpdateInput` 口径、§4.4 秒量纲、§4.5 B2 行为层），未用推测补齐 |

**验收结论：阶段 0 冻结的 A1–A3、B1–B7、C1–C2、D1–D2 全部通过；无可判定的失败项；另有 4 项无法判定 / 待确认（§4.1、§4.3、§4.4、§4.5）与 3 项申报口径差异（§5.1 已结案、§5.2 标签缺失已处置、§5.3 统计口径未说明）+ 1 项待办（§5.5 挂空引用，超出本轮范围），均如实列出并已上报 Lead。**

**本轮结论不含推测**：凡我无法取得证据的，一律写「无法判定」并说明卡在哪，未用推测补齐。

## 附 · 本次新增的验收文件（`app/verify/`、`app/reports/`，均未触碰 `app/src/`）

- `app/verify/check-static.mjs` —— A1/A2/A3(源码)/C2 静态判定，含注释剔除状态机
- `app/verify/check-runtime.mjs` —— A1(加载图)/A3(产物零导出) 运行时判定
- `app/verify/check-b5-b6.mjs` —— B5/B6 结构交叉检查
- `app/verify/accept-time-contract.mjs` —— verifier 自写的单进程验收脚本（假时钟 → 拨 9 天 → Δt → 衰减量）
- `app/verify/neg/negative-1..6-*.ts` + `tsconfig.neg1..6.json` —— 6 项负控制
