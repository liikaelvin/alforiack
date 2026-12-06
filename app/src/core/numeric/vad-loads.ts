/**
 * core/numeric/vad-loads.ts —— 读 VAD 唤醒**负载表**（单一事实源：`app/data/vad-loads.json`）
 *
 * 〔deps-fix〕本件自 `adapters/vad-loads.ts` **整体搬入 core**（不是重写一份）：读的是**一份数据件**、
 * 无装配上下文，且 `core/derive/**` 与 `cli/init-first.ts`、`adapters/{draft-store,entry-pipeline}.ts`
 * 都直接调它 ⇒ 由 core 拥有这份读口，adapters 反向引用 core（允许方向）。
 * 原 `adapters/vad-loads.ts` 保留为**转发**（`export *`），既有 import 路径与产物一字不变。
 *
 * 口径：所有者 2026-10-16「往代码方面落实」；公式
 * `emo_arousal = clamp(0.55 + Σ 负载ᵢ × (dimᵢ − 静息ᵢ), 0, 1)`。
 * 本文件**只搬运**文件里的数：`loads` 八项与 `_meta.baseline.arousal_resting` ⇒ 返回
 * `{ loads, resting }`。**代码里不重写任何数值**（0.55 也只从文件读）。
 *
 * 数值纪律（R9，fail loud）：缺文件／坏 JSON／根不是对象／缺 `loads`／`loads` 空或不含数值项／
 * **八维不全（少任一维）**／**出现未知维（含多余维）**／缺 `_meta.baseline.arousal_resting`／
 * 任一项非有限数值 ⇒ **抛错并点名**，不给默认值、不按缺省算。
 * `variants.pure_additive` 是**对照用**，本文件**不读、不导出**。
 */
import { existsSync, readFileSync } from 'node:fs';

/** 负载表（仓库相对路径；只给自跑／测试换路径）。 */
export const VAD_LOADS_FILE = 'app/data/vad-loads.json';

/** 一次读取的结果：维度键→负载，加唤醒基线。 */
export interface VadLoads {
  readonly loads: Readonly<Record<string, number>>;
  readonly resting: number;
}

/** **七维清单（写死、闭集；〔H179 v4〕「期待」维已摘除）**：上游理论排序（恐惧>愤怒/惊讶>喜悦/厌恶>悲伤>接纳，见
 *  `core/numeric/vad.ts` `AROUSAL_LOAD_ORDER`）。缺一即抛、多一即抛 —— 不按缺省补。 */
export const VAD_LOAD_DIMENSIONS: readonly string[] = Object.freeze([
  'emo_fear',
  'emo_anger',
  'emo_surprise',
  'emo_joy',
  'emo_disgust',
  'emo_sadness',
  'emo_acceptance',
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读负载表；任一必需项缺失/不是有限数值 ⇒ 抛错（点名文件与字段）。 */
export function readVadLoads(path: string = VAD_LOADS_FILE): VadLoads {
  if (!existsSync(path)) {
    throw new Error(`读不到 VAD 负载表（不补默认值）：${path}`);
  }
  let root: unknown;
  try {
    root = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`${path}：不是合法 JSON（${(error as Error).message}）`);
  }
  if (!isRecord(root)) throw new Error(`${path}：根必须是对象`);
  const rawLoads = root['loads'];
  if (!isRecord(rawLoads)) throw new Error(`${path}：缺 loads（或不是对象）—— 不补默认值`);
  const loads: Record<string, number> = {};
  for (const [key, value] of Object.entries(rawLoads)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`${path}：loads.${key} 必须是有限数值（收到 ${JSON.stringify(value)}）`);
    }
    loads[key] = value;
  }
  if (Object.keys(loads).length === 0) throw new Error(`${path}：loads 是空表 —— 拒绝继续（空表等于全程零负载）`);
  const missing = VAD_LOAD_DIMENSIONS.filter((dimension) => !Object.hasOwn(loads, dimension));
  if (missing.length > 0) {
    throw new Error(`${path}：loads 缺维度 ${missing.join('／')}（八维必须全齐：${VAD_LOAD_DIMENSIONS.join('／')}）—— 不按缺省补`);
  }
  const unknown = Object.keys(loads).filter((key) => !VAD_LOAD_DIMENSIONS.includes(key));
  if (unknown.length > 0) {
    throw new Error(`${path}：loads 含未知维度 ${unknown.join('／')}（八维闭集，多余即错）—— 拒绝继续`);
  }
  const meta = root['_meta'];
  const baseline = isRecord(meta) ? meta['baseline'] : undefined;
  const resting = isRecord(baseline) ? baseline['arousal_resting'] : undefined;
  if (typeof resting !== 'number' || !Number.isFinite(resting)) {
    throw new Error(`${path}：缺 _meta.baseline.arousal_resting（须为有限数值，收到 ${JSON.stringify(resting)}）`);
  }
  return { loads, resting };
}
