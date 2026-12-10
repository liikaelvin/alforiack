/**
 * core/memory/inject.ts —— B7 注入三段（口径：`team/spec-memory.md` §7 ＋ §9.12／M-12、§9.13／M-13；侵蚀 §10／M-09）
 *
 * 三段各自成块（段头 `【最近】`／`【命中】`／`【信条】`；渲染形态＝团队构造，§7 未载）：
 * - **短期（最近）**＝**所有还没压缩成回忆的小抄**（M-12：旧「≤3 条」**已删**，不设条数上限），原话级＋带时间，按 `when` 降序；池空 ⇒ **整块不出现**。
 * - **长期（命中）**＝**E3 名次结果**里**名次 ≤5** 的（M-10），按名次升序；文本**过 `garble`**（比例＝该条模糊度，§10）。名次／文本／模糊度
 *   由调用方给出（E3 算名次、E1 算模糊度）：本件**不重算分数、不设门槛、不做条数上限**。
 * - **信条**＝**九条全给**（M-13），顺序沿用入参（「前九名」排序归 M-03／E1）；冲突只给 `active` ＋「（另有相反的一面，暂定）」，`standby` 整条不出；
 *   **信条不烂**（§10）⇒ **不过 `garble`**。
 * - **上限**：全文（码点）≤ `INJECTION_MAX_CHARS`，超了按 **信条 → 长期 → 短期** 裁（M-13）；去重走共用 `used` 集（同一条不在两段出现，短期不补位）。
 * - **零命中**：命中段写 `ZERO_HIT_LINE`（§4 旧句「零命中 ⇒ 不注入」保留与否见 §11-4，此处**行为未改**）。**纯函数**：不写盘／不调模型／不碰 `app/runtime/*`。
 * 数值出处：`1200`＝M-13「全文 ≤1200 字」；`5`＝M-10「按名次取名次 ≤5」；`9`＝`app/data/evolution-params.json` 的 `creed.cap`（§6「上限 9」，只读 JSON、不写死）。
 *
 * ## W2 读侧总装（本件第二层：`assembleMemoryMaterial`）
 * 每轮**说话前一次**：`searchRelated(用户这句话, 库内长期记忆)` → 名次结果（≤5）→ `buildMemoryMaterial` → **一份** `MemoryMaterial`，
 * 由评价（`core/appraisal.ts`）与说话（`core/reply.ts`）**同一个对象**消费 ⇒ **不跑两次检索**。
 * - **短期块**＝`slips`（＝`memory.json` 的 `atoms[]`，未压缩小抄；压缩后由 W1 删）。
 * - **世界背景记忆**（`kind:'world-background'`）走**原触发词路径**（`library.backgroundTriggerHit`，机械判定、不调模型）；
 *   命中才进，**并入 `【命中】同段`**（不另起一段）；`decayRate: 0`（裁定「永不模糊」）⇒ **不过 `garble`**。
 * - **库空／库不可用**：`emptyNote` **如实标注**（不编内容、不拿占位顶数）；条目缺检索依据（`weight`／`at`／`lastAt`）
 *   一律列入 `unscored` 并点名原因，**不补默认值、不按 0 顶**。
 * - 检索只认**可评条目**（`weight` 有限 ∧ 有 `at`/`lastAt` ∧ `text` 非空 ∧ 非信条 ∧ 未归档）；模糊度按 M-05 式、
 *   参数**只读** `app/data/evolution-params.json`；`S` **只由 `evolution.ts:sOf` 算**（X1 单：同一式子库内只剩那一处实现，
 *   本件不再复算——`sOf` 的入参是 `ForgettingTerms` 四格，不要求 `RecallEntry` 的 12 格全形）。
 */
import { readFileSync } from 'node:fs';
import { garble } from './garble.js';
import { loadEvolutionParams, sOf } from './evolution.js';
import { backgroundTriggerHit } from './library.js';
import { searchRelated, RECALL_TOP_K } from './recall.js';
import { extractTokens, loadSynonymTable } from './token-index.js';
import { weightOf } from './weight.js';
import { SEED_ID_PREFIX } from '../init/memory-seed.js';
import { worldBackgroundOf } from '../init/world-memory.js';
import type { EvolutionParams } from './evolution.js';
import type { RecallEntry, RecallHit } from './recall.js';
import type { SynonymTable } from './token-index.js';

/** §9.13／M-13「全文 ≤1200 字」。 */ export const INJECTION_MAX_CHARS = 1200;
/** §9.10／M-10「按名次取名次 ≤5」。 */ export const RANK_LIMIT = 5;
/** 零命中固定句（不编内容）／冲突信条附注行（§7「另有相反的一面（暂定）」）。 */ export const ZERO_HIT_LINE = '（没有想起相关的事）', CONFLICT_NOTE = '（另有相反的一面，暂定）';
/** 三个段头（渲染形态，团队构造）。 */ export const SEGMENT_TITLES = { recent: '【最近】', hits: '【命中】', creeds: '【信条】' } as const;
/** 信条上限的唯一事实源（§6「上限 9」）。 */ export const CREED_CAP_FILE = 'app/data/evolution-params.json';
/** E3 的一条名次结果：`rank` 从 1 起（并列同名次、跳跃式）；`fuzz`＝该条当前模糊度（0–1）。 */ export interface RankedMemory { readonly id: string; readonly rank: number; readonly text: string; readonly fuzz: number; }
/** 一条信条（顺序＝入参顺序；本轮不重排）。 */ export interface CreedText { readonly id: string; readonly text: string; }
/** 矛盾状态里本件只读三格。 */ export interface CreedConflictRef { readonly resolved: boolean; readonly active: { readonly id: string }; readonly standby: { readonly id: string } }
/** 一条未压缩小抄（结构对齐 `compress.ts` 的 `Slip`，本件只读三格）。 */ export interface RecentSlip { readonly id: string | null; readonly when: number | null; readonly what: string | null; }
/** 一条背景记忆（原触发词路径命中者）：`fuzz` **恒 0**（裁定 `decayRate: 0` ＝永不模糊）⇒ 渲染不过 `garble`。 */
export interface BackgroundItem { readonly id: string; readonly text: string; }
/** 一次注入的输入；`slips`＝**还没压缩成回忆的小抄池**；`background`＝触发词命中的世界背景记忆（并入【命中】同段）。 */
export interface BuildMemoryMaterialInput {
  readonly ranked?: readonly RankedMemory[]; readonly creeds?: readonly CreedText[]; readonly conflicts?: readonly CreedConflictRef[];
  readonly slips?: readonly RecentSlip[]; readonly now: number; readonly maxChars?: number; readonly creedCapFile?: string;
  /** 世界背景记忆（并入【命中】同段，**不另起一段**）；缺／空 ⇒ 段内无背景行。 */
  readonly background?: readonly BackgroundItem[];
  /** 库空／库不可用时的**如实标注**（顶替 `ZERO_HIT_LINE` 作命中段正文；有命中项时不出现）。 */
  readonly emptyNote?: string;
  /**
   * **〔H90·rw〕潜意识层的涌现材料**（`core/subconscious/emergent-material.ts` 的 `text`；对话侧材料）。
   * - **不并入 `hits`**：它不是检索命中、没有 id／名次（不占 `RANK_LIMIT`）、不过 `garble`；
   * - **不计入 `chars`／不参与 `maxChars` 截断**（`§9.13` 的 1200 字口径一字未改）⇒ 拿掉它，材料正文逐字相同；
   * - 缺 ⇒ `MemoryMaterial.emergent === null`（＝本轮没有这段材料，**不是**「本轮无涌现」）。
   */
  readonly emergent?: string;
  /**
   * **〔H94·cw2〕认知层当「解释模板」的那段材料**（`core/cognition/material.ts:buildCognitionMaterial` 的 `text`）：
   * 当前引用的**条目原文**（已经读穿记忆取字，认知侧不留副本）。
   * - **不并入 `hits`**：不是检索命中、没有 id／名次（不占 `RANK_LIMIT`）、不过 `garble`；
   * - **不计入 `chars`／不参与 `maxChars` 截断**（1200 字口径一字未改）⇒ 拿掉它，材料正文逐字相同；
   * - 给了就必须是**非空串**（空串＝静默，与「不给就不出现」相反 ⇒ 拒收）；
   *   缺 ⇒ `MemoryMaterial.cognition === null`（＝本轮没有这段材料，**不写「（无认知）」占位**）。
   */
  readonly cognition?: string;
}
/** 三段材料（段文本分开给；`text`＝三段拼接体）。`recentIds` 是小抄 id，`hitIds`／`ranks` 按名次对齐。 */ export interface MemoryMaterial {
  readonly recent: string; readonly hits: string; readonly creeds: string; readonly text: string;
  readonly recentIds: readonly string[]; readonly hitIds: readonly string[]; readonly ranks: readonly number[]; readonly creedIds: readonly string[];
  readonly suppressedIds: readonly string[]; readonly droppedIds: readonly string[]; readonly zeroHit: boolean; readonly chars: number;
  readonly maxChars: number; readonly now: number;
  /** 背景记忆 id（已并入【命中】同段；无则空）。 */
  readonly backgroundIds: readonly string[];
  /** 库空／库不可用的如实标注（null＝没用上；此时命中段走 `ZERO_HIT_LINE`）。 */
  readonly emptyNote: string | null;
  /**
   * **〔H90·rw〕涌现材料**（原样搬运，见 `BuildMemoryMaterialInput.emergent`）：`null`＝本轮没有这段材料。
   * 不进 `text`／`chars`／`droppedIds`／`zeroHit`（口径逐条见入参注释）。
   */
  readonly emergent: string | null;
  /**
   * **〔H94·cw2〕认知材料**（原样搬运，见 `BuildMemoryMaterialInput.cognition`）：`null`＝本轮没有这段材料。
   * 不进 `text`／`chars`／`droppedIds`／`zeroHit`（口径逐条见入参注释）。
   */
  readonly cognition: string | null;
}
interface Item { readonly id: string; readonly lines: readonly string[]; }

const charsOf = (text: string): number => [...text].length;
/** 小抄时刻的渲染形态（**团队构造**：§7 只写「带时间」，格式未载；单位按 §2.1 为 unix 秒）。 */
const stampOf = (when: number): string => new Date(when * 1000).toISOString().slice(0, 16).replace('T', ' ');
/** 信条上限：只读 JSON 的 `creed.cap.value`；缺失／非正整数即点名抛错（不补默认）。 */
const creedCap = (file: string): number => {
  const node = (JSON.parse(readFileSync(file, 'utf8')) as { creed?: { cap?: { value?: unknown } } }).creed?.cap?.value;
  if (typeof node !== 'number' || !Number.isInteger(node) || node <= 0) throw new Error(`信条上限缺依据：${file} 的 creed.cap.value 必须是正整数，实得 ${String(node)}`);
  return node;
};
/** 一条可注入的小抄（`id/when/what` 缺一即点名抛错，不静默跳过、不代拟）。 */
const needSlip = (slip: RecentSlip, at: number): { readonly id: string; readonly when: number; readonly what: string } => {
  const { id, when, what } = slip;
  if (id === null || id === '') throw new Error(`最近段第 ${String(at + 1)} 条小抄缺 id（不代拟）`);
  if (when === null || !Number.isInteger(when)) throw new Error(`小抄「${id}」缺 when（带时间无依据，不造时刻）`);
  if (what === null || what === '') throw new Error(`小抄「${id}」缺 what（原话级内容无依据，不代拟）`);
  return { id, when, what };
};
const render = (title: string, items: readonly Item[], body: string): string => {
  const lines = items.flatMap((item) => item.lines); const text = lines.length > 0 ? lines.join('\n') : body;
  return text === '' ? '' : `${title}\n${text}`;
};

/**
 * 构建三段注入材料（纯函数）。
 * 拒收（**必须能真报错**）：`maxChars` 非正整数、`now` 非有限非负数、名次非「从 1 起的整数」、模糊度不在 [0,1]、
 * 条目缺 id／缺文本、三段裁空仍超上限 ⇒ 一律点名抛错。
 */
export function buildMemoryMaterial(input: BuildMemoryMaterialInput): MemoryMaterial {
  const maxChars = input.maxChars ?? INJECTION_MAX_CHARS;
  if (!Number.isInteger(maxChars) || maxChars <= 0) throw new Error(`注入上限必须是正整数（§9.13「全文 ≤1200 字」；0／负数／小数一律拒收），收到 ${String(maxChars)}`);
  if (!Number.isFinite(input.now) || input.now < 0) throw new Error(`now 必须是非负有限数，收到 ${String(input.now)}`);
  // 〔H90·rw〕涌现材料：给了就必须是**非空串**——空串＝「静默」，与判据②（空也要显式标记）相反 ⇒ 拒收。
  // 它不进 `text`／`chars`／裁剪（口径见 `BuildMemoryMaterialInput.emergent`）。
  if (input.emergent !== undefined && (typeof input.emergent !== 'string' || input.emergent.trim() === '')) {
    throw new Error(`涌现材料给了就必须是非空串（空则显式写「（本轮无涌现）」，不静默），收到 ${JSON.stringify(input.emergent)}`);
  }
  // 〔H94·cw2〕认知材料：给了就必须是**非空串**（空串＝静默 ≠「不给就不出现」）⇒ 拒收；
  // 它同样不进 `text`／`chars`／裁剪（口径见 `BuildMemoryMaterialInput.cognition`）。
  if (input.cognition !== undefined && (typeof input.cognition !== 'string' || input.cognition.trim() === '')) {
    throw new Error(`认知材料给了就必须是非空串（不给＝本轮没有这段材料，不写「（无认知）」占位），收到 ${JSON.stringify(input.cognition)}`);
  }
  const cap = creedCap(input.creedCapFile ?? CREED_CAP_FILE);

  // ③ 信条：冲突中只出 active 那条（附注一行），standby 整条不出；九条全给、**不烂**
  const suppressed = new Set<string>(); const noted = new Set<string>(); const suppressedIds: string[] = [];
  for (const conflict of input.conflicts ?? []) {
    if (conflict.resolved) continue;
    suppressed.add(conflict.standby.id); suppressedIds.push(conflict.standby.id); noted.add(conflict.active.id);
  }
  const creedItems: Item[] = (input.creeds ?? []).filter((creed) => !suppressed.has(creed.id)).slice(0, cap)
    .map((creed) => ({ id: creed.id, lines: noted.has(creed.id) ? [`- ${creed.text}`, CONFLICT_NOTE] : [`- ${creed.text}`] }));
  const used = new Set<string>(creedItems.map((item) => item.id));

  // ② 长期：E3 名次结果里名次 ≤5 的（并列即同名次，不另设门槛／上限）；文本过 garble（比例＝模糊度）
  const kept: RankedMemory[] = [];
  for (const hit of input.ranked ?? []) {
    if (hit.id === '') throw new Error('长期段有条目缺 id（不代拟）');
    if (!Number.isInteger(hit.rank) || hit.rank < 1) throw new Error(`长期段「${hit.id}」的名次必须是从 1 起的整数，收到 ${String(hit.rank)}`);
    if (!Number.isFinite(hit.fuzz) || hit.fuzz < 0 || hit.fuzz > 1) throw new Error(`长期段「${hit.id}」的模糊度必须在 [0,1]（§10 比例＝模糊度），收到 ${String(hit.fuzz)}`);
    if (hit.text === '') throw new Error(`长期段「${hit.id}」缺文本（不代拟）`);
    if (hit.rank > RANK_LIMIT || used.has(hit.id)) continue;
    kept.push(hit);
  }
  kept.sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1));
  const hitItems: (Item & { readonly rank: number })[] = kept.map((hit) => { used.add(hit.id); return { id: hit.id, rank: hit.rank, lines: [`- ${garble(hit.text, hit.fuzz)}`] }; });

  // ① 最近：**所有**还没压缩的小抄（原话级＋带时间，**不限条数**），按 when 降序；与已用段重叠 ⇒ 只留已用段、不补位
  const recentItems: Item[] = (input.slips ?? []).map((slip, index) => needSlip(slip, index))
    .sort((a, b) => b.when - a.when || (a.id < b.id ? -1 : 1)).filter((slip) => !used.has(slip.id))
    .map((slip) => { used.add(slip.id); return { id: slip.id, lines: [`- ${stampOf(slip.when)} ${slip.what}`] }; });

  // ②b 世界背景记忆：触发词命中者**并入【命中】同段**（不另起一段）；`decayRate:0`「永不模糊」⇒ **不过 `garble`**、不占名次
  const backgroundItems: Item[] = [];
  for (const item of input.background ?? []) {
    if (item.text === '') throw new Error(`背景记忆「${item.id}」缺文本（不代拟）`);
    if (used.has(item.id)) continue;
    used.add(item.id); backgroundItems.push({ id: item.id, lines: [`- ${item.text}`] });
  }

  const zeroHit = (input.ranked ?? []).length === 0;
  const assemble = (): { recent: string; hits: string; creeds: string; text: string; chars: number } => {
    const recent = render(SEGMENT_TITLES.recent, recentItems, '');
    // 命中段：名次结果在前、背景记忆在后（同一段）；都空时用「库空如实标注」，否则回落到零命中句
    const hits = render(SEGMENT_TITLES.hits, [...hitItems, ...backgroundItems], input.emptyNote ?? (zeroHit ? ZERO_HIT_LINE : ''));
    const creeds = render(SEGMENT_TITLES.creeds, creedItems, '');
    const text = [recent, hits, creeds].filter((part) => part !== '').join('\n');
    return { recent, hits, creeds, text, chars: charsOf(text) };
  };

  // 上限：按「信条 → 长期 → 短期」裁（低优先端先丢；零命中固定句不是内容，不参与裁）
  // 长期段内先丢**背景记忆**（资产 L407「记忆注入是背景参考，不主导对话」）＝**团队构造**，规格未载段内顺序
  const droppedIds: string[] = [];
  let built = assemble();
  while (built.chars > maxChars) {
    const bucket: Item[] = creedItems.length > 0 ? creedItems : backgroundItems.length > 0 ? backgroundItems : hitItems.length > 0 ? hitItems : recentItems;
    const cut = bucket.pop();
    if (cut === undefined) throw new Error(`注入上限 ${String(maxChars)} 字连段头都放不下（三段已裁空仍需 ${String(built.chars)} 字），不静默丢材料`);
    droppedIds.push(cut.id); built = assemble();
  }
  return {
    ...built, recentIds: recentItems.map((item) => item.id), hitIds: hitItems.map((item) => item.id), ranks: hitItems.map((item) => item.rank),
    creedIds: creedItems.map((item) => item.id), suppressedIds, droppedIds, zeroHit, maxChars, now: input.now,
    backgroundIds: backgroundItems.map((item) => item.id), emptyNote: input.emptyNote ?? null,
    emergent: input.emergent ?? null,
    cognition: input.cognition ?? null,
  };
}

// ───────────────────────── W2 读侧总装：检索 → 材料（一份） ─────────────────────────

/** 记忆库里一条**长期记忆**（结构对齐 `memory.json` 的 `entries[]`；本件只读列出的格，缺即如实列名）。
 *  `useCount` 是 `memory-library/v1` 的既有格（`core/init/memory-seed.ts` 的种子恒写 `0`）：
 *  H54 起用作 `recallCount`（「想起过几次」）的来路之一——见 `seedCellsOf`。 */
export interface LibraryEntryView {
  readonly id: string; readonly text: string;
  readonly weight?: number; readonly at?: number; readonly lastAt?: number; readonly arousal?: number;
  readonly activation?: number; readonly recallCount?: number; readonly useCount?: number; readonly feeling?: readonly string[];
  readonly tier?: 'long' | 'creed'; readonly archived?: boolean; readonly tokens?: readonly string[];
  readonly kind?: string;
}
/** 一次读侧装配的输入（**纯函数**：不写盘／不调模型／不碰 `app/runtime/*`）。 */
export interface MaterialAssemblyInput {
  /** 用户这一轮说的话（检索的唯一依据）。 */
  readonly sentence: string;
  /** 当前 unix 秒（M-05 模糊度／时间路的「现在」）。 */
  readonly now: number;
  /** 记忆库长期记忆（`memory.json` 的 `entries[]`）——含那条 `kind:'world-background'`。 */
  readonly entries: readonly LibraryEntryView[];
  /** 未压缩小抄（`memory.json` 的 `atoms[]`）＝短期块。 */
  readonly slips?: readonly RecentSlip[];
  /** 信条（顺序沿用上游；信条段全给，M-13）。 */
  readonly creeds?: readonly CreedText[];
  readonly conflicts?: readonly CreedConflictRef[];
  /** 背景记忆触发词表（原路径＝`app/data/background-triggers.json` 的 `triggers`）；缺 ⇒ 背景不进，如实列原因。 */
  readonly backgroundTriggers?: readonly string[];
  /** 查询心情（六路里的「心情一致」；缺 ⇒ 该路缺席，不顶 0）。 */
  readonly mood?: readonly string[];
  readonly maxChars?: number; readonly creedCapFile?: string;
  /** M-05 参数（缺 ⇒ 只读 `app/data/evolution-params.json`）。 */
  readonly params?: EvolutionParams;
  /** 词根表（缺 ⇒ 只读 `app/data/synonyms.json`）。 */
  readonly synonymTable?: SynonymTable;
  /**
   * **她此刻的唤醒度**（`s3` 的 `emo_arousal`，0–1）——**只**给初始种子条目
   * （`id` 以 `core/init/memory-seed.ts:SEED_ID_PREFIX` 起头者）用，才用得上：`初始化清单.md` §5.2 裁定
   * 「初始记忆**不带**情绪指纹；**第一次被想起时才算**，且用**她此刻**的情绪」。
   * 给了 ⇒ 种子条目缺的三格按那一刻现算（见 `seedCellsOf`）；
   * **缺 ⇒ 与改前逐字相同**（种子仍判「缺 weight」、仍点名、整库仍不可用）。
   * ⚠️ **对非种子条目一律无效**：普通条目缺 `weight` 仍然拒收（守卫一行未放宽）。
   */
  readonly currentArousal?: number;
  /**
   * **〔H90·rw〕潜意识层的涌现材料**（`core/subconscious/emergent-material.ts` 的 `text`）：
   * 原样交给 `buildMemoryMaterial`（不入检索池、不占名次、不做模糊度、不计入 1200 字口径）。
   * 缺 ⇒ 材料 `emergent === null`（本轮没有这段材料）。
   */
  readonly emergent?: string;
  /**
   * **〔H94·cw2〕认知层当「解释模板」的那段材料**（`core/cognition/material.ts` 的 `text`）：
   * 原样交给 `buildMemoryMaterial`（不入检索池、不占名次、不做模糊度、不计入 1200 字口径）。
   * 缺 ⇒ 材料 `cognition === null`（本轮没有这段材料，**不写占位**）。
   */
  readonly cognition?: string;
}
/** 背景记忆的去向（命中才进材料；两个方向都留名）。 */
export interface BackgroundDisposition { readonly id: string; readonly text: string; readonly included: boolean; readonly reason: string | null }
/** 读侧装配结果：`material` 交给评价与说话**同一个对象**；`hits` 是名次结果（W1 的 `onRecall` 用）。 */
export interface MaterialAssembly {
  readonly material: MemoryMaterial;
  readonly hits: readonly RecallHit[];
  readonly libraryCount: number;
  readonly poolSize: number;
  /** 没进检索池的条目（逐条点名原因；**不补默认值、不按 0 顶**）。 */
  readonly unscored: readonly { readonly id: string; readonly reason: string }[];
  readonly background: BackgroundDisposition | null;
}

/** 判一个数格：`undefined`/非有限数 ⇒ `undefined`（缺席不是 0）。 */
const finiteOf = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
/**
 * M-05 模糊度（0–1）＝`1 − exp(−Δt / S)`；`S`（秒）**一律由 `evolution.ts:sOf` 给**——本件不另写式子、不另存系数
 * （X1 单：同一式子在库内只有 `sOf` 一处实现；它吃 `ForgettingTerms` 的 `id`／`weight`／`arousal`／`recallCount`，
 * 不要求 12 格全形，故本件不必复算）。`Δt` 自 `lastAt/at`；缺值语义沿用 `sOf`（缺即抛，不补 0）。
 */
function fuzzAt(entry: { readonly id: string; readonly weight: number; readonly arousal: number; readonly recallCount: number; readonly last: number }, now: number, params: EvolutionParams): number {
  // 缺即抛：S 式的四个入参缺一就算不出来 —— 不拿 0 顶（0 会让 S 变短、模糊度虚高、她的记忆被多糊掉）
  for (const field of ['weight', 'arousal', 'recallCount', 'last'] as const) {
    if (!Number.isFinite(entry[field])) throw new Error(`模糊度算不出：缺 ${field}（M-05 的 S 式要用它；缺即抛，不补 0）`);
  }
  // S 与「S 非正即抛」都在 sOf 里（含抛错文案），本件只取用它的产出。
  const s = sOf({ id: entry.id, weight: entry.weight, arousal: entry.arousal, recallCount: entry.recallCount }, params);
  const dt = now - entry.last;
  if (dt < 0) throw new Error(`now 早于该条的 at/lastAt（Δt＝${String(dt)}）：不判模糊度`);
  return 1 - Math.exp(-dt / s);
}

/**
 * **初始种子条目的「第一次被想起」三格现算**（`初始化清单.md` §5.2 的落地；**只读侧现算、不回写库**）。
 *
 * 所有者裁决（§5.2，逐字）：「初始记忆带的＝**一个统一的初始激活值**；不带的＝**情绪指纹**；
 * 情绪指纹何时产生＝**她第一次真正想起它的那一刻**；用谁的情绪＝**她此刻**的情绪，不是『当时』的」。
 * 改前这条路**一行都没实现**：种子条目一进库就恒缺 `weight`／`arousal`／`at` ⇒ `inject.ts` 把整库判成
 * 「都缺检索依据」⇒ 材料里恒写「本轮没有长期记忆可用」（`_tmp/h53/prompt/call-03.txt:74`）。
 *
 * 四格各自的**来路**（不新造数值，全部取既有出口）：
 * | 格 | 来路 |
 * |---|---|
 * | `arousal` | 入参 `currentArousal`＝本轮 `s3` 的 `emo_arousal`（＝`core/pipeline.ts` 现算的那一行，就是「她此刻的情绪」） |
 * | `weight` | `memory/weight.ts:weightOf(arousal, false)`（§3 既有式；`shock=false`：初始记忆不带情绪指纹里的惊吓标记，理由见下） |
 * | `recallCount` | 库内既有格 `useCount`（`memory-seed.ts` 写 0 ⇒ 正好是「还没想起过」） |
 * | `at`／`lastAt` | 本轮 `now`：§5.2「第一次被想起时**才算**」⇒ 这条记忆的计时起点就是这一刻；`Δt=0` ⇒ 模糊度 0（刚想起，最清晰） |
 *
 * ⚠️ 两条**团队构造**（规格未逐字载，已登记待裁，不进任何数）：
 * 1. `shock=false` —— §5.2 只说「用她此刻的情绪」，`shock` 是**事件**的惊吓标记，种子事件都没标，故取假；
 * 2. `at/lastAt=now` —— 「第一次想起」这一刻即计时起点；§5.2 未直接写时刻，只写「才算」。
 *
 * **只对 `id` 以 `SEED_ID_PREFIX` 起头的条目生效**；其余条目缺格照旧拒收（守卫不放宽）。
 * 任一格没有来路 ⇒ 返回 `null`（调用方沿用改前行为：判「缺 weight」并点名，**不拿默认值顶**）。
 */
function seedCellsOf(entry: LibraryEntryView, now: number, currentArousal: number | undefined): { readonly weight: number; readonly arousal: number; readonly recallCount: number; readonly last: number } | null {
  if (!entry.id.startsWith(SEED_ID_PREFIX)) return null; // 非种子：一格都不给（守卫不放宽）
  const arousal = finiteOf(entry.arousal) ?? finiteOf(currentArousal);
  // 库内已带 weight／recallCount 的种子，以库内值为准（现算只补「缺的那格」）
  const weight = finiteOf(entry.weight) ?? (arousal === undefined ? undefined : weightOf(arousal, false));
  const recallCount = finiteOf(entry.recallCount) ?? finiteOf(entry.useCount);
  const last = finiteOf(entry.lastAt) ?? finiteOf(entry.at) ?? now;
  if (arousal === undefined || weight === undefined || recallCount === undefined) return null;
  return { weight, arousal, recallCount, last };
}

/**
 * **读侧总装**：`searchRelated` → 名次结果（≤5）→ 三段材料（**一份**）。
 * 拒收（真抛）：句子为空（检索无输入，不拿空串检索）、`now` 非有限非负数、触发词表给了但为空（原路径行为：空表无从判定）。
 * 库空／库内条目都缺检索依据 ⇒ `emptyNote` 如实标注，**不编内容**。
 */
export function assembleMemoryMaterial(input: MaterialAssemblyInput): MaterialAssembly {
  if (typeof input.sentence !== 'string' || input.sentence.trim() === '') throw new Error('材料装配缺用户这句话：检索没有输入（不拿空串检索）');
  if (!Number.isFinite(input.now) || input.now < 0) throw new Error(`now 必须是非负有限数，收到 ${String(input.now)}`);
  const now = input.now;
  const params = input.params ?? loadEvolutionParams();
  const table = input.synonymTable ?? loadSynonymTable();

  // ① 可评性筛查：检索要 `weight`、模糊度（garble 比例）要 `at|lastAt`、材料要 `text` —— 缺一即如实列名
  const unscored: { readonly id: string; readonly reason: string }[] = [];
  const pool: (RecallEntry & { readonly text: string })[] = [];
  for (const entry of input.entries) {
    if (entry.kind === 'world-background') continue; // 背景记忆走原触发词路径，不进六路检索池
    if (typeof entry.id !== 'string' || entry.id === '') throw new Error('记忆库有条目缺 id（不代拟）');
    if (typeof entry.text !== 'string' || entry.text === '') { unscored.push({ id: entry.id, reason: '缺 text（材料无内容可给，不代拟）' }); continue; }
    if (entry.tier === 'creed') { unscored.push({ id: entry.id, reason: 'tier=creed（M-03 信条走信条段，不进检索池）' }); continue; }
    if (entry.archived === true) { unscored.push({ id: entry.id, reason: 'archived=true（M-05 已归档条目不进检索池）' }); continue; }
    // §5.2：初始种子条目「第一次被想起时才算」——缺的那几格在这里现算（只对 `mem-seed-` 起头者）
    const seed = seedCellsOf(entry, now, input.currentArousal);
    const weight = finiteOf(entry.weight) ?? seed?.weight;
    if (weight === undefined) { unscored.push({ id: entry.id, reason: '缺 weight（§2.2 回忆第 9 格；六路里的「权重」要用它，不补默认值）' }); continue; }
    const last = finiteOf(entry.lastAt) ?? finiteOf(entry.at) ?? seed?.last;
    if (last === undefined) { unscored.push({ id: entry.id, reason: '缺 at／lastAt（M-05 模糊度计时起点；不造时刻）' }); continue; }
    const onsetArousal = finiteOf(entry.arousal) ?? seed?.arousal;
    const onsetRecall = finiteOf(entry.recallCount) ?? seed?.recallCount;
    const tokens = Array.isArray(entry.tokens) && entry.tokens.every((token) => typeof token === 'string')
      ? entry.tokens as readonly string[]
      : extractTokens(entry.text, table);
    pool.push({
      id: entry.id, weight: weight, tokens: tokens, at: last, lastAt: last,
      ...(onsetArousal === undefined ? {} : { arousal: onsetArousal }),
      ...(finiteOf(entry.activation) === undefined ? {} : { activation: entry.activation as number }),
      ...(onsetRecall === undefined ? {} : { recallCount: onsetRecall }),
      ...(Array.isArray(entry.feeling) ? { feeling: entry.feeling } : {}),
      text: entry.text,
    });
  }
  const byId = new Map(pool.map((entry) => [entry.id, entry]));

  // ② 检索一次（名次 ≤5；不设门槛、不设条数上限 —— M-10）
  const hits = searchRelated(input.sentence, pool, RECALL_TOP_K, { now, ...(input.mood === undefined ? {} : { mood: input.mood }), table });
  const ranked: RankedMemory[] = [];
  for (const hit of hits) {
    const entry = byId.get(hit.id);
    if (entry === undefined) throw new Error(`检索命中的 ${hit.id} 不在候选池里（不静默跳过）`);
    // 模糊度要 weight／arousal／想起次数三格齐全：缺哪格就**点名**（与上面缺 weight／缺 at 同一口径），不拿 0 顶
    const arousal = finiteOf(entry.arousal), recallCount = finiteOf(entry.recallCount);
    if (arousal === undefined) { unscored.push({ id: hit.id, reason: '缺 arousal（M-05 的 S 式 arousalCoeff×arousal 项算不出来；不补 0）' }); continue; }
    if (recallCount === undefined) { unscored.push({ id: hit.id, reason: '缺 recallCount（M-05 的 S 式 recallCountCoeff×想起次数 项算不出来；不补 0）' }); continue; }
    ranked.push({ id: hit.id, rank: hit.rank, text: entry.text, fuzz: fuzzAt({ id: hit.id, weight: entry.weight, arousal, recallCount, last: entry.at as number }, now, params) });
  }

  // ③ 世界背景记忆：**原触发词路径**（机械判定，不调模型）；命中才进，并入【命中】同段
  let background: BackgroundDisposition | null = null;
  const backgroundMemory = worldBackgroundOf(input.entries);
  if (backgroundMemory !== undefined) {
    const id = `world-background:${backgroundMemory.seed}`;
    const triggers = input.backgroundTriggers;
    if (triggers === undefined) background = { id, text: backgroundMemory.text, included: false, reason: '触发词表未提供（不猜触发、不进注入）' };
    else {
      const hit = backgroundTriggerHit(input.sentence, triggers); // 空表／空句 ⇒ 原路径真抛（不把「无从判定」当「不命中」）
      background = { id, text: backgroundMemory.text, included: hit, reason: hit ? null : '用户这句话未命中触发词（原触发词路径未命中）' };
    }
  }

  // ④ 库空／库不可用 ⇒ 如实标注（不编内容、不拿占位顶数）
  const emptyNote = input.entries.length === 0
    ? '（记忆库为空：库内 0 条长期记忆，本轮没有长期记忆可用）'
    : pool.length === 0
      ? `（库内 ${String(input.entries.length)} 条长期记忆都缺检索依据：${unscored.map((row) => `${row.id}=${row.reason}`).join('；')}；本轮没有长期记忆可用）`
      : undefined;

  const material = buildMemoryMaterial({
    ranked, slips: input.slips ?? [], creeds: input.creeds ?? [], conflicts: input.conflicts ?? [],
    now, ...(input.maxChars === undefined ? {} : { maxChars: input.maxChars }),
    ...(input.creedCapFile === undefined ? {} : { creedCapFile: input.creedCapFile }),
    background: background !== null && background.included ? [{ id: background.id, text: background.text }] : [],
    ...(emptyNote === undefined ? {} : { emptyNote }), ...(input.emergent === undefined ? {} : { emergent: input.emergent }),
    ...(input.cognition === undefined ? {} : { cognition: input.cognition }),
  });
  return { material, hits, libraryCount: input.entries.length, poolSize: pool.length, unscored, background };
}
