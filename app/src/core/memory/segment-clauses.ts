/**
 * @deprecated〔H330〕**本件已退出产品链**：所有者裁定「我们给出来的应该是一堆没分类的原始记录。而且不要求
 * 摘要覆盖全部细节」⇒「群」不再是闸门。`daypart-close-tidy.ts` 不再调用 `splitClauses()` 作前置、
 * 不再校验「摘要条数＝群数」、不再压群数上限；`topic-agent.ts:validateTidySummaries` 的 ⑩ 已删，
 * 摘要允许重叠、允许漏（只要求 `sentences` 非空、整数、在本段范围内）。
 * 本文件**保留**（纯函数、无副作用、有自检历史），只作读数／历史对照用，**产品链不再调用**。
 *
 * ── 以下为 H305 原文（保留，别再当判据读）─────────────────────────────────────
 *
 * 〔H305〕机械切句群（segment clauses）——**摘要边界不再由模型定**。
 *
 * 问题（H304）：同一段 A#1、同一提示词 v19 三跑，条数都是 10，内容也没丢，但「落桩一致率 66.7%」
 * 的抖动全部来自**条边界**（一处被拆成两条或并成一条）。边界由模型自由决定 ⇒ 不稳。
 * 本件把边界从模型手里拿走：**先机械切句群**（零模型、纯确定性），模型只写摘要＋落桩，
 * 一个句群对应一条摘要（见 `prompts/topic-merge.v20.md`）。
 *
 * ## 五条规则（按序，全部确定性；参数住在 `app/data/clause-split.json`，可调）
 * ```
 * ① 说话人切换处断开
 * ② 同说话人连续句：若两句的时间差 > 90 秒 ⇒ 断开
 * ③ 单句长度 > 60 字 ⇒ 该句自成一群
 * ④ 合并后短于 8 字的群，并入前一群（首群并后一群）
 * ⑤ 群数上限 12：超过时，把最短的两群合并，重复直到 ≤12
 * ```
 * 规则按序执行：①②先切出**基础群**，③在基础群里把超长句拆成独立群，④再收拢过短的群，
 * ⑤最后压到上限。每步都只读上一步的结果，不回头重跑前面的规则（否则「按序」就没有意义）。
 *
 * **⑤ 的一处读法**：输出形状是 `range:[起句号, 止句号]`（一个连续区间），所以「两群合并」只能发生在
 * **相邻**的两群之间——不相邻的两群并起来，句号区间会跨过中间群，`range` 就不再是一个区间。
 * 因此 ⑤ 取「**相邻两群里合起来最短的那一对**」（等长取句号靠前者），而不是「全群最短的两群」。
 * 这是本件对简报唯一的读法收敛；H305 简报原文与本次读法都记在报告里。
 *
 * ## 纪律
 * - **纯函数、零 I/O、无随机、不读时钟**：四个参数由调用方从数据件读好后注入；
 *   本件不 `import` 任何文件系统／网络模块，也不做任何缓存。
 * - 入参不动，返回冻结的新对象；同一输入两次调用结果必然相同（自检见 `_tmp/h305/selfcheck.mjs`）。
 * - 形状不认识一律抛（不兜底、不猜）：句子非对象／`text` 非串抛；`t` 只接受有限数或缺失。
 * - 群内的句号保持**升序**；⑤ 若最短两群不相邻，合并后的群句号不连续，`contiguous=false` 如实登记。
 */

/** 输入的一句（与 `EventSentence` 同形；`t` 是 epoch 秒，缺省时②按「无间隔」处理）。 */
export interface ClauseSentence {
  readonly speaker?: string;
  readonly t?: number;
  readonly text: string;
}

/** 四个规则参数（**本件不写死数值**：由调用方从 `app/data/clause-split.json` 读好后传入）。 */
export interface ClauseSplitParams {
  /** ② 同说话人连续句的时间差阈值（秒）：`> speakerGapSeconds` ⇒ 断开。 */
  readonly speakerGapSeconds: number;
  /** ③ 单句字数阈值：`> longSentenceChars` ⇒ 该句自成一群。 */
  readonly longSentenceChars: number;
  /** ④ 群字数下限：合并后 `< shortGroupChars` 的群并入相邻群。 */
  readonly shortGroupChars: number;
  /** ⑤ 群数上限：超过时把最短的两群合并，直到 ≤ maxGroups。 */
  readonly maxGroups: number;
}

/** 一个句群。 */
export interface ClauseGroup {
  /** 句号区间 `[起句号, 止句号]`（1 起，闭区间；⑤ 非相邻合并时是外包区间）。 */
  readonly range: readonly [number, number];
  /** 群内句号（升序；⑤ 非相邻合并时可能不连续）。 */
  readonly sentences: readonly number[];
  /** 群内原文（逐字，与 `sentences` 同序）。 */
  readonly texts: readonly string[];
  /** 群字数（各句码点长度之和）。 */
  readonly chars: number;
  /** 句号是否连续（false ⇒ ⑤ 把不相邻的两群并在一起了）。 */
  readonly contiguous: boolean;
}

/** 切分读数（规则各自的触发情况；报告与自检用）。 */
export interface ClauseSplitReadings {
  readonly sentenceCount: number;
  /** ①② 切开后的基础群数。 */
  readonly baseGroups: number;
  /** ② 触发的断点数（同说话人、时间差 > 阈值）。 */
  readonly speakerGapBreaks: number;
  /** ① 触发的断点数（说话人切换）。 */
  readonly speakerSwitchBreaks: number;
  /** ③ 拆出的「超长句自成一群」的群数。 */
  readonly longSentenceGroups: number;
  /** ④ 执行的合并次数。 */
  readonly shortMerges: number;
  /** ⑤ 执行的合并次数。 */
  readonly capMerges: number;
  /** 最终群数。 */
  readonly groups: number;
}

/** 切分结果。 */
export interface ClauseSplitResult {
  readonly groups: readonly ClauseGroup[];
  readonly readings: ClauseSplitReadings;
}

function fail(message: string): never {
  throw new Error(`segment-clauses：${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 字数＝码点个数（中文一字一码点；不按 UTF-16 单元数）。 */
export function clauseCharsOf(text: string): number {
  return [...text].length;
}

const requirePositiveInt = (value: unknown, name: string, allowZero: boolean): number => {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    fail(`${name} 须为整数：${JSON.stringify(value)}`);
  }
  if (allowZero ? value < 0 : value < 1) fail(`${name} 须为 ${allowZero ? '≥0' : '≥1'} 的整数：${String(value)}`);
  return value;
};

/**
 * 参数件解析（**纯函数**：只吃已读出的 JSON 值，不读盘）。
 * 形状：`{ params: { speakerGapSeconds: { value }, longSentenceChars: { value },
 *                   shortGroupChars: { value }, maxGroups: { value } } }`。
 * 四个数缺一个就抛（不拿默认值顶替：数值只住在数据件里）。
 */
export function parseClauseSplitParams(raw: unknown): ClauseSplitParams {
  if (!isRecord(raw)) fail(`参数件须为对象：${JSON.stringify(raw)}`);
  const params = raw.params;
  if (!isRecord(params)) fail('参数件缺 params 对象');
  const read = (key: string, allowZero: boolean): number => {
    const entry = params[key];
    if (!isRecord(entry)) fail(`参数件缺 params.${key}.value：${JSON.stringify(entry ?? null)}`);
    return requirePositiveInt(entry.value, `params.${key}.value`, allowZero);
  };
  return Object.freeze({
    speakerGapSeconds: read('speakerGapSeconds', true),
    longSentenceChars: read('longSentenceChars', false),
    shortGroupChars: read('shortGroupChars', false),
    maxGroups: read('maxGroups', false),
  });
}

const requireSentences = (sentences: unknown): readonly ClauseSentence[] => {
  if (!Array.isArray(sentences) || sentences.length === 0) {
    fail(`sentences 须为非空数组：${JSON.stringify(sentences)}`);
  }
  sentences.forEach((sentence, index) => {
    if (!isRecord(sentence)) fail(`sentences[${String(index)}] 须为对象：${JSON.stringify(sentence)}`);
    if (typeof sentence.text !== 'string' || sentence.text === '') {
      fail(`sentences[${String(index)}].text 须为非空串：${JSON.stringify(sentence.text ?? null)}`);
    }
    if (sentence.speaker !== undefined && typeof sentence.speaker !== 'string') {
      fail(`sentences[${String(index)}].speaker 须为字符串或缺省：${JSON.stringify(sentence.speaker)}`);
    }
    if (sentence.t !== undefined && (typeof sentence.t !== 'number' || !Number.isFinite(sentence.t))) {
      fail(`sentences[${String(index)}].t 须为有限数或缺省：${JSON.stringify(sentence.t)}`);
    }
  });
  return sentences as readonly ClauseSentence[];
};

const requireParams = (params: unknown): ClauseSplitParams => {
  if (!isRecord(params)) fail(`params 须为对象：${JSON.stringify(params)}`);
  return Object.freeze({
    speakerGapSeconds: requirePositiveInt(params.speakerGapSeconds, 'params.speakerGapSeconds', true),
    longSentenceChars: requirePositiveInt(params.longSentenceChars, 'params.longSentenceChars', false),
    shortGroupChars: requirePositiveInt(params.shortGroupChars, 'params.shortGroupChars', false),
    maxGroups: requirePositiveInt(params.maxGroups, 'params.maxGroups', false),
  });
};

/**
 * **五条规则切句群**（纯函数：同一输入两次结果必然相同）。
 *
 * `sentences` 的数组下标决定句号（下标 0 ⇒ 句号 1）；返回值里的句号一律 1 起。
 */
export function splitClauses(sentences: readonly ClauseSentence[], params: ClauseSplitParams): ClauseSplitResult {
  const list = requireSentences(sentences);
  const p = requireParams(params);
  const chars = list.map((sentence) => clauseCharsOf(sentence.text));
  const charsOf = (group: readonly number[]): number => group.reduce((sum, no) => sum + (chars[no - 1] as number), 0);

  // ── ①② 基础群：说话人切换处断开；同说话人相邻句时间差 > 阈值也断开 ──
  let speakerSwitchBreaks = 0;
  let speakerGapBreaks = 0;
  const base: number[][] = [];
  let current: number[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const no = i + 1;
    if (current.length > 0) {
      const prev = list[i - 1] as ClauseSentence;
      const here = list[i] as ClauseSentence;
      const switched = (prev.speaker ?? '') !== (here.speaker ?? '');
      const gap = typeof prev.t === 'number' && typeof here.t === 'number' ? here.t - prev.t : 0;
      if (switched) {
        speakerSwitchBreaks += 1;
        base.push(current);
        current = [];
      } else if (gap > p.speakerGapSeconds) {
        speakerGapBreaks += 1;
        base.push(current);
        current = [];
      }
    }
    current.push(no);
  }
  base.push(current);

  // ── ③ 超长句自成一群（在基础群内部拆出，其余句保持原序） ──
  const afterLong: number[][] = [];
  let longSentenceGroups = 0;
  for (const group of base) {
    if (group.length === 1) {
      afterLong.push([...group]);
      continue;
    }
    let run: number[] = [];
    for (const no of group) {
      if ((chars[no - 1] as number) > p.longSentenceChars) {
        if (run.length > 0) {
          afterLong.push(run);
          run = [];
        }
        afterLong.push([no]);
        longSentenceGroups += 1;
      } else {
        run.push(no);
      }
    }
    if (run.length > 0) afterLong.push(run);
  }

  // ── ④ 过短的群并入相邻群（首群并后一群） ──
  const groups: number[][] = afterLong.map((group) => [...group]);
  let shortMerges = 0;
  for (;;) {
    if (groups.length <= 1) break;
    const at = groups.findIndex((group) => charsOf(group) < p.shortGroupChars);
    if (at < 0) break;
    if (at === 0) {
      groups[1] = [...(groups[0] as number[]), ...(groups[1] as number[])];
      groups.splice(0, 1);
    } else {
      groups[at - 1] = [...(groups[at - 1] as number[]), ...(groups[at] as number[])];
      groups.splice(at, 1);
    }
    shortMerges += 1;
  }

  // ── ⑤ 群数上限：每次把**相邻**两群里合起来最短的一对合并（等长取句号靠前者） ──
  let capMerges = 0;
  while (groups.length > p.maxGroups) {
    let bestAt = 0;
    let bestChars = Number.POSITIVE_INFINITY;
    for (let i = 0; i + 1 < groups.length; i += 1) {
      const chars = charsOf(groups[i] as number[]) + charsOf(groups[i + 1] as number[]);
      if (chars < bestChars) {
        bestChars = chars;
        bestAt = i;
      }
    }
    groups.splice(bestAt, 2, [...(groups[bestAt] as number[]), ...(groups[bestAt + 1] as number[])]);
    capMerges += 1;
  }

  for (const group of groups) {
    for (let i = 1; i < group.length; i += 1) {
      if ((group[i] as number) <= (group[i - 1] as number)) fail(`内部错误：群内句号不是升序：${group.join(',')}`);
    }
  }

  const built: ClauseGroup[] = groups.map((group) => {
    const contiguous = group.every((no, index) => index === 0 || no === (group[index - 1] as number) + 1);
    return Object.freeze({
      range: Object.freeze([group[0] as number, group[group.length - 1] as number]) as unknown as readonly [number, number],
      sentences: Object.freeze([...group]),
      texts: Object.freeze(group.map((no) => (list[no - 1] as ClauseSentence).text)),
      chars: charsOf(group),
      contiguous,
    });
  });

  return Object.freeze({
    groups: Object.freeze(built),
    readings: Object.freeze({
      sentenceCount: list.length,
      baseGroups: base.length,
      speakerGapBreaks,
      speakerSwitchBreaks,
      longSentenceGroups,
      shortMerges,
      capMerges,
      groups: built.length,
    }),
  });
}

/** 句号区间渲染：`[3–5]`（读数／提示词注入用；与 `tidyCompressSeqs` 同形）。 */
export function clauseRangeLabel(group: ClauseGroup): string {
  return group.range[0] === group.range[1]
    ? `句 ${String(group.range[0])}`
    : `句 ${String(group.range[0])}–${String(group.range[1])}`;
}
