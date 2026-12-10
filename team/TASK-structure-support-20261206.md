# 任务派发单 · 支持库做成扩展点 ＋ 定向拆件（同一单两批）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-SUPPORT-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 优先级 | P1（上线前最后一批结构活） |
| 裁决 | 所有者 2026-12-06：支持库走 **B（真扩展点）**；拆件按定向 9 项，其余保持原样（登记为非债）。**批次一已完成；本单剩余＝P0（两条残留）＋批次二 9 项** |
| 性质 | 架构整理 ＋ 拆件；**不改数值/行为** |

---

## 〇 · 开工前必读

1. **A4（世界单读边）仍待所有者裁**，不在本单：`check-invariants-world` 仍 9/10、不进 gate。本单交付**不以它变绿为前提**。
2. 上一单的三条收尾（check-ui 重写、Enter、P 轴 0）已办，不要再动。
3. 环境：`app/data/source-lines.json` 有一个 M（仅 `generatedAt`）；`product/app/runtime` 默认非空；`app/dist` 是 ignore 的构建产物。别并进提交。

---

## 一 · 问题（现跑读数）

### 1.1 支持库现在只是“目录”，不是扩展点

- `core/support-catalog.ts` 是 54 条动作的机器可读目录；头注自述“零调用”，`main.ts` 只取了两张值恒等的字面表。
- 加一个功能，仍要改 `core/main.ts`／`adapters/ui-api-wired.ts` 的装配，不是“加一条目录就行”——与 `team/spec-main-boundary.md` §2「以后要接入功能模块/插件，直接往支持库里加，main 就能按插件调度各模块」不符。
- 目录已过期：`node app/scripts/h110-support-lib.mjs anchors` ⇒ **51/54 命中，3 条未命中（S08／S13／P08）**。

### 1.2 两个调度器同名不同角色，边界没写清

- `core/scheduler.ts`：main 的心跳档／日历档作业调度（日记、结算、休眠）。
- `core/charter/scheduler.ts`：记忆 v2 的章程调度（按步骤表发请求、记台账、续跑）。
- 两者靠 `MEMORY_RUNTIME` 二选一，不是重复执行；但名字都叫 scheduler，仓库里没有一页把边界写死。

### 1.3 结构债：87 文件／95 函数；只拆真混合体

- `check-code-health` 已重新基线（87/95），理由多为“本轮不拆”——这是冻结，不是“为什么留”。
- 真混合体（多件事挤一起、上线后改动频繁）只有 9 项，见 §二.2；其余是纯数据表／纯单域算法／一条直线的校验，拆了只会更碎。

---

## 二 · 要求与验收

### 2.1 支持库做成真扩展点（B）

**要求**：支持库成为 main 的**唯一扩展点**——加一个功能＝加一条支持库条目（动作＋它的处理者绑定），`main` 按目录自动调度；**不改执行层**（`main.ts` 的 pump／dispatch／io 不因新增条目而改）。

| # | 验收 |
|---|---|
| S1 | **正向**：新增一条测试用支持库条目（含处理者），`main` 的调度表里自动出现、能跑；**不改 `main.ts`／`ui-api-wired.ts` 的装配逻辑**（只允许目录数据＋绑定）。证据：新增前后 `main.ts` 的 diff 为 0 行（或只允许 `import` 一行） |
| S2 | **负向**：条目缺处理者／形状不合 ⇒ 启动即拒、点名条目；不静默跳过 |
| S3 | **目录对齐**：`h110-support-lib.mjs anchors` 54/54 命中；3 条过期锚点修好；目录与 main 实际动作逐条对得上 |
| S4 | **边界文档**：新增一页（或写进 `team/spec-main-boundary.md`）把两个 scheduler 的职责、输入、输出、开关二选一写死；并有一条机检证明“同一件活不会被两边各跑一遍” |
| S5 | **现有 54 条行为不变**：加目录前后，既有动作的产出／落盘／顺序不变；`gate-fast` 全绿 |

### 2.0 开工前先收两条残留（P0，必须最先做）

批次一（支持库扩展点）已完成并通过；补洞单（G/H）也已通过。本单现在只剩 P0 ＋ 9 项拆件。

| # | 判据 |
|---|---|
| P0a | `check-wiring.ts` 跑绿（13/13）：修测试夹具（缺 `MainDeps.cacheRoot` 等），**不许删断言/放宽判据**；它不在 gate-fast，但必须手跑 PASS 并附原始输出 |
| P0b | 给 `createWiredMain` 的真实装配路径加一条轻量断言，并接进 `gate-fast`：正向＝真实模块（lifecycle）在 `turn.open` 上出现**恰 1 次**；负向＝故意双登记 ⇒ **真红**。这条要能抓住“同一模块内联＋binding 双跑”这一类，不靠 build-product 冒烟 |
| P0c | 门禁步数 26 → 27（或按实际加步）；新增步耗时 <5s；相关文档计数同步 |

### 2.2 定向拆件（9 项，P0 之后按顺序）

只拆这 9 项（每项都是“多件事挤一起、上线后改动频繁”）：

1. `adapters/ui-api.ts`（接口总入口）
2. `adapters/ui-api-wired.ts`（真入口装配）
3. `adapters/charter-memory-tidy-wire.ts`（整理/期待/信念三链挤在一个文件）
4. `adapters/charter-runtime.ts`（启停/台账/续跑/入队/开关）
5. `core/main.ts`（光标/序号/原子写＋分派表＋总装）
6. `core/pipeline.ts`（`runPipeline` 989 行，按段拆）
7. `core/memory/topic-agent.ts`（取料/提示词/解析/校验/落库）
8. `core/memory/daypart-close-tidy.ts`（判断/排队/去重/整理）
9. `adapters/creed-induction-wire.ts`（征兆/推荐/选举/成长/回写）

| # | 验收 |
|---|---|
| P1 | 9 项都拆到单文件 ≤400、单函数 ≤80（或拆出的函数 ≤80）；每项行为不变 |
| P2 | **不改变数值/行为**：`app/data/**` 0 diff；写入口仍恰 5 条；s5/s6/s7 读数语义不变；既有档案不动 |
| P3 | 每项拆分单独提交；每步 `tsc` 绿＋受影响自检全绿；可单独回滚 |
| P4 | 拆分不得“只搬行”：拆出的模块要有明确职责名；重复实现 0 处（同一实现只一份，其余转发） |

### 2.3 其余保持原样（登记为非债，不是“本轮不拆”）

- **纯数据/文案表**：`sentence-table`、`family2`、`topic-store`（磁盘形状）、`subconscious/model`、`support-catalog`（数据部分）、`index`（汇总出口）。
- **纯单域算法**：`layers`、`merge`、`sense-group`、`point`、`recall`、`expectation-window`、`blockchain`、`state-matrix`。
- **一条直线的校验/解析函数**：不在 9 项内的 `validate*`。

| # | 验收 |
|---|---|
| N1 | 这些条目的“非债”分类有**严格定义**（无 I/O、无 adapters import、单一域 或 纯字面量表 或 一条直线），逐条写进 `code-health-baseline.json` 的 `reason`；**不允许再出现“本轮不拆”** |
| N2 | `check-code-health` exit 0，且新超线／变长／陈旧登记仍会真红（负控制有效） |
| N3 | `gate-fast` 全绿；`check-dist-sync` / `check-source-newer-than-dist` 仍 PASS |

---

## 三 · 边界

1. **不改数值/行为**：`app/data/**` 不动；写入口 5 条；s5/s6/s7、记忆、世界语义不动。
2. **不为变绿改判据**：非债分类的定义由所有者批；改脚本规则要单独列 diff。
3. **不手改 `product/**`**：只由 `build-product.mjs` 生成。
4. **A4 不在本单**：世界单读边仍红，不接 gate；别顺手改。
5. 两批可以分开交（先支持库、后拆件），但同一单验收；任一批不过，整单不算完。

---

## 四 · 回报

1. 署名＝实际执行者；
2. S1 的正／负向证据（新增条目跑通／缺处理者真拒），以及 `main.ts` 的 diff 行数；
3. S3 的 `h110-support-lib.mjs anchors` 原始输出（54/54）；
4. S4 的边界文档路径＋“同一件活不双跑”的证据；
5. P1–P4：9 项逐项 before/after 行数、提交哈希、受影响自检输出；
6. N1–N3：新分类的逐条 reason、`check-code-health` exit 0、`gate-fast` 全绿；
7. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险与回滚

- 支持库改成扩展点会动 main 的装配边界：**先做 S1–S5，再做拆件**；每批独立可回滚。
- **先 P0（两项残留），再做 1→9**；拆件每项单独提交；任何一项行为变了，回滚该项，不连坐。
- 最大风险：把“加一条目录”做成“再加一层间接”，反而更难读——S1 的判据（`main.ts` diff 0 行）就是防这个。
