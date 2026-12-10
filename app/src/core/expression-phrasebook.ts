/**
 * core/expression-phrasebook.ts —— 〔H266〕**表达层文案簿**：五档切点 ＋ 模板里的每一句人话
 *
 * ## 出处（所有者已审的模板，逐字，不许改措辞）
 * `prompts/expression.v1.md` §三 的四张表 ＋ 模板骨架。本件只装**文本与档位**（纯数据 ＋ `bandOf`），
 * 渲染逻辑在 `core/expression-prompt.ts`（同层 core→core，只值 import 本件的表）。
 *
 * ## 五档切点（模板「档位切点由表达式统一给」；本件就是那个「统一」）
 * ```
 * 很低 v < 0.15 ｜ 低 [0.15, 0.35) ｜ 中 [0.35, 0.65) ｜ 高 [0.65, 0.85] ｜ 很高 v > 0.85
 * ```
 * 端点归属写死：0.85 属「高」（派单「0.65–0.85 高 ｜ >0.85 很高」）；0.15／0.35／0.65 各属**下一档**
 * （派单用 `–` 写的闭区间），`_tmp/h266/gen-samples.mjs` 的 C6 逐点验过。
 *
 * ## 模板表缺三维（如实登记，不在本件造词）
 * 十维里 **惊讶 `emo_surprise`／舒缓 `emo_relief`** 在情绪表里**没有行**；渲染器把它们写进 `gaps`，不参与情绪段。
 * **接纳 `emo_acceptance` 已入表**（所有者裁定 2026-11-14：「接啊」）：它不由句子推动，但有自己的水平，必须能被表达。
 *
 * ## 称呼段不再有切点（〔R54·G9 作废〕`team/DECISIONS-xinyun.md` #39）
 * 所有者逐字（2026-11-20）：「G9 我现在声明作废：该怎么叫不是软件决定的，是模型根据实际情况决定的（综合语义）」
 * ⇒ 原 `ADDRESS_CUT`（0.5）与 E3／E4 的两句「高／低」判定文案**整条删除**（改前位置见
 *   `app/reports/REVIEW-R54-g9-g12.md`）；本件现在只给**候选清单**
 *   （{@link addressCandidatesLineOf}），用哪个、何时换由模型按语义决定。
 *
 * ## 两个「团队保底·待所有者定」的数（改点都只有一处）
 * - `AFFECTION_RANGES`：感情六维的声明区间（`app/data/parameters.json`：`aff_intimacy`／`aff_commitment`／
 *   `aff_trust` 是 [−1,1]，其余三维 [0,1]）。零 I/O 不能现读参数表 ⇒ 区间抄成常量；参数表改区间时这里必须同步。
 * - 模板里的 `**…**` 是**文档强调**，不是提示词内容 ⇒ 下列文案不含 `**`。
 */

/* ───────────────────────── 档位 ───────────────────────── */

/** 五档名（与模板行首逐字相同）。 */
export type LevelBand = '很低' | '低' | '中' | '高' | '很高';

/** 五档切点（端点归属见文件头）。 */
export const BAND_CUTS = Object.freeze({ low: 0.15, mid: 0.35, high: 0.65, veryHigh: 0.85 });

/** 数值 → 五档。非有限数 ⇒ 抛错（本件不替调用方猜档）。 */
export function bandOf(value: number): LevelBand {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`expression-prompt：档位算不出——值不是有限数：${JSON.stringify(value) ?? 'undefined'}`);
  }
  if (value < BAND_CUTS.low) return '很低';
  if (value < BAND_CUTS.mid) return '低';
  if (value < BAND_CUTS.high) return '中';
  if (value <= BAND_CUTS.veryHigh) return '高';
  return '很高';
}

/* ───────────────────────── 情绪表（模板 §三·情绪描述） ───────────────────────── */

/** 模板表情绪表里**有文案**的七维（列序＝模板列序：喜／悲／怒／惧／厌／疏离／趋近）。 */
export const EMOTION_TABLE_DIMS = ['emo_joy', 'emo_sadness', 'emo_anger', 'emo_fear', 'emo_disgust', 'emo_distance', 'emo_approach', 'emo_acceptance'] as const;
export type EmotionTableDim = (typeof EMOTION_TABLE_DIMS)[number];

/** 十维里**模板表没有文案**的三维（`emo_surprise` 还是瞬时维）：只进 `gaps`。 */
export const EMOTION_UNTABLED_DIMS = ['emo_surprise', 'emo_relief'] as const;

/** 情绪表：`[档位][维] → 一句人话`（**逐字**抄自 `prompts/expression.v1.md` §三）。 */
export const EMOTION_TEXTS: Readonly<Record<LevelBand, Readonly<Record<EmotionTableDim, string>>>> = Object.freeze({
  很高: Object.freeze({
    emo_joy: '心情很好，看什么都顺眼',
    emo_sadness: '心里很沉',
    emo_anger: '火很大，随时会炸',
    emo_fear: '非常不安',
    emo_disgust: '看什么都不顺眼',
    emo_distance: '想躲开',
    emo_approach: '想贴上去',
    emo_acceptance: '你完全接纳他',
  }),
  高: Object.freeze({
    emo_joy: '心情不错',
    emo_sadness: '有点低落',
    emo_anger: '有点上火',
    emo_fear: '有点悬着',
    emo_disgust: '有点嫌',
    emo_distance: '想拉开点距离',
    emo_approach: '想靠近',
    emo_acceptance: '你能接纳他',
  }),
  中: Object.freeze({
    emo_joy: '平常',
    emo_sadness: '平常',
    emo_anger: '没什么火',
    emo_fear: '没什么怕的',
    emo_disgust: '谈不上嫌',
    emo_distance: '不远不近',
    emo_approach: '不远不近',
    emo_acceptance: '你对他还算能接纳',
  }),
  低: Object.freeze({
    emo_joy: '没什么高兴的',
    emo_sadness: '心里轻快',
    emo_anger: '不容易生气',
    emo_fear: '不怕',
    emo_disgust: '不挑',
    emo_distance: '愿意待着',
    emo_approach: '不太主动',
    emo_acceptance: '你有点接纳不了他',
  }),
  很低: Object.freeze({
    emo_joy: '一点也高兴不起来',
    emo_sadness: '一点不沉',
    emo_anger: '几乎不记事',
    emo_fear: '一点也不怕',
    emo_disgust: '什么都接受',
    emo_distance: '从不退开',
    emo_approach: '完全被动',
    emo_acceptance: '你不接纳他',
  }),
});

/** 情绪段最多几句（模板：「最多三句，多了模型会演成独白」）。 */
export const EMOTION_SENTENCE_LIMIT = 3;

/* ───────────────────────── 外显段（模板 §三·外显描述） ───────────────────────── */

/** 外显段三档的 E1 端点（派单：`≤0.3`／`0.3–0.7`／`≥0.7`；0.3 归低、0.7 归高）。 */
export const DISPLAY_BANDS = Object.freeze({ low: 0.3, high: 0.7 });

/** 外显段文案（逐字）。 */
export const DISPLAY_TEXTS = Object.freeze({
  low: '她把这些都压在心里。说出来的话听不出这些情绪；但你可以通过她说什么、不说什么、做什么小动作让读者感觉到。',
  mid: '她能看出情绪，但不主动说；被问到会说一点。',
  high: '她的情绪挂在脸上、语气里，藏不住。',
});

/* ───────────────────────── 关系段（模板 §三·关系描述） ───────────────────────── */

/** 感情六维（顺序＝关系段输出顺序：亲密／渴望／承诺／信任／焦虑／回避）。 */
export const AFFECTION_DIMS = ['aff_intimacy', 'aff_longing', 'aff_commitment', 'aff_trust', 'aff_attach_anx', 'aff_attach_avo'] as const;
export type AffectionDim = (typeof AFFECTION_DIMS)[number];

/** 感情六维的**声明区间**（逐字取自 `app/data/parameters.json` 各 `aff_*` 的 `range`）。 */
export const AFFECTION_RANGES: Readonly<Record<AffectionDim, readonly [number, number]>> = Object.freeze({
  aff_intimacy: [-1, 1],
  aff_longing: [0, 1],
  aff_commitment: [-1, 1],
  aff_trust: [-1, 1],
  aff_attach_anx: [0, 1],
  aff_attach_avo: [0, 1],
});

/** 关系段文案（逐字）。`信任` 有低侧文案，其余五维模板只给高侧。 */
export const RELATION_TEXTS = Object.freeze({
  intimacyHigh: '你想离他近一点',
  longingHigh: '你想离他近一点',
  commitmentHigh: '你把这段关系当长期的事',
  trustHigh: '你信他',
  trustLow: '你不太信他',
  attachAnxHigh: '你怕他走',
  attachAvoHigh: '你习惯自己扛',
});

/* ───────────────────────── 称呼段（模板 §三·称呼与语气） ───────────────────────── */

/**
 * **称呼只给候选**（〔R54·G9 作废〕`team/DECISIONS-xinyun.md` #39，逐字：
 * 「G9 我现在声明作废：该怎么叫不是软件决定的，是模型根据实际情况决定的（综合语义）」）。
 *
 * 本件**不再有切点、不再有「高／低」两句判定**（原 `ADDRESS_CUT` ＋ `ADDRESS_TEXTS` 已删）：
 * 软件只把「她可以怎么叫他」的清单交给模型；**用哪个、什么时候换，由模型按语义决定**。
 *
 * 候选来源（都不新造词）：
 * - `archiveTerms` ← 档案区块 `address_terms`（「称呼词表」，三路各一词，档案原序、不含路名）；
 * - `nicknames` ← 她给他起的外号（**有来源才写**；本仓运行时档案没有这一格 ⇒ 通常为空，不编）；
 * - 默认档 ← {@link ADDRESS_DEFAULT_TERM}（`prompts` 规格 §三「默认档取"你"」）。
 *
 * 纪律：**不出现任何阈值判定／「过没过门槛」措辞**；同一份入参两次渲染逐字相同。
 */
export const ADDRESS_CANDIDATE_LABELS = Object.freeze({
  header: '她可以怎么叫他（只是候选；用哪个、什么时候换，由你按此刻的语义自己决定）',
  fromArchive: '档案称呼表',
  fromNickname: '她给他起的外号',
  fromDefault: '称呼表默认档',
});

/** 称呼表的默认档（规格 §三「默认档取"你"」；与规格 §三同一取值）。 */
export const ADDRESS_DEFAULT_TERM = '你';

/**
 * **称呼候选清单** → 一行提示词（清单给模型，判定不给）。
 * - 三路都空 ⇒ 返回 `''`（不写「无」，调用方据此整段省略）；
 * - 有哪几路就写哪几路；默认档**总是有**（`ADDRESS_DEFAULT_TERM`）。
 */
export function addressCandidatesLineOf(candidates: {
  readonly archiveTerms?: readonly string[];
  readonly nicknames?: readonly string[];
}): string {
  const clean = (terms: readonly string[] | undefined): readonly string[] =>
    (terms ?? []).map((term) => term.trim()).filter((term) => term !== '');
  const archive = clean(candidates.archiveTerms);
  const nicknames = clean(candidates.nicknames);
  const lines: string[] = [ADDRESS_CANDIDATE_LABELS.header];
  if (archive.length > 0) lines.push(`- ${ADDRESS_CANDIDATE_LABELS.fromArchive}：${archive.join('／')}`);
  if (nicknames.length > 0) lines.push(`- ${ADDRESS_CANDIDATE_LABELS.fromNickname}：${nicknames.join('／')}`);
  lines.push(`- ${ADDRESS_CANDIDATE_LABELS.fromDefault}：${ADDRESS_DEFAULT_TERM}`);
  return lines.join('\n');
}


/* ───────────────────────── 模板骨架 ───────────────────────── */

/** 开场白（逐字）。 */
export const PROMPT_PREAMBLE = '你现在是她。下面是你在这一刻的状态，不要解释、不要旁白，直接用她的话回应。';

/** 五个段标题（逐字；空段连标题一起省略）。 */
export const SECTION_TITLES = Object.freeze({
  emotion: '她的心情',
  relation: '她和他之间',
  display: '她此刻愿意表露多少',
  memory: '她记得的事',
  address: '说话方式',
});
