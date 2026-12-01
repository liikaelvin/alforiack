# REVIEW-B25 · 内容闸（没内容不做事、不留痕）

**范围**：`core/catchup/**` 加一道内容闸——新增 `content.ts`（8 件 → 9 件）；`types.ts`（加 `gate`／`trace`／`gate` 读数与三个可选状态字段）／`run.ts`（闸前置于处理器）／`index.ts`（导出）接线；`app/data/lifecycle-params.json` 加 `catchupContentMinItems`（标 `gap`·团队构造·待确认）；`core/hibernate.ts` 读该键。**未改** `moments.ts`／`schedule.ts`／`blank.ts`／`actions.ts` 的判据（不重写补演器），**未改** `_tmp/b23/*`。
**复跑**：`node _tmp/b25/check-b25.mjs` ⇒ **14/14 PASS，exit 0**（`_tmp/b25/out.txt`）；`tsc -p app/tsconfig.build.json` exit 0；`check-layers.mjs --root .` ⇒ violations 0 `LAYERS PASS`；`gate.mjs` ⇒ **GATE PASS**，七步矩阵 7/7 PASS（`_tmp/b25/gate.txt`）。

## 一、内容闸（唯一实质改动）

- **位置**：`run.ts:runActions` 在**调处理器之前**逐时刻问 `content.ts:gateOfMoment`。`executed` 才调处理器；`noop` **处理器一次都不调用**，只写一行账（`produced=0`／`signal=null`／`trace='none'`）并只进 `gate` 计数。
- **按动作定「内容」**：`时段边界`＝时段整理、`睡眠巩固`（结构上只在醒来点）＝「未整理对话／事件 ≥ 门槛」；`自主发言`＝「新念头／新状态 ≥ 门槛」（本目录无该时刻种类 ⇒ 判据做成 `hasContent` 并直判，接线归装配层，**如实登记未接**）；`作息醒来／入睡`＝打点本身 ⇒ 一律执行但痕迹等级 `log`（仅日志级，不产生痕迹）；`期待到期` 不走闸（那条期待本身即内容，仍由既有 `judgeRelapse` 判）。
- **「只一次」靠内容被消费**：整理真执行 ⇒ `pendingTurns/pendingEvents` 清零 ⇒ 本窗口后续边界点看到 0 条 ⇒ noop。不是数量上限硬压。
- **门槛**：数据件 `catchupContentMinItems=1`（`gap`：所有者只说「内容不够」没给条数；简报定「≥ 一条」），代码只有镜像常量 `CONTENT_MIN_ITEMS`，检件 T1 逐项比对；`loadLifecycleParams` 已把它列进「必须 > 0」（0 等于把闸关掉）。
- **不留痕是结构性的**：本目录写盘 API 0 命中、不 import UI 层 ⇒ 想过闸也落不了轮档／界面；`gate.traces.roundRecord` 因此恒 0（轮档只由 `main.io.writeTurn` 落），读数里如实写。

## 二、五份读数（`_tmp/b25/`）

| 件 | 内容（要点） |
|---|---|
| `noop.md` | ① 空白 15h 零对话：整理 **0** 次／轮档条数 **0**（目录 0→0、写盘 API 0 命中）／界面痕迹 **0**；负控制：不过闸 ⇒ 整理 **5** 次。③ 补演清单原文逐点标 noop |
| `content.md` | ② 3 轮对话＋15h 空白 ⇒ 整理 **1** 次（在本地 11:00）、会落摘要动作 1、产物条数 0（整理本体归既有链）；负控制：不过闸 ⇒ 5 次 |
| `closed.md` | ④ ① 的连续量 vs 直接闭式逐位相同（10/10 维 `Object.is`；遗忘 13.793103448275854；保留 86.20689655172414；惯性 0；steps 15）；①vs② 连续量逐位相同；负控制逐步累乘 10/10 维不同 |
| `regress.md` | ⑤ `check-b23.mjs` 仍 **13/13 PASS**、exit 0（`b23-out.txt`）；逐条说明为何不受闸影响；登记 B-23 `catchup.md` §五 那五行旧读数现为 noop（有意变更） |
| `out.txt` · `gate.txt` · `check-b25.mjs` | 14 项断言原始输出、门禁原始输出、检件本体（含四条负控制） |

指纹：① `fc647070c04d0e85…`；② `044819648a233966…`（`gate` 读数进指纹，`alreadyApplied`／`gaps` 不进）。

## 三、边界与风险（如实登记）

- `睡眠巩固` 的内容判据与时段整理同源（`pendingTurns+pendingEvents`），但**不消费**内容（它读的是记忆库）；窗口里没有醒来点就没有巩固时刻（#58 口径，结构上由 `moments.ts` 保证）。
- `自主发言` 的闸只到「判据可用」这一步，**没有调用点**（本目录无该时刻种类，接线归装配层）——不假装已接。
- 门禁观察（既有现象，不在本单范围）：`gate.mjs` 打出 `GATE PASS` 后仍有 smoke-chain 派生的 `[main] …` 行继续落到同一管道（B-23 的 `_tmp/b23/gate.txt` 也是同一现象，文件停在 turn-chain 那几行）。本单不替 gate 修「末行」契约，只要求「退出 0 ＋ 七步矩阵全 PASS ＋ 有 GATE PASS」。

**一句话**：闸加在处理器之前、没有内容就一次处理器都不调用、只留一行计数账——空白 15 小时从「整理 5 次」变成「0 次」，有 3 轮内容时从「5 次」收成「1 次」，而按 `Δt` 的闭式量逐位未变。
