# 提案 · INV-034／035 的规则重定义（待所有者批准）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-DEBT-20261206` A4 |
| 状态 | **未生效**：条文与例外清单等所有者逐字批准后才落进 `check-invariants-world.mjs` |
| 现状 | `check-invariants-world` 9/10，唯一红项＝INV-034／035；`非感知层／非托管侧` 7 条边 |
| 为什么不能自己拍 | 派单 §三.4／C3：改判据要所有者批；`eng-standards §1.5`：不许为变绿改检查 |

## 一 · 现在这条判据在测什么

```
读取边只有一条：只有感知层读世界（除托管侧 cli／adapters 外无人 import `core/world`）
判据实现：扫依赖图，任何 target ∈ core/world/**、from ∈ core/**（不含 core/perception/**）
        且 from 不是 adapters/cli ⇒ 记一条"非感知层边"；要求该集合为空。
```

即：**按目录**判，不看目标是「世界状态」还是「世界里的纯函数」。

## 二 · 7 条边逐条核过（都是"读纯件"，没有一条读世界状态）

| # | from | 目标 | 读的是什么 | 纯不纯 |
|---|---|---|---|---|
| 1 | `core/catchup/schedule.ts` | `world/daypart` | `daypartOf(epoch)`／`hourOfDay(epoch)`：小时 → 八段 | 纯函数，0 import，0 I/O |
| 2 | `core/subconscious/daypart.ts` | `world/daypart` | 同上（本件自己也导出一份同名实现） | 纯函数 |
| 3 | `core/subconscious/scene-scope.ts` | `world/daypart` | 同上 | 纯函数 |
| 4 | `core/derive/snapshot-view.ts` | `world/context-brief` | `briefOf(...)`：世界事实 → **一行提示词文本** | 纯格式，无状态 |
| 5 | `core/derive/snapshot-view.ts` | `world/weather` | `initialWeather(seed, weights)`／`selectWeather(uniform, weights)` | 纯选择器（吃传入权重） |
| 6 | `core/main.ts` | `world/time-trace` | 时间留痕的纯逻辑；**sink／hash／file 由 main 注入**（本件不碰 fs、不读钟） | 纯函数 |
| 7 | `core/protection/safety-layer-speaks.ts` | `world/miss-world18` | 三条**纯文本常量**（零 import） | 常量 |

结论：**7/7 是纯函数／纯文本**，无一读取 `core/world/world.ts` 的世界状态，也无 I/O。
换句话说，红的是"世界目录里放了纯工具"，不是"世界状态多了一条读取边"。

## 三 · 两条路，请挑一条

### 路 A（建议）· 把判据改成按「目标模块」分级，默认例外表为空

条文（建议逐字批准）：

> **INV-034／035**：世界**状态**只有感知层能读。判据＝扫依赖图，凡 `from ∈ core/**`（不含
> `core/perception/**`）且 `from ∉ adapters|cli`、`target ∈ 世界状态模块集` 的边，记一条违例，要求为空。
> 世界状态模块集＝`core/world/world.ts`、`core/world/state-classes.ts`、`core/world/world-boundary.ts`
> （清单随世界状态实现增删，增删须登记在 `team/STATE.md`）；**纯函数/纯文本模块**（`daypart`、
> `context-brief`、`weather`、`time-trace`、`miss-world18` 等）不在受限范围。
> 例外表默认空；要加例外必须所有者书面批，并写明"为什么这条是状态读"。

代价：改 `check-invariants-world.mjs` 的 target 判定（一处函数），**记录为判据改动**（C3）。
好处：判据表达真实设计意图（状态读取），不再逼着后续所有纯工具都绕开 `core/world/`。
风险：以后若有人把**状态**塞进被放行的模块，判据看不见——用"状态模块清单显式登记"兜。

### 路 B · 不改判据，搬件

把 5 个纯模块搬出 `core/world`（例如 `core/time/daypart.ts`、`core/time/time-trace.ts`、
`core/format/context-brief.ts`、`core/format/weather-select.ts`、`core/protection/miss-world18.ts`），
adapters 侧转发保持旧路径可用。

代价：约 30 个 import 点、5 个文件搬家；`check-invariants-world` 的 `FILES.weather` 等**固定路径**要同步改
（否则它自己读不到文件 ⇒ 判据失效）；**这是"改事实"，不是"改判据"**，但仍是一次波及面较大的结构改动。
好处：不动判据。
风险：搬完 `core/world` 里剩下的如果还有纯工具，下一轮又会红一次；本质上是"用目录名追着判据跑"。

## 四 · 未批准前的状态

- 本条**不做**任何改动：`check-invariants-world` 仍 9/10、仍红；**不进 `gate-fast`**（门禁不接红项）。
- `team/STATE.md` 里"红① 债位维持、不新增条数"仍然成立：本轮 7 条 ＝ 派单登记的 7 条（未新增）。
- 批准后由下一单落：改判据（路 A）或搬件（路 B）＋ 负控制 ＋ 把该检查接进门禁。
