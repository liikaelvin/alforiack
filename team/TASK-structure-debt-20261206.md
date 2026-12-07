# 任务派发单 · 结构债清理（方向 ＋ 体检基线 ＋ 构建卫生）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-DEBT-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 优先级 | P1（不阻塞主链路，但挡住“防屎山”这条纪律） |
| 性质 | 结构整理；**不改数值/行为** |

---

## 〇 · 开工前必读（上一单待收尾，同一单交掉）

1. **重写 `app/scripts/check-ui.mjs`**：它仍打 `chat.html`／`app.html`，这两个文件在 12-05 UI 重写后已不存在 ⇒ 现在 UI 门禁对真实首屏零保护（`FAIL(10)` 是既有红，不是新壳的问题）。改成打 `index.html` ＋ `app.js`，保留原有四个探针语义。
2. **风险弹窗 ready 后放行 Enter**：当前倒计时结束后 Enter 也永远不触发；派单只要求倒计时期间不触发。
3. **P 轴 0 的旧洞**：滑条拖到 0 也算“已拖”，`backendAxisValue(0)=0`，后端 `readAxes` 拒 0 ⇒ 用户卡在 400。验收：0 不得作为可提交值。

环境现状（不属于本单改动，别并进提交）：`app/data/source-lines.json` 有一个 M（仅 `generatedAt`）；`product/app/runtime` 默认非空（`build-product` 不加 `--fresh` 会保留档案）。

---

## 一 · 问题（全部是现跑读数，非报告自述）

### 1.1 依赖方向反了：core → adapters（15 处）

`check-code-health` ⑤ 实测：

```
core/derive/expression-baseline.ts → adapters/vad-loads
core/derive/live-derived.ts → adapters/vad-loads
core/derive/snapshot-view.ts → adapters/vad-loads
core/init/init-product-memory.ts → adapters/{memory-store, draft-store, turn-assembly}
core/init/init-snapshot-complete.ts → adapters/{memory-store, draft-store}
core/init/snapshot-selfcheck.ts → adapters/{memory-store, draft-store, init-preset}
core/memory/diary-write.ts → adapters/diary-write-fs
core/memory/read-support.ts → adapters/forget-wire（两处）
core/memory/topic-agent.ts → adapters/prompt-files
```

这不是行数审美：core 反过来依赖 I/O 适配器，核心就不可单测、不可换存储。**这是本单最实的一条。**

### 1.2 代码体检三红，且棘轮基线已过期

```
① 单文件 ≤ 400：875 文件里 90 个越线（ui-api.ts 4644、main.ts 3138、topic-agent.ts 3346、pipeline.ts 2007…）
② 单函数 ≤ 80：4342 函数，债额 95；债表只有 3 条 ⇒ 大量“新超线”
   （runPipeline 989、createMain 746、createSignalBridge 479、runCreedInduction 422…）
⑤ 依赖方向：15 处 core→adapters
```

`team/HANDOVER.md` 记的是“债额 3，只许减”；体检取数日停在 **2026-10-13**。⇒ 棘轮没有维护，红是真实的，但**阈值本身是不是合适，需要一次书面校准**（所有者已表态：400/80 是代理指标，目标是防屎山，不是数字）。

### 1.3 世界单读边：STATE 只记 1 条，实际 7 条

`check-invariants-world` INV-034/035（只有感知层读 `core/world`）：

```
core/catchup/schedule.ts → core/world/daypart
core/derive/snapshot-view.ts → core/world/{context-brief, weather}
core/main.ts → core/world/time-trace
core/protection/safety-layer-speaks.ts → core/world/miss-world18
core/subconscious/daypart.ts → core/world/daypart
core/subconscious/scene-scope.ts → core/world/daypart
```

`team/STATE.md` 只登记了 `safety-layer-speaks → miss-world18` 一条。⇒ 要么违例边变多了，要么不变量的“允许例外”没写清。

### 1.4 构建卫生：57 件 dist 孤儿

- `check-dist-sync`：18 个 `.d.ts` ＋ 18 个 `.map` 孤儿（源已删，产物还在，mtime 11-24／11-28）；
- `check-source-newer-than-dist`：orphan **57** 件。

### 1.5 门禁覆盖缺口（为什么一直没人拦）

`check-code-health` 与 `check-dist-sync` **都不在 gate-fast**；`check-layers` 只扫 `core/modules/**`、`core/subconscious/**`、`core/*.ts` 顶层，不扫 `core/derive`／`core/init`／`core/memory` ⇒ 所以 gate-fast 22 步全绿，这三条红可以一直躺着。

---

## 二 · 验收标准

### A. 硬项（必须过）

| # | 判据 |
|---|---|
| A1 | `check-code-health` ⑤ = **0 违例**（若确需保留例外，只能是所有者书面批准的显式白名单，默认空） |
| A2 | `check-dist-sync` PASS（orphan 0）；`check-source-newer-than-dist` PASS（stale 0、orphan 0） |
| A3 | `check-code-health` **exit 0**：① ② 的现状要么被满足，要么被**重新基线并书面说明**——新基线里每一条都要有“为什么留”的依据；不得出现“新超线”、不得保留陈旧例外 |
| A4 | `check-invariants-world` PASS（9/10→10/10），或 INV-034/035 的规则被**书面重定义**并由所有者批准（含允许的例外清单）；不许静默放宽 |
| A5 | `check-code-health` 与 `check-dist-sync` 接进某个门禁（gate-fast 或独立结构闸），交付时该门禁绿 |

### B. 行为不变

| # | 判据 |
|---|---|
| B1 | `gate-fast` 22 步 PASS；`build-product` 成功并冒烟 PASS |
| B2 | 不改变任何数值/行为：`app/data/**` 0 行 diff；写入口仍恰 5 条；s5/s6/s7 读数语义不变 |
| B3 | 既有档案不受影响（`product/archives/index.json` 不变） |

### C. 记录

| # | 判据 |
|---|---|
| C1 | 报告逐条给出 1.1 的 15 处处置（移到哪／注入什么／为什么），以及 1.3 的 7 处处置 |
| C2 | 报告给出① ② 的**新基线表**：每条超线件的“文件/函数、当前行数、留或拆、依据” |
| C3 | 若改判据（阈值/扫描面/例外表），单独列 diff ＋ 所有者批准记录；**不许为变绿改判据** |

---

## 三 · 边界

1. **不改数值与行为**：`app/data/**` 不动；s5/s6/s7、记忆、世界的行为语义不动。
2. **不为变绿删除/绕过检查**：不许删测试、不许把规则改成永远真、不许把例外表灌满。
3. **不手改 `product/**`**：只由 `build-product.mjs` 生成。
4. **阈值校准要所有者批**：400/80 可以调，但必须书面，且说明“为什么这个数能防屎山”。
5. 发现方向之外还有更严重的结构问题 ⇒ 停手回报，不扩范围。

---

## 四 · 回报格式

1. 署名＝实际执行者；
2. A1–A5 的原始命令输出（含 `check-code-health` 全量、`check-dist-sync`、`check-invariants-world`）；
3. 1.1／1.3 的逐条处置表；
4. ①② 的新基线表；
5. `git show --stat HEAD` 与“动了哪些文件、为什么”；
6. 若改了任何判据：单独一节，列 diff 与批准依据。

---

## 五 · 风险与回滚

- 这是**大单**：15 处方向 + 90 文件/95 函数的基线校准；可以分批交，但**每批都要满足当批验收**。
- 回滚：按批 `git revert`；`product/**` 重跑 `build-product` 即可。
- 最大风险不是改坏功能，是**为了变绿改判据**——本单明令禁止。
