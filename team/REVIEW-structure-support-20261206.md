# 验收 · 支持库扩展点（批次一）＋ 拆件批次二现状

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-SUPPORT-20261206` |
| 执行 | `support-ext`（批次一）；批次二由 `split-*` 五个执行方完成，Lead 收口（报告 `team/REPORT-structure-support-batch2-20261206.md`） |
| 验收 | Lead（独立执行，不复用执行方脚本输出） |
| 批次一提交 | `a59e45e`（S1/S2＋S3）／`45accbe`（S4）／`f1f3784`（报告） |
| 结论 | **批次一通过（S1–S5）；批次二 9 项已落地**（单文件 ≤400 全达、机检 78/78、门禁与冒烟绿；第 1 项 8 个函数真实 AST 仍 >80，见批次二报告 §四） |

## 一 · 批次一逐条（我的复验）

| # | 判据 | 结果 | 我的证据 |
|---|---|---|---|
| S1 | 新条目自动进调度表、能跑；`main.ts` 0 行 | **通过** | `git diff --numstat b97eba4 HEAD -- app/src/core/main.ts` ⇒ `0 0`；钩子只有 `ui-api-wired.ts` 两行（import＋`registerSupportEntries(main, SUPPORT_BINDINGS)`）；`node app/scripts/check-support-extension.mjs` 我实跑 ⇒ `POS 真 createMain：dispatchTable=["S99"]；pump stopped=drained；handler 次数=1` / `SUPPORT-EXTENSION PASS` |
| S2 | 缺处理者／形状不合 ⇒ 启动即拒、点名条目 | **通过** | 同一脚本 7 条 NEG 全 `OK`，消息都带条目 id（含"非扩展点条目被绑定 ⇒ 拒"，防与 main 内联执行双跑） |
| S3 | 锚点 54/54 | **通过** | `node app/scripts/h110-support-lib.mjs anchors` ⇒ `ANCHORS ok=54 unresolved=0 total=54 dup=0`；3 条换成 main.ts 现原样句，仪器脚本未改 |
| S4 | 边界文档＋"同一件活不双跑"机检 | **通过** | `team/spec-scheduler-boundary.md`；`node app/selfcheck/check-scheduler-boundary.mjs` ⇒ `交集=（空）`、`MEMORY_RUNTIME 分支=恰 1 处构造`、`SCHEDULER-BOUNDARY PASS`；负控制三条真红（两边同名/双构造/扫不到 JOB_IDS=真空通过也要红） |
| S5 | 既有 54 条不变；门禁绿 | **通过** | 我实跑 `node app/scripts/gate-fast.mjs` ⇒ `GATE-FAST PASS（67.5s；24 步）`；`SUPPORT_BINDINGS` 空、`extensible` 条数 0 ⇒ 54 条仍走 main 内联；`app/data/**` 0 diff |

## 二 · 我另外核的（执行方没说的）

1. **只 import type main**：`support-dispatch.ts` 第 29 行 `import type { Main, RegisteredModule }` ⇒ `check-layers` 的成环判据仍成立（门禁绿已证）。
2. **分派表不是第二张**：新件只调 `main.register`，`buildDispatch`／`handlers` 仍由 main 自己算——没有"另一套调度"。
3. **baseline 只上调 3 条**（`ui-api-wired.ts` 2240→2242、`support-catalog.ts` 731→733、`createSignalBridge` 479→480），都是这两处真实增长；没有顺手改别的条目，判据未动。
4. **新件体量**：`support-dispatch.ts` 111 行、函数最长 28 行，符合 400/80。

## 三 · 两条要登记的缺口（不阻塞批次一）

1. ~~两个新机检没接门禁~~ → **已补**（`TASK-SUPPORT-GAPS` G1）：`gate-fast` 24 → **26 步**（〔TASK-REMEASURE-P0〕后为 27），两检合计 493ms，负控制仍真红。
2. **扩展点现在是空的**：生产 `SUPPORT_BINDINGS = []`、`extensible` 条目 0 条 ⇒ 机制通、但还没有真实功能走它。第一个真实迁移（把某条内联动作改成扩展点条目）应另开一单，且要动 `main.ts`（S1 的"0 行"只对**新增**成立，迁移必然碰 main）。

## 四 · 批次二（9 项拆件）：已完成（见 `team/REPORT-structure-support-batch2-20261206.md`）

派单 §二.2 的 9 项，现盘行数（我量的）：

| # | 文件 | 行数（体检口径＝登记值） |
|---|---|---|
| 1 | `adapters/ui-api.ts` | 4644 |
| 2 | `adapters/ui-api-wired.ts` | 2242 |
| 3 | `adapters/charter-memory-tidy-wire.ts` | 1451 |
| 4 | `adapters/charter-runtime.ts` | 1677 |
| 5 | `core/main.ts` | 3138 |
| 6 | `core/pipeline.ts` | 2009 |
| 7 | `core/memory/topic-agent.ts` | 3346 |
| 8 | `core/memory/daypart-close-tidy.ts` | 1185 |
| 9 | `adapters/creed-induction-wire.ts` | 714 |

**为什么没在本回合开**：9 项合计 **≈20,400 行**（体检口径），P1 要求每项单文件 ≤400 **且每个函数 ≤80**（不只是搬文件，还要从 `runPipeline` 989 行、`createSignalBridge` 480 行这类大函数里抽段），P3 要求**每项单独提交、每步 tsc＋受影响自检全绿**、可单独回滚。这不是一个回合能做完的；硬塞会得到"文件变短、行为变了"的结果，正好踩 P2。

**我准备按这个协议执行（每项一轮）**：
1. 只搬该文件的顶层件到同域新模块（职责命名，不按行号切）；大函数按**连续段**抽成子函数，不改判定与顺序。
2. 交付前四项自检：`tsc` 绿、`gate-fast` 28 步绿、`check-code-health` ①②（该文件/函数**从登记表删除**，不许只改 `lines`）、受影响自检全绿。
3. 一项一个提交；`git show --stat` 只含该文件与其新模块＋baseline 删除行。
4. 每项做完贴 before/after 行数与自检末行；任一项行为可疑 ⇒ 回滚该项，不连坐。

**风险（提前说）**：
- `ui-api.ts`／`ui-api-wired.ts` 是产品 HTTP 装配，`check-ui` 只测首屏，路由级回归靠 `check-routes.mjs`／`check-*` 自检——拆 1、2 项时必须把这些全跑一遍，否则"行为不变"没证据。
- `main.ts` 拆完会与 S1 的"main.ts 0 行"矛盾（那是**新增**的判据，不是**重组**的）；拆 5 项时要在报告里分开说。

## 五 · 结论

- 批次一 **PASS**，可独立回滚（`git revert a59e45e 45accbe`）。
- 整单 **未完**：批次二 9 项未动。等一句"继续"，我就按 1→9 逐项开拆、每项一提交一验收。
