# 任务派发单 · A4 收口（shared 纯共享层）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-INV034-SHARED-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 裁决 | 所有者 2026-12-06：B（只搬件）走不通；改走 **shared 纯共享层**，不放宽状态边界 |
| 性质 | 结构搬移 ＋ 分类器补一类 ＋ 纯度机检；**不改行为、不放宽“世界状态只由感知层读”** |

---

## 〇 · 开工前必读

1. A4 上一轮“只搬件”已证明不可行并回滚（无提交）：搬出 `core/world` 后，`core/format|time|random|protection` 被分类器算作 **role** ⇒ 世界 import 它们变成“世界→角色”，判据仍红。
2. 当前 `check-invariants-world` 是 **9/10**，非感知边 **9 条**（不是 7 条：批次二把 `main.ts` 拆成 `main-pump`／`main-run`／`main-runtime`，各一条 `time-trace`）。
3. 批次二 9 项拆件、尺子/P0 已完成，不要回滚。
4. 所有者已批：新增 **shared 纯共享层**；只放无 I/O、无状态、无角色 import 的纯件；`types/**` 仍只放形状，不许塞运行代码。

---

## 一 · 问题

9 条“非感知层读 `core/world`”的目标都是纯件（`daypart`／`time-trace`／`prng`／`context-brief`／`weather` 选择器／`combo-table`／`miss-world18`）。它们同时被世界和角色使用：

- 放在 `core/world` ⇒ 角色→世界违规；
- 搬去 `core/format|time|random|protection` ⇒ 世界→角色违规；
- 放 `types/**` ⇒ 语义造假（运行代码塞进形状层）。

缺的是第三个类：**shared 纯件**——既不是世界状态，也不是角色逻辑，两边都可用。

---

## 二 · 验收

### S. shared 层

| # | 判据 |
|---|---|
| S1 | 7 个纯件搬进 **shared 层**（建议 `core/shared/**`；路径执行方定，但职责名要对）：`daypart`、`time-trace`、`prng`、`context-brief`、`weather` 选择器、`combo-table`、`miss-world18` 常量 |
| S2 | 分类器补 `shared` 类（`lib/import-graph.mjs`）：`core/shared/**` 与 `types/**` 同类；`world→角色` 判据把 shared 排除；`角色→世界` 仍要求为空；**世界状态仍只有感知层能读** |
| S3 | 判据条文同步：写清“世界可依赖 shared 纯件；shared 不得含状态/I/O/角色 import”；条文改动单独列 diff，所有者已批 |
| S4 | 所有 import 点同步更新（约 31 个文件）；**不许旧路径再导出**；`core/world` 里不再有这 7 个纯件 |
| S5 | `check-invariants-world` **10/10 PASS**：`非感知层／非托管侧` 为空、`世界→角色` 为空；检查脚本的 `FILES.weather`／`FILES.prng` 等路径同步到 shared；`NO_RANDOM`／`NO_TICK`／`NO_CLOCK` 仍扫得到搬走的文件（不许真空 PASS），负控仍真红 |

### P. 纯度机检（新增，必须进门禁）

| # | 判据 |
|---|---|
| P1 | 新增 shared 纯度检查：`core/shared/**` 零 `fs`／网络／`Date.now`／定时器／`process`，零 import 世界/感知/角色/adapters/cli；只许纯函数、常量、类型 |
| P2 | 负控三条真红：shared 里 import `fs`／出现 `Date.now`／import `core/world`；不许真空通过 |
| P3 | 该检查接进 `gate-fast`（27→**28** 步），新增步 <5s；文档计数同步 |

### B. 行为不变

| # | 判据 |
|---|---|
| B1 | `tsc` exit 0；`gate-fast` **28 步 PASS**；`build-product` 冒烟通过 |
| B2 | 受影响自检全绿：世界/天气/时间、`check-invariants-world`、`check-clock-sources`、9 条边的下游自检 |
| B3 | `app/data/**` 0 diff；写入口 5；既有档案不动；s5/s6/s7、记忆、世界语义不变 |
| B4 | 不改数值/行为；不把状态塞进 shared；不改“世界状态只由感知层读” |

---

## 三 · 边界

1. **shared ≠ types**：`types/**` 仍只放形状；运行代码进 shared，不进 types。
2. **shared 必须纯**：无 I/O、无钟、无随机源、无角色/世界 import；纯度检查是硬闸。
3. **不重写逻辑**：只搬件＋改 import＋补分类；纯件内部实现不动。
4. **不留旧路径边**：`core/world` 下不许再导出这 7 个纯件。
5. **不手改 `product/**`**；一项一提交，可单独回滚。

---

## 四 · 回报

1. 署名＝实际执行者；
2. S1／S4：7 个件 old→new、全部 import 点（文件:行）；
3. S2／S3：分类器 diff、判据条文 diff；
4. S5：`check-invariants-world` 10/10 原始输出、`FILES` 路径 diff、负控输出；
5. P1–P3：纯度检查源码面、三条负控原始输出、`gate-fast` 28 步；
6. B1–B4：`tsc`、build-product 冒烟、受影响自检、`app/data` 0 diff；
7. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险

- shared 容易变成垃圾抽屉：纯度检查＋负控是唯一的闸，必须真红。
- `FILES.weather` 路径失效会让防随机/防按步扫描真空 PASS：验收必须证明它还扫得到。
- 9 条边（不是 7 条）：`main-pump`／`main-run`／`main-runtime` 各一条 `time-trace`，别漏。
- 分类器补 shared 后，`worldToRole` 的语义要写清：排除 shared，不排除其它 role。
