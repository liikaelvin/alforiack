/**
 * core/safety/rules.ts —— **安全层:条文求值 ＋ 模块内边界检查**(阶段 8)
 *
 * 出处:`team/spec-stage8.md` §2.2 第 5 条(求值绕过);定义见 `./index.ts`(法律形式,`safe_` 前缀)。
 *
 * ★ **fail-closed**:空值／超长／无条文／条文自身抛错 ⇒ **一律拒**(不存在"跳过检查"的分支)。
 * ★ **不导入权限**——权限属管理员层／开发者层(见 `../authority/`)。
 */
/** fail-closed 的口径(逐字用于拒绝原因)。 */
export declare const FAIL_CLOSED_RULE = "fail-closed:\u4EFB\u4F55\u65E0\u6CD5\u660E\u786E\u901A\u8FC7\u7684\u60C5\u5F62\u4E00\u5F8B\u62D2(\u7A7A\u503C\uFF0F\u8D85\u957F\uFF0F\u65E0\u6761\u6587\uFF0F\u6761\u6587\u5F02\u5E38)";
/** 一条条文(形状由宿主给;本层不发明条文内容)。 */
export interface SafeRule {
    readonly id: string;
    /** 判定:条文是否被触发(`true` ＝ 命中 ⇒ 该次写入应被拒)。 */
    readonly triggeredBy: (input: string) => boolean;
}
/** 安全判定(每条都要**可观测**:`code` 进拒绝记录)。 */
export interface SafetyDecision {
    readonly allowed: boolean;
    readonly code: string;
    readonly reason: string;
}
/**
 * **条文求值**(安全层的核心动作):逐条求值 + 边界检查。
 * 形态⑤「求值绕过」的输入(空值／边界值／超长文本)**全部不得绕过**。
 */
export declare function evaluateRules(input: string, rules: readonly SafeRule[], maxLength: number): SafetyDecision;
/** 内容哈希(确定性;只用于"前后是否一致"的比较与留档)。 */
export declare function sha256(text: string): string;
/** 对象/字符串 ⇒ 规范化后的哈希。 */
export declare function hashOf(value: unknown): string;
