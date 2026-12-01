# REVIEW-B33 · 自主开口 ⇒ 自主行动（触发器）

> 所有者裁定：`team/DECISIONS-xinyun.md` #70②③④⑤。判据脚本：`app/scripts/b33-self-act-check.mjs`（17 条，含 3 条负控）。

## 一 · 改造

1. **改名彻底**（#70②）：`self-initiate` ⇒ `self-act`（任务 id／数据键／片区名／接线键／读数同一步改）；
   文件改名 `core/self-initiate.ts`⇒`core/self-act.ts`、`trigger/tasks/self-initiate.ts`⇒`…/self-act.ts`；
   中文口径 `主动开口`⇒`自主行动`。旧名只在 **4 行留档注**里（`trigger/types.ts:21`、`tasks/self-act.ts:24`、
   `modules/idle-cycle.ts:40`、`app/data/trigger-config.json:25`），**可执行面 0 命中**。
2. **两个行为**（#70②）：新增 `core/idle/behaviors.ts` ＋ `app/data/self-act-config.json`（数值全标构造值）。
   `message` 一天可多次；`diary`＝**下午或晚上**（上午不是候选）＋**每天最多一篇**（当天 `<dayKey>.md` 在 ⇒ 不是候选）
   ＋**材料足够才写**（模型判，提示词逐字带「材料不够就不写」）。三条缺一不可：前两条代码判，第三条模型判。
3. **上限＝候选数**（#70⑤）：`behaviorCapOf = candidates.length`；`cycle.ts` 做完一件即从候选里划掉，候选空了不再问。
   旧常量 4 改为 `IDLE_MAX_ITERATIONS_RETIRED`（**只留档**，判定侧零引用）。
4. **删固定间隔**（#70③）：触发器 `isDue()` 恒真、`params={}`；时机改由 `core/self-act.ts:selfActLegsOf`（两腿＋闸门，**无秒数**）。
   旧 `idleLimitSeconds`／`idleGate` 秒数门已从自主行动链上摘除（`gate.ts` 留档不删）。
5. **触发器同等地位**（#70④）：仍是 `{id, 到期判定, 请求体, 去重键}` 五格之一，没有为它单列的规则。

## 二 · 两条腿：**查到了原文，已按它实现**（不是「未载」）

- 原文 `team/spec-proactive.md` §1：①衰减腿（时间/遗忘驱动）＋②情绪腿（激发驱动），
  逐字「**两条腿并列**，任一条满足即可开口；频率由『哪条腿』决定」；`#70②` 再述「时机＝两条腿：情绪腿＋时间腿」。
- 实现 `core/proactive-rate.ts`：`率 = max(时间腿, 情绪腿)`（时间腿＝最淡一条记忆的淡化度；情绪腿＝逐维 |当前−静息|/(high−low) 取最大），
  阈值／半衰期／上下界全取 `app/data/proactive-*.json`。`core/self-act.ts:selfActLegsOf` 只取两腿读数 → max(·, 张力) → 过闸。
- **顺带修掉的旧缺陷**：旧口径 `proactiveRate({memory: []})` 把时间腿摁成 0（等于只有一条腿）；现在记忆面由
  `adapters/idle-wire.ts:rateMemoryOf` 给（读数：带记忆 时间腿 1.000／空记忆 0.000）。
- 如实登记：真断面缺 `character.emotionResting` ⇒ 情绪腿当场抛（不以 0 顶），本机这一格是 `status:'error'`。

## 三 · 四份读数（`_tmp/b33/`）

| 读数件 | 判据 | 结果 |
|---|---|---|
| `rename.md` | ① grep `self-initiate` 只剩留档 | 命中 4 行，**可执行面 0**（附清单；负控能红） |
| `diary.md` | ②③ 上午 noop／晚上写 1 篇／同日不写第二篇／材料不足 noop | 4/4（上午回 diary ⇒ `not-a-candidate`、0 篇；同日 ⇒ 0 篇；none ⇒ noop） |
| `cap.md` | ④ 上限＝候选数 ⑤ 无固定间隔 | 两候选 ⇒ 迭代 2 次即止、被拒第 3 次（真问 2 次）；上午 ⇒ 上限 1；`intervalSeconds` **0 命中** |
| `legs.md` | ⑥ 两条腿 | 已实现（原文＋算式＋读数；缺口如实写） |

判据：`B33 CHECKS 17/17 PASS`。门禁：`tsc -p app/tsconfig.build.json` 绿、`check-layers --root .` LAYERS PASS、
`gate.mjs` ⇒ **GATE PASS**（S1–S6 全 0）。

## 四 · 遗留（不埋）

- `b27-idle-check.mjs`／`b28-idle-struct.mjs`：上限段已按 #70⑤ 改写；两件仍各有 1 条 **4b 红**
  （日记写口落「日记条目＋动作留痕」两条，旧断言写 +1）——**与本次改动无关**（B-24 `#66②` 之后未同步）。
- 本报告是**改写**：原文件（Lead 补写版）描述的实现当时并未落盘（`self-initiate` 仍在），本版按实际盘上状态重写。

**一句话**：自主行动＝触发器（无固定间隔、时机走两条腿），下辖 message／diary（日记三条件齐、每天≤1），
上限＝候选数、问过不重复；改名彻底，四条读数与门禁都在上面。
