/**
 * core/memory/record.ts —— 〔memory-v2·N2〕**记忆库的记录语法（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 所有者 2026-11-30 规定（`docs/memory-v2.md` §九-9.1）：
 *
 * ```text
 * 用户：……
 * 角色[分析]
 * 角色[回忆]
 * 角色[分析]
 * 角色：……
 * ```
 *
 * 「记忆的最小单位是**行**；行首的『谁＋做什么』就是这条记忆自带的标签；
 *  分类不靠语义判断：**行类型即分类**（用户／角色[分析]／角色[回忆]／角色[工作]／她的话）。」
 * ——这条与 §二「工具标识即标签」是同一条原则在记录层的落地：**不建任何人工词表**。
 *
 * ## 本件只做三件事（都不碰盘、不读钟）
 * 1. 行类型与行文本的**唯一出处**（`userRecordLineOf` 等五个构造器）；
 * 2. **当天文件名**（`recordDayKeyOf` 按本地日切，`recordFileNameOf` 给 `<YYYY-MM-DD>.md`）；
 * 3. 形状校验：空串一律抛（不兜底、不编空行）。
 *
 * ## I/O 在哪
 * 写盘在 `adapters/record-file.ts`（`appendRecordLines`）。本件**不 import `node:fs`**——
 * 照 H37 的处置（`core/memory/diary-write.ts` 文件头：fs 写调用已搬进 adapters）。
 *
 * ## 与「历史 vs 记忆」的关系（§9.4）
 * 这份剧本**就是历史**（用户能往回翻的全部内容）；记忆＝剧本按时段切块后的**衰减视图**。
 * ⇒ 不需要再单独维护「记忆摘要库」，摘要彻底退场。
 */

/** 统一抛法（同仓风格：前缀标模块；本件只在不合形状时抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[memory-record] ${message}`);
}

/**
 * 行类型（§9.1，**只有这五种**；不新增、不用语义判断）：
 * - `user`　　`用户：…`（对话输入）
 * - `her`　　 `角色：…`（她说出口的话）
 * - `analysis` `角色[分析]：…`（思维链／推理）
 * - `recall`　`角色[回忆]：…`（检索调用与命中）
 * - `work`　　`角色[工作：<工具标识>]`（工具调用：`memory.tidy`／`worker.dispatch`／`handoff`／`propose_entry`…）
 */
export type RecordLineKind = 'user' | 'her' | 'analysis' | 'recall' | 'work';

/** 五种行类型（顺序即文档顺序；自检与显示层用同一份）。 */
export const RECORD_LINE_KINDS: readonly RecordLineKind[] = Object.freeze(['user', 'analysis', 'recall', 'work', 'her']);

/** 收不到思维链时那一行（§9.3 逐字：「收不到就写 `角色[分析]（缺）` 并记 gap，不编」）。 */
export const RECORD_ANALYSIS_GAP_LINE = '角色[分析]（缺）';

/** 一条行文本非空才写（空串／纯空白 ⇒ 抛；不编空行、不留空标记）。 */
function requireTextOf(value: string, where: string): string {
  if (typeof value !== 'string') fail(`${where} 须为字符串：${JSON.stringify(value)}`);
  const text = value.trim();
  if (text === '') fail(`${where} 不许为空（不编空行）`);
  return text;
}

/**
 * 〔2026-12-01 真跑抓到〕**一段话里带换行时要并成一行**。
 *
 * 现场：`_tmp/g4/route-run/.../records/2026-11-30.md` 里她那段回话带两个空行
 * （`……我们还不认识吧？` ⏎⏎ `（顿了一下）` ⏎⏎ `你是……阿越？`），原样写进去就把
 * §9.1 的「**行**是最小单位、行类型即标签」破坏了：空行不是记忆，而且下游按行读会多出假行。
 *
 * ⇒ 行内换行（含连续空行）统一并成一个 **全角空格** `　`：一条消息仍然＝一行＝一条记忆，
 * 措辞一个字不丢、也不引入任何新标记（不造 `⏎` 之类的人造符号）。
 */
function oneLineOf(text: string): string {
  return text.replace(/\s*\r?\n\s*/gu, '　').replace(/\u3000{2,}/gu, '　');
}

/** `用户：…`（她听见的话）。 */
export function userRecordLineOf(text: string): string {
  return `用户：${oneLineOf(requireTextOf(text, '用户行'))}`;
}

/** `角色：…`（她说出口的话）。 */
export function herRecordLineOf(text: string): string {
  return `角色：${oneLineOf(requireTextOf(text, '她的话行'))}`;
}

/** `角色[分析]：…`（她想过的）。 */
export function analysisRecordLineOf(text: string): string {
  return `角色[分析]：${oneLineOf(requireTextOf(text, '分析行'))}`;
}

/**
 * `角色[回忆]：…`（她查过的）。
 * 命中条数写进行文本——「回忆命中 ⇒ 该条加分」（§10.2）要一眼看得出这一次想起的是几条。
 */
export function recallRecordLineOf(query: string, hitCount: number): string {
  const keyword = requireTextOf(query, '回忆行的关键词');
  if (!Number.isInteger(hitCount) || hitCount < 0) fail(`回忆行命中数须为 ≥0 的整数：${JSON.stringify(hitCount)}`);
  return `角色[回忆]：${keyword}（命中 ${String(hitCount)} 条）`;
}

/**
 * `角色[工作：<工具标识>]`（她做过的）。
 * 工具标识**原文照抄**（§二：`memory.tidy`／`worker.dispatch`／`handoff`／`propose_entry`…），
 * 不翻译、不归类、不造词；要不要显示成人话是显示层的事（`chat.html:TOOL_TEXT`）。
 */
export function workRecordLineOf(tool: string): string {
  const id = requireTextOf(tool, '工作行的工具标识');
  if (/[\[\]｜\n]/.test(id)) fail(`工作行的工具标识里不许有方括号／竖线／换行：${JSON.stringify(id)}`);
  return `角色[工作：${id}]`;
}

/** 两位补零。 */
function two(n: number): string {
  return n < 10 ? `0${String(n)}` : String(n);
}

/**
 * 时刻 → **当天的日键**（本地日切，`YYYY-MM-DD`）。
 * 与 `adapters/ui-api.ts:buildPromptLogBlock` 里「对话开始于」的本地格式化同一口径（`Date` 的本地取值），
 * 不新造时区规则：记录按人所在的那一天切。
 */
export function recordDayKeyOf(epochSeconds: number): string {
  if (!Number.isFinite(epochSeconds)) fail(`时刻须为有限数（epoch 秒）：${JSON.stringify(epochSeconds)}`);
  const at = new Date(epochSeconds * 1000);
  return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

/** 日键 → 当天的剧本文件名（`<YYYY-MM-DD>.md`；不合形状 ⇒ 抛）。 */
export function recordFileNameOf(dayKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) fail(`日键须为 YYYY-MM-DD：${JSON.stringify(dayKey)}`);
  return `${dayKey}.md`;
}

/** 一次追加的读数（`appendRecordLines` 回交，进这一轮的读数）。 */
export interface RecordAppendReading {
  /** 落到哪个文件（相对 cwd）。 */
  readonly file: string;
  /** 这一轮真的写了几行。 */
  readonly lines: number;
  /** 这一轮写进去的字符数（含行尾换行）。 */
  readonly chars: number;
}
