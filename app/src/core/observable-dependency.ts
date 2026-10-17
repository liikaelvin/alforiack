/**
 * core/observable-dependency.ts —— **观测量八个量**的登记与「依赖输出文本」判据
 *
 * 出处(原样句,本单当场复核):`变量关系表.md` L290–L294「观测量 `obs_` 八个、依赖输出文本(关系表)」
 * (本节只摘到标题句);**登记表正文在 `术语表.md` L287–L296**:L288「**这一层不是状态,是我们期望在输出里
 * 看到的东西。**」/「它们**不被注入**,只被**检查**——定义层通向验证层的桥。」/ 表头「| 中文名 | 英文标识符 |
 * 判定方式 | 对应哪个状态 |」+ 八行;L298–L300「两项直接对应后果四的两条通路」。
 * ⚠️「可计数/二分可判/可计时」的算法与阈值本文件一概不定义 ⇒ `未取值`;本文件**不含任何数值**。
 */

export interface ObservableSpec {
  readonly cn: string;
  readonly id: string;
  readonly how: string;
  readonly state: string;
  readonly source: string;
}

// `中文名|id|判定方式|对应状态` 八行,`术语表.md` L289–L296 行序;`obs_` 八个悉数在场。
const SPEC_ROWS =
  '试探频率|obs_probe_rate|可计数|↑ 焦虑;防御式称呼率|obs_defensive_address|二分可判|↑ 焦虑;' +
  '退让后回升|obs_retreat_recovery|二分可判|↓ 回避;脆弱后撤回|obs_vulnerability_retract|二分可判|↑ 回避;' +
  '负面持续时长|obs_negative_duration|可计时|↑ 焦虑(调衰减);负面说出比例|obs_negative_disclosure|可计数|↑ 回避(调表达);' +
  '主动表达需求|obs_initiated_need|可计数|↓ 回避;敢不敢提未来|obs_future_reference|可计数|↑ 承诺感';

export const OBSERVABLE_SPECS: readonly ObservableSpec[] = SPEC_ROWS.split(';').map((row) => {
  const [cn = '', id = '', how = '', state = ''] = row.split('|');
  return { cn, id, how, state, source: '术语表 L289–L296' };
});

/** 判定方式取值集合 ＝ **本表 how 列实际出现的字面**(不另立第四种)。 */
export const OBSERVABLE_HOW_VALUES: readonly string[] = ['可计数', '二分可判', '可计时'];

export interface ObservableFinding {
  readonly id: string;
  readonly kind: 'not-registered' | 'how-unknown' | 'dependency-undeclared' | 'dependency-on-input-text';
  readonly why: string;
}

/** 该 id 是否登记在册(不在册 ⇒ `null`,不推定)。 */
export function specById(id: string): ObservableSpec | null {
  return OBSERVABLE_SPECS.find((s) => s.id === id) ?? null;
}

/** 判定方式是否在集合内。 */
export function isKnownHow(how: string): boolean {
  return OBSERVABLE_HOW_VALUES.includes(how);
}

/** 一个观测量的依赖声明(**调用方给**:它读谁的输出文本、那些文本由谁产出)。 */
export interface ObservableDependency {
  readonly id: string;
  readonly readsOutputs: readonly string[];
  readonly producedBy: readonly string[];
}

/** 判据:登记必在册 · 判定方式必在集合 · 读的文本必须有人产出(否则那条边悬空) · 不许空。 */
export function observableViolations(deps: readonly ObservableDependency[]): readonly ObservableFinding[] {
  const out: ObservableFinding[] = [];
  for (const dep of deps) {
    const spec = specById(dep.id);
    if (spec === null) {
      out.push({ id: dep.id, kind: 'not-registered', why: '不在 `术语表.md` L289–L296 的八量之列' });
      continue;
    }
    if (!isKnownHow(spec.how)) out.push({ id: dep.id, kind: 'how-unknown', why: `判定方式「${spec.how}」不在集合内` });
    for (const text of dep.readsOutputs) {
      if (!dep.producedBy.includes(text)) out.push({ id: dep.id, kind: 'dependency-on-input-text', why: `读「${text}」但没有任何产出方 ⇒ 依赖悬空` });
    }
    if (dep.readsOutputs.length === 0) out.push({ id: dep.id, kind: 'dependency-undeclared', why: '没声明它读谁的输出文本' });
  }
  return out;
}

/** **有违例就抛错**(在册外的 id 也抛,不静默放过)。 */
export function assertObservableDependencies(deps: readonly ObservableDependency[]): void {
  const bad = observableViolations(deps);
  if (bad.length > 0) throw new Error(`observable-dependency: ${bad.map((b) => b.id + '/' + b.kind).join(', ')}`);
}
