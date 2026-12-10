/**
 * app/src/core/init/s3-checks.mjs —— S3 的可机检部分（纯函数；输入是参数对象，不读盘）
 *
 * 判据形态与出处见 `app/reports/init-S3-design.md` §1／§3／§5。
 * 返回 `{ ok, fails[], readings }`：不抛异常，负控制才能用同一支逻辑跑坏样本。
 */

import { L1_IDS, THRESHOLD_KEYS, isGiven, boundaryU, POINT_KEY_FORMS } from './s3.mjs';

/** 两轴名单：照抄 `app/data/init-s3-prototypes.json` 的 `axes`（`symbol`／`paramIndex`／`id` 逐字），顺序＝设计 §2 的 x／y。 */
export const AXIS_SPEC = [
  { symbol: 'x', paramIndex: 5, id: 'aff_attach_anx' },
  { symbol: 'y', paramIndex: 6, id: 'aff_attach_avo' },
];

export function inspectS3({ data, params } = {}) {
  const fails = [];
  const readings = {};
  if (!data || typeof data !== 'object') return { ok: false, fails: ['读不到 S3 数据件'], readings };
  const list = Array.isArray(params) ? params : [];

  // ① 原型集合：恰 4 只、逐位对上设计名单（改数量／改名／换序都算不符）
  const l1 = Array.isArray(data.prototypesL1) ? data.prototypesL1 : null;
  readings.l1Ids = l1 === null ? null : l1.map((p) => p && p.id);
  if (l1 === null) {
    fails.push('原型集合缺失：prototypesL1 不是数组');
  } else if (l1.length !== L1_IDS.length || readings.l1Ids.some((id, i) => id !== L1_IDS[i])) {
    fails.push(`原型集合与设计不符：期望 ${L1_IDS.join(',')}，实得 ${readings.l1Ids.join(',')}`);
  }
  // ①·补 L1 坐标标记：q 未取值时**必须**留「未取值」标记（照 init-s3-prototypes.json `qStatus` 的写法）
  if (l1 !== null) {
    readings.l1Pending = l1.filter((p) => p && !isGiven(p.q)).map((p) => p && p.id);
    for (const p of l1) {
      if (!p) continue;
      const marked = typeof p.qStatus === 'string' && p.qStatus.length > 0;
      if (!isGiven(p.q) && !marked) fails.push(`原型 ${p.id} 的坐标 q 既无取值也无「未取值」标记（qStatus）`);
    }
  }

  // ② 量纲：两轴取自 parameters.json，rangeStatus 必须 documented、区间 [0,1]、索引对得上
  const axes = Array.isArray(data.axes) ? data.axes : [];
  readings.axes = axes.map((a) => `${a.id}#${a.paramIndex}[${a.rangeStatus}]`);
  // ②·补：轴**恰两轴**且逐位对上设计（空数组／少一轴／缺 symbol 都算不符 ⇒ 不得静默通过）
  if (axes.length !== AXIS_SPEC.length) {
    fails.push(`轴数不符：设计 §2 写 ${AXIS_SPEC.length} 轴（${AXIS_SPEC.map((a) => a.id).join(',')}），实得 ${axes.length}`);
  } else if (axes.some((a, i) => a && (a.symbol !== AXIS_SPEC[i].symbol || a.paramIndex !== AXIS_SPEC[i].paramIndex || a.id !== AXIS_SPEC[i].id))) {
    fails.push(`轴与设计不符：期望 ${AXIS_SPEC.map((a) => `${a.symbol}:${a.id}#${a.paramIndex}`).join('／')}，实得 ${axes.map((a) => `${a && a.symbol}:${a && a.id}#${a && a.paramIndex}`).join('／')}`);
  }
  for (const axis of axes) {
    const row = list.find((p) => p.id === axis.id);
    if (!row) { fails.push(`量纲无据：parameters.json 里没有 ${axis.id}`); continue; }
    if (row.rangeStatus !== 'documented') fails.push(`量纲无据：${axis.id} 的 rangeStatus=${row.rangeStatus}，非 documented`);
    if (!Array.isArray(row.range) || row.range[0] !== 0 || row.range[1] !== 1) {
      fails.push(`量纲区间不符：${axis.id} 的 range=${JSON.stringify(row.range)}，设计写 [0,1]`);
    }
    if (row.index !== axis.paramIndex) fails.push(`量纲索引不符：${axis.id} 应为 #${axis.paramIndex}，实得 #${row.index}`);
  }

  // ③ 距离函数：默认 d1 必须在册且标 default；未实现的可选距离必须写理由
  const distances = Array.isArray(data.distances) ? data.distances : [];
  readings.distanceIds = distances.map((d) => d && d.id);
  const d1Row = distances.find((d) => d && d.id === 'd1');
  if (!d1Row) fails.push('距离函数缺失：没有 d1（设计 §2 的默认距离）');
  else if (d1Row.default !== true) fails.push('距离函数不符：d1 未标 default（设计 §2 写它是默认）');
  for (const d of distances) {
    if (d && d.optional === true && d.implemented !== true && !d.reason) fails.push(`可选距离 ${d.id} 未实现却没写理由`);
  }

  // ④ 阈值形状：三项必须在册（不论取没取值）
  const th = data.thresholds;
  readings.thresholdKeys = th && typeof th === 'object' ? Object.keys(th).sort() : [];
  for (const key of THRESHOLD_KEYS) {
    if (!th || typeof th !== 'object' || !(key in th)) fails.push(`阈值缺失：thresholds.${key} 不在册`);
  }

  // ⑤ 归一化口径：公式与来源必须写明（采 定义层.md L721 的 0.5 = 中点）
  const norm = data.normalization;
  if (!norm || typeof norm.form !== 'string' || !norm.form.includes('0.5')) {
    fails.push('归一化缺失或口径不含中点 0.5（设计 §3 采 L721 口径）');
  }
  readings.midpointSource = norm && norm.midpointSource ? String(norm.midpointSource).slice(0, 40) : null;
  readings.pointKeys = POINT_KEY_FORMS.map((f) => f.form).join('｜');

  // ⑥ 相容条件（设计 §3）：只在数值都给时判；B_u = 0 必须报错，不得静默通过
  readings.Bu = null;
  readings.compatChecked = false;
  readings.pending = THRESHOLD_KEYS.filter((k) => th && th[k] && !isGiven(th[k].value));
  const Bv = th && th.B ? th.B.value : undefined;
  if (isGiven(Bv)) {
    const Bu = boundaryU(Bv);
    readings.Bu = Bu;
    if (Bu === 0) {
      fails.push('边界退化：B_u = 0（B = 0.5 使象限中心无分侧），相容条件不可判 ⇒ 报错，不得静默通过');
    } else {
      readings.compatChecked = true;
      const dp = th.delta_proto && th.delta_proto.value;
      const da = th.delta_assign && th.delta_assign.value;
      if (isGiven(dp) && !(dp <= 2 * Math.abs(Bu))) fails.push(`相容条件破：δ_proto=${dp} > 2|B_u|=${2 * Math.abs(Bu)}`);
      if (isGiven(da) && !(da <= Math.abs(Bu))) fails.push(`相容条件破：δ_assign=${da} > |B_u|=${Math.abs(Bu)}`);
      if (isGiven(dp) && isGiven(da) && !(2 * Math.abs(Bu) > 2 * da)) fails.push(`自洽不变量破：2|B_u|=${2 * Math.abs(Bu)} 不 > 2δ_assign=${2 * da}`);
    }
  } else {
    for (const key of THRESHOLD_KEYS) {
      const entry = th && th[key];
      const marked = entry && typeof entry.status === 'string' && entry.status.length > 0;
      if (entry && !isGiven(entry.value) && !marked) fails.push(`阈值 ${key} 既无取值也无「未取值」标记`);
    }
  }

  return { ok: fails.length === 0, fails, readings };
}
