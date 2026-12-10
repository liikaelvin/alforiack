/**
 * core/memory/write-pipeline.ts —— **写入流水线 Step 1–6 的结构落点**（资产 `记忆系统.md` **L498–513**）
 *
 * ## 出处（L498–513 的代码块**逐行**原位）
 * - L498「每轮对话结束后:」／L499「Step 1  收集候选记忆片段」
 * - L500「├─ 情景记忆:发生了什么值得记住的事(对话 + 被注意到的世界事件)」
 * - L501「├─ 语义记忆:发现 用户 的新偏好 / 事实」／L502「└─ 程序记忆:形成了新的互动模式」
 * - L503「⚠️ 候选来源有两个:对话,以及 percept_notice(她注意到的世界事件)」
 * - L504「Step 2  为每条候选记忆打分」／L505「├─ 情感标签 + 情感强度 ← 情绪指纹」
 * - L506「├─ 重要性 appr_importance ← 评价(对关系有多重)」
 * - L507「└─ 编码权重 ← cache_attention(她此刻在意什么)」
 * - L508「Step 3  写入记忆库(初始激活值由情感强度决定)」
 * - L509「Step 4  执行遗忘检查」／L510「├─ 自然衰减:所有记忆的遗忘度按时间上升」
 * - L511「└─ 巩固检查:高情感强度 / 高频检索的记忆升格」
 * - L512「Step 5  将本轮检索到的记忆激活值写回」
 * - L513「Step 6  执行竞争抑制:取 top 2k,紧随其后的 k 条竞争者分数减半」
 * - 判定出处：`design-diff-memory.md` **#12**（原话「只有参数区间登记，**无抑制实现**」，对应 L512／L513 两条）；
 *   `design-code-memory.md` §三 待处置清单 **#7**（原话「`memoryInjection` 被列为…但**全库无生产者**」）。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`app/src/core/memory/**` 里没有任何「本轮的六步」落点 —— L503 的**两个候选来源**
 *   （对话／`percept_notice`）与「哪些步需要**别人给的数据**」都无处可查；Step 5／Step 6 只由
 *   `competition.ts`（Step 6 的抑制算法）与 `library.ts`（`markUsed`）各自落一半，**六步的连接面无判据**。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：只有资产原样句与步骤序号。步骤序号是资产 L499–513 的**行内字面**
 * （`Step N`，1-based），不是新取值。缺输入 ⇒ `undetermined`（**不按 0 顶、不代拟**）。
 */

import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 六步（顺序＝资产 L499／L504／L508／L509／L512／L513 的行序；标号取资产原样字面）。 */
export const WRITE_PIPELINE_STEPS: readonly { readonly step: number; readonly line: number; readonly text: string }[] = [
  { step: 1, line: 499, text: '收集候选记忆片段' },
  { step: 2, line: 504, text: '为每条候选记忆打分' },
  { step: 3, line: 508, text: '写入记忆库（初始激活值由情感强度决定）' },
  { step: 4, line: 509, text: '执行遗忘检查' },
  { step: 5, line: 512, text: '将本轮检索到的记忆激活值写回' },
  { step: 6, line: 513, text: '执行竞争抑制：取 top 2k，紧随其后的 k 条竞争者分数减半' },
];

/** 候选来源（资产 L503 原样句里点名的**两个**，多一个都算自造）。 */
export const CANDIDATE_SOURCES: readonly string[] = ['对话', 'percept_notice'];

/** Step 2 的三个入项（资产 L505–507：箭头左边是**被打分的字段**，右边是**来源**）。 */
export const SCORING_INPUTS: readonly { readonly field: string; readonly from: string; readonly line: number }[] = [
  { field: '情感标签 + 情感强度', from: '情绪指纹', line: 505 },
  { field: '重要性', from: 'appr_importance', line: 506 },
  { field: '编码权重', from: 'cache_attention', line: 507 },
];

/**
 * 收集本次写入的候选。`candidates` 缺席或为空数组 ⇒ `undetermined`
 * （资产 L499–503 只给来源形式，**本轮到底收到几条**只能由调用方报）。
 */
export function collectCandidates(candidates: readonly string[] | undefined): Resolved<readonly string[]> {
  if (candidates === undefined || candidates.length === 0) {
    return undeterminedBecause('本轮候选未由调用方给出(资产 L499–503 只载来源形式:对话／percept_notice)⇒ 不许凭空造候选,也不许按空数组顶成「本轮无记忆」');
  }
  const unknown = candidates.filter((source) => !CANDIDATE_SOURCES.includes(source));
  if (unknown.length > 0) {
    throw new Error(`候选来源不在资产 L503 的两个之内:${unknown.join('／')}(只载「对话」与「percept_notice」)`);
  }
  return { status: 'resolved', value: [...candidates] };
}
