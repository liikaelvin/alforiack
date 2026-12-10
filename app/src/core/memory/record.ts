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
 * ## 本件只做四件事（都不碰盘、不读钟）
 * 1. 行类型与行文本的**唯一出处**（`userRecordLineOf` 等五个构造器）；
 * 2. 〔memory-v2 覆盖版·R1〕**输入行 `SourceLine` 带时刻**：`sourceLineOf`／`recordLineOf`／`parseRecordLine`
 *    （磁盘行＝`YYYY-MM-DD HH:MM:SS 行文本`；**旧格式（行首没时刻）作废**：`parseRecordLine` 一律抛）；
 * 3. **当天文件名**（`recordDayKeyOf` 按本地日切，`recordFileNameOf` 给 `<YYYY-MM-DD>.md`）；
 * 4. 形状校验：空串一律抛（不兜底、不编空行）。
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

/**
 * 上面那一行**作为一条输入行**时的 `text`（`角色[分析]` 与 `（缺）` 之间**没有冒号**，
 * 所以它不能按 `角色[分析]：` 那个前缀切）。
 *
 * 为什么要有这一格（〔memory-v2 覆盖版·R1〕的连带要求，2026-12-01 真跑抓到）：
 * R1 要求**每一行都能解析回 `SourceLine`**（打包按段取行；解析不了的行会进 `readRecordSourceLines`
 * 的 `broken` ⇒ 永远进不了区块）。而磁盘写口（`adapters/memory-record-file.ts:appendRecordLines`）
 * 收的是行文本、写前**先解析再规范化序列化**——于是「§9.3 的字面没有冒号 ⇒ 解析口不认 ⇒ 整批抛」，
 * 连同一批的 `用户：`／`角色：` 都写不进去（`_tmp/g4/route-run/.../records/2026-12-01.md` 只剩两行工作行，
 * gate S16 逮住的就是这一处）。
 *
 * 处置：把「缺」认成**分析行的一种合法文本**——解析 `角色[分析]（缺）` ⇒ `{kind:'analysis', text:'（缺）'}`，
 * 序列化 `text === '（缺）'` 的分析行 ⇒ 逐字还原成 `角色[分析]（缺）`。两边都稳定，§9.3 的字面一个字不改。
 */
export const RECORD_ANALYSIS_GAP_TEXT = '（缺）';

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

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 〔memory-v2 覆盖版·R1〕**输入行 SourceLine 带时刻**
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * 设计（`docs/memory-v2.md` §1）：「输入行 SourceLine：一轮里发生的事（用户／她／工具／思考）
 * `at, kind, text, tool?`」；§3-R1：「时段收尾，取该段输入行 → 新区块」。要按段取行，行就必须带时刻。
 *
 * 磁盘上的行形状（本件的实现选择；文档只规定「行要有时刻」，没规定字面形状）：
 * ```
 * 2026-11-29 21:03:07 用户：我回来了
 * 2026-11-29 21:03:09 角色[分析]：他好像在生气
 * ```
 * - 时刻用**本地墙上时间**（与 `recordDayKeyOf` 的本地日切同一口径；剧本是给人往回翻的历史）；
 * - 行文本部分与原来**逐字相同**（`用户：`／`角色[分析]：`／`角色[回忆]：`／`角色[工作：…]`／`角色：`），
 *   所以显示层照旧按前缀分类；
 * - **旧格式（行首没有时刻）作废**：`parseRecordLine` 一律抛（`docs/plan-memory-v2-override.md` §二
 *   「旧数据不读、不迁移」——不是兼容读取，是**不认**）。
 *
 * 注意：这里的时间字面没有时区后缀。解析按本地时区还原（`Asia/Shanghai` 无夏令时 ⇒ 往返精确；
 * 有夏令时的时区在「拨回」那一小时会有歧义——那是本地墙钟本身的歧义，不是本格式引入的）。
 */

/** 一条输入行（§1：`at, kind, text, tool?`）。 */
export interface SourceLine {
  /** 发生时刻（epoch 秒）。 */
  readonly at: number;
  /** 行类型（§9.1 的五种；行类型即分类）。 */
  readonly kind: RecordLineKind;
  /** 行文本（不含行首标签与时刻；非空）。 */
  readonly text: string;
  /** 工具标识（只有 `work` 行有；原文照抄，不翻译）。 */
  readonly tool?: string;
}

/** 行首时刻的形状：`YYYY-MM-DD HH:MM:SS` ＋ 一个空格 ＋ 行文本。 */
export const RECORD_LINE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2}) (\S[\s\S]*)$/u;

/** 时刻 → 行首字面（`YYYY-MM-DD HH:MM:SS`，本地墙上时间）。 */
export function recordTimeTextOf(at: number): string {
  if (!Number.isFinite(at)) fail(`时刻须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  const when = new Date(at * 1000);
  return `${String(when.getFullYear())}-${two(when.getMonth() + 1)}-${two(when.getDate())}`
    + ` ${two(when.getHours())}:${two(when.getMinutes())}:${two(when.getSeconds())}`;
}

/** 时刻字面 + 行文本 ＝ 磁盘上的一整行（时刻与行文本之间一个半角空格）。 */
export function recordLineOf(line: SourceLine): string {
  const shaped = sourceLineOf(line);
  return `${recordTimeTextOf(shaped.at)} ${recordLineTextOf(shaped)}`;
}

/** 行文本片段（不含时刻）：`用户：…`／`角色[分析]：…`／…（输入行 ↔ 磁盘行的公共部分）。 */
export function recordLineTextOf(line: SourceLine): string {
  const shaped = sourceLineOf(line);
  switch (shaped.kind) {
    case 'user': return `用户：${shaped.text}`;
    case 'her': return `角色：${shaped.text}`;
    case 'analysis': return shaped.text === RECORD_ANALYSIS_GAP_TEXT
      ? RECORD_ANALYSIS_GAP_LINE
      : `角色[分析]：${shaped.text}`;
    case 'recall': return `角色[回忆]：${shaped.text}`;
    case 'work': return `角色[工作：${shaped.tool ?? ''}]`;
    default: return fail(`未知行类型：${JSON.stringify((shaped as { kind: unknown }).kind)}`);
  }
}

/** 五种行类型 → 行文本里的标签前缀（解析用；与生成侧同一张表）。 */
const LINE_PREFIXES: readonly { readonly kind: RecordLineKind; readonly pattern: RegExp }[] = Object.freeze([
  { kind: 'user', pattern: /^用户：/u },
  { kind: 'analysis', pattern: /^角色\[分析\]：/u },
  { kind: 'recall', pattern: /^角色\[回忆\]：/u },
  { kind: 'work', pattern: /^角色\[工作：(?<tool>[^\[\]]*)\]$/u },
  { kind: 'her', pattern: /^角色：(?!\[)/u },
]);

/** 一条输入行的形状校验（返回冻结副本；空文本 ⇒ 抛）。 */
export function sourceLineOf(raw: SourceLine): SourceLine {
  if (raw === null || typeof raw !== 'object') fail(`输入行须为对象：${JSON.stringify(raw)}`);
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) {
    fail(`输入行 at 须为有限数（epoch 秒）：${JSON.stringify(raw)}`);
  }
  if (!(RECORD_LINE_KINDS as readonly string[]).includes(raw.kind)) {
    fail(`输入行 kind 须是 ${RECORD_LINE_KINDS.join('｜')} 之一：${JSON.stringify(raw.kind)}`);
  }
  const text = requireTextOf(raw.text, `${raw.kind} 行的文本`);
  if (raw.kind === 'work') {
    const tool = requireTextOf(raw.tool ?? '', '工作行的工具标识');
    if (/[\[\]｜\n]/u.test(tool)) fail(`工作行的工具标识里不许有方括号／竖线／换行：${JSON.stringify(tool)}`);
    return Object.freeze({ at: raw.at, kind: 'work', text, tool });
  }
  if (raw.tool !== undefined) fail(`只有 work 行带 tool：${JSON.stringify(raw)}`);
  return Object.freeze({ at: raw.at, kind: raw.kind, text });
}

/**
 * 行文本 → 输入行（时刻由调用方给）：解析 `用户：`／`角色[分析]：` 这些前缀。
 * 前缀不认识 ⇒ 抛（不猜行类型：行类型即分类）。
 */
export function sourceLineOfRecordText(at: number, rawLine: string): SourceLine {
  if (!Number.isFinite(at)) fail(`时刻须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  if (typeof rawLine !== 'string') fail(`行须为字符串：${JSON.stringify(rawLine)}`);
  const line = rawLine.trim();
  if (line === '') fail('行不许为空（不编空行）');
  if (RECORD_LINE_TIME_PATTERN.test(line)) {
    fail(`这一行已经带了时刻（不许把磁盘行再当行文本拼一次）：${JSON.stringify(line)}`);
  }
  // §9.3 的「缺」行（`角色[分析]（缺）`，没有冒号）也是**一条合法分析行**：
  // 不这么认，写口会对整批行抛、连 `用户：`／`角色：` 一起写不进去（见 `RECORD_ANALYSIS_GAP_TEXT`）。
  if (line === RECORD_ANALYSIS_GAP_LINE) {
    return sourceLineOf({ at, kind: 'analysis', text: RECORD_ANALYSIS_GAP_TEXT });
  }
  for (const { kind, pattern } of LINE_PREFIXES) {
    const found = pattern.exec(line);
    if (found === null) continue;
    if (kind === 'work') {
      return sourceLineOf({ at, kind, text: found.groups?.tool ?? '', tool: found.groups?.tool ?? '' });
    }
    return sourceLineOf({ at, kind, text: line.slice(found[0].length) });
  }
  fail(`行类型不认识（只认 ${RECORD_LINE_KINDS.join('｜')} 这五种前缀）：${JSON.stringify(line)}`);
}

/**
 * 磁盘上的一整行 → 输入行（`<YYYY-MM-DD HH:MM:SS> <行文本>`）。
 * **旧格式（行首没有时刻）⇒ 抛**：`docs/memory-v2.md` §6「无时刻的旧 `records`…按新格式重来」。
 */
export function parseRecordLine(rawLine: string): SourceLine {
  if (typeof rawLine !== 'string') fail(`行须为字符串：${JSON.stringify(rawLine)}`);
  const line = rawLine.replace(/\r$/u, '');
  if (line.trim() === '') fail('行不许为空（不编空行）');
  const found = RECORD_LINE_TIME_PATTERN.exec(line);
  if (found === null) {
    fail(`旧格式作废：行首没有时刻（须为「YYYY-MM-DD HH:MM:SS 行文本」）：${JSON.stringify(line)}`
      + '——旧 records 不迁移、不兼容读取（docs/plan-memory-v2-override.md §二）');
  }
  const [, year, month, day, hour, minute, second, rest] = found;
  const when = new Date(
    Number(year), Number(month) - 1, Number(day),
    Number(hour), Number(minute), Number(second), 0,
  );
  const at = Math.floor(when.getTime() / 1000);
  if (!Number.isFinite(at)) fail(`行首时刻解析不出来：${JSON.stringify(line)}`);
  return sourceLineOfRecordText(at, rest);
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
