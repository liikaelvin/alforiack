/**
 * adapters/belief-prompt.ts —— 信念汇总的**提示词渲染**（从 `belief-wire.ts` 拆出；纯函数、零 I/O）
 *
 * 拆分原因：`belief-wire.ts` 已登记在代码健康债（544 行），加「面／选举／成长」必须**同时腾出行数**，
 * 否则触「变长 ⇒ FAIL」。本件只搬不改：system 文案与输出契约逐字来自 `belief-wire.ts`。
 */

import type { LlmMessage } from '../types/llm.js';
import type { BeliefMaterial } from '../core/memory/belief.js';

export function renderBeliefPromptOf(material: BeliefMaterial, current: { readonly id: string; readonly text: string } | null): {
  readonly system: string;
  readonly messages: readonly LlmMessage[];
} {
  const shaped = material;
  const lines: string[] = [];
  lines.push(`桩：${shaped.pegId}`);
  lines.push(`五路输入（设计 §3-R5：汇总该桩下全部条目）`);
  lines.push(`内容：${shaped.summary.contentEntries} 条有原文，共 ${shaped.summary.contentChars} 字${shaped.missing.includes('内容') ? '（没有数据）' : ''}`);
  lines.push(`情绪：最高 ${shaped.summary.emotion.max.toFixed(4)}，均值 ${shaped.summary.emotion.mean.toFixed(4)}，有情绪的条目 ${shaped.summary.emotion.withEmotion} 条${shaped.missing.includes('情绪') ? '（没有数据）' : ''}`);
  const marks = Object.entries(shaped.summary.marks).map(([mark, count]) => `${mark}×${String(count)}`).join('，');
  lines.push(`主动标记：${marks === '' ? `没有标记${shaped.missing.includes('主动标记') ? '（没有数据）' : ''}` : marks}`);
  lines.push(`被回忆次数：合计 ${shaped.summary.recallCount}，被回忆过的条目 ${shaped.summary.recalledEntries} 条${shaped.missing.includes('被回忆次数') ? '（没有数据）' : ''}`);
  const chains = shaped.chains.map((chain) => `${chain.topic}（${chain.status}，${String(chain.points)} 段${chain.completed ? '，已闭合' : ''}）`).join('；');
  lines.push(`期待链：${chains === '' ? `没有期待链${shaped.missing.includes('期待链') ? '（没有数据）' : ''}` : chains}`);
  if (shaped.summary.truncated) lines.push(`（条目超过单次上限，材料里只带最近的 ${String(shaped.entries.length)} 条）`);
  lines.push('');
  lines.push('条目（按时间先后；`text` 已遗忘的只有词元）：');
  for (const entry of shaped.entries) {
    const text = entry.text === null ? '（原文已遗忘，只剩词元）' : entry.text;
    lines.push(`- [${entry.ref}] at=${String(entry.at)} 情绪=${entry.emotion.toFixed(2)} 标记=${entry.marks.join('/')} 次数=${String(entry.recallCount)} 完整挂桩=${entry.fullPeg ? '是' : '否'} ${text} 词元=${entry.tokens.join(',')}`);
  }
  const currentLine = current === null
    ? '这个桩上现在没有信念 ⇒ 只能 action="create"（直接产生）或 "keep"（还立不住，先不产生）。'
    : `这个桩上现在的信念是：「${current.text}」（id=${current.id}）⇒ 只能 action="replace"（替换，旧信念会留痕 replacedBy）或 "keep"（保持原结论）。`;
  const system = [
    '你是心云记忆的「信念汇总」工序：把一个桩下全部条目汇总成一句断言（信念）。',
    '信念是「这个桩当前的结论」，可以随条目变化被替换；替换会留痕，历史不丢。',
    '',
    '# 判定（只有一条判据：新条目和当前结论**矛盾**没有）',
    '- create：这个桩上现在没有信念，条目里能读出一句稳定的结论 ⇒ 产生；',
    '- replace：**新条目与当前信念矛盾**（说的是反的）时才允许替换；',
    '- keep：其余一律保持。',
    '',
    '# 以下都不算「推翻」（不许 replace）',
    '- 新条目只是补充细节，结论没变；',
    '- 只是语气更重／更轻，事没变；',
    '- 只是同一件事又被提了一次；',
    '- 你没把握（证据不足 ⇒ keep，宁可不动）。',
    '',
    '# 输出',
    '只输出一个 JSON 对象，不要别的话：',
    '{"action":"create|replace|keep","text":"<一句断言，replace／create 时必填>","refs":["<支持的原文 ref>"],"counters":["<反对的原文 ref>"],"why":"<一句话理由>"}',
    '- refs：支撑这句结论的原文 ref（**必须逐字来自上面的条目列表**）；replace 时必填（换结论要有证据）。',
    '  写材料里没有的 ref 会被**整条拒**，并把不认的 ref 带回来让你重写（最多三次）；别凑数。',
    '- counters：反对这句结论的原文 ref（同样只能来自上面的列表；没有就留空）。',
    '- counters：与这句结论**相反**的原文 ref（同样必须逐字来自条目列表）；一条都没有就给空数组。',
    '  说明：一面只留一条核，同面的信念会按「支持−反对」比较；所以 counters 不许凑数，也不许把「没读懂」写成反对。',
    currentLine,
    '判定纪律：只依据上面给的条目与五路输入，不编造条目、不推测没有的数据；证据不足就 action="keep"。',
  ].join('\n');
  return Object.freeze({
    system,
    messages: Object.freeze([Object.freeze({ role: 'user' as const, content: lines.join('\n') })]) as readonly LlmMessage[],
  });
}

/**
 * **解析模型判定**（严格；不合形状 ⇒ 抛并点名，不猜）：
 * - `action` 必须是 `create／replace／keep` 之一；
 * - `create／replace` 必须带非空 `text`；`keep` 忽略 `text`；
 * - `why` 可省略（缺 ⇒ 记「模型未给理由」，读数照实）；
 * - 允许整段回复被 ```json 围栏包着（只剥围栏，不做语义归一）。
 */
