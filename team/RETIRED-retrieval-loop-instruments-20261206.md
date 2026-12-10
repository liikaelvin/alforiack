# 退役登记 · 检索旁路相位的仪器（R93–R97）

> 日期：2026-12-06　｜　关联：`TASK-RETIRE-RETRIEVAL-BYPASS-20261206`（裁决 A：退旁路，只留 `memory.recall` 工具）
> 性质：**书面退役**（I1 允许的两条路之一）。**所有者已确认（2026-12-06）**，签字见 §四。

---

## 一 · 为什么整族退役

这批仪器的被测对象是**检索旁路的相位**：`phase 'first'` 的结构化请求 `{need, queries, times, why}`、
`phase 'after-retrieval'` 的第二段、`forced-off`、降级、轮档 `RetrievalArchive`、`readings.retrievalLoop`。
这些东西在 `TASK-RETIRE-RETRIEVAL-BYPASS` 里被**整体删除**（`core/retrieval-loop.ts` 已移除，代码里再没有这些相位）。
被测对象不存在 ⇒ 仪器不能「改个断言继续绿」，留着只会把死概念钉在仓里（B7「无死代码」）。

替代覆盖（不在本族里）：

| 旧仪器测的 | 现在谁测 |
|---|---|
| 检索到底查没查、查几次、回执多少字 | `app/scripts/check-tool-retrieval.mjs`（T1／T2／T3） |
| 回执预算 3000 字、用尽明说 | `check-tool-retrieval.mjs` T6；`check-memory-recall-round.mjs` T6 |
| 步数上限、到顶不静默 | `check-tool-retrieval.mjs` T7 |
| 「工具＋旁路」双查（I3 负控） | `check-tool-retrieval.mjs` T4 |
| 按块开窗（时段键整段翻） | `check-memory-recall-round.mjs` T1/T2/T3/T5/T7 |
| 找人（〔找人〕→ 送出 → 剔行 → 缺口） | `check-handoff.mjs` ⑧⑪（出话层那条唯一的路） |
| 插队一句话（steer） | `check-memory-steer.mjs` T3/T4（注入点改到 `core/reply.ts`） |
| 判据段（推理 vs 编造）留在提示词 | `check-handoff.mjs` ⑧「判据段两条路都在」 |

---

## 二 · 逐件登记

| 文件 | 行数 | 测什么 | 退役理由 |
|---|---|---|---|
| `r93-retrieval-loop-check.mjs` | 524 | 检索循环六份读数＋19 条判据（结构化请求／两段／降级） | 相位已删 |
| `r94-wire-check.mjs` | 288 | 循环接进出话路（提示词 sha／调用数／上限／降级） | 相位已删 |
| `r94-readouts.mjs` | — | 把 `_tmp/r94/raw.json` 渲染成读数 | 上游 r94 已退役 |
| `r94-real-model.mjs` | — | r94 的真模型跑（写 raw.json） | 上游 r94 已退役 |
| `r95-readouts.mjs` | 226 | 把 `_tmp/r95/raw.json` 渲染成五份读数 | 上游 r95 已退役 |
| `r95-real-model.mjs` | — | r95 的真模型跑 | 上游 r95 已退役 |
| `r95-two-places-check.mjs` | 247 | 回执口径两处一致（跑 `forced-off` 那条路） | 相位已删 |
| `r96-no-silence-check.mjs` | 427 | 六种「没有内容」的出口（跑循环） | 相位已删（六种码仍在 `retrieval-round.ts`，工具回执照用） |
| `r96-real-model.mjs` | — | r96 的真模型跑 | 上游 r96 已退役 |
| `r97-turn-context-check.mjs` | 417 | 单轮上下文循环（messages 序列／清洗／成本／need=false） | 相位已删 |
| `r97-cost-capture.mjs` | 141 | r97 的成本输入 | 上游 r97 已退役 |
| `r97-probe-model.mjs` | 27 | r97 的模型探针 | 上游 r97 已退役 |
| `r97-real-model.mjs` | 218 | r97 的真模型跑（写 abc-raw.json） | 上游 r97 已退役 |

合计 13 件。全部只被 `_tmp/**` 与本族内部引用；`gate.mjs`／`gate-fast.mjs` 从未引用它们（已核）。

---

## 三 · 保留的判据段落（没有一起退役的东西）

- `core/retrieval-judge.ts:judgeRulesSection()`：仍然每轮进 system（「说往事必须有帧可依」），占位在
  `core/reply.ts` 的两条出话路里；
- `core/retrieval-round.ts`：回执／「没有内容」六种码的唯一实现，工具回执继续用它；
- `core/memory/recall-window.ts`：块键判定与按块开窗（`memory.recall` 的时段键路径仍走它）。

---

## 四 · 签字

- [x] 所有者确认：2026-12-06，以上 13 件按本登记退役（不是「静默删」）；授权 Lead 记录。
