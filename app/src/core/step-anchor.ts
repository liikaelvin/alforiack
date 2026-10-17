/**
 * core/step-anchor.ts —— **「凡带状态的更新,不得锚定在「步」上」**的可执行判据
 *
 * 出处（原样句）：`刺激与接口.md` **L1206**「### 一条推论:凡带状态的更新,不得锚定在「步」上」；
 * **L1210**「步:读状态、注入、安全判定 ｜ 步:写情绪、写感情、写记忆」；
 * **L1214–L1215**「> **判据很简单**:如果一个更新**在同一个用户回合里执行两次会得到不同结果**,
 * > 那它就不能挂在「步」上。」
 *
 * 判据的落地形态＝**同输入跑两遍、读两遍结果**：结果不同 ⇒ 这个更新式锚定在「步」上。
 * ⚠️ 本文件**不含任何数值**（没有 Δt、没有轮数）；「同一份输入」由调用方原样交进来。
 */

/** 判据原样句（`刺激与接口.md` L1214–L1215）。 */
export const STEP_ANCHOR_JUDGEMENT = '如果一个更新在同一个用户回合里执行两次会得到不同结果，那它就不能挂在「步」上';

/** 判据的探针：一个更新式 ＋ **同一份**输入（两次求值都用它）。 */
export interface StepAnchorProbe<TInput, TOutput> {
  readonly form: (input: TInput) => TOutput;
  readonly input: TInput;
  /** 结果比较器；缺省＝`JSON.stringify`（调用方可给逐位比较器）。 */
  readonly serialize?: (value: TOutput) => string;
}

const defaultSerialize = (value: unknown): string => {
  const text = JSON.stringify(value);
  return text === undefined ? String(value) : text;
};

/**
 * 判据本体：**同一份输入连跑两遍**（不克隆、不换对象 ⇒ 改写入参的更新式同样会被抓到）。
 * 两遍结果不同 ⇒ `true`（＝锚定在「步」上）。
 */
export function isStepAnchored<TInput, TOutput>(probe: StepAnchorProbe<TInput, TOutput>): boolean {
  const serialize = probe.serialize ?? defaultSerialize;
  const first = probe.form(probe.input);
  const second = probe.form(probe.input);
  return serialize(first) !== serialize(second);
}

/** 锚定在「步」上 ⇒ **抛错**（判据原文：那它就不能挂在「步」上）。 */
export function assertNotStepAnchored<TInput, TOutput>(probe: StepAnchorProbe<TInput, TOutput>, label: string): void {
  if (!isStepAnchored(probe)) return;
  throw new Error(`${label} 锚定在「步」上：同一份输入执行两次得到不同结果（判据出处＝刺激与接口.md L1214–L1215）`);
}
