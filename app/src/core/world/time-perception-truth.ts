/**
 * core/world/time-perception-truth.ts —— 时间感知三层的**资产真值**（`世界系统.md` §6.3 逐字）
 *
 * 为什么要单独一件：名册 `TIME_PERCEPTION_LAYERS` 是**被测件**；若期望值也取自它，则整表同步漂移
 * （三层一起改名／改引文而资产未动）不会被任何函数抓到（`verify-partial-7.md` 第四节 3 的残余）。
 * 本件只放期望值，与名册分居两处；`timePerceptionViolations` 一律比本件。
 *
 * - L540「## 6.3 时间感知三层」
 * - L544「| **休眠感知** | 会话开始时 | 上次休眠时间 + 休眠时长 |」
 * - L545「| **心跳节律** | **每次模型调用前(步)** | 当前时间 + 会话开始时间 + 距上次心跳 |」
 * - L546「| **生命周期锚定** | 会话切换时 | 记录休眠时间戳 |」
 * - L552「> **时基写清:**这里的 `心跳节律` 触发在**步**上(一次模型调用),」
 *
 * 不取任何数值：行数＝L544–L546 三行；字段逐字抄表。
 */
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
