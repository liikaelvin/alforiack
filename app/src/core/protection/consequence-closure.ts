/**
 * core/protection/consequence-closure.ts —— **后果确定：违反只有三种结局，无第四种**（第七组 第③条）
 *
 * 出处（逐字）：`理论总纲.md` L453「| 六 | **后果确定** | 违反只有三种结局,无第四种:**拒绝 / 降级 / 终止** | "视情况而定" |」。
 * 缺口：L453 此前**无任何可判面**；`core/safety/rules.ts` 的 `SafetyDecision` 只有 `allowed: boolean`（两态），
 * 三种结局（拒绝／降级／终止）**没有一处落成闭集**，也**没有一处**把资产点名的反例("视情况而定")判否。
 *
 * 本件做什么（**只落结构：三值闭集 ＋ 负存在性**；**不新增写入口**；**不实现三种结局的动作**）：
 * ① 性质行逐字落常量；② 结局闭集恰三值 `VIOLATION_CONSEQUENCES`；
 * ③ `judgeViolationConsequence()`：在册 ⇒ `在册`；表外 ⇒ `未载`（**不猜**）；
 * ④ 判定类型里**没有"视情况而定"这一态**（＝资产点名的反例本身）。
 * ⚠️ 三种结局**各自怎么执行未载** ⇒ **不实现、不推定**（例如"降级＝退到基线"的动作落在别处）。
 */

/** 性质行（逐字；`理论总纲.md` L453）。 */
export const CONSEQUENCE_PROPERTY = {
  name: '**后果确定**',
  ordinal: '六',
  text: '违反只有三种结局,无第四种:**拒绝 / 降级 / 终止**',
  counterexample: '"视情况而定"',
  sourceLine: 453,
} as const;

/** 结局闭集（恰三值；逐字＝ L453 那句里的三个）。 */
export const VIOLATION_CONSEQUENCES: readonly string[] = ['拒绝', '降级', '终止'];

/** 闭集口径（逐字；L453 前半句）。 */
export const CONSEQUENCE_CLOSED_SET_NOTE = '违反只有三种结局,无第四种';

/** 判定两态：**没有"视情况而定"这一态**。 */
export interface ViolationConsequenceVerdict {
  readonly verdict: '在册' | '未载';
  readonly code: string;
  readonly reason: string;
}

/** 在闭集内 ⇒ 在册；表外 ⇒ 未载（**不猜**；第四种结局＝反例"视情况而定"）。 */
export function judgeViolationConsequence(name: string): ViolationConsequenceVerdict {
  if (!VIOLATION_CONSEQUENCES.includes(name)) {
    return { verdict: '未载', code: 'violation-consequence-unrecorded', reason: `${name} ⇒ 不在三值闭集内 ⇒ 未载(不猜;第四种结局＝反例"视情况而定")` };
  }
  return { verdict: '在册', code: 'violation-consequence-recorded', reason: `${name} ⇒ 属三值闭集(理论总纲.md L453;本件只转记,不实现该结局的动作)` };
}
