/** core/stimulus/guide-self-containment.ts —— **上下文两条结构检查**（`刺激与接口.md` §2 L107–L119）
 * 原样句：L107「### 两条结构检查(**离线可跑,不需要模型**)」／L109「**一、指导不能引用材料。**」／L114「**二、删掉材料,指导应当仍然完整。**」
 * ／L119「**这两条同时验两件事**:指导是否真的自足,以及指导与材料有没有**互相夹带**。」；材料三类＝L111 逐字「环境、记忆、或用户说过的话」。
 * ⚠️ 件内零数值、零 import；「材料是什么」由调用方传入，本文件不代拟内容。
 */
/** 节标题（L107 逐字）／两条检查的用途（L119 逐字）。 */
export const SECTION_TITLE = '### 两条结构检查(**离线可跑,不需要模型**)';
export const MUTUAL_EMBEDDING_QUOTE = '**这两条同时验两件事**:指导是否真的自足,以及指导与材料有没有**互相夹带**。';
/** 材料三类（L111 逐字，次序即原文次序）。 */
export const MATERIAL_KINDS = ['环境', '记忆', '用户说过的话'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];
export interface Quote { readonly text: string; readonly line: string }
export interface StructuralCheck { readonly id: '一' | '二'; readonly title: string; readonly titleLine: string; readonly quotes: readonly Quote[] }
export const STRUCTURAL_CHECKS: readonly StructuralCheck[] = [
  { id: '一', title: '**一、指导不能引用材料。**', titleLine: 'L109', quotes: [
    { text: '> 逐条看指导里有没有出现环境、记忆、或用户说过的话。', line: 'L111' },
    { text: '> **有,就说明这一条不是自足的**——它在靠材料补全自己。', line: 'L112' }] },
  { id: '二', title: '**二、删掉材料,指导应当仍然完整。**', titleLine: 'L114', quotes: [
    { text: '> **只留指导** → 模型仍知道"该怎么表达",只是不知道"在说什么"。', line: 'L116' },
    { text: '> **只留材料** → 它知道在说什么,但不知道怎么说。', line: 'L117' }] },
];
export interface ContextRow { readonly guide: string; readonly materials: Readonly<Record<'environment' | 'memory' | 'userSaid', readonly string[]>> }
const MATERIAL_KEYS: readonly (readonly [MaterialKind, 'environment' | 'memory' | 'userSaid'])[] = [['环境', 'environment'], ['记忆', 'memory'], ['用户说过的话', 'userSaid']];
export function materialLeaks(row: ContextRow): readonly { readonly kind: MaterialKind; readonly span: string }[] {
  const leaks: { kind: MaterialKind; span: string }[] = [];
  for (const [kind, key] of MATERIAL_KEYS) for (const span of row.materials[key]) if (span.length > 0 && row.guide.includes(span)) leaks.push({ kind, span });
  return leaks;
}
/** 两条检查的违例（空数组＝过）：一＝指导不自足；二＝删掉材料后两侧缺一边。 */
export function structuralViolations(row: ContextRow): readonly string[] {
  const out = materialLeaks(row).map((leak) => `一：指导引用了${leak.kind}（"${leak.span}"）⇒ 不自足`);
  if (row.guide.trim().length === 0) out.push('二：只留指导时「该怎么表达」缺失');
  if (!MATERIAL_KEYS.some(([, key]) => row.materials[key].some((span) => span.length > 0))) out.push('二：只留材料时「在说什么」缺失');
  return out;
}
/** 违例即抛（两条检查要能真拦）。 */
export function assertStructuralChecks(row: ContextRow): void {
  const out = structuralViolations(row); if (out.length > 0) throw new Error(`上下文不满足两条结构检查（刺激与接口 L107／L119）：${out.join('；')}`);
}
/** 名册结构校验：恰 2 条、id 同序、引文整行全等、行号可追（EXPECTED_LINES＝资产行号次序）。 */
const EXPECTED_LINES = ['L109', 'L111', 'L112', 'L114', 'L116', 'L117'];
export function quoteViolations(rows: readonly StructuralCheck[], assetLines: readonly string[]): readonly string[] {
  if (rows.length !== 2) return [`结构检查必须恰 2 条（资产 L107「两条」），实得 ${rows.length}`];
  const out: string[] = [];
  if (rows.map((row) => row.id).join('') !== '一二') out.push('两条结构检查的 id 必须是「一」「二」同序');
  const seen: string[] = [];
  for (const row of rows) for (const pair of [{ text: row.title, line: row.titleLine }, ...row.quotes]) {
    const hit = /^L(\d+)$/.exec(pair.line);
    const raw = hit === null ? null : (assetLines[Number(hit[1]) - 1] ?? null);
    if (raw === null) out.push(`trace 断开：${pair.line} 不在资产里`);
    else if (raw.trim() !== pair.text) out.push(`引文跨行或改动：${pair.line}`);
    else seen.push(pair.line);
  }
  if (seen.join(',') !== EXPECTED_LINES.slice(0, seen.length).join(',')) out.push('行号次序与资产次序不符');
  if (new Set(seen).size !== seen.length) out.push('trace 重复：同一资产行被登记两次');
  return out;
}
export function assertCheckTable(rows: readonly StructuralCheck[], assetLines: readonly string[]): void {
  const out = quoteViolations(rows, assetLines); if (out.length > 0) throw new Error(`结构检查表不合格（刺激与接口 L107–L119）：${out.join('；')}`);
}
