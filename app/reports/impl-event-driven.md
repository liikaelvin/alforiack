# 重建实现①：删 tick ＋ 事件驱动（静默；锚点推进；不得自走定时）

**裁定**：所有者 2026-10-15「都开」；蓝图 `app/reports/rebuild-blueprint.md`（§1 静默／§3 顺序／§4 tick 处置／§5 刷新定论）。
**写域**：`app/src/**`、`app/selfcheck/**`、`app/dist/**`、本报告、`_tmp/impl-event/**`。**越界项一律只登记不落手**（见 §5）。

## §1 tick 引用位点（**自己复算**；蓝图 §4 的 19 处 ＋ 复算增量）

| 区域 | 改前 | 改后 | 说明 |
|---|---|---|---|
| `app/src/**` | 115 | **50** | 50 全在**注释／字符串**（指定留痕「原为 tick…」＋资产引文）；**代码标识符层 0**（机检见 §3①） |
| `app/selfcheck/**` | 45 | 29 | 断言／夹具改名为「步／事件」；余下是留痕与注释 |
| `app/dist/**` | 148 | 71 | 由 `src` 重建（tsc，非手改） |
| **本单改动件（源）**：`types/time.ts`、`types/world.ts`、`types/memory.ts`、`core/time.ts`、`core/phase.ts`、`core/world/{world,index,prng}.ts`、`core/perception/{perceive,index}.ts`、`core/numeric/{decay,regression,undetermined}.ts`、`core/compile/param-ranges-derived.ts`、`core/plugin/host.ts`、`cli/{world,turn-local}.ts` ＋**新增** `core/event/{anchor,entry}.ts` | | | |
| **越界（未落手）**：`team/**` 155 处（源文档／台账）、`harness/src` 41（`types/wiring.ts` 22 ＋ `wiring.notes.md` 19）、`app/data/numeric-landing-20261015.json` 11、`app/verify/**` 164（含 `.task139-build/**` 生成物、`check-values-proposal-r2*.mjs`）、`harness/dist/types/wiring.d.ts` | | | 蓝图 §4-2／4-12／4-15／4-16／4-17／4-18：**不在本单写域** ⇒ 见 §5 |

**复算与蓝图不一致处（如实报）**：蓝图 §1 称「全库唯二读钟处」。实测 `app/src` 里 `Date.now` 命中 **6**：`cli/turn-local.ts` L141／L175、`cli/extract-real.ts` L130／L136、`cli/probe-local.ts` L73、`adapters/ui-api-mobile.ts` L140（**在 HTML 字符串里**）。本单只保证 **`core/**` 读钟 0**（机检⑤a）。

## §2 实现（最小改动；每处代码均带「原为 tick、现为事件驱动（2026-10-15 所有者裁定）」留痕）

1. **① 事件入口读一次真实钟**：新增 `app/src/core/event/entry.ts` 的 `openEvent(clock, previous)`——函数体内 `clock.now()` **恰一次**；`cli/turn-local.ts` L141–L146 改走它。
2. **② `lastAppliedAnchor` 推进（只增）**：新增 `app/src/core/event/anchor.ts`——`advanceAnchor`（倒流**不推进**）／`elapsedSinceAnchor`（**唯一换算入口** `DeltaT.between`）／`advanceEventChain`（事件时刻 → `{atEpochSeconds, elapsedSeconds}`，倒流**抛错、不替事件改时刻**）。事件链在**事件入口／宿主侧**推：世界不许 import 角色侧（`import-graph` 把 `core/**`（除 world/perception）归角色侧）⇒ `Δt` 作为**数据**传进世界。
3. **③ 删自走定时与按 tick 重算**：删 `TICK_SECONDS`（世界桶同步去掉导出）；`world.ts` 的「窗口＝N 个 tick 的循环」改为**事件序列**驱动（每个事件一格、带真实 `Δt`），`perceiveTick` → `perceiveObservation`（入参带 `Δt`）；`core/**` 里 `setTimeout|setInterval|Date.now|performance.now|requestAnimationFrame` 命中 0；`Scheduler.scheduleAt` 调用点 0（端口只声明不接线）。
4. **④ 无事件不计算不写盘不轮询**：窗口为空 ⇒ `runWorld` 抛错（R9，不真空通过）；`readCache(`／`writeCache(` 调用点保持 0（`ports/store.ts` 只有声明）；无任何自触发路径。
5. **标识符改名（数值语义一字未动）**：`decay.ts`／`regression.ts` 的 `ticks` → `steps`；`WorldTick` → `WorldObservation`；`types/time.ts` 的 `TimeBaseKind` 由三刻度改两刻度（`'step' | 'turn'`）。

## §3 回归（命令／退出码／尾行）

| 命令 | 退出码 | 尾行 |
|---|---|---|
| `<node> app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` | **0** | （无输出） |
| `<node> app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=141;dist .js=141;.d.ts=141;.js.map=141` / `PASS —— 一一对应=true` |
| `<node> app/selfcheck/check-code-health.mjs` | **0** | `①…越线=[]`；`② 函数=344；债额=3；新超线=[]`；`⑥ 写入口 条数=5;期望=5` |
| `<node> app/selfcheck/check-event-driven.mjs`（**新增**） | **0** | `[check-event-driven] 19/19 通过` |
| `<node> app/selfcheck/check-all.mjs` | **1** | `total:42,passed:31,failed:1,…,failures:[{"file":"check-world-weather.mjs"}]` |
| `<node> app/selfcheck/check-stage4.mjs` | **0** | `[selfcheck-stage4] 19/19 通过` |
| `check-stage3` / `check-stage3b` / `check-stage6` / `check-param-ranges` / `check-time-contract` | **0** | `28/28` / `43/43` / `25/25` / `九条 9/9` / `5/5` |
| `<node> app/dist/cli/world.js --anchor … --fixture app/selfcheck/fixtures/world-window.json --record _tmp/…` | **0** | `[world] 事件=12 · 窗口总 Δt=4300007s · … · 模型调用计数=0` |

**`check-all` 的 1 条失败＝`check-world-weather.mjs` P7「资产对账」**：`世界系统.md` L454–460 的天气行**缺「阴」**（`454:---/---`）——**改前即失败（同一读数字节相同）**，与 tick 无关，属资产侧（T-008 边界）⇒ 本单**未处置**。

**新增机检** `app/selfcheck/check-event-driven.mjs`（只读、单进程）判据：① 代码层（**剔注释＋剔字符串**）`tick` 命中 0；①b 字符串／注释里的留痕与引文**逐条列名**（13 处，不静默）；② `core/**` 零定时器零轮询；③ `scheduleAt` 调用 0；④ cache 读写调用 0；⑤a `core/**` 读钟 0、⑤b `entry.ts` 里 `clock.now()` 恰 1；⑥ 行为（锚点只增、`Δt` 走 `DeltaT.between`、读钟 1 次、无锚点 `Δt` 记 **null（不是 0）**、事件驱动逐格带 `Δt`、同输入逐字节同产出、空事件抛错）；**负控制 NC1–NC4 必须真报错**（含 NC2：只在注释里有 `tick` ⇒ 扫描器**不**命中）。

## §4 被 tick 删除影响而失效的旧断言（逐条处置）

| # | 位点（原样句） | 处置 |
|---|---|---|
| 1 | `check-stage4.mjs` L106 `record.tickSeconds === 3600 && …String(record.windowTicks)` | **改断言**：改为「事件条数＋总 Δt 已在产出中声明」，并注明旧条件已失效 |
| 2 | `check-stage4.mjs` L112–L113 `record.ticks` / `otherSeed.ticks` | **改断言**：字段改名 `observations` |
| 3 | `check-stage4.mjs` L172 `perceiveWindow(record.ticks.slice(0, 3))` | **改断言**：同上 |
| 4 | `check-stage4.mjs` L53 `windowTicks: fixture.windowTicks` | **改断言**：`events: advanceEventChain(…)` |
| 5 | `check-stage3.mjs`（17 处 `ticks`：fixture 键／局部变量／标签）＋ `fixtures/stage3-check-inputs.json`（5 处 `"ticks"`） | **改断言**（同批改名 `steps`；**容差 1e-9 未动**，数值逐位未动） |
| 6 | `check-stage3b.mjs` L138–L145 ＋ `fixtures/stage3b-check-inputs.json` `"ticks": 64` | **改断言**（同上） |
| 7 | `check-stage6.mjs` L257–L262 `let tick = 0; tick += 1; return tick === 1 ? 0 : advanceMs;` | **改名（不涉契约）**：`callCount` |
| 8 | `tolerance.mjs` L6「在覆盖的 **tick** 范围内，最大相对偏差 ≤ 1e-9」 | **改措辞**：刻度名改「离散步」；**容差 1e-9 一字未动** |
| 9 | `check-world-weather.mjs` L170 `windowTicks: 3` | **改断言**：改给 `events`（守卫仍在 `runWorld` 调用链上） |
| 10 | `fixtures/world-window.json` L9 `"windowTicks": 72` | **换夹具**：12 个**任意递增事件时刻**（明标「测试输入 · 非产品数值，非等距节拍」） |
| 11 | `app/data/stage107-local-service.json` 引 `host.ts:180 listMounted` | **未改（越界）**：★**注意**——并行单在改 `app/src/core/plugin/host.ts`（mtime 在我写后仍变，期间 tsc 出现**瞬时**语法错）；行号一度漂到 181 使 `check-local-service` ④ 红，**最终态仍为 L180 ⇒ 该检查现通过**。若并行单再动该文件，此引文会再次失效 |
| 12 | 无法处置（**越界**，只登记）：`app/data/numeric-landing-20261015.json` 11 处 `tick`、`app/verify/.task139-build/**`＋`out/**` 生成物、`harness/src`＋`harness/dist`、`team/**` 引文 | **待裁／交接** |

## §5 未决项（不猜、不填数）

1. **`decay.ts`／`regression.ts` 仍未按 `Δt` 连续退**（蓝图 §3-3／§4-8）：把「离散步」换成「按 Δt」需要**速率/系数 ↔ 真实时间**的换算依据，本批**未取得**（速率本身仍是未定输入）⇒ 只改名、**不换算式、不填数**。
2. **`lastAppliedAnchor` 的持久化字段未定**：状态文件（`fixtures/state-a.json`）里**没有**该字段 ⇒ `turn-local` 传 `null`、`Δt` 记 **null（未定）**——不自行假定一个间隔。
3. **`param-ranges-derived.ts` 的 `mem_growth_recalc_period`**（原 `1–24 tick`）：蓝图 §5-8 判「区间作废」，但删条会动「18 条落地登记」计数并牵连**越界**的 `app/data/numeric-landing-*.json` ⇒ 本单**保留数值、只改刻度名**（`unit` → 小时），作废与否**待裁**。
4. **6 处单位串**：`'1/tick'` → `'1/小时（原「1/tick」）'`（同一物理量、**无新数值**）；`app/data/numeric-landing-20261015.json` 同名单位**未同步**（越界）。
5. **`harness/src`（22＋19 处 tick）／`harness/dist`** 不在写域 ⇒ 未动（蓝图 §4-2／§4-17）。
6. **并行写者风险**：`app/src/core/plugin/host.ts` 有他人并行修改（mtime／行号／瞬时语法错已实测到）⇒ 本单对该文件只改 1 个字符串（`'世界层产出:tick=0'` → `'事件=0'`＋行尾留痕），**不再落第二笔**。
