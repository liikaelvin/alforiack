/**
 * app/src/core/init/s3.mjs —— S3 落地（首批）：原型集合 / 距离函数 / 判定阈值（形状＋可机检）
 *
 * 出处：`app/reports/init-S3-design.md`（§1 原型集合、§2 距离函数、§3 阈值、§5 可先实现什么）。
 * 本件**不给任何数值**：`q_i`／`B`／`δ_proto`／`δ_assign` 一律 `未取值`（设计 §5「缺什么」5 条全归所有者）。
 * 可实现的只有：归一化、距离 d1、以及阈值间的**相容条件**。只读；不写盘；不新增写入口。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const DATA_URL = new URL('../../../data/init-s3-prototypes.json', import.meta.url);
export const PARAMS_URL = new URL('../../../data/parameters.json', import.meta.url);

/** 设计 §1：L1 判定原型 = 4 只（四象限），顺序固定以便机检 */
export const L1_IDS = ['secure', 'anxious', 'avoidant', 'fearful'];
/** 阈值在册名单（设计 §3 三行） */
export const THRESHOLD_KEYS = ['B', 'delta_proto', 'delta_assign'];
const UNDEFINED = new Set(['未取值']);

export function isGiven(v) {
  return v !== null && v !== undefined && !(typeof v === 'string' && UNDEFINED.has(v));
}

export function loadDesign(dataUrl = DATA_URL, paramsUrl = PARAMS_URL) {
  const data = JSON.parse(readFileSync(fileURLToPath(dataUrl), 'utf8'));
  const params = JSON.parse(readFileSync(fileURLToPath(paramsUrl), 'utf8')).parameters;
  return { data, params };
}

/** 归一化：x ∈ [0,1] → u ∈ [-1,1]（中点 0.5）。越界抛错，不静默夹取。 */
export function normalize(x) {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1) {
    throw new Error(`normalize 输入越界：${String(x)}（须是 [0,1] 内的有限数）`);
  }
  return (x - 0.5) / 0.5;
}

/**
 * 坐标键名：**照抄数据件**，不在代码里另定一套；两式都写在这里，别处不再各写一套。
 * - `app/data/init-s3-prototypes.json` 的 `normalization.form` 逐字为 `u = (anx - 0.5) / 0.5, v = (avo - 0.5) / 0.5`
 *   ⇒ **归一化后坐标**键名＝`u`／`v`；同一字段里 `axes` 的 `symbol` 是 `x`／`y`、`id` 是
 *   `aff_attach_anx`／`aff_attach_avo`。
 * - **原始值**形态（未归一化）在同一 `form` 里写作 `anx`／`avo`；`app/selfcheck/check-init-s3.mjs`
 *   L54–L55 按这一形态传参 ⇒ 本函数**两式都收**，但**一次调用只认一式**（缺键／多键／混填＝报错，不给静默兜底）；
 *   两式的返回值**都是已归一化坐标**（`u/v` 式按定义已是，不再二次归一化）。
 */
export const POINT_KEY_FORMS = [
  { form: 'u/v', keys: ['u', 'v'], note: '归一化后（normalization.form 的左式）' },
  { form: 'anx/avo', keys: ['anx', 'avo'], note: '原始值（normalization.form 的右式；check-init-s3.mjs 用这一式）' },
];
/** 两轴 id 与归一化后键名的对应（照抄数据件 axes）。 */
export const AXIS_KEY_MAP = [
  { symbol: 'x', id: 'aff_attach_anx', normKey: 'u', rawKey: 'anx' },
  { symbol: 'y', id: 'aff_attach_avo', normKey: 'v', rawKey: 'avo' },
];
const EXPECTED_KEYS = POINT_KEY_FORMS.flatMap((f) => f.keys).join('或');

/** 取样本的坐标：两式都收、混填报错；不静默兜底。 */
export function pointCoords(x, who = '样本') {
  if (!x || typeof x !== 'object') throw new Error(`d1 的${who}不是对象：${String(x)}`);
  const hit = POINT_KEY_FORMS.find((f) => f.keys.every((k) => x[k] !== undefined));
  if (!hit) {
    throw new Error(`d1 的${who}键名不符：期望 ${EXPECTED_KEYS}（出处 app/data/init-s3-prototypes.json 的 normalization.form），实得 ${Object.keys(x).join(',') || '（空对象）'}`);
  }
  const stray = Object.keys(x).filter((k) => !hit.keys.includes(k));
  if (stray.length > 0) throw new Error(`d1 的${who}键名混填：认了 ${hit.form}（${hit.note}），却还带着 ${stray.join(',')}`);
  return hit.form === 'u/v' ? { u: x.u, v: x.v } : { u: normalize(x.anx), v: normalize(x.avo) };
}

/** d1：归一化欧氏距离（设计 §2 默认距离）。键名／坐标未取值 ⇒ 抛错，不得当 0 用。 */
export function d1(x, q) {
  if (!x || !q) throw new Error('d1 缺参数');
  const p = pointCoords(x, '样本');
  const ux = p.u;
  const vx = p.v;
  if (!isGiven(q.u) || !isGiven(q.v)) throw new Error(`d1 的原型坐标未取值（${JSON.stringify(q)}）⇒ 不得当 0 用`);
  return Math.hypot(ux - q.u, vx - q.v);
}

/** 象限边界 B 在 u 坐标下的位置；B 未取值 ⇒ 抛错（调用方须先判 isGiven）。 */
export function boundaryU(B) {
  if (!isGiven(B)) throw new Error(`B 未取值（${String(B)}）⇒ B_u 不可算`);
  return (B - 0.5) / 0.5;
}
