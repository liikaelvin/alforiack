/**
 * core/world/time-perception-layers.ts —— **时间感知三层**(`世界系统.md` §6.3)
 *
 * 出处(逐字;`quote` 一律**单行连续**原文,不拼接):
 * - L540「## 6.3 时间感知三层」
 * - L544「| **休眠感知** | 会话开始时 | 上次休眠时间 + 休眠时长 |」
 * - L545「| **心跳节律** | **每次模型调用前(步)** | 当前时间 + 会话开始时间 + 距上次心跳 |」
 * - L546「| **生命周期锚定** | 会话切换时 | 记录休眠时间戳 |」
 * - L552「> **时基写清:**这里的 `心跳节律` 触发在**步**上(一次模型调用),」
 *
 * 期望值**不取自名册**：校验一律比本件 `TIME_PERCEPTION_ASSET_*` 段（原 `./time-perception-truth.js`，已并入），故整表同步漂移会红。
 *
 * 边界:本件**不登记**主观时长／时间感知系数(`感情更新机制.md` §10 ＝ `core/numeric/time-perception.ts`),
 * 也**不登记**感知层跑的「轮」时基(`刺激与接口.md` §2.3.1);只登记 §6.3 这张三层表的三列。
 * 不取任何数值:层数＝表三行;触发时机／注入内容逐字取表;表外未载的一律不补。
 */
// ───────── 承接原 `core/world/time-perception-truth.ts`（33 行；WLD 合并单已删源）─────────
// 原件头注（逐字保留，仅「分居两处」一句按合并后现状订正）：时间感知三层的**资产真值**（`世界系统.md` §6.3 逐字）。
// 为什么要单列一段：名册 `TIME_PERCEPTION_LAYERS` 是**被测件**；若期望值也取自它，则整表同步漂移
// （三层一起改名／改引文而资产未动）不会被任何函数抓到（`verify-partial-7.md` 第四节 3 的残余）。
// 合并后：真值仍**独立成段**（常量逐字来自资产），`timePerceptionViolations` 一律比这几条常量，不取名册。
// 行锚：L540「## 6.3 时间感知三层」；L544／L545／L546 三层整行；L552 步锚句。不取任何数值。
export interface TimePerceptionTruthRow {
  readonly layer: string;
  readonly source: string;
  readonly quote: string;
  readonly trigger: string;
  readonly injects: string;
}
/** 节名所在行（L540）。 */
export const TIME_PERCEPTION_ASSET_SECTION = '## 6.3 时间感知三层';
/** 三层表真值（L544／L545／L546，逐行整行）。 */
export const TIME_PERCEPTION_ASSET_ROWS: readonly TimePerceptionTruthRow[] = [
  { layer: '休眠感知', source: 'L544', trigger: '会话开始时', injects: '上次休眠时间 + 休眠时长', quote: '| **休眠感知** | 会话开始时 | 上次休眠时间 + 休眠时长 |' },
  { layer: '心跳节律', source: 'L545', trigger: '每次模型调用前(步)', injects: '当前时间 + 会话开始时间 + 距上次心跳', quote: '| **心跳节律** | **每次模型调用前(步)** | 当前时间 + 会话开始时间 + 距上次心跳 |' },
  { layer: '生命周期锚定', source: 'L546', trigger: '会话切换时', injects: '记录休眠时间戳', quote: '| **生命周期锚定** | 会话切换时 | 记录休眠时间戳 |' },
];
/** 步锚真值：L552 整行 ＋ 它指向的层名。 */
export const TIME_PERCEPTION_ASSET_STEP_QUOTE = '> **时基写清:**这里的 `心跳节律` 触发在**步**上(一次模型调用),';
export const TIME_PERCEPTION_ASSET_STEP_LAYER = '心跳节律';


export interface TimePerceptionLayer {
  readonly layer: string;
  readonly trigger: string;
  readonly injects: string;
  /** 本层所在**资产表行**行号。 */
  readonly source: string;
  /** 该行的连续逐字原文（含表管，整行）。 */
  readonly quote: string;
}
export const TIME_PERCEPTION_LAYER_COUNT = TIME_PERCEPTION_ASSET_ROWS.length;
export const STEP_ANCHORED_LAYER = TIME_PERCEPTION_ASSET_STEP_LAYER;
export const STEP_ANCHOR_QUOTE = TIME_PERCEPTION_ASSET_STEP_QUOTE;
/** 三层名册（L544–L546 逐行;`layer` 去掉表里的 `**`,引文 `quote` 保留整行原样）。 */
export const TIME_PERCEPTION_LAYERS: readonly TimePerceptionLayer[] = [
  { layer: '休眠感知', trigger: '会话开始时', injects: '上次休眠时间 + 休眠时长', source: 'L544', quote: '| **休眠感知** | 会话开始时 | 上次休眠时间 + 休眠时长 |' },
  { layer: '心跳节律', trigger: '每次模型调用前(步)', injects: '当前时间 + 会话开始时间 + 距上次心跳', source: 'L545', quote: '| **心跳节律** | **每次模型调用前(步)** | 当前时间 + 会话开始时间 + 距上次心跳 |' },
  { layer: '生命周期锚定', trigger: '会话切换时', injects: '记录休眠时间戳', source: 'L546', quote: '| **生命周期锚定** | 会话切换时 | 记录休眠时间戳 |' },
];
export function timePerceptionViolations(rows: readonly TimePerceptionLayer[] = TIME_PERCEPTION_LAYERS): string[] {
  const out: string[] = [];
  if (rows.length !== TIME_PERCEPTION_LAYER_COUNT) out.push(`时间感知三层应为恰 ${String(TIME_PERCEPTION_LAYER_COUNT)} 层(世界系统.md L544–L546),收到 ${String(rows.length)}`);
  const names = TIME_PERCEPTION_ASSET_ROWS.map((row) => row.layer).join('／');
  if (rows.map((row) => row.layer).join('／') !== names) out.push(`层名或次序与资产逐行不符:应为 ${names}`);
  rows.forEach((row, i) => {
    const truth = TIME_PERCEPTION_ASSET_ROWS[i];
    if (truth === undefined) return;
    if (row.source !== truth.source) out.push(`第 ${String(i + 1)} 层资产行号应为 ${truth.source}(trace 断开),收到「${row.source}」`);
    if (row.quote !== truth.quote) out.push(`第 ${String(i + 1)} 层引文与资产 ${truth.source} 整行不全等(不逐字包含本行:层名／触发时机／注入内容)`);
    if (row.trigger !== truth.trigger || row.injects !== truth.injects) out.push(`第 ${String(i + 1)} 层触发时机／注入内容与资产 ${truth.source} 表列不符:应为「${truth.trigger}」／「${truth.injects}」`);
    const cross = TIME_PERCEPTION_ASSET_ROWS.filter((base, j) => j !== i && row.quote.includes(base.quote));
    if (cross.length > 0) out.push(`第 ${String(i + 1)} 层引文跨行(含「${cross[0].layer}」整行原文):引文必须是单行连续原文,不拼接`);
  });
  const step = rows.filter((row) => row.quote.includes('步'));
  if (step.length !== 1) out.push(`挂在「步」上的层应恰 1 层(世界系统.md L552),收到 ${String(step.length)}`);
  else if (step[0].layer !== STEP_ANCHORED_LAYER) out.push(`挂在「步」上的应是「${STEP_ANCHORED_LAYER}」(L552),收到「${step[0].layer}」`);
  return out;
}
export function assertTimePerceptionLayers(rows: readonly TimePerceptionLayer[] = TIME_PERCEPTION_LAYERS): void {
  const violations = timePerceptionViolations(rows);
  if (violations.length > 0) throw new Error(violations.join('；'));
}
export function layerByTrigger(trigger: string, rows: readonly TimePerceptionLayer[] = TIME_PERCEPTION_LAYERS): TimePerceptionLayer {
  const hit = rows.filter((row) => row.trigger === trigger);
  if (hit.length === 0) throw new Error(`时间感知三层里没有触发时机「${trigger}」这一层(世界系统.md L544–L546)`);
  if (hit.length > 1) throw new Error(`触发时机「${trigger}」重复登记:每层只在表里出现一次`);
  return hit[0];
}
