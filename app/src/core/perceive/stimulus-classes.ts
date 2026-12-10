/**
 * core/perceive/stimulus-classes.ts —— **六类刺激 × 需要模型** ＋ **六种落点(A–F) × 时间行为**（纯登记，零实现）
 *
 * 出处（`刺激与接口.md`，逐字）：**L21**「边界之外的东西一共**六类**:」／L24–29 六行（刺激源／载体／需要模型吗）；
 * **L32**「六类里,只有第一类需要模型。」；**L124**「一共有六种,前五种是**调制**,第六种是**写入**:」／
 * L128–133 六行（名／改的是什么／时间行为）；**L136–137**「A–E 是「调制」,F 是「事件」／调制不改值,只改倾向;事件写值。」
 * ＋ 总表 **L190–191**「用户消息 | A | 评价六维」「| F | 内容层(说什么)」。
 * ⚠️ 只登记名与分档：**不落任何幅度／权重／阈值／速率取值**（资产未载）。`CLASS_LANDING_CODES` 是总表按类汇总
 * 的**视图**（团队构造），逐条依据仍是总表行。
 */
import { APPRAISAL_DIMENSION_IDS } from '../numeric/appraisal-ranges.js';

export interface StimulusClass { readonly order: string; readonly name: string; readonly carrier: string; readonly needsModel: boolean; readonly sourceLine: string }
export interface LandingPoint { readonly code: string; readonly name: string; readonly whatChanges: string; readonly timeBehavior: string; readonly kind: '调制' | '事件'; readonly sourceLine: string }

/** 六类同序（L23–29）。 */
export const STIMULUS_CLASSES: readonly StimulusClass[] = [
  { order: '一', name: '用户消息', carrier: '文本', needsModel: true, sourceLine: 'L24' },
  { order: '二', name: '世界状态', carrier: '代码状态(天气 / 时段 / 潮汐 / 月相 / 事件)', needsModel: false, sourceLine: 'L25' },
  { order: '三', name: '次元壁交互', carrier: '结构化命令(投喂 / 摸摸 / 增减物品 / 上帝请求)', needsModel: false, sourceLine: 'L26' },
  { order: '四', name: '客观时间', carrier: '时钟(流逝 / 离线时长)', needsModel: false, sourceLine: 'L27' },
  { order: '五', name: '系统信号', carrier: '模型失败 / 会话开关 / 存储异常', needsModel: false, sourceLine: 'L28' },
  { order: '六', name: '管理员动作', carrier: '显式操作(唯一的权限入口)', needsModel: false, sourceLine: 'L29' },
];

/** 六种落点同序（L128–133；A–E＝调制、F＝事件，L136）。 */
export const LANDING_POINTS: readonly LandingPoint[] = [
  { code: 'A', name: '改输入', whatChanges: '评价判定的**倾向**', timeBehavior: '只作用于当前事件', kind: '调制', sourceLine: 'L128' },
  { code: 'B', name: '改基线', whatChanges: '静息值(衰减的**目标**)', timeBehavior: '持续到刺激消失', kind: '调制', sourceLine: 'L129' },
  { code: 'C', name: '改速率', whatChanges: '衰减的**时间常数**', timeBehavior: '改变恢复快慢', kind: '调制', sourceLine: 'L130' },
  { code: 'D', name: '改阈值', whatChanges: '触发**门槛**', timeBehavior: '改变"算不算大事"', kind: '调制', sourceLine: 'L131' },
  { code: 'E', name: '改表达', whatChanges: '表达六维', timeBehavior: '直接影响输出', kind: '调制', sourceLine: 'L132' },
  { code: 'F', name: '写状态', whatChanges: '直接写一个量', timeBehavior: '立即、离散', kind: '事件', sourceLine: 'L133' },
];

/** 类 × 落点代号（总表 L182–218 按类汇总；依据是总表行）。 */
export const CLASS_LANDING_CODES: Readonly<Record<string, readonly string[]>> = {
  用户消息: ['A', 'F'], 世界状态: ['A', 'B', 'C', 'D', 'E'], 次元壁交互: ['F'],
  客观时间: ['A', 'C', 'F'], 系统信号: ['F'], 管理员动作: ['F'],
};

/** 总表里落到「评价六维」的行（逐字 L190）。 */
export const APPRAISAL_LANDING_ROWS: readonly { stimulus: string; code: string; target: string }[] = [
  { stimulus: '用户消息', code: 'A', target: '评价六维' },
];

/** 登记表破了／查不到。 */
export class StimulusLandingError extends Error {
  constructor(message: string) { super(message); this.name = 'StimulusLandingError'; }
}

/** 按类名取落点（不在六类里 ⇒ 真抛）。 */
export function landingsOfStimulus(name: string): readonly LandingPoint[] {
  const codes = CLASS_LANDING_CODES[name];
  if (codes === undefined) throw new StimulusLandingError(`「${name}」不在 L21 那张六类表里`);
  return codes.map((code) => {
    const point = LANDING_POINTS.find((item) => item.code === code);
    if (point === undefined) throw new StimulusLandingError(`落点代号「${code}」不在 L124 的六种里`);
    return point;
  });
}

/** 该类落到**评价六维**的维度 id（id 取自 numeric/appraisal-ranges.ts）；无该落点 ⇒ 空。 */
export function targetDimensionsOf(name: string): readonly string[] {
  return APPRAISAL_LANDING_ROWS.some((row) => row.stimulus === name) ? [...APPRAISAL_DIMENSION_IDS] : [];
}

/** 双向断言：六类、恰一条需模型＝用户消息（L32）、六落点恰 A–F、时间行为非空、调制/事件分档对（L136）。 */
export function assertStimulusLandingTable(c: readonly StimulusClass[] = STIMULUS_CLASSES, p: readonly LandingPoint[] = LANDING_POINTS): number {
  if (c.length !== 6) throw new StimulusLandingError(`六类必须恰 6 条，实际 ${String(c.length)}`);
  const modeling = c.filter((item) => item.needsModel);
  if (modeling.length !== 1 || modeling[0]?.name !== '用户消息') throw new StimulusLandingError(`L32「只有第一类需要模型」：实际 ${String(modeling.length)} 条`);
  if (p.map((item) => item.code).join('') !== 'ABCDEF') throw new StimulusLandingError(`六落点必须恰 A–F，实际 ${p.map((item) => item.code).join('')}`);
  for (const point of p) {
    if (point.timeBehavior.trim() === '') throw new StimulusLandingError(`落点 ${point.code} 缺时间行为`);
    if (point.kind !== (point.code === 'F' ? '事件' : '调制')) throw new StimulusLandingError(`落点 ${point.code} 分档错（L136–137）`);
  }
  return c.length + p.length;
}
