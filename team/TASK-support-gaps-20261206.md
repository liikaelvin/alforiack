# 任务派发单 · 补两个洞（门禁 ＋ 扩展点真用一次）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-SUPPORT-GAPS-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 优先级 | **先于批次二（9 项拆件）** |
| 裁决 | 所有者 2026-12-06：“先补” |
| 性质 | 小改；**不改数值/行为** |

---

## 〇 · 开工前必读

1. 批次一（支持库扩展点）已通过，提交 `a59e45e`／`45accbe`／`f1f3784`；**不要重做**。
2. 批次二（9 项拆件）**未开工**；本单不碰它，补完再开。
3. A4（世界单读边）仍待所有者裁，不在本单。

---

## 一 · 问题（现跑读数）

1. **两个新检查只能手跑**：`app/scripts/check-support-extension.mjs`、`app/selfcheck/check-scheduler-boundary.mjs` 不在 `gate-fast`。手跑的检查会烂（`check-ui` 烂过一次，同一类）。
2. **扩展点还是空的**：生产 `SUPPORT_BINDINGS = []`，目录里 `extensible: true` 的条目 0 条；54 条历史动作仍由 `main.ts` 内联执行。S1 只证明了“一个测试条目（S99）能跑”，没有真实功能走这条路。

---

## 二 · 验收

### G. 门禁

| # | 判据 |
|---|---|
| G1 | `check-support-extension.mjs` 与 `check-scheduler-boundary.mjs` 接进 `gate-fast`（24 → **26 步**），全绿；两步合计 <5s |
| G2 | 两个检查的负控制仍真红（不允许“接进门禁时把负控制删了/放宽了”） |
| G3 | 相关文档里的门禁步数（24）同步改成 26；不许留旧数 |

### H. 扩展点真用一次

| # | 判据 |
|---|---|
| H1 | 从**已注册的真实模块**里挑一个（不是测试桩），把它从“main 内联 register”迁到“支持库条目＋binding”：目录条目加 `extensible: true`，`SUPPORT_BINDINGS` 生产非空 |
| H2 | 行为逐字不变：该模块的输出／顺序／落盘与迁移前相同；只跑一次（不许内联与 binding 双跑） |
| H3 | `main.ts` 只允许“删掉该模块原来那一处 register”（及必要的 import 调整）；**不许新增第二张分派表**；`support-dispatch` 仍只走 `main.register` |
| H4 | `check-support-extension` 的正向测试改用**这个真实模块**（不再只用 S99）；负向补一条“同一模块两条 binding ⇒ 拒” |
| H5 | 既有 53 条动作不变；`gate-fast` 全绿；`app/data/**` 0 diff；写入口仍 5 条；既有档案不动 |
| H6 | `check-code-health` 的 `main.ts` 登记行数随实际缩短而下调（**只许收紧，不许放宽**）；阈值/判据不动 |

---

## 三 · 边界

1. **只迁一个**真实模块，不顺手迁第二个；其余 53 条保持内联。
2. **不改行为/数值**：`app/data/**` 不动；写入口 5 条；s5/s6/s7、记忆、世界语义不动。
3. **不为变绿改判据**：两个检查的负控制、`check-code-health` 的规则都不许动。
4. **不手改 `product/**`**：只由 `build-product.mjs` 生成。
5. 批次二、A4 都不在本单。

---

## 四 · 回报

1. 署名＝实际执行者；
2. G1–G3：`gate-fast` 26 步原始输出；两个检查的负控制输出；
3. H1–H6：迁的是哪个模块、`main.ts` 的 diff（应只有删 register）、`SUPPORT_BINDINGS` 非空、真实模块的 before/after 输出、双跑负控制；
4. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险

- 迁移会动 `main.ts`——这是**预期**（S1 的“0 行”只对新增成立，对迁移不成立）；但只许删 register，不许改 pump/dispatch/io。
- 迁错模块会造成双跑或漏跑：H2／H4 的双跑负控制就是闸。
- 门禁加两步会让 `gate-fast` 变慢；要求 <5s，若超时先看是不是检查本身变重，不许把检查变轻。
