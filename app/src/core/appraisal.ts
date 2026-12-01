/**
 * core/appraisal.ts —— **评价调用**（E1）：模型**只出六个数，不出话**。
 * 依据：`变量定义.md` L49「评价是**入口**…产出**六个数**」／L51「评价是『**输入 × 内部状态**』的函数」
 * ⇒ 材料给全：档案＋当前情绪＋感情＋检索到的记忆＋世界留意到的＋用户那句话。
 * 硬口径：严格 JSON 六维；解析失败／缺字段／非数／越界／多字段 ⇒ **抛错点名**，不给默认值。
 * 范围逐维取自资产 L103／L134／L190／L216／L247／L269（与 `app/data/appraisal-schema.json` 同源）。
 * 温度 0 由适配器配置落地（`LocalEndpointConfig.temperature`，端口无该字段）；截止**不自定秒数**，缺省＝不设截止。
 */
import type { Llm } from '../ports/llm.js';
import type { LlmRequest } from '../types/llm.js';
import type { Timestamp } from '../types/time.js';
import type { MemoryMaterial } from './memory/inject.js';
import { APPRAISAL_IDS } from './numeric/emotion-mapping.js';
// U2（§3.6「所有模型调用都走统一层」）：评价这一处也走 `renderPrompt`＋`callModel`；
// 材料只以**结构化段**给（不拼提示词字符串），记录落缓存 `prompts` 片区。
import { callModel, fixedMaterials, renderPrompt } from './prompt/index.js';
import type { MaterialItem, PromptMaterials, PromptMaterialsSource, PromptMemory } from './prompt/index.js';
import type { ModelTier } from './prompt/index.js';
import type { PromptRecordWriter } from './prompt/index.js';
import type { MillisecondSource } from '../types/model-wiring.js';

export type AppraisalDim = (typeof APPRAISAL_IDS)[keyof typeof APPRAISAL_IDS];
/** 评价六维（键＝`appr_*` 权威 id；值∈逐维闭区间）。 */
export type Appraisal = Readonly<Record<AppraisalDim, number>>;
/** 逐维闭区间（资产原句见 schema 的 `sourceLine`）。 */
export const APPRAISAL_RANGES: Readonly<Record<AppraisalDim, readonly [number, number]>> = {
  appr_pleasantness: [-1, 1], appr_expectancy: [0, 1], appr_agency: [-1, 1], appr_controllability: [0, 1], appr_coping: [0, 1], appr_importance: [0, 1],
};
const DIMS: readonly string[] = Object.values(APPRAISAL_IDS);
const lines = (v?: readonly string[] | string): string | undefined => v === undefined ? undefined : typeof v === 'string' ? v : v.join('\n');

export class AppraisalError extends Error { constructor(message: string) { super(message); this.name = 'AppraisalError'; } }
/** 一次评价的材料（理论顺序：记忆在评价之前 ⇒ 记忆先给）。 */
export interface AppraisalMaterials {
  readonly sentence: string; readonly archive?: string; readonly emotion?: string; readonly affection?: string;
  readonly memories?: readonly string[] | string; readonly noticed?: readonly string[] | string; readonly world?: string;
  /**
   * **读侧总装的那一份材料**（`assembleMemoryMaterial` 的产物；与说话 `composeReplyFromReadings` **同一个对象** ⇒ 不跑两次检索）。
   * 给了它就直接用它的 `text`（三段：最近／命中／信条，世界背景已并入命中段），不再读 `memories`。
   */
  readonly memoryMaterial?: MemoryMaterial;
  readonly llm: Llm;
  /** 截止时刻（**本件不发明秒数**）；缺省＝不设截止。 */
  readonly deadline?: Timestamp;
  /**
   * **U2 统一调用层接线**（§3.6）。给了 ⇒ 评价走 `renderPrompt('appraisal')`＋`callModel`（落记录、过预算）；
   * 不给 ⇒ 保留改前那一条原路（`SYSTEM`＋拼接材料），**行为一字未改**。
   *
   * ⚠️ 不给时为何不能默认造：`model`（判档）／`clock`（计时）／`writer`（落记录）三项本件都**没有来源**，
   * 自造＝编模型名／编耗时／编落点。产品装配侧注入这三项属另一处（`core/pipeline.ts` 的 `deps.appraisal`），
   * 本文件写域外 ⇒ 登记为未决，不在此处补默认值。
   */
  readonly prompts?: AppraisalPromptEnv;
}
type Materials = Omit<AppraisalMaterials, 'llm' | 'deadline' | 'prompts'>;

/** 统一调用层接线（`PromptCallEnv` 形状在六处迁移点各写一份，结构等价、互不耦合）。 */
export interface AppraisalPromptEnv {
  readonly model: string; readonly tier?: ModelTier; readonly replyCapChars?: number;
  readonly clock: MillisecondSource; readonly writer: PromptRecordWriter;
  /** 材料来源口（§3.6 hard 1「只给 cache 与 kind」）：给了 ⇒ 材料由它供（`cache.materials(kind, ctx)`），
   *  本件不再自己组材料；不给 ⇒ 用本件的 `appraisalPromptMaterials` 兜（装配侧接线前唯一可用来源）。 */
  readonly cache?: PromptMaterialsSource;
}

const SYSTEM = [
  '你是推理器，不是角色。任务：读「她」的材料，判断这件事在六个维度上各是多少。',
  '**只出数，不出话**：不扮演、不解释、不评论、不编造材料里没有的事。',
  '六个维度：appr_pleasantness（愉悦性）、appr_expectancy（预期性）、appr_agency（归因）、',
  'appr_controllability（可控性）、appr_coping（应对潜能）、appr_importance（重要性）。',
].join('\n');

/** 组装材料（缺哪段就写明缺，不替模型补）。 */
export function buildAppraisalMaterials(materials: Materials): string {
  const block = (title: string, body?: string): string | null =>
    body === undefined || body === '' ? null : `【${title}】\n${body}`;
  // 记忆：**读侧总装的那一份**优先（与说话同一个对象）；材料为空（库空）⇒ 用它的如实标注，不编内容
  const material = materials.memoryMaterial;
  const memoryBody = material === undefined
    ? lines(materials.memories)
    : (material.text !== '' ? material.text : material.emptyNote ?? undefined);
  const emptyNote = material !== undefined && material.text === '' ? (material.emptyNote ?? null) : null;
  const parts = [
    block('她的档案', materials.archive), block('她此刻的情绪', materials.emotion),
    block('她此刻的感情', materials.affection), block('她检索到的记忆（最近的在前）', memoryBody),
    block('世界留意到的', lines(materials.noticed)), block('她所在的世界', materials.world),
    block('用户刚对她说的话', materials.sentence),
  ].filter((part): part is string => part !== null);
  const pairs: readonly (readonly [string, unknown, string | null])[] = [
    ['档案', materials.archive, null], ['当前情绪', materials.emotion, null], ['感情', materials.affection, null],
    ['检索到的记忆', memoryBody, emptyNote], ['世界留意到的', materials.noticed, null], ['世界', materials.world, null],
  ];
  const absent = pairs.filter(([, value]) => value === undefined || value === '' || (Array.isArray(value) && value.length === 0))
    .map(([name, , note]) => (note === null ? name : `${name}（${note}）`));
  if (absent.length > 0) parts.push(`【材料缺失】${absent.join('、')}（这些没给，不许替她编）`);
  return parts.join('\n\n');
}

/** 输出要求（逐字进提示词：六键恰好、一行、不解释）。 */
export const APPRAISAL_OUTPUT_RULE = [
  '=== 输出 ===',
  `只输出**一行** JSON 对象，恰好这六个键：${DIMS.join('、')}。`,
  '数值范围：appr_pleasantness／appr_agency 为 −1 到 1（0 = 中性／无人导致），其余四个为 0 到 1。',
  '不要代码块、不要解释、不要多余字段。同一材料应给同一答案（温度 0）。',
].join('\n');

/** 严格解析：非 JSON／非对象／多字段／缺字段／非有限数／越界 ⇒ 抛 `AppraisalError` 点名。 */
export function parseAppraisalReply(reply: string): Appraisal {
  const text = reply.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new AppraisalError(`评价回复不是 JSON（前 120 字：${reply.slice(0, 120)}）`); }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new AppraisalError(`评价回复不是对象（前 120 字：${reply.slice(0, 120)}）`);
  const got = parsed as Record<string, unknown>;
  const extra = Object.keys(got).filter((key) => !DIMS.includes(key));
  if (extra.length > 0) throw new AppraisalError(`评价回复多出字段：${extra.join('／')}（只许 ${DIMS.join('／')}）`);
  const out: Record<string, number> = {};
  for (const dim of DIMS) {
    if (!(dim in got)) throw new AppraisalError(`评价回复缺字段：${dim}`);
    const value = got[dim];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new AppraisalError(`评价字段 ${dim} 不是有限数：${JSON.stringify(value) ?? 'undefined'}`);
    }
    const [low, high] = APPRAISAL_RANGES[dim as AppraisalDim];
    if (value < low || value > high) throw new AppraisalError(`评价字段 ${dim} 越界：${value}（允许 ${low}–${high}）`);
    out[dim] = value;
  }
  return Object.freeze(out) as Appraisal;
}

/**
 * 记忆块 → 逐条材料（渲染器按条裁长期／短期，段内块文本已经由读侧总装切好）。
 * 切不开（行数与 id 数不一致）⇒ **整块作一条**（`id` 记块名）：宁可一次裁掉整块，也不杜撰切分。
 */
function itemsOfBlock(block: string | undefined, ids: readonly string[], extra?: { readonly rankBase?: number; readonly reverse?: boolean }): readonly MaterialItem[] {
  const text = (block ?? '').trim();
  if (text === '') return [];
  const rows = text.split('\n');
  const head = rows[0]?.startsWith('【') === true ? rows.slice(1) : rows;
  const pick = head.map((row) => row.trim()).filter((row) => row !== '');
  if (pick.length !== ids.length || ids.length === 0) return [{ id: ids.length === 0 ? 'memory-block' : `memory-block(${ids.length}条)`, text }];
  const ordered = (extra?.reverse === true ? [...ids].reverse() : [...ids]);
  const bodies = (extra?.reverse === true ? [...pick].reverse() : pick);
  return ordered.map((id, index) => {
    const rank = extra?.rankBase === undefined ? undefined : extra.rankBase + index;
    return rank === undefined ? { id: id, text: bodies[index] } : { id: id, text: bodies[index], rank };
  });
}

/** 记忆三段（短期按**时间升序**：渲染器从首位＝最早开始裁；长期按名次升序）。 */
function appraisalMemory(materials: Materials): PromptMemory | undefined {
  const material = materials.memoryMaterial;
  if (material !== undefined) {
    const short = itemsOfBlock(material.recent, material.recentIds, { reverse: true });
    const long = itemsOfBlock(material.hits, [...material.hitIds, ...material.backgroundIds], { rankBase: 1 });
    const creed = itemsOfBlock(material.creeds, material.creedIds);
    if (short.length + long.length + creed.length === 0) return undefined;
    return { long, short, creed };
  }
  const rows = typeof materials.memories === 'string' ? materials.memories.split('\n') : materials.memories ?? [];
  const long = rows.map((row) => row.trim()).filter((row) => row !== '').map((text, index) => ({ id: `memory-${String(index + 1)}`, text, rank: index + 1 }));
  return long.length === 0 ? undefined : { long, short: [], creed: [] };
}

/** 评价材料（八段骨架的结构化输入；**只给料、不拼提示词**）。 */
export function appraisalPromptMaterials(materials: Materials): PromptMaterials {
  const noticed = lines(materials.noticed);
  const world = [materials.world, noticed].filter((part): part is string => part !== undefined && part !== '').join('\n');
  const memory = appraisalMemory(materials);
  return {
    ...(materials.archive === undefined ? {} : { persona: materials.archive }),
    ...(materials.emotion === undefined ? {} : { emotion: materials.emotion }),
    ...(materials.affection === undefined ? {} : { affection: materials.affection }),
    ...(world === '' ? {} : { world }),
    sentence: materials.sentence,
    ...(memory === undefined ? {} : { memory }),
  };
}

/** 调一次模型拿六个数；模型层面不保证可复现（温度 0 由适配器给），解析即校验。 */
export async function appraise(materials: AppraisalMaterials): Promise<Appraisal> {
  if (materials.sentence.trim() === '') throw new AppraisalError('用户那句话为空：评价没有输入');
  const { llm, deadline, prompts, ...rest } = materials;
  if (prompts !== undefined) {
    const rendered = renderPrompt(prompts.cache ?? fixedMaterials(appraisalPromptMaterials(rest)), 'appraisal', {
      model: prompts.model,
      ...(prompts.tier === undefined ? {} : { tier: prompts.tier }),
      ...(prompts.replyCapChars === undefined ? {} : { replyCapChars: prompts.replyCapChars }),
      userMessage: rest.sentence,
    });
    const call = await callModel('appraisal', rendered, {
      llm, clock: prompts.clock, writer: prompts.writer,
      deadline: deadline ?? { __kind: 'timestamp', epochSeconds: Number.POSITIVE_INFINITY },
    });
    return parseAppraisalReply(call.text);
  }
  const request: LlmRequest = {
    system: SYSTEM,
    messages: [{ role: 'user', content: `${buildAppraisalMaterials(rest)}\n\n${APPRAISAL_OUTPUT_RULE}` }],
    deadline: deadline ?? { __kind: 'timestamp', epochSeconds: Number.POSITIVE_INFINITY },
  };
  return parseAppraisalReply(await llm.complete(request));
}
