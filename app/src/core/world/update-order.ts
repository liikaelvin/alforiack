/**
 * core/world/update-order.ts —— `世界系统.md` §八「更新顺序五步」的可判形态（C 类第 6 条 / `partial-6`）
 * `source` ＝本步原句所占全部行（含子项行）。出处：资产 L631–L654（主表锚记 `L631~L653`，而 Step 5 在 L654 ⇒ 主表区间漏末行，如实记）。
 * 纪律：`quote` 须**逐字连续**取自 `source` 所列某一行（不许跨行拼资产没有的标点）；读／写面每项自带 `Anchor{name,source}`，
 * 名字须在该行逐字出现，**原句未载 ⇒ 空数组，不代填**。只登记顺序／归属／读写面与出处，不取任何数值。
 */
export type UpdateOrderOwner = '感知层' | '人格系统' | '模型';
export interface Anchor { readonly name: string, readonly source: string }
export interface UpdateStep { readonly step: 1 | 2 | 3 | 4 | 5; readonly owner: UpdateOrderOwner; readonly reads: readonly Anchor[]; readonly writes: readonly Anchor[]; readonly quote: string; readonly source: readonly string[] }
export const WORLD_LAYER = { pure: true, zeroToken: true, source: 'L634' } as const;
/** Step 3 四产出（L651 同行连续逐字）＋ 写回项（L652 单列，不并入引文；L634 世界层纯函数零 token）。 */
export const STEP3_OUTPUTS = ['环境描述', '调制信号', '时间感知', '注意到的变化'] as const;
export const STEP3_WRITEBACK: Anchor = { name: 'cache_world_cursor', source: 'L652' };
/** Step 2 两项读面（L648「只有两项」；L649／L650 各一项）＋步数（L644「对话发生时：」＋L645–L654 Step 1..5）；五步名册见下。 */
export const STEP2_READS: readonly Anchor[] = [{ name: '感情四维', source: 'L649' }, { name: 'cache_attention', source: 'L650' }];
export const UPDATE_STEP_COUNT = 5;
/** `reads`／`writes` 空 ＝ 原句未载该面 ⇒ **不代填**。 */
export const UPDATE_ORDER: readonly UpdateStep[] = [
  { step: 1, owner: '感知层', reads: [{ name: '世界事件序号', source: 'L646' }, { name: 'cache_world_cursor', source: 'L646' }, { name: 'cache_attention', source: 'L647' }], writes: [], quote: '感知层读世界状态', source: ['L645', 'L646', 'L647'] },
  { step: 2, owner: '感知层', reads: STEP2_READS, writes: [], quote: '感知层读角色状态（只有两项）', source: ['L648', 'L649', 'L650'] },
  { step: 3, owner: '感知层', reads: [], writes: [STEP3_WRITEBACK], quote: '感知层产出：环境描述 + 调制信号 + 时间感知 + 注意到的变化', source: ['L651', 'L652'] },
  { step: 4, owner: '人格系统', reads: [], writes: [], quote: '人格系统执行更新（评价 → 情绪 → 感情；记忆；日记）', source: ['L653'] },
  { step: 5, owner: '模型', reads: [{ name: '断面', source: 'L654' }], writes: [], quote: '模型推演（读断面）', source: ['L654'] },
];
const OWNER_BY_STEP: readonly UpdateOrderOwner[] = ['感知层', '感知层', '感知层', '人格系统', '模型'];
function stepViolations(s: UpdateStep, i: number): string[] {
  const at = `Step ${String(i + 1)}`, out: string[] = [];
  if (s.step !== i + 1) out.push(`${at} 的位置必须是 Step ${String(i + 1)}(L645–L654 的先后)⇒ 实得 Step ${String(s.step)}`);
  if (s.owner !== OWNER_BY_STEP[i]) out.push(`${at} 归属必须＝${String(OWNER_BY_STEP[i])}(L645／L648／L651／L653／L654)⇒ 实得 ${String(s.owner)}`);
  if (s.source.length === 0) out.push(`${at} 缺资产行号 ⇒ trace 断开`);
  if (s.quote.length === 0) out.push(`${at} 引文空 ⇒ 无从逐字核`);
  for (const a of [...s.reads, ...s.writes])
    if (a.name.length === 0) out.push(`${at} 的读／写面有空名 ⇒ 不代填`);
    else if (!s.source.includes(a.source)) out.push(`${at} 的「${a.name}」标 ${a.source}，而本步只引 ${s.source.join('／')} ⇒ 本步原句未载，不许代填`);
  return out;
}
export function updateOrderViolations(steps: readonly UpdateStep[], world: { readonly pure: boolean, readonly zeroToken: boolean } = WORLD_LAYER): string[] {
  const out = steps.length === UPDATE_STEP_COUNT ? [] : [`更新顺序必须恰 ${String(UPDATE_STEP_COUNT)} 步(L644＋L645–L654「Step 1..5」)⇒ 实得 ${String(steps.length)}`];
  steps.forEach((s, i) => { out.push(...stepViolations(s, i)); });
  const s2 = steps.find((s) => s.step === 2);
  if (s2 === undefined || s2.reads.length !== STEP2_READS.length || STEP2_READS.some((r) => !s2.reads.some((x) => x.name === r.name && x.source === r.source))) out.push(`Step 2 读面必须恰两项「${STEP2_READS.map((r) => `${r.name}@${r.source}`).join('／')}」(L648「只有两项」)`);
  const s3 = steps.find((s) => s.step === 3);
  const missing = STEP3_OUTPUTS.filter((o) => s3 === undefined || !s3.quote.includes(o));
  if (missing.length > 0) out.push(`Step 3 产出必须含「${STEP3_OUTPUTS.join('＋')}」(L651)⇒ 缺「${missing.join('／')}」`);
  if (s3 === undefined || !s3.writes.some((w) => w.name === STEP3_WRITEBACK.name && w.source === STEP3_WRITEBACK.source)) out.push('Step 3 必须写回 cache_world_cursor(L652「并写回」⇒ 写回项须标 L652)');
  if (!world.pure || !world.zeroToken) out.push('世界系统必须是纯函数、零 token(L634「世界系统（纯函数，零 token）」)');
  return out;
}
export function assertUpdateOrder(steps: readonly UpdateStep[] = UPDATE_ORDER, world: { readonly pure: boolean, readonly zeroToken: boolean } = WORLD_LAYER): void {
  const violations = updateOrderViolations(steps, world);
  if (violations.length > 0) throw new Error(`更新顺序违例 ${String(violations.length)} 条：${violations.join('；')}`);
}
export interface SeqEvent { readonly seq: number, readonly kind: string }
/** Step 1 上半：`世界事件序号 > cache_world_cursor → 新的`（L646）。 */
export function freshEvents<T extends SeqEvent>(events: readonly T[], cursor: number): T[] { return events.filter((e) => e.seq > cursor); }
/** Step 1 下半：按 `cache_attention` 过滤 ⇒ 注意到的（L647）。**空集合法**（L123「若无则空」／L270「她今天没有抬头」）；白名单**未给** ⇒ 抛不代填。 */
export function noticedEvents<T extends SeqEvent>(events: readonly T[], attentionWhitelist?: readonly string[]): T[] {
  if (!Array.isArray(attentionWhitelist)) throw new Error('cache_attention 的白名单未给(世界系统 L274「cache_attention 决定她注意到什么」)⇒ 由调用方给,本件不代填');
  return events.filter((e) => attentionWhitelist.includes(e.kind));
}
