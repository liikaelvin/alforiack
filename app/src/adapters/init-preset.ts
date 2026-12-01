/**
 * adapters/init-preset.ts —— **初始化接线**（`w2`）：`/init` 路由族＝`presetOf(bits)`＋`applyGain` 产草稿；「确认」＝`confirmDraft` 一次原子提升
 * 依据：`team/AXIS-usage.md` §0（七屏 1–5）／`team/spec-preset-gen.md` §2（26 实值＋3 待定）、§3（偏移不越零）、§4（函数形状）。
 * 硬口径：① 正式值只经 `draft-store.confirmDraft` 落 `snapshot.json`（本件不自己写断面）；② 预览＝**26 实值＋3 待定名**，待定项**不出现在 values**、不以 0／0.5 冒充；
 * ③ 条数不手写（取 `draft-store` 常量，与 spec §2 同源，不符即抛）；④ **不新增写入口**（草稿写／丢、提升寄在既有 `POST /init/archive`／`/init/restart`／`/init/confirm`）；⑤ 轴数与轴名从 `app/data/preset-axis.json` 读（不写死 10、不写死 S1…S10）。⚠️ 本件**不重算**数值：值全来自 `core/init/preset-gen.ts`。
 */
import { readFileSync } from 'node:fs';
import { applyGain, presetOf, type Pole, type PresetValue } from '../core/init/preset-gen.js';
import { PRESET_PENDING_COUNT, PRESET_VALUE_COUNT, confirmDraft, discardDraft, readDraft, writeDraft, type Draft, type DraftDiscard, type DraftPromotion, type DraftWrite } from './draft-store.js';
import { SNAPSHOT_FILE } from '../core/snapshot.js';
import type { ServiceRoute } from './local-service.js';

const AXES = (JSON.parse(readFileSync('app/data/preset-axis.json', 'utf8')) as { readonly axes: readonly { readonly id: string }[] }).axes;
export const AXIS_IDS: readonly string[] = AXES.map((axis) => axis.id);
export const PENDING_NOTE = '这 3 项**待裁**：只给参数名、**不给值**（不出现在 values 里，不以 0／0.5 冒充；spec §2 末）';
export interface PresetPreview { // 预览的形状（七屏 4）：26 实值 ＋ 3 待定**名字**（`pendingNote` 明说"不给值"）
  readonly classId: string; readonly version: string; readonly values: Readonly<Record<string, PresetValue>>; readonly valueCount: number;
  readonly pending: readonly string[]; readonly pendingCount: number; readonly pendingNote: string;
}
/** 极性串 `"LRLR…"` ⇒ `bits`；长度／字母不对 ⇒ 抛（**不猜默认极性**）。 */
export function bitsOf(text: string): Pole[] {
  const chars = [...text];
  if (chars.length !== AXIS_IDS.length) throw new Error(`bits 长度 ${chars.length} ≠ 轴数 ${AXIS_IDS.length}：「${text}」（轴表＝app/data/preset-axis.json）`);
  return chars.map((ch, index) => { if (ch !== 'L' && ch !== 'R') throw new Error(`bits 第 ${index + 1} 位不是 L／R：「${ch}」`); return ch; });
}
/** 增益串 `"S1:1,S2:0.5"` ⇒ 映射；**未知轴名即抛**（`applyGain` 对未知轴静默取 0，本件不让它静默）。 */
export function gainsOf(text: string | undefined): Record<string, number> {
  const gains: Record<string, number> = {};
  for (const pair of (text ?? '').split(',')) {
    if (pair.trim() === '') continue;
    const [axisId, raw] = pair.split(':');
    const gain = Number(raw);
    if (!Number.isFinite(gain)) throw new Error(`增益「${axisId}」不是有限数：「${String(raw)}」`);
    gains[axisId] = gain;
  }
  return gains;
}/** 条数与互斥自检（fail loud）：26／3 与 spec §2 同源；待定项**不得**出现在 values 里。 */
function counted(preset: { readonly values: Readonly<Record<string, PresetValue>>; readonly pending: readonly string[]; readonly classId: string; readonly version: string }): PresetPreview {
  const valueCount = Object.keys(preset.values).length, pendingCount = preset.pending.length;
  if (valueCount !== PRESET_VALUE_COUNT) throw new Error(`[init-preset] 实值条数 ${valueCount} ≠ ${PRESET_VALUE_COUNT}（spec §2）`);
  if (pendingCount !== PRESET_PENDING_COUNT) throw new Error(`[init-preset] 待定条数 ${pendingCount} ≠ ${PRESET_PENDING_COUNT}（spec §2）`);
  const leaked = preset.pending.filter((id) => Object.prototype.hasOwnProperty.call(preset.values, id));
  if (leaked.length > 0) throw new Error(`[init-preset] 待定项被填了值：${leaked.join('／')}（不许以 0／0.5 冒充）`);
  return { classId: preset.classId, version: preset.version, values: preset.values, valueCount, pending: preset.pending, pendingCount, pendingNote: PENDING_NOTE };
}
/** 七屏 4 的预览：`presetOf(bits)`；给了增益再过 `applyGain`（越零由它抛）。**未知轴名即抛**（`applyGain` 对未知轴静默取 0，本件不让它静默）。 */
export function presetPreview(bits: readonly Pole[], gains?: Readonly<Record<string, number>>): PresetPreview {
  for (const axisId of Object.keys(gains ?? {})) if (!AXIS_IDS.includes(axisId)) throw new Error(`增益轴名「${axisId}」不在轴表内（${AXIS_IDS.join('／')}）`);
  const preset = presetOf(bits);
  return counted(gains === undefined || Object.keys(gains).length === 0 ? preset : { ...preset, values: applyGain(preset.values, gains, bits) });
}
/** 草稿文件与断面同目录（**团队构造**：草稿是同一屏可丢的中间态；调用方可显式覆盖）。 */
export function draftPathOf(snapshotPath: string): string {
  const cut = Math.max(snapshotPath.lastIndexOf('/'), snapshotPath.lastIndexOf('\\'));
  return cut <= 0 ? fail(`断面路径无目录（${snapshotPath}）：草稿路径无从推导，请显式给 draftPath`) : `${snapshotPath.slice(0, cut)}/draft.json`;
}
const fail = (message: string): never => { throw new Error(message) };
/** 两个路径的落点：断面默认＝既有 `SNAPSHOT_FILE`；草稿默认＝同目录 `draft.json`。 */
export function presetPaths(config: { readonly draftPath?: string; readonly snapshotPath?: string }): { readonly draftPath: string; readonly snapshotPath: string } {
  const snapshotPath = config.snapshotPath ?? SNAPSHOT_FILE;
  return { snapshotPath, draftPath: config.draftPath ?? draftPathOf(snapshotPath) };
}
/** 预览 ⇒ 草稿对象（`classId`＋`preset-gen/v2`＋26 值＋3 待定）：**与预览逐字同源**，确认时不重算。 */
const draftOf = (preview: PresetPreview): Draft => ({ classId: preview.classId, preset: { version: preview.version, values: preview.values, pending: preview.pending } });
/** 七屏 1–4 落草稿（**可无限覆盖**）：寄在既有 `POST /init/archive` 里，**不新增写入口**。 */
export function writePresetDraft(draftPath: string, bits: readonly Pole[], gains?: Readonly<Record<string, number>>): { readonly preview: PresetPreview; readonly write: DraftWrite } {
  const preview = presetPreview(bits, gains);
  return { preview, write: writeDraft(draftPath, draftOf(preview)) };
}
/**
 * `POST /init/archive` 的**可选** `preset` 段（省略 ⇒ 与改前逐字相同）：产草稿并回预览。
 *
 * ## B 单返工：草稿里**另两样也随行**（verifier §2②／§5.2 选项 a）
 * 「确认」要一次写三样（死档案＋初始记忆＋26 值，`draft-store.ts` 硬口径⑦）⇒ 只写 `preset` 的草稿在
 * `POST /init/confirm` 必被拒（`草稿缺 archive`），于是"带预设草稿 → 确认 → 断面有 `classId` → 十轴可读"这条链断了。
 * 本函数因此**原样携带**调用方给的两段（`archive`＝6 项死档案表单；`prose`＝自由散文）：
 * **只搬不造、不做语义校验**（校验留给「确认」，与 `writeDraft` 的既有纪律一致）；没给的段**保留草稿里原有那份**
 * （不因这次没带就抹掉）。省略两段 ⇒ 草稿形状与改前逐字相同。
 */
export function writePresetDraftFromBody(draftPath: string, raw: unknown, carry: { readonly archive?: unknown; readonly prose?: unknown } = {}): { readonly written: boolean; readonly preview: PresetPreview | null; readonly chars: number; readonly carried: readonly string[]; readonly reason: string | null } {
  if (raw === undefined || raw === null) return { written: false, preview: null, chars: 0, carried: [], reason: '未带 preset 段（不改草稿）' };
  const body = raw as { readonly bits?: unknown; readonly gains?: unknown };
  const preview = presetPreview(bitsOf(String(body.bits ?? '')), gainsOf(typeof body.gains === 'string' ? body.gains : undefined));
  const existing = readDraft(draftPath) ?? {};
  const carried: string[] = [];
  const merged: Record<string, unknown> = { ...draftOf(preview) };
  for (const key of ['archive', 'prose'] as const) {
    const value = carry[key];
    if (value !== undefined && value !== null) { merged[key] = value; carried.push(key); }
    else if (existing[key] !== undefined) { merged[key] = existing[key]; carried.push(`${key}（沿用草稿原值）`); }
  }
  const write = writeDraft(draftPath, merged as Draft);
  return { written: true, preview, chars: write.chars, carried, reason: null };
}
/** 七屏 5 的**确认**：草稿在 ⇒ `confirmDraft` 一次原子提升；草稿不在 ⇒ 如实 `promoted:false`（**不为老数据发明 classId**）。 */
export function promoteAtConfirm(draftPath: string, snapshotPath: string): { readonly promoted: boolean; readonly promotion: DraftPromotion | null; readonly reason: string | null } {
  if (readDraft(draftPath) !== null) return { promoted: true, promotion: confirmDraft(draftPath, snapshotPath), reason: null };
  return { promoted: false, promotion: null, reason: `草稿不存在（${draftPath}）：本次确认不提升断面（缺 classId 不默认某类，需重新初始化）` };
}
/** 七屏「重来」（既有 `POST /init/restart`）：草稿可丢，缺文件不算错。 */
export function discardPresetDraft(draftPath: string): DraftDiscard { return discardDraft(draftPath) }
/**
 * **B 单**：`GET /init/radar` 要的"当前草稿的真实值"——草稿里的 `preset.values` 逐项搬出（**只读**）。
 * - 没有草稿 ⇒ `present:false` ＋ 可读原因（**位置未定＝`null`，不是 0**）；
 * - 有草稿但没有 `preset.values`（老草稿／手写草稿）⇒ `present:true` 但 `values:{}`，原因写明；
 * - 坏草稿 ⇒ **抛**（不静默当空：那样会把"读不出"画成"未定"）。
 */
export function draftPositionsOf(draftPath: string): {
  readonly present: boolean;
  readonly draftPath: string;
  readonly classId: string | null;
  readonly values: Readonly<Record<string, number>>;
  readonly reason: string | null;
} {
  const draft = readDraft(draftPath);
  if (draft === null) return { present: false, draftPath, classId: null, values: {}, reason: `没有草稿（${draftPath}）⇒ 位置未定（null，不按 0 顶）` };
  const classId = typeof draft['classId'] === 'string' ? (draft['classId'] as string) : null;
  const preset = draft['preset'];
  const raw = typeof preset === 'object' && preset !== null ? (preset as { readonly values?: unknown }).values : undefined;
  const values: Record<string, number> = {};
  if (typeof raw === 'object' && raw !== null) {
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) if (typeof value === 'number' && Number.isFinite(value)) values[key] = value;
  }
  const count = Object.keys(values).length;
  return {
    present: true,
    draftPath,
    classId,
    values,
    reason: count === 0 ? `草稿有、但 preset.values 里没有任何有限数值（${draftPath}）⇒ 位置未定（null，不按 0 顶）` : null,
  };
}
/**
 * `GET /init/preview`（**只读**、不落盘、无写入口）：查询 `bits`（必填）＋ `gains`（可选）。
 *
 * ## B 单返工：缺参／错参**不经 500 信封**（verifier §2④ 实测裸打 `/init/preview` ＝ 500）
 * 判据原文＝「11 条 init 路由**零 500**」。缺 `bits`／`bits` 不是 10 位 L·R／增益轴名不在轴表——这些都是
 * **调用方给错参数**，回 `200` ＋ `{ ok:false, refused:true, status:'bad-request', reason, required }`：
 * 拒绝照样可见（`refused:true` ＋ 点名缺什么），但不把参数错报成服务端故障。**不补默认极性、不猜。**
 * 只兜这一层参数错；`presetPreview` 内部的生成器自检若抛（真故障）同样落成 `refused`＋原文 reason，不静默吞。
 */
export function buildPresetPreviewRoute(config: { readonly draftPath?: string; readonly snapshotPath?: string }): ServiceRoute {
  return { method: 'GET', path: '/init/preview', handler: (request) => {
    const paths = presetPaths(config);
    try {
      const preview = presetPreview(bitsOf(request.query['bits'] ?? ''), gainsOf(request.query['gains']));
      return { note: '七屏 4：预览（**只读**；值来自 preset-gen/v2 的 presetOf＋applyGain）', ok: true, ...preview, paths, draftOnly: true, confirms: 'POST /init/confirm', writes: 'none' };
    } catch (error) {
      return {
        note: '七屏 4：预览（**只读**）——本次请求的参数不成立，未产出任何预览',
        ok: false,
        refused: true,
        status: 'bad-request',
        reason: error instanceof Error ? error.message : String(error),
        required: { bits: '10 轴极性串（每轴 L 或 R）', gains: '可选，形如 "S1:1,S2:0.5"（轴名须在 app/data/preset-axis.json 的轴表内）' },
        paths,
        draftOnly: true,
        confirms: 'POST /init/confirm',
        writes: 'none',
      };
    }
  } };
}
