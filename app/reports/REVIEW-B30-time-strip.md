# B-30 · main 时间剥离（时间只从触发器来）

> 根 `C:\Users\lenovo\Documents\deepseek-harness\default-workspace`。所有者裁定（`DECISIONS #67`）：「main 要把时间剥离干净。时间就是从触发器给的」。
> 读数：`_tmp/b30/{strip.md,callsites.md,neg.md,check.log,check-b29-rerun.log,gate-all-final.log}`（下面每条都指到文件）。

## 一 · 改法（照 #67 的形状，没另设计）

```
进泵请求 ＝ { roundAt, signals:[{id, at, payload}] }
  roundAt      触发器读的那一次钟（这一轮跑在“什么时候”） ⇒ pump.now／到期结算／io 分片日键／过期清理
  signal.at    这条信号自己发生的时刻（可早于 roundAt）    ⇒ 只进 trace.at 与载荷，不当“现在”
```

- `Main.enqueue(request)`：`EnqueueRequest.roundAt` **必填**（`core/events.ts:227`）；`at` 不给 ⇒ 取 `roundAt`（`main.ts:1330-1331`）。
- `Main.pump(options)`：`PumpOptions.roundAt` **必填**、参数不再是可选（`main.ts:846`）；进门 `roundAtOf(options)` 验一次（`:1340`），此后 `const now = roundAt`（`:1387`）是泵里唯一的「现在」。
- 四处 `clock.now()` 全部改吃 `roundAt`：`enqueue` 的 `at` 缺省、`pump` 的处理时刻、io 分片日键缺省（→ `requireRoundAt`，不在泵里就抛）、`nowEpochSeconds`（**函数删掉**）。
- 缺 ⇒ 抛并点名：新增 `MissingRoundAtError` ＋ 标记 `[main] 缺 roundAt <哪一处>`（`main.ts:539-585`）；`pump`／`enqueue`／`trigger` 三个口都验。
- `WiredMain.trigger(name, options)`：`options.roundAt` 必填；`world.blank.begin/end` 带 `roundAt: roundAtIn`、`at` 仍是 t1／t2。
- `wireRequests(requests, registry, sink, roundAt)`：`roundAt` 由 `tick.at` 来（`core/trigger/wire.ts:41-58`）。

## 二 · 调用点清单（17 处，逐条见 `_tmp/b30/callsites.md`）

| 文件 | 改前 → 改后 |
| --- | --- |
| `adapters/ui-api-wired.ts` | `main.trigger`／`main.enqueue` 加 `roundAt: fire.at`（1339/1340）；两次 `pump()` → `pump({roundAt})`（1343 用 `fire.at`、1354 用 `tailFire.at`） |
| `core/main.ts` | enqueue 的 `at` 缺省（1330）／pump 的 now（1387）／io 日键（1118）／`nowEpochSeconds` 删除；pump 内 emit 再入队加 `roundAt: now`（1529）；`trigger()` 三条入队（2726/2727/2735） |
| `core/trigger/wire.ts` | `sink.enqueue` 带 `roundAt`（55） |
| `scripts/h110-support-lib.mjs`、`scripts/run-chain-sample.mjs` | `roundAt = FIXED_NOW`（脚本自己的测试钟）＋`pump({roundAt})` |
| `_tmp/b29/diag3.mjs` | 加 `roundAt`（B-29 计时诊断仍可跑） |

未动：`_tmp/b01/**`・`_tmp/b17/*.mjs`・`app/dist/**` 等 126 个历史快照／旧构建（改它们等于伪造历史）。

## 三 · 五份读数

1. `_tmp/b30/strip.md`：① `grep -rn "clock.now\|Date.now" app/src/core/main.ts` ⇒ **0 命中**（两条各 0）；② 全 core 的 `clock.now`／`.now()` 命中清单（28 条，逐条分类：触发器本体／端口形状校验／core 库读注入钟，**没有一处是 main**）；⑥ 定时器 0 命中。
2. `_tmp/b30/callsites.md`：17 处调用点「改前:行 → 改法 → 改后:行」，末尾逐行核对（多行调用往下看 10 行），**0 处 MISS**。
3. `_tmp/b30/neg.md`＝`check.log` 原文：③ 缺 `roundAt` 五种姿势全抛并点名（`pump()`／`pump({})`／`pump({roundAt:NaN})`／`enqueue`／`trigger`），正控制照常跑；④ 补演副作用消失（下条）。
4. `_tmp/b30/check-b29-rerun.log`：B-29 检件重跑 **18/18 过**，`turn.open` 检查单「清单 15 项（必须 15）」、`结论：绿（必须 15 项全部跑到）` —— 行为不变。
5. `_tmp/b30/gate-all-final.log`：`tsc` exit 0、`LAYERS violations: 0 / LAYERS PASS`、`gate --all` 七步全 PASS、末行 `GATE PASS`。

**④ 补演副作用（上一单登记的坑）读数原文**（`_tmp/b30/neg.md`）：
`world.blank.begin` 的 `at=1785888000`（t1，17 小时前），同一轮结算驱动 `at=1785949200`（t2）⇒ 泵用 `roundAt` 跑，
`jobs.beat` 是「真调：排出 0 条作业」、**不是**「now ≤ 上一拍」；负控制把 t1 喂给同一判据 ⇒ `calls=0 reason=now ≤ 上一拍（1785888000 ≤ 1785949200）⇒ 无区间`。

## 四 · 风险（如实登记）

- **逐步 trace 的 `ms` 恒 `0`**：泵里只有一个时刻，差不出耗时（`core/trace/step-trace.ts` 原本就写「短步可能是 0，这是读数不是阈值」）。要恢复＝装配再注入一格毫秒源，本单不做。
- **`support-catalog.ts` 的 P08 锚点本来就漂了**（`appendLineAtomic` 早被 R45 的分片写口替换）；`h110-support-lib.mjs anchors` 现为 `ok=53 unresolved=1`，那 1 条不是本单改的，本单只更新了 S09／S13 两条锚点。
- `drivers.timer` 的 `error`（缺 `weekStartDay`）是**既有**装配缺项，B-29 记录里同样是 `error`，与本单无关。

## 五 · 一句话

**时间现在只有一条来路**：触发器读的那一次钟（`roundAt`）；`signal.at` 退回元数据，main 内读钟 0 处。
