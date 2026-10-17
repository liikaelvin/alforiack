/**
 * core/perceive/manifestation.ts —— 「表现」按**量类型**分派 ＋ §六 验收条件
 *
 * 出处(逐字,行号指向原句所在行):
 * - `定义层.md` **L217**「### 「表现」这个槽位名**被重载了三次**」
 * - `定义层.md` **L223**「| **注入的**(情绪 / 感情 / 表达 / 注意力) | **给模型的指导** —— 高了低了该往哪走 | **AI** |」
 * - `定义层.md` **L224**「| **派生的**(VAD / 依恋安全 / 关系阶段) | **它被谁读** —— 没有消费者就是装饰 | **代码** |」
 * - `定义层.md` **L225**「| **观测的**(`obs_`) | **可检查的行为** —— 怎么判定 | **人** |」
 * - `定义层.md` **L231**「| 注入 | **推不出来**(见本节) |」／**L232**「| 派生 | **有人读**(派生量与动力学 1.4) |」／**L233**「| 观测 | **可计数 / 可二分**(术语表 L5) |」
 * - `定义层.md` **L747**「> **每一个状态变量,都必须有可观察的表现。**」
 *
 * 本件只落**结构**（三类、三类各自的判据、以及「每变量都要有表现」的可判面）；
 * **不写每个变量该填什么表现文字**——寄存器由调用方传入，本件不发明内容、不取数值。
 */

/** 量按「表现」分派的三类（**恰三类**，资产 L219「同一个词,在三类量上是三件事」）。 */
export type QuantityClass = '注入' | '派生' | '观测';

/** 一类量的「表现」：含义 ＋ 读者 ＋ 合格判据。 */
export interface ManifestationCriterion {
  readonly className: QuantityClass;
  readonly meaning: string;
  readonly reader: string;
  readonly criterion: string;
}

/** 「表现」三类判据表（三行，逐字取自资产 L223–L225／L231–L233）。 */
export const MANIFESTATION_CRITERIA: readonly ManifestationCriterion[] = [
  { className: '注入', meaning: '给模型的指导 —— 高了低了该往哪走', reader: 'AI', criterion: '推不出来' },
  { className: '派生', meaning: '它被谁读 —— 没有消费者就是装饰', reader: '代码', criterion: '有人读' },
  { className: '观测', meaning: '可检查的行为 —— 怎么判定', reader: '人', criterion: '可计数 / 可二分' },
];

/** 表现不成立（不是静默兜底）。 */
export class ManifestationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ManifestationError';
  }
}

/** 一条「表现」登记：变量 id ＋ 它属哪一类量。 */
export interface ManifestationEntry {
  readonly id: string;
  readonly className: QuantityClass;
}

/** 三类判据表自检：恰三行、类名互异、每行读者与判据都非空。 */
export function assertManifestationCriteria(rows: readonly ManifestationCriterion[] = MANIFESTATION_CRITERIA): number {
  const classes = rows.map((row) => row.className);
  const complete = rows.every((row) => row.meaning !== '' && row.reader !== '' && row.criterion !== '');
  if (rows.length !== 3 || new Set(classes).size !== 3 || !complete) {
    throw new ManifestationError(`三类判据表破了：行数=${String(rows.length)}／类=[${classes.join(',')}]／完整=${String(complete)}`);
  }
  return rows.length;
}

/** §六 验收条件：**每一个状态变量都必须有可观察表现**——缺的变量名原样列出（不兜底）。 */
export function assertEveryStateVariableHasManifestation(
  stateVariables: readonly string[],
  manifestations: readonly ManifestationEntry[],
): number {
  const declared = new Set(manifestations.map((entry) => entry.id));
  const unknown = manifestations.filter((entry) => !MANIFESTATION_CRITERIA.some((row) => row.className === entry.className));
  if (unknown.length > 0) {
    throw new ManifestationError(`表现登记的量类型不在三类内：${unknown.map((entry) => `${entry.id}=${entry.className}`).join('／')}`);
  }
  const missing = stateVariables.filter((id) => !declared.has(id));
  if (missing.length > 0) {
    throw new ManifestationError(`§六 破：${String(missing.length)} 个状态变量没有可观察表现 —— ${missing.join('／')}`);
  }
  return stateVariables.length;
}
