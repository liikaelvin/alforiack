/**
 * expression.ts —— **表达六维**的取值形状(纯类型)
 *
 * 出处:`变量定义` §3.1–§3.6(键名与顺序,由 Lead 任务单 task-22 / L-19 转达);
 * 形状信息:句长**区间** / 称呼**三路选择器** / 其余四个**标量**(task-22 要点 3)。
 *
 * ★ **三者不是同一种数**:区间有两端、选择器只有三路、标量是单一数值。
 *   这一点必须落在**类型上**(否则注入里就分不出来)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 * 键名与顺序的**唯一来源**不在这里,而在 `../core/expression.ts` 的有序表
 * (那里需要在渲染时逐字生成,必须是有序的运行时表)。
 */
/** **标量**维度:单一数值(动作密度 / 比喻温度 / 自我暴露 / 主动)。 */
export type ScalarDimension = number;
/** **句长**:**区间**(两端)。 */
export interface SentenceLengthInterval {
    /** 区间下界。 */
    readonly min: number;
    /** 区间上界。 */
    readonly max: number;
}
/**
 * **称呼**:**三路选择器**(三选一)。
 *
 * ★ **值必须自带含义**(task-61 核心修正):用**权威选项名** ——
 *   「**默认**／**直呼**／**防御式**」(出处:`team/terminology-alignment.md` §3;
 *   `人格分类` #21、`定义层` §4.6 L646、`施工决策` §13.2 L559)。
 *   **旧的 `1|2|3` 序号形式已废除、不得残留** ——
 *   理由:`称呼=1` 与 `dim2=0.4` 是同一类缺陷(**键有意义、值没有**),
 *   而 C 段实验一正是因"无意义的键名"被判无法判定、白跑一轮。
 *
 * 📌 **C 段影响**:注入文本形态**已变**(选择器值由序号改为选项名)⇒ 既有 C 段证据
 *   仍有效(效应来自五个连续量＋键名),但**将来的对照必须用新形态重跑并重新登记**
 *   (见 `app/src/core/provenance.ts` 的 `INJECTION_FORM_VERSION`)。
 */
export type AddressFormChoice = '默认' | '直呼' | '防御式';
/**
 * **表达六维的取值**。
 *
 * ⚠️ 字段名是内部的英文标识;进入注入的**正式键名**在 `../core/expression.ts`
 * 的有序表里(那份表同时管名称与顺序)。
 */
export interface ExpressionProfile {
    /** 1 · 句长(区间)。 */
    readonly sentenceLength: SentenceLengthInterval;
    /** 2 · 动作密度(标量)。 */
    readonly actionDensity: ScalarDimension;
    /** 3 · 比喻温度(标量)。 */
    readonly metaphorTemperature: ScalarDimension;
    /** 4 · 自我暴露(标量)。 */
    readonly selfDisclosure: ScalarDimension;
    /** 5 · 主动(标量)。 */
    readonly initiative: ScalarDimension;
    /** 6 · 称呼(三路选择器)。 */
    readonly addressForm: AddressFormChoice;
}
