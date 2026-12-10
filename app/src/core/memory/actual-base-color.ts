/**
 * core/memory/actual-base-color.ts —— **「实际底色」的定义：基础值经成长值变换（滤镜，不是加法）**（资产 `记忆系统.md` L651–L683）
 * 出处（原样句）：L653「这是审计查出来的一处真缺口:成长值的下游写着"实际底色",」；L654「而全库没有一处定义它、也没有一处说谁读它。」；
 * L655「一个没有消费者的量,按项目自己的规矩就是装饰。」；L660「实际底色 = 基础值 经 成长值 变换   (滤镜,不是加法)」；
 * L663「它是"她此刻实际上的底色"——不是出厂设定,而是经过成长之后的样子。」；
 * L681「成长值 → 成长滤镜 → 实际底色,后两段都是算出来的。」；L682「所以它同样不可写、不单独存储。」
 * 本条补什么：改前 `grep -rn "实际底色" app/src/core/memory --include=*.ts` ⇒ **0 命中**（记忆侧无定义、无「不可写」声明）；
 * 现两函数**只判**——不建表、不写状态 ⇒ **不是写入口**。
 * 数值纪律（R9）：本文件**不含数值常量**；变换方式（滤镜）由资产给，系数/量值**一律不代拟**。
 */
/** L660 原样句（滤镜，不是加法）。 */
export const ACTUAL_BASE_FORMULA = '实际底色 = 基础值 经 成长值 变换   (滤镜,不是加法)';
/** L663 原样句（不是出厂设定）。 */
export const ACTUAL_BASE_NOT_BASELINE = '它是"她此刻实际上的底色"——不是出厂设定,而是经过成长之后的样子';
/** L681 原样句（三段派生链）。 */
export const ACTUAL_BASE_DERIVED = '成长值 → 成长滤镜 → 实际底色,后两段都是算出来的';
/** L682 原样句（不可写、不单独存储）。 */
export const ACTUAL_BASE_NOT_WRITABLE = '所以它同样不可写、不单独存储';
/** L654 原样句（缺口：没有一处说谁读它）。 */
export const ACTUAL_BASE_NO_CONSUMER_GAP = '而全库没有一处定义它、也没有一处说谁读它';

/** 一次「实际底色」变换的申报：`base`／`growth`＝两端输入，`mode`＝变换方式（资产只认「滤镜」）。 */
export interface ActualBaseSpec { readonly base: string; readonly growth: string; readonly mode: string }
/** 一次派生量写法的申报：`writable`＝是否声称可单独写，`stored`＝是否声称单独存储。 */
export interface ActualBaseDerivedSpec { readonly writable: boolean; readonly stored: boolean }

/**
 * 核对变换方式（**只判，不算**）。
 * - `mode !== '滤镜'`（含「加法」）⇒ **抛错**（L660「滤镜,不是加法」）；
 * - `base`／`growth` 空 ⇒ **抛错**（两端输入缺一即无从变换）。
 */
export function requireActualBaseTransform(spec: ActualBaseSpec): string {
  if (spec.mode !== '滤镜') {
    throw new Error(`${ACTUAL_BASE_FORMULA}(L660):变换方式是「滤镜」,收到 ${JSON.stringify(spec.mode)}(加法＝伪造成长)`);
  }
  for (const [name, value] of [['base', spec.base], ['growth', spec.growth]] as const) {
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`实际底色的 ${name} 输入不得为空(L660:两端缺一即无定义)`);
  }
  return ACTUAL_BASE_FORMULA;
}
/** 派生量不得单独写／单独存（L681–L682）。任一声称 ⇒ **抛错**（不静默忽略）。 */
export function requireActualBaseNotWritable(spec: ActualBaseDerivedSpec): string {
  if (spec.writable || spec.stored) {
    throw new Error(`${ACTUAL_BASE_DERIVED}(L681);${ACTUAL_BASE_NOT_WRITABLE}(L682)`);
  }
  return ACTUAL_BASE_NOT_WRITABLE;
}
