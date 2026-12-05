/**
 * core/prompt/log-block.ts —— **对话日志块**（提示词里的那一段"从开始到现在"）
 *
 * ## 它是什么（所有者 2026-11-25 定，设计全文 `docs/proposal/prompt-log.md`）
 * 提示词的记忆段里多一段按时间排的日志：
 *
 * ```
 * 对话开始于[2025-11-25 14:03:11]
 *
 * ……更早的那些，我记不得了。
 * （想找就查 memory.recall；查不到就是真想不起来了，别替自己补。）
 *
 * 11月25日·晚上 ｜ 摘要：他说以后不许我用句号，我应了。
 * 11月26日 ｜ 想不起来了。
 * 11月27日·清晨
 * 你：……
 * 蓝安安：……
 * ```
 *
 * ## 纪律（都是所有者定的，不是本件自拟）
 * 1. **无墓碑**：删掉就是删掉；断裂行由**相邻存活记录的时间差**算出来，不依赖任何额外存储。
 * 2. **「想不起来了」是对自身状态的陈述**：不写"那天没有对话"、不写"已删除"。
 * 3. **回忆区只在折叠发生过之后出现**：新档案不显示那两行。
 * 4. **忘记必须明说、不许空着**：查不到就如实说查不到（回执那条在 `retrieval-round.ts`；本件只摆字面）。
 * 5. 纯函数：不读时钟／文件／环境，入参不动，返回字符串。
 *
 * ## 本件负责的三件纯事（取料在 `adapters/ui-api.ts:buildPromptLogBlock`）
 * - `buildPromptLog`：排版（首行 → 回忆区 → 摘要行／断裂行 → 当前时段）；
 * - `fillGaps`：**断裂行的算术**——相邻两条存活记录之间差出**整日**（逻辑日按 `YYYY-MM-DD`）
 *   就补一条 `summary:null` 的登记 ⇒ 渲染成「M月D日 ｜ 想不起来了。」；
 * - `foldToWindow`：摘要行超过窗口（16 行，设计 §五）⇒ 折走最老的，`folded:true`（回忆区才出现）。
 */

import { DAYPART_NAMES } from '../subconscious/daypart.js';

/** 统一抛法（同仓风格：前缀标模块；本件只在窗口参数不合形状时抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[prompt-log] ${message}`);
}

/** 一个已整理时段的登记（`types` 缺 ⇒ 旧数据；`summary` 只作数据兼容，**不进提示词**）。 */
export interface PromptLogDaypart {
  /** H274 时段键（`YYYY-MM-DD#时段名`；跨零点按逻辑日）。 */
  readonly key: string;
  /** 摆出来的名字（例：`11月25日·晚上`；断裂行只留日期 `11月26日`）。 */
  readonly label: string;
  /**
   * 〔memory-v2〕该块里**实际调用过的工具标识原文**（§二：标签就是工具标识本身，不造词）。
   * - 有 `types`（新数据）⇒ 块头行照它印；空数组 ⇒ 印「（无工具）」（§二 表里那行字面）；
   * - `types` **缺**（旧数据：v2 之前的话题库只有摘要）⇒ 印 `其它`（§八-3 逐字「旧数据兼容→摘要当『其它』」）。
   */
  readonly types?: readonly string[];
  /**
   * 〔memory-v2〕**降级为块标签，不再进提示词**（§八-2 逐字「`topic-store` 的 summary 字段降级为『块标签』，
   * 不再进提示词」）。只在 `types` 缺时用来判「那一段到底有没有记录」：
   * `null`／空串 ＋ 无 `types` ⇒ 断裂行（「想不起来了。」——忘记必须明说）。
   */
  readonly summary: string | null;
  /** 只有日期部分的标签（断裂行用；缺省＝`label` 里 `·` 之前那段）。 */
  readonly dayLabel?: string;
}

/** 当前（未整理）时段的对话行：`你：…` / `蓝安安：…`（已带说话人前缀的整行，本件不拼前缀）。 */
export interface PromptLogMaterial {
  /** 「对话开始于[YYYY-MM-DD HH:mm:ss]」里那个时刻（**已格式化**；本件不读时钟、不做时区换算）。 */
  readonly startedAtText: string;
  /** 已整理的那些时段，**时间升序**（老 → 新）。 */
  readonly dayparts: readonly PromptLogDaypart[];
  /** 当前时段的表头（例：`11月27日·清晨`；空串 ⇒ 不摆表头）。 */
  readonly currentLabel: string;
  /** 当前时段的正文行（原样，时间升序）。 */
  readonly currentLines: readonly string[];
  /**
   * **回忆区**是否出现（所有者：「一开始没有回忆区，就不显示回忆区。知道摘要区被折叠了再说。」
   * ⇒ 只有**摘要真的被折走过**（`dayparts` 里出现被折叠掉的老段）才 `true`）。
   */
  readonly folded: boolean;
}

/** 摘要行字数上限（沿用 `app/data/tidy-vote.json:summaryMaxChars`；本件只作渲染裁字数）。 */
export const LOG_SUMMARY_MAX_CHARS = 30;

/**
 * **摘要行窗口**（设计 `docs/proposal/prompt-log.md` §五·2：「折叠判据＝摘要行数超过窗口（云端 16 行）」）。
 * 超过 ⇒ 折走最老的那些（它们靠 `memory.recall` 找），`folded:true` ⇒ 回忆区那两行才出现。
 */
export const LOG_SUMMARY_WINDOW = 16;

/** 回忆区那两行（所有者定的口径：不许空、不许编、查不到就是忘了）。 */
export const LOG_RECALL_LINES: readonly string[] = [
  '……更早的那些，我记不得了。',
  '（想找就查 memory.recall；查不到就是真想不起来了，别替自己补。）',
];

/** 断裂行（那一段没有记录 ⇒ 只说"想不起来了"）。 */
export function gapLineOf(dayLabel: string): string {
  const day = dayLabel.trim() === '' ? '' : `${dayLabel.trim()} ｜ `;
  return `${day}想不起来了。`;
}

/**
 * 〔memory-v2〕**块头行**：`11月25日·晚上 ｜ memory.tidy · worker.dispatch`
 * （§三 的形状；右半边是工具标识原文，不是摘要句）。
 *
 * 三种取值，逐条对应文档，不另造词：
 * - 有 `types` 且非空 ⇒ 原样接起来（` · ` 分隔）；
 * - 有 `types` 但是空数组 ⇒ 「（无工具）」（§二 表里「一轮什么工具都没调用」那一行的字面）；
 * - 没有 `types`（旧数据）⇒ 「其它」（§八-3 逐字「旧数据兼容→摘要当『其它』」）。
 */
export const MEMORY_LOG_OTHER_TYPE_LABEL = '其它';

/** 〔memory-v2〕**平时能看到的窗口＝最近 7 天滚动**（§10.9 逐字「窗口＝最近 7 天滚动（滑动，不是自然周）」）。 */
export const MEMORY_LOG_WINDOW_DAYS = 7;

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
    /* memory.*／worker.dispatch／propose_entry／cognition* 等：内部动作，不进块头 */
  }
  return Object.freeze(out);
}

/** 块头行（不再有「摘要：…」这一行）。 */
export function blockLineOf(daypart: PromptLogDaypart): string {
  const types = daypart.types;
  const body = types === undefined
    ? MEMORY_LOG_OTHER_TYPE_LABEL
    : types.length === 0
      ? '（无工具）'
      : [...types].join(' · ');
  return `${daypart.label} ｜ ${body}`;
}

/**
 * @deprecated〔memory-v2·R1〕摘要行**已退场**（§八-2「整理不再抽摘要」、验收 §七-1「提示词里不再出现摘要句」）。
 * 保留这个导出只为「旧调用点编译不断」；渲染一律走 `blockLineOf`，**不许**再把它接回提示词。
 */
export function summaryLineOf(daypart: PromptLogDaypart): string {
  const summary = (daypart.summary ?? '').trim();
  const chars = [...summary];
  const body = chars.length > LOG_SUMMARY_MAX_CHARS ? `${chars.slice(0, LOG_SUMMARY_MAX_CHARS).join('')}…` : summary;
  return `${daypart.label} ｜ 摘要：${body}`;
}

/** 时段的"日"标签（断裂行用；没有 `dayLabel` 就从 `label` 里切 `·` 之前那段）。 */
function dayLabelOf(daypart: PromptLogDaypart): string {
  if (daypart.dayLabel !== undefined && daypart.dayLabel.trim() !== '') return daypart.dayLabel.trim();
  const cut = daypart.label.indexOf('·');
  return (cut < 0 ? daypart.label : daypart.label.slice(0, cut)).trim();
}

/**
 * 那一段**是不是断裂行**（「想不起来了。」）：只有在**旧数据**（没有 `types`）且连摘要都没有时才算。
 * 有 `types` 的块即便一条工具都没调（空数组）也是**有记录**的块 ⇒ 印块头行，不印断裂行。
 */
function isGapOf(daypart: PromptLogDaypart): boolean {
  if (daypart.types !== undefined) return false;
  return daypart.summary === null || daypart.summary.trim() === '';
}

/**
 * **组装整块日志**（纯函数；〔memory-v2〕读法已换代）：
 * 首行 → 回忆区（仅 `folded` 时）→ 已整理的时段行（**块头行**／断裂行）→ 当前时段表头 ＋ 正文行。
 *
 * - 〔memory-v2·R1〕**摘要行退场**：过去那些时段只印「时段 ｜ 工具标识」，细节靠回忆工具按块展开
 *   （§三「分类词＝检索入口，不是内容摘要」；验收 §七-1「不再出现摘要句」）；
 * - 空输入也有确定输出：只有首行（连表头都没有）。**绝不留空**：没有内容就说"没有"的那几句。
 */
export function buildPromptLog(material: PromptLogMaterial): string {
  const lines: string[] = [`对话开始于[${material.startedAtText}]`];
  if (material.folded) {
    lines.push('');
    lines.push(...LOG_RECALL_LINES);
  }
  const done = [...material.dayparts];
  if (done.length > 0) {
    lines.push('');
    for (const daypart of done) {
      lines.push(isGapOf(daypart) ? gapLineOf(dayLabelOf(daypart)) : blockLineOf(daypart));
    }
  }
  const currentLabel = material.currentLabel.trim();
  const currentLines = material.currentLines.map((line) => line.trim()).filter((line) => line !== '');
  if (currentLabel !== '' || currentLines.length > 0) {
    lines.push('');
    if (currentLabel !== '') lines.push(currentLabel);
    lines.push(...currentLines);
  }
  return lines.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 断裂行算术 ＋ 窗口折叠（都是纯函数；不读时钟／文件／环境）
// ─────────────────────────────────────────────────────────────────────────────

const DAY_MS = 86400000;

/** 时段名 → 表序（`core/subconscious/daypart.ts:DAYPART_NAMES` 是唯一事实源，本件不另抄一份）。 */
const DAYPART_ORDER: ReadonlyMap<string, number> = new Map(DAYPART_NAMES.map((name, index) => [name, index]));

/** 时段键拆两半：`YYYY-MM-DD#时段名` ⇒ `{dayKey, daypart}`（没有 `#` ⇒ `daypart` 为空串）。 */
function splitKeyOf(key: string): { readonly dayKey: string; readonly daypart: string } {
  const at = key.indexOf('#');
  if (at < 0) return { dayKey: key.trim(), daypart: '' };
  return { dayKey: key.slice(0, at).trim(), daypart: key.slice(at + 1).trim() };
}

/** `YYYY-MM-DD` → 那一天的 UTC 零点毫秒（只作算术；不合形状 ⇒ `null`，不猜）。 */
function dayEpochMsOf(dayKey: string): number | null {
  const parts = dayKey.split('-');
  if (parts.length !== 3) return null;
  const [yearText = '', monthText = '', dayText = ''] = parts;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  return Number.isFinite(ms) ? ms : null;
}

/** UTC 零点毫秒 → `YYYY-MM-DD`（与 `dayEpochMsOf` 互逆；只在两者之间的日期上走）。 */
function dayKeyOfEpochMs(ms: number): string {
  const at = new Date(ms);
  const month = String(at.getUTCMonth() + 1).padStart(2, '0');
  const day = String(at.getUTCDate()).padStart(2, '0');
  return `${String(at.getUTCFullYear())}-${month}-${day}`;
}

/**
 * 时段的两个标签（**渲染用**，不判任何事）：`2025-11-25#晚上` ⇒
 * `{ label: '11月25日·晚上', dayLabel: '11月25日' }`（断裂行只用 `dayLabel`）。
 */
export function daypartLabelOfKey(key: string): { readonly label: string; readonly dayLabel: string } {
  const { dayKey, daypart } = splitKeyOf(key);
  const [, month = '', day = ''] = dayKey.split('-');
  const dayLabel = month === '' || day === '' ? dayKey : `${String(Number(month))}月${String(Number(day))}日`;
  return Object.freeze({ label: daypart === '' ? dayLabel : `${dayLabel}·${daypart}`, dayLabel });
}

/** 一条断裂行的登记（`summary:null` ⇒ `buildPromptLog` 摆「想不起来了。」）。 */
function gapItemOf(dayKey: string): PromptLogDaypart {
  const { label, dayLabel } = daypartLabelOfKey(dayKey);
  return Object.freeze({ key: dayKey, label, summary: null, dayLabel });
}

/** 两条存活记录之间**差出的整日**（不含两端；`to <= from` ⇒ 空）。 */
function dayKeysBetween(fromDayKey: string, toDayKey: string): readonly string[] {
  const from = dayEpochMsOf(fromDayKey);
  const to = dayEpochMsOf(toDayKey);
  if (from === null || to === null || to <= from) return Object.freeze([] as string[]);
  const out: string[] = [];
  for (let at = from + DAY_MS; at < to; at += DAY_MS) out.push(dayKeyOfEpochMs(at));
  return Object.freeze(out);
}

/** 时段键的排序（先逻辑日，再表序；表里没有的时段名排最后——不猜、不丢）。 */
function compareDayparts(a: PromptLogDaypart, b: PromptLogDaypart): number {
  const left = splitKeyOf(a.key);
  const right = splitKeyOf(b.key);
  if (left.dayKey !== right.dayKey) return left.dayKey < right.dayKey ? -1 : 1;
  const order = (name: string): number => DAYPART_ORDER.get(name) ?? Number.MAX_SAFE_INTEGER;
  return order(left.daypart) - order(right.daypart);
}

/**
 * **断裂行算术**（纯函数）：把已整理的登记排成时间升序，凡相邻两条之间**整日缺失**就补一条
 * `summary:null` 的登记（渲染成 `M月D日 ｜ 想不起来了。`）。
 *
 * - **不依赖任何存储**：只看两条存活记录的时段键之差（设计 §三·3「断裂行由时间算术得出」）；
 * - `currentKey` 给了就把它当**时间轴的右端**：最后一条存活记录与当前时段之间差出的整日也补
 *   （例：最后一条是 `11月25日#晚上`、当前是 `11月27日#清晨` ⇒ 补 `11月26日`）；
 * - 粒度按**日**（设计 §四·2 未定，这里取粗的那一档：只补整日，不补同日内的时段空档——
 *   同一天里没聊过某个时段是常态，摆出来会把摘要区灌满假断裂）。
 */
export function fillGaps(dayparts: readonly PromptLogDaypart[], currentKey?: string): readonly PromptLogDaypart[] {
  const sorted = [...dayparts].sort(compareDayparts);
  const filled: PromptLogDaypart[] = [];
  let previousDay: string | null = null;
  for (const item of sorted) {
    const day = splitKeyOf(item.key).dayKey;
    if (previousDay !== null && day > previousDay) {
      for (const missing of dayKeysBetween(previousDay, day)) filled.push(gapItemOf(missing));
    }
    if (previousDay === null || day > previousDay) previousDay = day;
    filled.push(item);
  }
  if (currentKey !== undefined) {
    const currentDay = splitKeyOf(currentKey).dayKey;
    if (previousDay !== null && currentDay > previousDay) {
      for (const missing of dayKeysBetween(previousDay, currentDay)) filled.push(gapItemOf(missing));
    }
  }
  return Object.freeze(filled);
}

/** `foldToWindowDays` 的读数：摆出来的登记 ＋ 到底折没折过 ＋ 窗外有几条。 */
export interface PromptLogWindow {
  /**
   * 摆出来的那些（时间升序）。
   * 〔memory-v2〕**窗内窗外都摆**：§10.9「窗口内：块头＋高权词元；窗口外：**只给块头**」——
   * 块头行本来就是一行，所以窗外那几条原样印，只是**不接词元**（词元层是后一批的事）。
   */
  readonly dayparts: readonly PromptLogDaypart[];
  /** **有更早的记忆落在 7 天窗之外** ⇒ true（回忆区那两行才出现，说明「更早的那些我记不得了」）。 */
  readonly folded: boolean;
  /** 窗外（老于窗口）的登记条数。 */
  readonly outside: number;
  /** 窗口下界日键（`YYYY-MM-DD`；窗内＝这一天及之后）。 */
  readonly windowStartDayKey: string;
}

/** 同一套本地日切（与 `core/memory/record.ts:recordDayKeyOf`：按人所在的这一天切）。 */
function localDayKeyOf(epochSeconds: number): string {
  const at = new Date(epochSeconds * 1000);
  const two = (n: number): string => (n < 10 ? `0${String(n)}` : String(n));
  return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

/** 日键往前推 `days` 天（本地日历算术；坏日键 ⇒ `null`，不猜）。 */
function dayKeyMinusDays(dayKey: string, days: number): string | null {
  const parts = dayKey.split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const at = new Date(year, month - 1, day);
  at.setDate(at.getDate() - days);
  const two = (n: number): string => (n < 10 ? `0${String(n)}` : String(n));
  return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

/**
 * 〔memory-v2·R1〕**窗口＝最近 7 天滚动**（§10.9 逐字「滑动，不是自然周」）：
 * 窗内＝`[now 当天 −(days−1), now 当天]` 这一串日历日；比窗口更老的登记 ⇒ `folded:true`
 * （回忆区那两行——「……更早的那些，我记不得了。」——就是 §10.9 要的那条「更早的记忆」占位，
 * **不新造措辞**）。
 *
 * 与旧的 `foldToWindow`（按**条数**折 16 行）的差别：这里只看**时间**，不看条数
 * （v2 里「条目多少」不再决定她看得见什么）。
 *
 * `nowSeconds` 不合形状 ⇒ 抛（不拿「今天」顶一个假日期：窗口算错＝她会多记／少记一整段）。
 */
export function foldToWindowDays(
  dayparts: readonly PromptLogDaypart[],
  nowSeconds: number,
  days: number = MEMORY_LOG_WINDOW_DAYS,
): PromptLogWindow {
  if (!Number.isFinite(nowSeconds)) fail(`日志块.nowSeconds 须为有限数（epoch 秒）：${JSON.stringify(nowSeconds)}`);
  if (!Number.isInteger(days) || days < 1) fail(`日志块.窗口天数须为 ≥1 的整数：${JSON.stringify(days)}`);
  const today = localDayKeyOf(nowSeconds);
  const windowStartDayKey = dayKeyMinusDays(today, days - 1) ?? today;
  const ascending = [...dayparts].sort(compareDayparts);
  const outside = ascending.filter((item) => splitKeyOf(item.key).dayKey < windowStartDayKey).length;
  return Object.freeze({
    dayparts: Object.freeze(ascending),
    folded: outside > 0,
    outside,
    windowStartDayKey,
  });
}

/**
 * 〔memory-v2·R1b〕**整块日志的窗口口径**（`/turn` 直接调这一支）。
 *
 * ## 为什么不能「先补断裂行再裁窗口」
 * 真库上量过一次（`scripts/preview-memory-prompt.mjs`，2026-12-01）：库里最老的时段是 7 月，
 * 先 `fillGaps` 再裁 7 天窗，会先把**每一个空日**都补成「想不起来了。」——
 * 实测 **132 行 / 273 处**、两千多字，全进了提示词。那不是「忘记」的表达，那是噪声。
 *
 * ⇒ 顺序反过来：**先按 7 天窗切**，只在窗内补断裂行；窗外的那些**不逐条摆**，
 * 由 `folded:true` 让 `buildPromptLog` 摆出那两行（`LOG_RECALL_LINES`）——
 * 这正是 §10.9 末句要的「再往前：给一条『更早的记忆』占位（说明还有更早的事，**不会展开**）」。
 *
 * 窗内仍逐日补断裂行（最多 `days` 行）：那才是「她真的忘了某一天」的如实表达。
 */
export function windowedLogOf(
  dayparts: readonly PromptLogDaypart[],
  currentKey: string | undefined,
  nowSeconds: number,
  days: number = MEMORY_LOG_WINDOW_DAYS,
): PromptLogWindow {
  const window = foldToWindowDays(dayparts, nowSeconds, days);
  const inside = window.dayparts.filter((item) => splitKeyOf(item.key).dayKey >= window.windowStartDayKey);
  return Object.freeze({
    dayparts: fillGaps(inside, currentKey),
    folded: window.outside > 0,
    outside: window.outside,
    windowStartDayKey: window.windowStartDayKey,
  });
}

/**
 * @deprecated〔memory-v2·R1〕按**条数**折叠（16 行）已被 `foldToWindowDays`（按 7 天时间窗）取代。
 * 保留导出只为旧调用点编译不断；`/turn` 已改走 `windowedLogOf`。
 */
export function foldToWindow(
  dayparts: readonly PromptLogDaypart[],
  window: number = LOG_SUMMARY_WINDOW,
): PromptLogWindow {
  if (!Number.isInteger(window) || window < 1) fail(`日志块.窗口须为 ≥1 的整数：${JSON.stringify(window)}`);
  const ascending = [...dayparts].sort(compareDayparts);
  const outside = Math.max(0, ascending.length - window);
  return Object.freeze({
    dayparts: Object.freeze(ascending),
    folded: outside > 0,
    outside,
    windowStartDayKey: splitKeyOf(ascending[Math.max(0, ascending.length - window)]?.key ?? '').dayKey,
  });
}
