# REVIEW-B17-trigger — 触发器 ＋ 支持库（唯一时间源；main 只收编号）

执行者：builder（swarm 任务 b17c）｜新件：`app/src/core/trigger/**`（17 个 `.ts`）＋ `app/data/trigger-config.json`
读数：`_tmp/b17/{design,selfdrive,pure,neg}.md`｜仪器：`_tmp/b17/{selfdrive,pure,neg}.mjs`｜gate 全日志：`_tmp/b17/gate-all.log`

## 结构（三层照话分，不混）

| 层 | 落点 | 一件事 |
|---|---|---|
| ① 触发器 | `core/trigger/trigger.ts`＋`tasks/**` | ★唯一读钟：`tick()` 读一次 → 五类判到期 → 产 `{task, at, payload, dedupeKey}` |
| ② 支持库 | `core/trigger/support/**` | 登记器（五类一处声明）／钟注入（`clock.ts` 唯一 `Date.now`）／去重键 `task@到期点`／显式顺序／数据件读口／状态格 |
| ③ main（既有，一字未改） | `core/main.ts` | 收请求、发 `seq`、按分派表跑 |

五类任务均在登记器里：`heartbeat`／`self-initiate`／`sleep-consolidate`／`period-consolidate`／`user-info`；
阈值与顺序全在数据件（标团队构造·待确认），代码内无第二份数值。

## 接线（最小闭环）

`createTriggerRunner({trigger, registry, sink: main})` → `wire.ts` 把请求翻成**既有** `SIGNAL_IDS`（不新造 id：
`heartbeat→s14.time`／`self-initiate→turn.open`／两类整理→`s13.diary`（简报指定的既有整理链）／`user-info→s8.memory-write`，
映射标待确认）→ `main.enqueue({id, trigger, at, payload})`。`at` 由触发器给 ⇒ main 那条「给了 `at` 就不读钟」必然命中。

## 四条读数

| # | 判据 | 结果 | 证据 |
|---|---|---|---|
| ① | 唯一时间源 | **按字面未达成**：全仓 102 条命中 / 52 文件，除触发器 4 条＋既有钟适配处 16 条外**存量 82 条**在写域外；本批**新增面 0 处越界**（`clock.ts:24` 是唯一新 `Date.now`） | `pure.md`；仪器负控制：种一行 ⇒ 命中 1 条，删掉 ⇒ 0 条 |
| ② | 静置自发 | 成立：七次拨钟、**零 HTTP**，请求顺序＝数据件 order，轨迹 `task/at/seq` 齐全，每拍读钟 1 次（7/7） | `selfdrive.md`（12 条请求，seq 1→12，游标末态 seq=12；`time-trace.jsonl` 12 行） |
| ③ | main 内无时间 | **调度面成立**：反向时间戳 ⇒ `processed` 逐字相同；入队读钟 0 次；旧号重放被 `seq<=cursor` 全挡。**字面不成立**：`main.ts:1289` 仍为处理器读 `now`（另有 3 处耗时、1 处落盘日键） | `pure.md` ③A–E |
| ④ | 去重 | 成立：层1 窗口挡住连拨；层2 丢 `lastAt` 仍按 `task@到期点` 挡下 5 条；层3 负控制（状态全清）⇒ 真的再发 5 条；层4 新到期点不被吞 | `neg.md` |
| ⑤ | 回归 | `gate.mjs --all` **GATE PASS**（S1–S6 全绿，S3 ROUTES 37/37、S4 SMOKE PASS 含 `/turn`）；本批写入全是 `??` 新文件，无 `M`/`D` | `neg.md` ⑤＋`gate-all.log` |

## 挂账（照实，不写成已解决）

1. ①③ 的**字面口径**没达成：存量 82 处读钟（`adapters/` 34、`cli/` 13、`core/` 20，去注释计数）＋ `main.ts:1289`，
   都要动写域外的件（`main.ts` 正被 B-16 审计）⇒ 需单独一张卡。
2. 触发器状态格缺省是**内存格**：进程重启后 `lastAt` 与 `seen` 一起丢（层3 场景），跨重启「只发一次」要接持久
   `TriggerStateStore`——本批没接。
3. 承载信号映射（五格）是本批判断，全标「团队构造·待确认」；改一格只改数据件。
4. `check-layers` 扫描面（`core/*.ts` 非递归＋`modules/`＋`subconscious/`）**不覆盖** `core/trigger/**` ⇒
   layers PASS 不为本目录背书；本批用 import 面自查替代（无外部包、无值 import `main`／`modules`／`subconscious`）。

## 一句话

触发器已成唯一读钟处并自发出带时间戳、按显式顺序排列的五类请求，main 侧只认 `seq`；但「全仓除触发器与钟适配处外 0 命中」
这条字面判据被存量 82 处读钟与 `main.ts:1289` 挡住，本批不越域改它们——如实挂账，交下一张卡。
