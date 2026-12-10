/**
 * core/plugin/mount-points.ts —— 功能模块**挂载点四值**(`功能模块.md` §8.3)
 * 出处逐字:L263 节标题／L265「核心已有的时基是三个」／L269–L272 表四行／L274 跨模块不变式。
 * 边界:§8.4 空壳(L286)只列三值(不含 `on_step`),本件只补 §8.3,不改 `shell-template.ts`。不取任何数值:时基个数＝「三个」逐字,挂载点个数＝表四行。
 */

/** 一条挂载点:`quote`＝资产**整行**原文(连续,不拼接);`source`＝该行行号。 */
export interface MountPoint {
  readonly point: string; readonly when: string; readonly fit: string;
  readonly quote: string; readonly source: string;
}

/** 「核心已有的时基是三个」(L265) —— 逐字取值;下方 L274 整行原文(跨模块不变式)。 */
export const CORE_TIME_BASE_COUNT = 3;
export const NO_STATE_ON_STEP_QUOTE = '> ⚠️ **带状态的更新不得锚定在 `on_step` 上** —— 这是[理论总纲](理论总纲.md) 已经立过的跨模块不变式。';
/** §8.3 表四行(L269–L272),行序照表。 */
export const MOUNT_POINTS: readonly MountPoint[] = [
  { point: 'on_step', when: '**每一次模型调用之前**', fit: '**不推荐** —— 步上的东西不许是带状态的更新', quote: '| `on_step` | **每一次模型调用之前** | **不推荐** —— 步上的东西不许是带状态的更新 |', source: 'L269' },
  { point: 'on_turn', when: '一个用户回合', fit: '收发一条消息', quote: '| `on_turn` | 一个用户回合 | 收发一条消息 |', source: 'L270' },
  { point: 'on_tick', when: '每小时', fit: '轮询外部源(日程、天气)', quote: '| `on_tick` | 每小时 | 轮询外部源(日程、天气) |', source: 'L271' },
  { point: 'on_event', when: '某个具体事件发生时', fit: '发一条通知', quote: '| `on_event` | 某个具体事件发生时 | 发一条通知 |', source: 'L272' },
];
const NAMES = MOUNT_POINTS.map((r) => r.point).join('／');

/** 四值名册违例:数量／名称次序／引文整行／trace／时机／`on_step` 的「不推荐」。 */
export function mountPointViolations(rows: readonly MountPoint[] = MOUNT_POINTS): readonly string[] {
  const out: string[] = [];
  if (rows.length !== MOUNT_POINTS.length) out.push(`挂载点必须恰 ${String(MOUNT_POINTS.length)} 项(§8.3 表四行),实际 ${String(rows.length)} 项`);
  else if (rows.map((r) => r.point).join('／') !== NAMES) out.push(`挂载点名称或次序不合 §8.3(应为 ${NAMES})`);
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    if (seen.has(row.point)) out.push(`挂载点重复登记:「${row.point}」`);
    seen.add(row.point);
    const expect = MOUNT_POINTS.find((r) => r.point === row.point) ?? MOUNT_POINTS[0];
    if (row.source !== expect.source) out.push(`trace 断开:第 ${String(i + 1)} 项 source 应为「${expect.source}」,实际「${row.source}」`);
    if (!row.quote.trim().startsWith('|') || (row.quote.match(/\|/g) ?? []).length !== 4) out.push(`引文跨行或列数不对:第 ${String(i + 1)} 项「${row.point}」`);
    if (row.when !== expect.when) out.push(`时机列必须逐字取表:第 ${String(i + 1)} 项「${row.point}」应为「${expect.when}」`);
    if (row.point === 'on_step' && !row.fit.includes('不推荐')) out.push('on_step 的 fit 必须含「不推荐」(L269)');
  });
  return out;
}

export function assertMountPoints(rows: readonly MountPoint[] = MOUNT_POINTS): void {
  const bad = mountPointViolations(rows);
  if (bad.length > 0) throw new Error(`mount-points: ${bad.join('；')}`);
}

/** 挂载点→行(真命中);表外抛、重复抛。 */
export function mountPointByPoint(point: string, rows: readonly MountPoint[] = MOUNT_POINTS): MountPoint {
  const hit = rows.filter((r) => r.point === point);
  if (hit.length === 0) throw new Error(`mount-points: 没有挂载点「${point}」(§8.3 四值)`);
  if (hit.length > 1) throw new Error(`mount-points: 挂载点「${point}」重复登记`);
  return hit[0];
}

/** L274 不变式:带状态更新挂 `on_step` ⇒ 抛;否则不抛(空表亦不抛)。 */
export function assertNoStatefulStepAnchor(entries: readonly { readonly point: string; readonly stateful: boolean }[]): void {
  const bad = entries.filter((e) => e.point === 'on_step' && e.stateful);
  if (bad.length > 0) throw new Error(`mount-points: 带状态的更新不得锚定在 on_step 上(L274),违例 ${String(bad.length)} 条`);
}
