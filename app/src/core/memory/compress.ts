/**
 * core/memory/compress.ts —— **B4 压缩**（小抄 → 回忆）。口径：`team/spec-memory.md` §3（L42–48）＋§2.2（12 格）＋§5（weight）。
 * 触发〔2026-10-23 改判，见下「F1 订正」〕：空闲 ≥5 分钟 或 话题断开（>10 分钟无话）；**不设条数门槛**（1 条也压）。
 * 输入：一簇小抄 **≤6 条／每条 ≤120 字／整份 ≤800 字**（§3 原数）。超限者**留池**（不截字、不改写），记 gap。输出：模型只回**一行 JSON 数组**，每项 `event／feeling／quote／atomIds`；条数 1..簇内条数（m＝话题数由模型给出；代码只挡可判界：≥1 且每条至少 1 条小抄）。
 * 落库：`weight=0.30+0.50·arousal+0.40·shock` 钳 0–1；`tag`＝簇内最强两维；`tokens`＝并集（≤§2.3「取前 8」）；`tier='long'`（§2.2 由代码写）。
 *   §2.2 未载 `at／who／where／id` 的簇内取法 ⇒ **团队构造**：`at`＝簇内最早 `when`；`who／where`＝簇内 arousal 最高那条（并列取先出现）；`id=recall-<at>-<组序号>`。任一缺依据 ⇒ **报 gap，不补值**。
 * 失败（模型不可达／输出不合法／尺子不过）：**小抄不丢** —— `consumedAtomIds=[]`、全部进 `keptAtomIds`、`gaps` 带原文。**本件不写盘、不真删**：`consumedAtomIds` 只是删除计划（原件仍在 `app/runtime/turns/*.json`），落盘与删小抄由接线方执行。
 *
 * ## F1 订正（2026-10-23，两处；改的是实现，不改 §3 的数）
 * 1. **触发分类按沉默时长判**（原实现要第三参 `nextTurnComing=true` 才出 `topic-break`，而唯一调用方
 *    `adapters/snapshot-entry.ts:505` 恒传 `false` ⇒ 产品路 `topic-break` 永不可达，>10 分钟的断话一律被记成 `idle`）：
 *    现按 §3 原文判 —— **沉默 > `TOPIC_GAP_SECONDS` ⇒ `topic-break`**；否则 **≥ `IDLE_LIMIT_SECONDS` ⇒ `idle`**；都不满 ⇒ 不触发。
 *    第三参保留为形参（调用方仍按三参调），**不再参与判定**（「新一轮已在门外」这一步由沉默时长本身体现：断话 >10 分钟后到来的这一轮，就是被断开的那一次）。
 * 2. **「未覆盖的小抄」不再判整次失败**（原 `parseGroups` 要求簇内每条小抄都被某条回忆覆盖，真模型两次都只覆盖新话题的 2–3 条 ⇒ `ok:false`、
 *    `entries` 一条也产不出）：§3 只写「输出 1..m 条回忆」，未载「必须全覆盖」；未覆盖者按 §3「失败：小抄不丢，下轮再压」**留池**并记 gap，
 *    已被覆盖的照常产 `entries`（⇒ `consumedAtomIds` 只含被覆盖者，`keptAtomIds` 含未覆盖者）。**一条也没覆盖 ⇒ 仍判失败**（不静默成功）。
 *
 * ## F3 订正（2026-10-23 任务 `f3`；只改喂料措辞，不改 §3 的数）
 * 压缩提示里的 `feeling` 一律**翻成中文维名**再进模型（`emo_joy`→`喜悦`），且**不放 id↔中文对照表**；
 * 翻译表读 `app/data/emotion-dimensions.json`（生成物，见 `core/prompt/render.ts` 的 `feelingToChinese`）。
 * 表里没有的维 ⇒ 抛错并点名；该错由 `compressCluster` 兜成「小抄不丢」的失败支（不把裸 id 喂模型）。
 *
 * ## C1 取证与修复（2026-10-25，任务 `c1`；不动任何数）
 * 「判了该压，却没人压」的调用链与断点（逐环，供下游 C2／C3 与核验方对齐；行号＝本批改后实测，`compressDue` 在 **:89**）：
 * 1. **判定点**＝本件 `compressDue`（本文件 **:89**）：沉默 `>TOPIC_GAP_SECONDS` ⇒ `topic-break`、`≥IDLE_LIMIT_SECONDS` ⇒ `idle`；
 *    判据层本身成立（`due=true` 稳定可复现）。
 * 2. **判定使用点／触发点**＝写侧总装轮末（`adapters/snapshot-entry.ts` 的 `applyWriteSide`：`const due = compressDue(...)` 在 **:579**、
 *    `if (due.due)` 在 **:581**）：造模型口的前提是**宿主给的绝对截止时刻**（`WriteSideDeps.deadline`）。缺它 ⇒
 *    `localCompressModel`（**:535-538**）返回 `model:null`，**`compressCluster` 一次都不会被调用**：不调模型、不落 `prompts` 记录、
 *    不抛错 —— 这就是「静默跳过」的原形。该供给行在 `snapshot-entry.ts:458`
 *    （`deadline: deps.writeSide?.deadline ?? input.deadline.epochSeconds`）：属**上一批**落盘、在任务 `c1` 的写域**之外**
 *    （写域＝本文件／`core/scheduler.ts`／`core/main.ts`）；本批未改、未回退。
 * 3. **执行点**＝本件 `compressCluster`（**:203**）→ `prompt/call.ts` 的 `callModel('compress', …)`（记录 `kind='compress'`）。
 * ⇒ **契约（本单确立）**：`compressDue` 判 `due=true` 之后，
 *   ① 必须**真发起**一次执行（哪怕注定失败，也要走到 `compressCluster`／模型调用这一层）；
 *   ② 发起不了（缺截止时刻／缺模型口）或发起后失败，**都要留下可核的记录**（`ok`／`skipped`＋reason／`error`＋抛错原文）；
 *   ③ 失败**不得**改写「小抄不丢」（`consumedAtomIds=[]`）——见 §3「失败：小抄不丢，下轮再压」。
 * ## C1 修复（本批写域内的行为改动，1 处）
 * **簇选择堵点在写域内，已修**：`pickCluster`（本文件 **:106**）改前只按给定次序取最旧 6 条，而真盘 `app/runtime/memory.json` 的
 * 旧形状小抄（47 条：`shock` 全为 `null`，其中 4 条 `arousal:null`）恒占簇头 ⇒ 每轮命中同一句尺子「簇内小抄缺 arousal」⇒
 * 压缩恒失败、`atoms` 永不下降、`entries` 永不产出。现由 `basisOf`（**:99**）先判依据：缺 `when`／缺 `arousal`／`shock` 非布尔者
 * **留池**并记 gap，只把有依据的那部分送进簇。缺格旧条**原样留在 `atoms[]`**（不删、不改写、不补值），缺口由 gap 如实交回，
 * 等数据迁移单处理。阈值（300／600／6／800／120）与权重系数（0.30／0.50／0.40）一字未动。
 *
 * ## C1 第 2 版（核验方必改 ②）：**压缩失败不许静默** —— 记录口径（改的是本文件，不动任何数）
 * 改前：模型调用成功（`callModel` 落 `ok:true`）之后，若输出过不了尺子（`parseGroupsDetailed`／`entryOf`）或簇为空，
 * 整次压缩其实失败，但 `prompts` 里只剩那条 `ok:true` ⇒ 失败对调用方**不可见**（核验方 NC-A 实测）。
 * 改后（**每次尝试恰一条** `kind='compress'` 记录，§3.6 九键不变）：
 * ① 成功 ⇒ `callModel` 那条原样（`ok:true`、`raw` 原文）；
 * ② 失败 ⇒ 同一条度量改写成 `ok:false`、`error`＝**抛错／尺子原文**（`error：…` 前缀）；
 * ③ 未发起（簇为空）⇒ `ok:false`、`error` 以 `skipped：` 开头写明原因；未渲染 ⇒ `budget=0`／`trimmed=[]`／`ms=0`／`raw=''`、
 *   `inputChars`＝实际拼出的提示词字符数（**未渲染就没有预算**，0 是结构零，不是阈值）；
 * ④ 未预期抛错 ⇒ **先落记录（`error：压缩抛错：<原文>`）再抛**，不吞（「小抄不丢」不变：抛错前不删任何小抄）。
 * 实现：`callModel` 的写口在本函数里换成**捕获**（`attemptLogOf(...).capture`），本函数知道最终结局时落盘。
 * 代价写明：若进程在「捕获」与「落盘」之间崩掉，这一次尝试不会有记录（`callModel` 不再自行落盘）。
 *
 * ## C2（2026-10-25，任务 `c2`）：**三态可判 + 空白失败落不了盘**
 * 记录仍是 §3.6 **九键**（不加字段、不改 k1 口径）。`kind='compress'` 的记录**只许三种形态**，由 `classifyCompressRecord` 判：
 *
 * | 形态 | `ok` | `error` | 何时落 |
 * |---|---|---|---|
 * | `ok` | `true` | `null` | 压缩真成功（`entries` 产出、`consumedAtomIds` 非空） |
 * | `skipped` | `false` | **以 `skipped：` 开头**并写明原因（例：`skipped：簇为空（无可压小抄）`） | 判了 due 但**没发起**模型调用 |
 * | `error` | `false` | **抛错／尺子原文**（`error：…`；未预期抛错为 `error：压缩抛错：<原文>`） | 发起了但失败 |
 *
 * 尺子落在两处：**写侧** `attemptLogOf().put` 落盘前先过 `classifyCompressRecord`（三态之外，尤其 `ok:false` 且 `error` 空白 ⇒ **抛**，
 * 该条不落盘也不静默混入某一态）；**读侧** `core/prompt/call.ts:assertRecordCoherent`（`readPromptRecords` 逐条校验 `ok`／`error` 成对）。
 * 数与阈值一字未动。
 *
 * **C2 已知缺口（写域外，不在本单能改的范围）**：判了 due 之后、`compressCluster` 被调用**之前**的「模型未就绪」支
 * （`adapters/snapshot-entry.ts` 的 `localCompressModel` 返回 `model:null`：缺 `DSH_LOCAL_MODEL_GGUF` 或缺 `deadline`）
 * 由接线方直接 `gaps.push(...)` 后返回 ⇒ **本文件被调用 0 次**，因此那一种 due 轮**没有任何** `kind=compress` 记录。
 * 要补 `skipped` 记录须改 `adapters/`（本单写域＝本文件＋`core/prompt/call.ts`）；归属：Lead／C1 报告 §8.4 同一处。
 */
import { loadMemorySchema, validateEvolution, validateRecall, type MemorySchema } from './schema.js';
// U2（§3.6）：压缩这一处也走统一调用层——`renderPrompt('compress')`＋`callModel`（记录落 `prompts` 片区，kind='compress'）。
import { callModel, fixedMaterials, renderPrompt } from '../prompt/index.js';
import { feelingToChinese } from '../prompt/render.js';
import type { MaterialItem, ModelTier, PromptMaterialsSource, PromptRecord, PromptRecordWriter } from '../prompt/index.js';
import type { MillisecondSource } from '../../types/model-wiring.js';
import type { Llm } from '../../ports/llm.js';
import type { Timestamp } from '../../types/time.js';
/** §3 触发（文档原数）。 */ export const IDLE_LIMIT_SECONDS = 300, TOPIC_GAP_SECONDS = 600;
/** §3 输入限额（文档原数）。 */ export const CLUSTER_MAX_ATOMS = 6, CLUSTER_MAX_CHARS = 800, SLIP_MAX_CHARS = 120;
/** §3 落库公式系数（文档原数）——**实现已迁到叶子模块 `memory/weight.ts`**，本处**只转出**（原名、原值、
 *  同一份实现）。为什么要迁：H54 起读侧总装（`memory/inject.ts`，§5.2「第一次被想起时才算」）也要用同一条
 *  式子，而从本件 import 会与 `prompt/render.ts:29`（import `memory/inject.js`）形成模块环。 */
import { WEIGHT_AROUSAL, WEIGHT_BASE, WEIGHT_SHOCK, weightOf } from './weight.js';
export { WEIGHT_AROUSAL, WEIGHT_BASE, WEIGHT_SHOCK, weightOf };
/** §2.2「tier 由代码写」／§2.3「取前 8」。 */ export const RECALL_TIER = 'long', TOKEN_CAP = 8;
/** 回忆 id 前缀：§2.2 未载格式 ⇒ **团队构造**（非空且可追溯到簇内最早 `when`），待所有者裁。 */ export const RECALL_ID_PREFIX = 'recall';
export const RECALL_GROUP_KEYS = ['event', 'feeling', 'quote', 'atomIds'] as const;
export type DueReason = 'idle' | 'topic-break' | null;
export interface Slip {
  readonly id: string | null; readonly when: number | null; readonly who: { readonly speaker: string | null; readonly kind: string | null }; readonly where: { readonly weather: string | null; readonly daypart: string | null };
  readonly what: string | null; readonly feeling: readonly string[]; readonly shock: boolean | null; readonly arousal: number | null; readonly tokens: readonly string[];
}
interface CompressGroup { readonly event: string; readonly feeling: readonly string[]; readonly quote: string; readonly atomIds: readonly string[] }
export interface CompressModel { complete(prompt: string): Promise<string> }
/**
 * **U2 统一调用层接线**（`compressCluster` 第 4 参；给了 ⇒ 走 `renderPrompt('compress')`＋`callModel`）。
 * 不给 ⇒ 保留改前原路（`buildPrompt` 拼一串交给调用方给的 `CompressModel`），行为一字未改。
 * 三个外来件（`model`／`clock`／`writer`）本文件都无来源 ⇒ 不默认、不编。
 */
export interface CompressPromptEnv {
  readonly llm: Llm; readonly model: string; readonly tier?: ModelTier; readonly replyCapChars?: number;
  readonly clock: MillisecondSource; readonly writer: PromptRecordWriter; readonly deadline: Timestamp;
  /** 材料来源口（§3.6 hard 1「只给 cache 与 kind」）：给了 ⇒ 材料由它供（`cache.materials(kind, ctx)`）；
   *  不给 ⇒ 用本件的 `compressPromptMaterials` 兜（装配侧接线前唯一可用来源）。 */
  readonly cache?: PromptMaterialsSource;
}
export interface RecallEntry extends Record<string, unknown> {
  readonly id: string; readonly at: number; readonly event: string; readonly feeling: readonly string[]; readonly quote: string; readonly weight: number; readonly tag: readonly string[]; readonly shock: boolean; readonly arousal: number; readonly tokens: readonly string[]; readonly tier: string;
}
export interface CompressResult { readonly ok: boolean; readonly entries: readonly RecallEntry[]; readonly consumedAtomIds: readonly string[]; readonly keptAtomIds: readonly string[]; readonly gaps: readonly string[]; readonly prompt: string }
const charsOf = (text: string): number => [...text].length, messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e)), idOf = (slip: Slip): string | null => slip.id;
const needText = (value: string | null, where: string): string => { if (value === null || value.length === 0) throw new Error(`${where} 缺（不代拟）`); return value; };
/** §3 权重式：`0.30+0.50·arousal+0.40·shock`，钳 0–1（上界 1.2 ⇒ 必须钳）。
 *  **实现在 `memory/weight.ts`**（叶子模块，读侧总装与本件共用一份；本处由上行 `export {} from` 转出）。 */
/** 触发判定：返回原因与静默秒数（不触发 ⇒ `reason=null`）。
 *  判序（§3 原文，F1 订正）：**沉默 > `topicGap` ⇒ `topic-break`**（严格大于；刚好 10 分钟不算断开）＞ 沉默 ≥ `idle` ⇒ `idle`。
 *  `_nextTurnComing`：仅为**调用签名兼容**保留（`adapters/snapshot-entry.ts:505` 仍传第三参），**不参与判定**。 */
export function compressDue(lastActivityAt: number, now: number, _nextTurnComing = false, limits?: { readonly idle?: number; readonly topicGap?: number }): { readonly due: boolean; readonly reason: DueReason; readonly silentFor: number } {
  const idle = limits?.idle ?? IDLE_LIMIT_SECONDS, gap = limits?.topicGap ?? TOPIC_GAP_SECONDS, silentFor = now - lastActivityAt;
  const reason: DueReason = silentFor > gap ? 'topic-break' : silentFor >= idle ? 'idle' : null; // 触发即压缩，不看条数
  return { due: reason !== null, reason, silentFor };
}
/** 一条小抄压成回忆要的**依据**：`when`（`at` 的唯一来源）、`arousal`／布尔 `shock`（`weight=0.30+0.50·arousal+0.40·shock` 的输入）。
 *  `entryOf` 对这三格缺一格就抛（不补 0、不代判）⇒ 缺格者**不进簇**：原样留池并记 gap。
 *  **C1 堵点（本批修）**：改前 `pickCluster` 只按给定次序取最旧 6 条，真盘 47 条旧形状小抄（`shock:null` 全部、其中 4 条 `arousal:null`）
 *  恒占住簇头 ⇒ 每轮撞同一句尺子（`簇内小抄缺 arousal`）⇒ `atoms` 永不下降、`entries` 永不产出、`compress` 恒失败。
 *  留池后「只压有依据的那部分」，缺格者仍留在 `atoms[]`（不删、不改写），缺口逐条记 gap（等数据迁移单处理）。**不动 §3 的数**。 */
const basisOf = (slip: Slip): string | null => {
  if (slip.when === null || !Number.isInteger(slip.when)) return '缺 when（`at` 无依据）';
  if (slip.arousal === null || !Number.isFinite(slip.arousal)) return '缺 arousal（`weight` 无依据）';
  if (slip.shock !== true && slip.shock !== false) return 'shock 非布尔（`weight` 无依据）';
  return null;
};
/** 摘一簇：按给定顺序取**有依据**者，**到限额即停**（余者留池）；缺依据／超 120 字的单条留池并记 gap（不截字、不补值）。 */
export function pickCluster(slips: readonly Slip[]): { readonly cluster: readonly Slip[]; readonly deferred: readonly Slip[]; readonly gaps: readonly string[] } {
  const cluster: Slip[] = [], deferred: Slip[] = [], gaps: string[] = []; let chars = 0;
  const lacking = new Map<string, string[]>();
  for (const slip of slips) {
    const missing = basisOf(slip);
    if (missing !== null) {
      deferred.push(slip);
      const id = String(idOf(slip)), bucket = lacking.get(missing) ?? [];
      bucket.push(id); lacking.set(missing, bucket);
      continue;
    }
    const len = charsOf(slip.what ?? '');
    if (len > SLIP_MAX_CHARS) { deferred.push(slip); gaps.push(`小抄 ${String(idOf(slip))} 的 what ${String(len)} 字 > 输入上限 ${String(SLIP_MAX_CHARS)}（不截字，留池）`); continue; }
    if (cluster.length >= CLUSTER_MAX_ATOMS || chars + len > CLUSTER_MAX_CHARS) { deferred.push(slip); continue; }
    cluster.push(slip); chars += len;
  }
  for (const [why, ids] of lacking) gaps.push(`小抄 [${ids.join('／')}] ${why} ⇒ 留池不压（不补值、不代判；本件只压有依据者）`);
  return { cluster, deferred, gaps };
}/** 模型提示：一簇小抄（原样字段）＋只许一行 JSON 数组的输出要求。
 *  **F3**：`feeling` 先翻成中文维名再进提示词（表读 `app/data/emotion-dimensions.json`，翻不出即抛）；
 *  提示词里**不放 id↔中文对照表**——只放中文维名。
 *  抛错情形（表缺维）由 `compressCluster` 兜成「小抄不丢」的失败，不会把裸 id 喂给模型。 */
export function buildPrompt(cluster: readonly Slip[]): string {
  const items = cluster.map((s) => ({ id: s.id, when: s.when, who: s.who, where: s.where, what: s.what, feeling: feelingToChinese(s.feeling), shock: s.shock, arousal: s.arousal, tokens: s.tokens }));
  return ['把小抄压成回忆。同一话题并成一条，话题不同各成一条。', `只输出一行 JSON 数组（不要解释、不要代码块），每项键恰好 ${RECALL_GROUP_KEYS.join('／')}；`, 'event＝发生了什么；feeling＝1–2 个情绪维名；quote＝原话；atomIds＝该条覆盖的小抄 id（每条小抄恰属一条，不许漏）。', `小抄：${JSON.stringify(items)}`].join('\n');
}
/** 解析结果：`groups`＝模型给出的分组（已逐项校验）；`uncovered`＝**没被任何分组覆盖的小抄 id**（留池，下轮再压）。
 *  （F1 订正：原实现把 `uncovered` 非空直接抛 ⇒ 真模型只覆盖新话题时整次压缩判失败、一条回忆也产不出。） */
export interface ParsedGroups { readonly groups: readonly CompressGroup[]; readonly uncovered: readonly string[] }
/** 解析并严格校验模型输出：单行数组／键名恰好四项／atomIds 簇内不重复；**未覆盖者只如实交回，不抛**。 */
export function parseGroupsDetailed(raw: string, cluster: readonly Slip[]): ParsedGroups {
  const text = raw.trim(), at = (i: number): string => `第 ${String(i + 1)} 条`;
  if (text.length === 0 || text.includes('\n')) throw new Error('模型输出必须是单行 JSON 数组（空或含换行）');
  let parsed: unknown; try { parsed = JSON.parse(text); } catch (e) { throw new Error(`模型输出不是 JSON：${messageOf(e)}`); }
  if (!Array.isArray(parsed)) throw new Error('模型输出不是数组');
  if (parsed.length < 1 || parsed.length > cluster.length) throw new Error(`条数 ${String(parsed.length)} 不在 1..${String(cluster.length)}（每条至少覆盖 1 条小抄）`);
  const known = new Set(cluster.map((s) => String(idOf(s)))), seen = new Set<string>();
  const groups = parsed.map((item, i): CompressGroup => {
    const label = at(i);
    if (typeof item !== 'object' || item === null || Array.isArray(item)) throw new Error(`${label} 不是对象`);
    const rec = item as Record<string, unknown>, keys = Object.keys(rec), extra = keys.filter((k) => !(RECALL_GROUP_KEYS as readonly string[]).includes(k)), missing = RECALL_GROUP_KEYS.filter((k) => !keys.includes(k));
    if (extra.length > 0 || missing.length > 0) throw new Error(`${label} 键名不符（多 [${extra.join(',')}] 缺 [${missing.join(',')}]；只收 ${RECALL_GROUP_KEYS.join('／')}）`);
    const feeling = rec['feeling'], ids = rec['atomIds'];
    if (!Array.isArray(feeling) || feeling.length < 1 || feeling.length > 2) throw new Error(`${label} feeling 必须 1–2 维`);
    const dims = feeling.map((d, j) => needText(typeof d === 'string' ? d : null, `${label} feeling[${String(j)}]`));
    if (!Array.isArray(ids) || ids.length === 0) throw new Error(`${label} atomIds 必须非空数组`);
    const atomIds = ids.map((id, j) => {
      const key = needText(typeof id === 'string' ? id : null, `${label} atomIds[${String(j)}]`);
      if (!known.has(key)) throw new Error(`${label} atomIds 含簇外 id「${key}」`);
      if (seen.has(key)) throw new Error(`小抄「${key}」被分到多条回忆（只许一处）`);
      seen.add(key); return key;
    });
    return { event: needText(typeof rec['event'] === 'string' ? rec['event'] : null, `${label} event`), feeling: dims, quote: needText(typeof rec['quote'] === 'string' ? rec['quote'] : null, `${label} quote`), atomIds };
  });
  return { groups, uncovered: [...known].filter((id) => !seen.has(id)) };
}
/** 旧严格入口（留档给既有核验）：**未覆盖者非空即抛**。产品路（`compressCluster`）改用 `parseGroupsDetailed`。 */
export function parseGroups(raw: string, cluster: readonly Slip[]): CompressGroup[] {
  const { groups, uncovered } = parseGroupsDetailed(raw, cluster);
  const known = cluster.map((s) => String(idOf(s))), lost = known.filter((id) => uncovered.includes(id));
  if (lost.length > 0) throw new Error(`有 ${String(lost.length)} 条小抄没被任何回忆覆盖：[${lost.join(',')}]（不许丢）`);
  return [...groups];
}
/** 一组 → 一条回忆（补齐 weight／tag／tokens／tier；走 B2 尺子 `validateRecall`＋`validateEvolution`）。 */
export function entryOf(group: CompressGroup, index: number, cluster: readonly Slip[], schema: MemorySchema = loadMemorySchema()): RecallEntry {
  const byId = new Map(cluster.map((s) => [String(idOf(s)), s]));
  const members = group.atomIds.map((id) => { const s = byId.get(id); if (s === undefined) throw new Error(`找不到小抄「${id}」`); return s; });
  const whens = members.map((m) => m.when), arousals = members.map((m) => m.arousal), shocks = members.map((m) => m.shock);
  if (whens.some((w) => w === null || !Number.isInteger(w))) throw new Error('簇内小抄缺 when（回忆 at 无依据，不造时刻）');
  if (arousals.some((a) => a === null)) throw new Error('簇内小抄缺 arousal（weight 无依据，不补 0）');
  const at = Math.min(...(whens as number[])), arousal = Math.max(...(arousals as number[]));
  let shock: boolean; if (shocks.includes(true)) shock = true; else if (shocks.every((s) => s === false)) shock = false; else throw new Error('shock 判不了（无 true 且有 null，不代判）');
  const top = members.reduce((best, m) => ((m.arousal ?? -Infinity) > (best.arousal ?? -Infinity) ? m : best), members[0]);
  const who = { speaker: needText(top.who.speaker, 'who.speaker'), kind: needText(top.who.kind, 'who.kind') }, where = { weather: needText(top.where.weather, 'where.weather'), daypart: needText(top.where.daypart, 'where.daypart') };
  const strength = new Map<string, number>();
  for (const m of members) for (const dim of m.feeling) strength.set(dim, Math.max(strength.get(dim) ?? -Infinity, m.arousal ?? -Infinity));
  const tag = [...strength].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(0, 2).map(([dim]) => dim);
  const tokens: string[] = []; for (const m of members) for (const t of m.tokens) if (!tokens.includes(t)) tokens.push(t);
  const cap = schema.blocks.recall.fields.find((f) => f.name === 'tokens')?.maxItems ?? TOKEN_CAP;
  const core = { id: `${RECALL_ID_PREFIX}-${String(at)}-${String(index)}`, at, who, where, event: group.event, feeling: group.feeling, quote: group.quote, weight: weightOf(arousal, shock), tag, shock, arousal, tokens: tokens.slice(0, cap) };
  validateRecall(core, schema); validateEvolution({ tier: RECALL_TIER }, schema); return { ...core, tier: RECALL_TIER };
}
/**
 * 簇 → 统一层的**结构化材料**（U2）：每条小抄＝短期里的一条（`text` 仍是原来的整条 JSON，字段一个不少）。
 * 不传 `when`：渲染器只拿它定「最早先走」的次序，而簇序＝调用方给的次序（本件不改序、不猜时刻）。
 * **F3**：`feeling` 在这里就先翻成中文维名（翻不出即抛，见 `buildPrompt` 同一口径）。
 */
export function compressPromptMaterials(cluster: readonly Slip[]): { readonly memory: { readonly short: readonly MaterialItem[]; readonly long: readonly MaterialItem[]; readonly creed: readonly MaterialItem[] } } {
  const short = cluster.map((slip, index) => ({
    id: slip.id ?? `slip-${String(index + 1)}`,
    text: JSON.stringify({ id: slip.id, when: slip.when, who: slip.who, where: slip.where, what: slip.what, feeling: feelingToChinese(slip.feeling), shock: slip.shock, arousal: slip.arousal, tokens: slip.tokens }),
  }));
  return { memory: { short, long: [], creed: [] } };
}

/** **C2：三态分类口径**——`kind=compress` 记录只许 `ok`／`skipped`／`error` 三形态（记录仍是 §3.6 九键，不加字段）：
 *  - `ok`：`ok:true`、`error:null`；
 *  - `skipped`：`ok:false`、`error` 以 `COMPRESS_SKIP_PREFIX`（`skipped：`）开头并写明原因 —— 判了 due 但**没发起**；
 *  - `error`：`ok:false`、`error` 是**非空原文**（抛错／尺子原文）—— 发起了但失败。
 *  **过不了就抛**（`kind` 不符／`ok:false` 却 `error` 空白 ⇒ 这是「空白失败」，与成功读起来无从区分，不许落盘也不许归类）。 */
export const COMPRESS_SKIP_PREFIX = 'skipped：';
export type CompressRecordOutcome = 'ok' | 'skipped' | 'error';
/** 单条 `kind=compress` 记录 → 三态之一；三态之外 ⇒ 抛（点名为什么）。 */
export function classifyCompressRecord(record: PromptRecord): CompressRecordOutcome {
  if (record.kind !== 'compress') throw new Error(`[compress] 不是压缩记录：kind=${record.kind}`);
  if (record.ok === true) {
    if (record.error !== null) throw new Error(`[compress] 成功记录带了 error（ok:true 时 error 必须是 null）：${String(record.error)}`);
    return 'ok';
  }
  const error = record.error;
  if (typeof error !== 'string' || error.trim().length === 0) throw new Error('[compress] 压缩失败记录缺 error 原文（ok:false 必须带原因，不许空白失败）');
  return error.startsWith(COMPRESS_SKIP_PREFIX) ? 'skipped' : 'error';
}

/** **C1：一次压缩尝试的记录口**——每次尝试**恰落一条** `kind='compress'` 记录（§3.6 九键，不多不少）。
 *  - 成功 ⇒ `callModel` 捕获的那条（`ok:true`、`raw` 原文）**原样**落；
 *  - 失败 ⇒ 同一份度量改写成 `ok:false`、`error`＝**抛错／尺子原文**；
 *  - 未发起 ⇒ `ok:false`、`error` 以 `skipped：` 开头写明原因。
 *  为什么捕获而不是让 `callModel` 直接落：模型调用成功但输出过不了尺子时，`callModel` 那条是 `ok:true`，
 *  而整次压缩是失败的——只有在本函数知道最终结局时落盘，记录才与结局**一对一**（不是一次尝试两条记录）。 */
interface AttemptLog {
  /** 交给 `callModel` 的写口：只捕获，不落盘。 */
  readonly capture: PromptRecordWriter;
  /** 落一条（本尝试只落第一条；`prompts` 缺省＝这条支路不落记录，与改前一致）。 */
  readonly put: (record: PromptRecord, at: number) => void;
  readonly taken: () => { readonly record: PromptRecord; readonly at: number } | null;
  readonly closed: () => boolean;
}
const attemptLogOf = (prompts?: CompressPromptEnv): AttemptLog => {
  const box: { value: { record: PromptRecord; at: number } | null; written: boolean } = { value: null, written: false };
  return {
    capture: (record, at) => { box.value = { record, at }; },
    put: (record, at) => {
      if (box.written) return;
      classifyCompressRecord(record); // C2 尺子：三态之外（含「空白失败」）⇒ 抛，该条不落盘
      box.written = true;
      if (prompts !== undefined) prompts.writer(record, at);
    },
    taken: () => box.value,
    closed: () => box.written,
  };
};

/** 主入口：一簇小抄 + 模型（桩亦可）→ 回忆条目＋删除计划；失败一律「小抄不丢」（`consumedAtomIds=[]`）。
 *  `prompts` 给了（U2）⇒ 走统一调用层（固定八段骨架＋预算＋**每次尝试恰一条记录**）；不给 ⇒ 保留改前原路
 *  （`buildPrompt`＋`model.complete`，无记录口）。
 *  **C1**：`due=true` 之后到这一步就**必须真发起**；发起不了／发起后失败**都留记录**（见上「记录口径」），
 *  未预期抛错则**先落记录再抛**（不吞、不改「小抄不丢」）。 */
export async function compressCluster(slips: readonly Slip[], model: CompressModel, schema: MemorySchema = loadMemorySchema(), prompts?: CompressPromptEnv): Promise<CompressResult> {
  const log = attemptLogOf(prompts);
  /** 失败／跳过必留记录：有捕获（真调过模型）⇒ 用它那份度量改写 `ok/error`；没捕获（未发起）⇒ 按给定度量写一条。 */
  const recordFailure = (why: string, shown: string): void => {
    if (prompts === undefined || log.closed()) return;
    const cap = log.taken();
    if (cap !== null) {
      // 模型没调起来时 `callModel` 已按原文落的 `ok:false`（`模型调用失败：…`）——原样留，不改写它的原因。
      log.put(cap.record.ok === false ? cap.record : { ...cap.record, ok: false, error: why }, cap.at);
      return;
    }
    log.put({ kind: 'compress', model: prompts.model, inputChars: charsOf(shown), budget: 0, trimmed: [], ms: 0, raw: '', ok: false, error: why }, prompts.clock.nowMilliseconds());
  };
  const recordSuccess = (shown: string): void => {
    if (prompts === undefined || log.closed()) return;
    const cap = log.taken();
    if (cap !== null) { log.put(cap.record, cap.at); return; }
    log.put({ kind: 'compress', model: prompts.model, inputChars: charsOf(shown), budget: 0, trimmed: [], ms: 0, raw: '', ok: true, error: null }, prompts.clock.nowMilliseconds());
  };
  try {
    return await compressOnce(slips, model, schema, prompts, log.capture, recordFailure, recordSuccess);
  } catch (e) {
    // 未预期抛错：**先落记录（带原文）再抛**，不许静默吞掉（抛错前不删任何小抄：删小抄在接线方，本件只给删除计划）。
    recordFailure(`error：压缩抛错：${messageOf(e)}`, '');
    throw e;
  }
}

/** `compressCluster` 的执行体（`attemptLogOf` 的三个口由外面交进来：捕获／失败落／成功落）。 */
async function compressOnce(
  slips: readonly Slip[], model: CompressModel, schema: MemorySchema, prompts: CompressPromptEnv | undefined,
  capture: PromptRecordWriter, recordFailure: (why: string, shown: string) => void, recordSuccess: (shown: string) => void,
): Promise<CompressResult> {
  const picked = pickCluster(slips), ids = slips.map(idOf).filter((id): id is string => id !== null);
  // F3：`feeling` 翻中文维名可能抛（表里没这个维）⇒ 落在「小抄不丢」的失败支，不把裸 id 喂模型。
  let prompt = '';
  try { prompt = buildPrompt(picked.cluster); } catch (e) {
    const why = `error：提示词材料不合法：${messageOf(e)}`;
    recordFailure(why, prompt);
    return { ok: false, entries: [], consumedAtomIds: [], keptAtomIds: ids, gaps: [...picked.gaps, why], prompt: '' };
  }
  // 失败／跳过的唯一出口：**先落记录，再交回「小抄不丢」的结果**（不静默跳过）。
  const fail = (why: string, shownInner: string = prompt): CompressResult => {
    recordFailure(why, shownInner);
    return { ok: false, entries: [], consumedAtomIds: [], keptAtomIds: ids, gaps: [...picked.gaps, why], prompt: shownInner };
  };
  if (picked.cluster.length === 0) return fail(`${COMPRESS_SKIP_PREFIX}簇为空（无可压小抄）`);
  let raw: string, shown = prompt;
  if (prompts !== undefined) {
    // F3：材料里 `feeling` 已翻中文名；翻译表缺维／表坏都会在这里抛 ⇒ 同样落「小抄不丢」。
    let rendered: ReturnType<typeof renderPrompt>;
    try {
      rendered = renderPrompt(prompts.cache ?? fixedMaterials(compressPromptMaterials(picked.cluster)), 'compress', {
        model: prompts.model,
        ...(prompts.tier === undefined ? {} : { tier: prompts.tier }),
        ...(prompts.replyCapChars === undefined ? {} : { replyCapChars: prompts.replyCapChars }),
      });
    } catch (e) {
      return fail(`error：材料渲染失败：${messageOf(e)}`);
    }
    shown = rendered.system;
    try {
      raw = (await callModel('compress', rendered, { llm: prompts.llm, clock: prompts.clock, writer: capture, deadline: prompts.deadline })).text;
    } catch (e) {
      const message = messageOf(e);
      return fail(`error：${message.includes('调用失败') ? '模型不可达' : '输出不合法'}：${message}`, shown);
    }
  } else {
    try { raw = await model.complete(prompt); } catch (e) { return fail(`error：模型不可达：${messageOf(e)}`); }
  }
  let parsed: ParsedGroups;
  try { parsed = parseGroupsDetailed(raw, picked.cluster); } catch (e) { return fail(`error：输出不合法：${messageOf(e)}`, shown); }
  const groups = parsed.groups;
  // F1 订正：一条也没覆盖 ⇒ 仍判失败（不静默成功）；部分覆盖 ⇒ 产已覆盖的回忆、未覆盖者留池并记 gap。
  if (groups.length === 0) return fail('error：输出不合法：模型未给出任一条回忆', shown);
  let entries: RecallEntry[];
  // 簇内缺依据（如小抄 `shock=null`）与「模型输出不合法」分开记：前者是上游给料缺格，不是模型的问题。
  try { entries = groups.map((g, i) => entryOf(g, i, picked.cluster, schema)); } catch (e) { return fail(`error：尺子不过／簇内缺依据：${messageOf(e)}`, shown); }
  const consumed = groups.flatMap((g) => g.atomIds);
  const kept = ids.filter((id) => !consumed.includes(id));
  const shortfall = parsed.uncovered.filter((id) => kept.includes(id));
  const partial = shortfall.length === 0 ? picked.gaps : [...picked.gaps, `模型只覆盖簇内 ${String(picked.cluster.length - shortfall.length)}/${String(picked.cluster.length)} 条小抄；未覆盖者留池下轮再压：[${shortfall.join(',')}]（§3「小抄不丢」，不删、不丢）`];
  recordSuccess(shown);
  return { ok: true, entries, consumedAtomIds: consumed, keptAtomIds: kept, gaps: partial, prompt: shown };
}
