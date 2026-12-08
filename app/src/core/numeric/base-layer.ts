/**
 * core/numeric/base-layer.ts —— **抖动层 / 基线层两层分离的守卫**（R62）
 *
 * ## 所有者裁定（R62 原文）
 * 「这个算作情感的短期抖动，而长期（就是成长）依靠核心记忆直接动基线。」
 *
 * 落成三条硬约定（本件就是这三条的可执行判据）：
 * ```
 * ① 抖动（情绪窗口判定 ⇒ 感情一步 ⇒ 漂移／回归／冲击）只许写「当前值」current，
 *    **永不写基线** base（断面 `character.affectionBase` 那一块）；
 * ② base 只在「初始化 / 升核 / 换核」时变：唯一改 base 的算式是
 *    `core/memory/creed-growth.ts:recomputeAffection`（底色＝基座＋Σ 核心集信念的 push）；
 * ③ 路径被写错（抖动写 base）⇒ **抛并点名**（不 clamp、不静默收下、不「先写后修」）。
 * ```
 *
 * ## 〔R109〕同一道闸管第二块：13 根初始化轴的当前值
 * 所有者裁定 #52：「成长＝核心记忆在全部初始化轴上的加减」。轴值的写闸与 base **同一张允许表**
 * （`assertAxisWriteSource` 复用 `BASE_WRITE_SOURCES`）＋ 同一套按值拒绝（`assertAxesUnchanged`）；
 * 抖动这一层对轴**一格都不许写**（与 base 同级，不是「较弱」的约束）。
 *
 * ## 为什么要这道闸（不是形式主义）
 * 上面两条在现有代码里**是靠结构偶然成立的**：`affectionStep` 的 `base` 只读不写、
 * 断面那块 `affectionBase` 由视图现算（B2 起不落盘）⇒ 只要有人日后顺手把
 * 「漂移腿的 `after`」或「窗口统计值」写进 `affectionBase`，基线就被短期抖动污染，
 * 而**没有任何断言会红**。本件把这处补上：两层各有一道校验，且两道**互不依赖**
 * （第一道按「来路」拒绝，第二道按「值有没有变」拒绝）。
 */
import type { SnapshotBaseBlocks } from '../../types/base-layer.js';

/** 被允许改基线的来路（其余一律拒绝）。 */
/* 〔2026-12-08 所有者〕成长这条新来路：信念变动 ⇒ 单次模型给轴微调 ⇒ 走初始化链路重算基线。
 * 它和 `ascension`／`core-swap` 同性质（改**基线**，不改当前状态），所以进同一张白名单；
 * 抖动类（`JITTER_SOURCES`）仍在表外。 */
export const BASE_WRITE_SOURCES = ['init', 'ascension', 'core-swap', 'belief-adjust'] as const;
/** 允许的来路（字符串并集）。 */
export type BaseWriteSource = (typeof BASE_WRITE_SOURCES)[number];
/** 抖动的来路名（**永远不在允许表里**；只用于读数与拒绝原文）。 */
export const JITTER_SOURCES = ['jitter', 'window-drift', 'affection-step', 'regression'] as const;
/** 一句话口径（读数里逐字回显）。 */
export const BASE_LAYER_NOTE = '短期抖动只写 current；base 只在初始化／升核／换核时由核心记忆改（所有者 R62 裁定）。';

/**
 * **第一道闸：按来路拒绝**（`jitter`／漂移腿／感情一步／回归腿一律不许写 base）。
 * @param source 这次改 base 的来路
 * @param where  调用点（点名用）
 * @throws 来路不在 {@link BASE_WRITE_SOURCES} ⇒ 抛，原文点明来路与被拒理由
 */
export function assertBaseWriteSource(source: string, where: string): void {
  if ((BASE_WRITE_SOURCES as readonly string[]).includes(source)) return;
  const jitter = (JITTER_SOURCES as readonly string[]).includes(source);
  throw new Error(
    `[base-layer] 拒绝写基线：来路＝「${source}」（${where}）——`
    + (jitter ? '这是短期抖动，只许写当前值 current' : '来路不在册')
    + `；允许的来路只有 ${BASE_WRITE_SOURCES.join('／')}（${BASE_LAYER_NOTE}）`,
  );
}

/**
 * **第二道闸：按值拒绝**（基线表逐维比对；变了就抛，不管来路写的是什么）。
 * 这道闸**独立于** {@link assertBaseWriteSource}：即便有人把允许表放宽（或绕开第一道），
 * 只要 base 的值在抖动这一步里变了，这里照样红。
 * @throws 键集不同 或 任一维值不同 ⇒ 抛，原文列出变了的维（前 6 个＋总数）
 */
export function assertBaseUnchanged(before: Readonly<Record<string, number>>, after: Readonly<Record<string, number>>, where: string): void {
  const changed = changedEntriesOf(before, after);
  if (changed.length === 0) return;
  const head = changed.slice(0, 6).join('；');
  const tail = changed.length > 6 ? `；…（共 ${String(changed.length)} 维）` : '';
  throw new Error(
    `[base-layer] 拒绝：基线在这一步被改了（${where}）——变了 ${String(changed.length)} 维：${head}${tail}。`
    + `${BASE_LAYER_NOTE}；短抖动写进 base 会让「成长」与「此刻」两层的读数再也分不开。`,
  );
}

/** 逐键比对两份数值记录，返回「键: 前 → 后」的行（空 ⇒ 一格没变）。 */
function changedEntriesOf(before: Readonly<Record<string, number>>, after: Readonly<Record<string, number>>): string[] {
  const changed: string[] = [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const dim of keys) {
    if (before[dim] !== after[dim]) changed.push(`${dim}: ${String(before[dim])} → ${String(after[dim])}`);
  }
  return changed;
}

/**
 * **断面级第二道闸**：比两份断面里的**基线块**（`character.affectionBase` 与顶层 `initParams.affectionBase`）。
 * 抖动那一轮跑完写盘前调用：当前值 `character.affection` 可以变，基线块一格都不许变。
 * @throws 任一块变了 ⇒ 抛（原文列维）
 */
export function assertSnapshotBaseUnchanged(before: SnapshotBaseBlocks | null, after: SnapshotBaseBlocks | null, where: string): void {
  const beforeBase = before?.affectionBase ?? {};
  const afterBase = after?.affectionBase ?? {};
  assertBaseUnchanged(beforeBase, afterBase, `${where}：character.affectionBase`);
  assertBaseUnchanged(before?.initParamsAffectionBase ?? {}, after?.initParamsAffectionBase ?? {}, `${where}：initParams.affectionBase`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔R109〕**同一道闸，作用面换成 13 根初始化轴**
//   所有者裁定（`team/DECISIONS-xinyun.md` #52）：成长＝核心记忆在全部初始化轴上的加减。
//   允许改轴值的来路与改基线**同一张表**（`init`／`ascension`／`core-swap`）：抖动（情绪窗口 ⇒ 感情一步／
//   漂移／回归／冲击）永不写轴。**不另立一张表**，免得两处口径漂开。
// ─────────────────────────────────────────────────────────────────────────────

/** 〔R109〕轴值闸的一句话口径（读数里逐字回显）。 */
export const AXIS_LAYER_NOTE = '13 根初始化轴只在初始化／升核／换核时由核心记忆改（成长）；抖动只写当前情绪与感情当前值，永不写轴。';

/**
 * **〔R109〕第一道闸：按来路拒绝轴写**（`jitter`／漂移腿／感情一步／回归腿一律不许写 13 轴）。
 * 与 {@link assertBaseWriteSource} **共用** `BASE_WRITE_SOURCES`（同一份允许表，不另立一张）。
 * @throws 来路不在允许表 ⇒ 抛，原文点明来路与被拒理由
 */
export function assertAxisWriteSource(source: string, where: string): void {
  if ((BASE_WRITE_SOURCES as readonly string[]).includes(source)) return;
  const jitter = (JITTER_SOURCES as readonly string[]).includes(source);
  throw new Error(
    `[base-layer] 拒绝写轴：来路＝「${source}」（${where}）——`
    + (jitter ? '这是短期抖动，13 根初始化轴一格都不许动' : '来路不在册')
    + `；允许的来路只有 ${BASE_WRITE_SOURCES.join('／')}（${AXIS_LAYER_NOTE}）`,
  );
}

/**
 * **〔R109〕第二道闸：按值拒绝**（13 轴当前值逐根比对；变了就抛，不管来路写的是什么）。
 * 与 {@link assertBaseUnchanged} 同一段比对逻辑，只是措辞按「轴」。
 * @throws 键集不同 或 任一轴值不同 ⇒ 抛，原文列出变了的轴（前 6 个＋总数）
 */
export function assertAxesUnchanged(before: Readonly<Record<string, number>>, after: Readonly<Record<string, number>>, where: string): void {
  const changed = changedEntriesOf(before, after);
  if (changed.length === 0) return;
  const head = changed.slice(0, 6).join('；');
  const tail = changed.length > 6 ? `；…（共 ${String(changed.length)} 根）` : '';
  throw new Error(
    `[base-layer] 拒绝：13 轴当前值在这一步被改了（${where}）——变了 ${String(changed.length)} 根：${head}${tail}。`
    + `${AXIS_LAYER_NOTE}`,
  );
}

/** 从一份断面（原始 JSON）里摘出两块基线（缺块 ⇒ 空表；不拿当前值顶）。 */
export function baseBlocksOf(raw: Record<string, unknown> | null): SnapshotBaseBlocks | null {
  if (raw === null) return null;
  const character = raw['character'];
  const charBlock = typeof character === 'object' && character !== null && !Array.isArray(character)
    ? (character as Record<string, unknown>)['affectionBase']
    : undefined;
  const initParams = raw['initParams'];
  const initBlock = typeof initParams === 'object' && initParams !== null && !Array.isArray(initParams)
    ? (initParams as Record<string, unknown>)['affectionBase']
    : undefined;
  return {
    affectionBase: numberTableOf(charBlock, 'character.affectionBase'),
    initParamsAffectionBase: numberTableOf(initBlock, 'initParams.affectionBase'),
  };
}

function numberTableOf(raw: unknown, where: string): Readonly<Record<string, number>> {
  if (raw === undefined) return {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`[base-layer] ${where} 不是对象（坏块不静默当「没有基线」）`);
  const out: Record<string, number> = {};
  for (const [dim, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`[base-layer] ${where}.${dim} 不是有限数：${String(value)}（坏块不静默当「没有基线」）`);
    out[dim] = value;
  }
  return out;
}
