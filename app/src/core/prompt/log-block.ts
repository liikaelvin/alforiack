/**
 * core/prompt/log-block.ts —— 提示词记忆区用到的**两个纯函数**（旧排版已删）
 *
 * ## 所有者口径（2026-12-05，逐字）
 * 「我看到了还在用旧东西的情况：不准留活口，杀无赦。要么删掉要么挪走。
 *   一直在偷偷用旧链没个头了。」
 *
 * 旧的那条（摘要行／断裂行算术／窗口折叠／`buildPromptLog` 排版）**整条删掉**：
 * 它会在有新块的时候也静默参与（摘要为空就判「想不起来了」），是最典型的「偷偷用旧链」。
 * 记忆区现在只有一条路：`adapters/ui-api.ts:v2LogBlockOf`（块头＋时段头＋轮次＋用户标注）。
 *
 * 本件只剩：
 * - `daypartLabelOfKey`：时段键 → `12月4日·睡前`（块头与未整理原文都要）；
 * - `actionLabelsOf`：把调用记录映射成「她做过的事」（块头右半边）；
 * - `LOG_RECALL_LINES`：折叠区那两句。
 */

import { DAYPART_NAMES, RETIRED_DAYPART_NAMES } from '../subconscious/daypart.js';

/** 时段键的拆分（`YYYY-MM-DD#时段`）。 */
function splitKeyOf(key: string): { readonly dayKey: string; readonly daypart: string } {
  const cut = key.indexOf('#');
  if (cut < 0) return { dayKey: key.trim(), daypart: '' };
  return { dayKey: key.slice(0, cut).trim(), daypart: key.slice(cut + 1).trim() };
}

/**
 * 时段键 → 摆出来的名字（例：`2026-11-25#晚上` → `11月25日·晚上`；`dayLabel`＝`11月25日`）。
 *
 * 时段名不在表里时**照原样带上**（不猜、不改）：`2026-12-02#深夜` → `12月2日·深夜`。
 * 这样块名对不上时，人一眼能看出是档位表的问题，而不是记忆静静丢了。
 */
export function daypartLabelOfKey(key: string): { readonly label: string; readonly dayLabel: string } {
  const { dayKey, daypart } = splitKeyOf(key);
  const [, month = '', day = ''] = dayKey.split('-');
  const dayLabel = month === '' || day === '' ? dayKey : `${String(Number(month))}月${String(Number(day))}日`;
  return Object.freeze({ label: daypart === '' ? dayLabel : `${dayLabel}·${daypart}`, dayLabel });
}

/**
 * 〔所有者 2026-12-05〕**时段名不在档位表里 ⇒ 记忆被篡改，直接崩。**
 *
 * 逐字：「这种情况不该出现，也不可能出现：都是代码定死了，咋可能出现不在表里面的时段名？
 * 只有造档案才会出现这种情况，那肯定是有人篡改记忆了，崩掉！」
 *
 * 所以这里**不兜底、不跳过、不记 gap**：抛出去，让这一轮失败（错误前缀用来区分「篡改」与
 * 「读不到」，调用方不许把篡改吞成「这块不出现」）。
 */
export const TAMPERED_MEMORY_PREFIX = '[记忆被篡改]';

/** 校验时段键的时段名在不在档位表（`app/data/dayparts.json` 的 7 个名字）。不在 ⇒ 抛。 */
export function assertDaypartNameOfKey(key: string, where = '记忆块'): void {
  const { daypart } = splitKeyOf(key);
  if (daypart === '') throw new Error(`${TAMPERED_MEMORY_PREFIX} ${where} 的时段键没有时段名：${JSON.stringify(key)}`);
  /* 退役名（旧七段：晚上／睡前／熬夜）是**表版本变更前写下的历史块**——认它，不当篡改。
   * 名单以外的名字仍然崩（见 `RETIRED_DAYPART_NAMES` 的注释：真篡改照崩，不放宽）。 */
  if ((RETIRED_DAYPART_NAMES as readonly string[]).includes(daypart)) return;
  if (!(DAYPART_NAMES as readonly string[]).includes(daypart)) {
    throw new Error(`${TAMPERED_MEMORY_PREFIX} ${where} 的时段名「${daypart}」不在档位表（=${DAYPART_NAMES.join('／')}）；时段名由代码定死，表外名字只可能是有人改了记忆：${JSON.stringify(key)}`);
  }
}

/** 回忆区那两句（所有者定的口径：不许空、不许编、查不到就是忘了）。 */
export const LOG_RECALL_LINES: readonly string[] = [
  '……更早的那些，我记不得了。',
  '（想找就查 memory.recall；查不到就是真想不起来了，别替自己补。）',
];

/**
 * 〔所有者 2026-12-05〕**块头右半边＝她那段时间实际做过的事**，由代码从调用记录推导；
 * **整理者**（`memory.tidy`／`worker.dispatch`／`propose_entry`）与**改自己的认知**这类内部动作
 * **不进块头**——块头是区块天头上的代码输出格式，不是谁干活的日志。
 *
 * 映射（逐条，不造词）：
 * - 那个时段有聊天行 ⇒ `聊天`；
 * - `handoff`（DSH 桥接）⇒ `询问 DSH 专家`；
 * - 便签工具（`note_*`）⇒ `写便签`；
 * - 日记工具（`diary*`）⇒ `写日记`；
 * - 其余一律过滤。
 */
export function actionLabelsOf(tools: readonly string[] | undefined, hasChat: boolean): readonly string[] {
  const out: string[] = [];
  const push = (label: string): void => { if (!out.includes(label)) out.push(label); };
  if (hasChat) push('聊天');
  for (const tool of tools ?? []) {
    const name = tool.trim();
    if (name === '') continue;
    if (name === 'handoff') { push('询问 DSH 专家'); continue; }
    if (name.startsWith('note_')) { push('写便签'); continue; }
    if (name.toLowerCase().startsWith('diary')) { push('写日记'); continue; }
    /* 统一工具落行时带 type：`edit_cognition:note|diary|self|user`。
     * 只有 note／diary 算「她做过的事」；self／user（改自己的认知）按所有者口径**不进块头**。 */
    if (name.startsWith('edit_cognition:')) {
      const kind = name.slice('edit_cognition:'.length);
      if (kind === 'note') push('写便签');
      else if (kind === 'diary') push('写日记');
      continue;
    }
    /* memory.*／worker.dispatch／propose_entry／cognition* 等：内部动作，不进块头 */
  }
  return Object.freeze(out);
}
