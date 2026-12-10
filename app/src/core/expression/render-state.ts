/**
 * core/expression/render-state.ts —— **表达层渲染原型：纯函数 `renderState`**
 *
 * 出处：run R06 派单（规则六条定死）＋ `team/spec-expression-banding.md` §三/§四。
 * **原型件**：只做纯函数与样例，**不改产品接线**（不进 `/turn`、不进 prompt）。
 *
 * ## 六条规则（逐字实现，改动须改本节）
 * ```
 * ① 过滤：|值−0.5| < 0.05 的维视为「贴中性」，不渲染
 * ② 排序：按 |值−0.5| 降序；并列时负面维优先
 * ③ 逐维渲染：取该维该档的一句（9 档表，见 band-table.ts）
 * ④ 合成：排序后相邻两维「一正一负且都高（档≥6）」⇒ 合成一句（**不加连接词**，强的在前）
 * ⑤ 变化：Δ 超冲击阈（|Δ|≥0.5）⇒ 该维句子前加「突然」；普通变化（0.2–0.5）**不加词**（R11 裁定）
 * ⑥ 输出：按顺序的句子序列；全部贴中性 ⇒ 一句「她现在很平」
 * ```
 *
 * ## 两处口径要写明（免得把「没做」当「做了」）
 * - **只渲染四维**：文案表只有喜／怒／厌／怕（`band-table.ts`）。`levels` 里其余六维**被跳过**，
 *   不猜档、不补词 ⇒ 调用方要自己核「这一轮少句是不是因为没表」。
 * - **变化只并入已渲染的维**：某维被①过滤掉时它没有句子，Δ 再大也不单独成句（规则⑤说的
 *   「并入该维句子」以存在该句为前提）。
 * - **「转折词起头」已作废（R11）**：所有者裁定合成句**不加任何连接词**，
 *   合成句形如 `强度A＋名A，强度B＋名B。`（强的在前），不再有「可／又」起头。
 */

import type { Emotion10Dim } from '../emotion10.js';
import { bandOfDim } from './cuts.js';
import {
  BAND_TABLE,
  FILTER_EPS,
  IMPACT_THRESHOLD,
  IMPACT_WORD,
  RENDER_DIMS,
  SYNTH_MIN_BAND,
  VALENCE,
  type Band,
  type RenderDim,
} from './band-table.js';

/** 输入：十维情绪值（0–1）＋ 可选的本轮变化 Δ（逐维）。未给的维按「没有这一维」处理。 */
export interface RenderStateInput {
  readonly levels: Readonly<Partial<Record<Emotion10Dim, number>>>;
  readonly deltas?: Readonly<Partial<Record<Emotion10Dim, number>>>;
}

/** 排序后的一维：维 id、档号、该档那一句（含变化并入后的形态）。 */
export interface RenderEntry {
  readonly dim: RenderDim;
  readonly band: Band;
  readonly sentence: string;
}

/** 输出：按顺序的句子序列 ＋ 逐维明细（合成句在 `lines` 里，`ordered` 保持逐维原样）。 */
export interface RenderStateResult {
  readonly lines: string[];
  readonly ordered: RenderEntry[];
}

/** 全部贴中性时的那一句（规则⑥）。 */
export const FLAT_LINE = '你此刻很平静。';

/**
 * 距离判据的定点标尺（千分位）：`|值−0.5|` 用整数千分位算，不用浮点减。
 *
 * 理由（实测）：`0.5−0.45 = 0.050000000000000044` 而 `0.55−0.5 = 0.050000000000000044`，
 * `0.45−0.5` 却是 `−0.04999999999999999` ⇒ 裸浮点会让 **0.45 被过滤、0.55 不被过滤**，同一规则两端不对称。
 * 换成千分位整数后，「`|值−0.5| = 0.05` 不过滤」这条与规则①逐字一致，且对三位小数输入精确。
 */
const DIST_SCALE = 1000;
const FILTER_EPS_MILLI = Math.round(FILTER_EPS * DIST_SCALE);

/** |值−0.5| 的千分位整数（≤3 位小数的输入精确；更多位小数按四舍五入到千分位）。 */
function distanceMilli(value: number): number {
  return Math.abs(Math.round(value * DIST_SCALE) - DIST_SCALE / 2);
}

/** 读一个维的值并校验（有限、[0,1]）；缺省返回 null。 */
function readLevel(levels: RenderStateInput['levels'], dim: RenderDim): number | null {
  const raw = levels[dim];
  if (raw === undefined) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 1) {
    throw new Error(`renderState：情绪值不合法——dim=${dim} value=${JSON.stringify(raw) ?? 'undefined'}`);
  }
  return raw;
}

/** 读一个维的 Δ 并校验（有限）；缺省返回 null。Δ 不要求落在 [0,1]（它是变化量）。 */
function readDelta(deltas: RenderStateInput['deltas'], dim: RenderDim): number | null {
  if (deltas === undefined) return null;
  const raw = deltas[dim];
  if (raw === undefined) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error(`renderState：变化量不合法——dim=${dim} delta=${JSON.stringify(raw) ?? 'undefined'}`);
  }
  return raw;
}

/** 规则⑤（R11）：只有冲击（|Δ|≥0.5）才在句子前加「突然」；普通变化不加任何词。 */
function withDelta(sentence: string, delta: number | null): string {
  if (delta === null || Math.abs(delta) < IMPACT_THRESHOLD) return sentence;
  return `${IMPACT_WORD}${sentence}`;
}

/**
 * 渲染：`levels`（十维，0–1）＋ `deltas`（可选，逐维 Δ）⇒ 按顺序的句子。
 * 纯函数：无 I/O、无随机、无时钟；同输入逐字同输出。
 */
export function renderState(input: RenderStateInput): RenderStateResult {
  if (input === null || typeof input !== 'object' || input.levels === null || typeof input.levels !== 'object') {
    throw new Error('renderState：输入必须是 { levels, deltas? }');
  }
  const { levels, deltas } = input;

  /* ①②：过滤 + 排序（|值−0.5| 降序；并列负面维优先；再并列按表内次序，保证确定性） */
  const picked: { dim: RenderDim; value: number; distance: number; order: number }[] = [];
  for (const dim of RENDER_DIMS) {
    const value = readLevel(levels, dim);
    if (value === null) continue;
    const distance = distanceMilli(value);
    if (distance < FILTER_EPS_MILLI) continue; // ① 贴中性，不渲染
    picked.push({ dim, value, distance, order: RENDER_DIMS.indexOf(dim) });
  }
  picked.sort((a, b) => {
    if (b.distance !== a.distance) return b.distance - a.distance; // ② 降序
    const av = VALENCE[a.dim] === 'negative' ? 0 : 1;
    const bv = VALENCE[b.dim] === 'negative' ? 0 : 1;
    if (av !== bv) return av - bv; // ② 并列时负面维优先
    return a.order - b.order; // 兜底：表内次序（确定性）
  });

  /* ③⑤：逐维取句，有超阈 Δ 就并入 */
  const ordered: RenderEntry[] = picked.map((p) => {
    const band = bandOfDim(p.dim, p.value);
    const base = BAND_TABLE[p.dim][band - 1];
    return { dim: p.dim, band, sentence: withDelta(base, readDelta(deltas, p.dim)) };
  });

  /* ⑥：全部贴中性 */
  if (ordered.length === 0) return { lines: [FLAT_LINE], ordered: [] };

  /* ④⑥：相邻两维一正一负且都≥档6 ⇒ 合成一句（R11：不加连接词，强的在前） */
  const lines: string[] = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const a = ordered[i];
    const b = ordered[i + 1];
    const mergeable =
      b !== undefined &&
      a.band >= SYNTH_MIN_BAND &&
      b.band >= SYNTH_MIN_BAND &&
      VALENCE[a.dim] !== VALENCE[b.dim];
    if (mergeable) {
      const hi = a.band >= b.band ? a : b;
      const lo = a.band >= b.band ? b : a;
      lines.push(`${hi.sentence}，${lo.sentence}`);
      i += 1;
      continue;
    }
    lines.push(a.sentence);
  }

  return { lines, ordered };
}
