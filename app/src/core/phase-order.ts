/**
 * core/phase-order.ts —— **轮内相位**(附录 §8 的逐相位语义)
 *
 * 出处:`team/spec-stage3-appendix.md` **§8**(源 `刺激与接口` §5.13.0 L1064–1102;
 * 附录明确:相位表**属未转述、不是未载**,本轮已补)＋ `team/spec-stage3.md` §2.2 / §4。
 *
 * ## 附录 §8 表直接给出的语义(逐相位:谁跑 / 读什么 / 写什么)
 * | 相位 | 谁跑 | 读 | 写 |
 * |---|---|---|---|
 * | A | 感知层 | 世界(天气/时段/潮汐/事件 ＋ `world_seq`)· 时钟 · 感情四维 · 两个缓存 | 环境描述 · 调制信号 · 注意到的事件 · `cache_world_cursor` |
 * | B | 记忆 | `cache_attention` · 情绪 · 输入 | 检索结果(注入 · 评价) |
 * | C | 评价 | 输入 · A 的产出 · B 的产出 · 情绪 · 感情 · 档案 | 评价六维 · `appr_importance` |
 * | D | 情绪 → 感情 → 派生 → 表达 | C 的产出 · 上轮位移 · B 的产出 · A 的调制 · 档案 | 情绪十维 · 感情六维 · 派生量 · 表达六维 |
 * | E | 断面组装 | A–D 的全部产出 ＋ 档案基线 | 断面 |
 * | F | 模型 | 断面 | 七条写回 |
 * | G | 记忆 · 情绪窗口 | F 的写回 · D 的产出 | 记忆条目 · 情绪滑动窗口 `win_` |
 *
 * ## 三条关系(原文标注)与两条不变量
 * A 必须在 C 之前;A 不能在 D 之后;D 内序＝情绪→感情→派生→表达;G 与 F 分开;
 * ① 相位顺序确定性(同输入重跑逐位相同);② **相位不是时基** —— 本文件**不接收任何时间输入**。
 */

import { fingerprintOf } from './compile/fingerprint.js';
import type { PhaseId, PhaseRunResult, PhaseSpec, PhaseTraceEntry } from '../types/numeric.js';

/** D 的内部顺序(**文档载明**,固定)。 */
export const D_INTERNAL_ORDER: readonly string[] = ['情绪', '感情', '派生', '表达'];

/** 相位全序(满足全部已载约束;其余相对位置由本文件声明,见回报的待确认项)。 */
export const PHASE_ORDER: readonly PhaseId[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

/** 一轮开始时**已经在场**的键(上一轮的产物 / 宿主输入);供「不许读别人当前值」的机检使用。 */
export const INITIAL_STATE_KEYS: readonly string[] = [
  '世界',
  '时钟',
  '感情四维',
  '缓存一',
  '缓存二',
  '输入',
  '档案',
  'cache_attention',
  '情绪',
  '上轮位移',
  '档案基线',
];

/** 七个相位的声明(逐字对附录 §8 的表)。 */
export const PHASE_SPECS: readonly PhaseSpec[] = [
  {
    id: 'A',
    label: '感知层(附录 §8)',
    reads: ['世界', '时钟', '感情四维', '缓存一', '缓存二'],
    writes: ['环境描述', '调制信号', '注意到的事件', 'cache_world_cursor'],
  },
  {
    id: 'B',
    label: '记忆(附录 §8)',
    reads: ['cache_attention', '情绪', '输入'],
    writes: ['检索结果'],
  },
  {
    id: 'C',
    label: '评价(附录 §8)',
    reads: ['输入', '环境描述', '调制信号', '注意到的事件', '检索结果', '情绪', '感情四维', '档案'],
    writes: ['评价六维', 'appr_importance'],
  },
  {
    id: 'D',
    label: '情绪 → 感情 → 派生 → 表达(附录 §8;内部顺序固定)',
    reads: ['评价六维', '上轮位移', '检索结果', '调制信号', '档案'],
    writes: ['情绪十维', '感情六维', '派生量', '表达六维'],
  },
  {
    id: 'E',
    label: '断面组装(附录 §8)',
    reads: ['环境描述', '检索结果', '评价六维', '情绪十维', '感情六维', '派生量', '表达六维', '档案基线'],
    writes: ['断面'],
  },
  {
    id: 'F',
    label: '模型(附录 §8;G 与 F 必须分开)',
    reads: ['断面'],
    writes: ['七条写回'],
  },
  {
    id: 'G',
    label: '记忆 · 情绪窗口(附录 §8)',
    reads: ['七条写回', '情绪十维'],
    writes: ['记忆条目', 'win_'],
  },
];

/** 按**已载约束**复核一个相位顺序,返回违约项(空＝无违约)。 */
export function validatePhaseOrder(order: readonly PhaseId[]): readonly string[] {
  const findings: string[] = [];
  const position = new Map<PhaseId, number>();
  order.forEach((phase, index) => position.set(phase, index));

  const missing = (['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const).filter((phase) => !position.has(phase));
  if (missing.length > 0) {
    findings.push(`缺少相位:${missing.join(', ')}`);
    return findings;
  }
  const indexA = position.get('A') ?? -1;
  const indexC = position.get('C') ?? -1;
  const indexD = position.get('D') ?? -1;
  const indexF = position.get('F') ?? -1;
  const indexG = position.get('G') ?? -1;
  if (!(indexA < indexC)) findings.push('违反:A 必须在 C 之前');
  if (indexA > indexD) findings.push('违反:A 不能在 D 之后');
  if (!(indexF < indexG)) findings.push('违反:G 与 F 分开(F 在 G 之前)');
  return findings;
}

/** 检查各相位的读取是否**只来自**初始输入或**更早**相位的写入(=违反「读别人当前值」)。 */
export function validatePhaseDependencies(
  order: readonly PhaseId[],
  specs: readonly PhaseSpec[],
  initialKeys: readonly string[] = INITIAL_STATE_KEYS,
): readonly string[] {
  const findings: string[] = [];
  const available = new Set(initialKeys);
  for (const phase of order) {
    const spec = specs.find((item) => item.id === phase);
    if (spec === undefined) continue;
    for (const key of spec.reads) {
      if (!available.has(key)) {
        findings.push(`${phase} 读了尚未写入的键 ${key}(隐式先后依赖)`);
      }
    }
    for (const key of spec.writes) {
      if (available.has(key)) {
        findings.push(`${phase} 重复写入已存在的键 ${key}`);
      }
      available.add(key);
    }
  }
  return findings;
}

/** 桩:对**声明输入**做确定性摘要(不含任何未载语义)。 */
function stubResult(phase: PhaseId, state: Readonly<Record<string, string>>, spec: PhaseSpec): string {
  const inputs = spec.reads.map((key) => `${key}=${state[key] ?? ''}`);
  return fingerprintOf({ phase, inputs });
}

/** 跑一轮相位。**纯确定性**:无时间、无随机、无 IO。 */
export function runPhases(
  state: Readonly<Record<string, string>>,
  options?: {
    readonly order?: readonly PhaseId[];
    readonly specs?: readonly PhaseSpec[];
    readonly numericSteps?: Readonly<Record<string, string>>;
  },
): PhaseRunResult {
  const order = options?.order ?? PHASE_ORDER;
  const specs = options?.specs ?? PHASE_SPECS;
  const trace: PhaseTraceEntry[] = [];
  const findings: string[] = [...validatePhaseOrder(order)];
  findings.push(...validatePhaseDependencies(order, specs));

  const working: Record<string, string> = { ...state };
  // position ＝**相位位置序号**(单次运行内的排序),**不参与时间换算**、不是轮次计数。
  let position = 0;
  for (const phase of order) {
    const spec = specs.find((item) => item.id === phase);
    if (spec === undefined) continue;
    const enter = position;
    position += 1;
    const substeps = phase === 'D' ? D_INTERNAL_ORDER : [];
    const result =
      phase === 'D'
        ? fingerprintOf({
            phase,
            steps: D_INTERNAL_ORDER.map((step) => options?.numericSteps?.[step] ?? `undetermined:${step}`),
          })
        : stubResult(phase, working, spec);
    for (const key of spec.writes) {
      working[key] = result;
    }
    trace.push({ phase, enter, leave: position, result, substeps });
    position += 1;
  }

  return { order: [...order], dInternalOrder: [...D_INTERNAL_ORDER], trace, findings };
}
