/**
 * core/init/start-time-anchor.ts —— 初始化 §3.2 的「起始日期与时刻」一格：`k₀`／`h₀` 的**输入端**
 *
 * 出处（原样句，`初始化清单.md` L76–L84 那张表的表行）：
 * L80「| **起始日期与时刻** | 决定 `k₀` 与 `h₀` |」／
 * L70「用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)」。
 *
 * 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md` L87（IL 行）
 * 「`L80`︱P｜§3.2 起始日期与时刻 ⇒ k₀／h₀｜/」——该格标 **P（部分）**；
 * 波4 切片 `design-code-init-list.md` 该行记「部分：`adapters/ui-api.ts`:304、308 收 `atEpochSeconds`
 * 存 `session.confirmedAtEpochSeconds`，**只作确认时刻，不派生 `k₀/h₀`**」
 * ⇒ 本件落的是该格**「不派生」那一半的输入侧形状**。
 *
 * 口径：只落**形状与必填性**。**派生式未载** —— 资产 L80 只写「决定」，不写怎么算
 * ⇒ 本件**不给式子、不给任何数**；`h₀` 的既有承接件是 `core/world/anchor.ts`（他单写域：本件只读、**不导入**）。
 * 拆成「日期／时刻」两小格＝**我方推演**（L80 只写「起始日期与时刻」这一段，未给字段名）。
 * **不是写入口**：本件无 I/O、不落盘；写入仍只走既有那五条（`adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
 */

/** L80 的格名（**逐字**）。 */
export const START_TIME_INPUT_LABEL = '起始日期与时刻';

/** 本格**决定**的两个字段（L80「决定 `k₀` 与 `h₀`」「决定」逐字两字段；`w₀` 属 L81 那一格，**不在本格**）。 */
export const START_TIME_DERIVES = ['k₀', 'h₀'] as const;

/** 两小格的名字（**我方推演**的拆分，非资产原样字段名）——内容由用户填，本件**不产生**。 */
export const START_TIME_FIELDS = ['起始日期', '时刻'] as const;
export type StartTimeField = (typeof START_TIME_FIELDS)[number];

/** 这一格的输入：恰两格，空格即未填。 */
export type StartTimeInput = Readonly<Record<StartTimeField, string>>;

/**
 * 校验「起始日期与时刻」这一格：只认两格非空字符串。
 * 传别形／缺格／空格／多出第三格 ⇒ **真抛**（不静默补值、不留空通过、不把别的东西顶替进来）。
 */
export function assertStartTimeInput(input: unknown): StartTimeInput {
  if (Array.isArray(input) || typeof input !== 'object' || input === null) {
    throw new Error(`${START_TIME_INPUT_LABEL}必须是两格对象，收到 ${Array.isArray(input) ? 'array' : typeof input}`);
  }
  const bag = input as Record<string, unknown>;
  for (const field of START_TIME_FIELDS) {
    if (bag[field] === undefined) throw new Error(`${START_TIME_INPUT_LABEL}缺「${field}」这一格`);
    if (typeof bag[field] !== 'string' || bag[field].trim() === '') {
      throw new Error(`${START_TIME_INPUT_LABEL}的「${field}」必须是非空字符串`);
    }
  }
  const extra = Object.keys(bag).filter((k) => !(START_TIME_FIELDS as readonly string[]).includes(k));
  if (extra.length > 0) throw new Error(`${START_TIME_INPUT_LABEL}只两格，收到多出的格：${extra.join('／')}`);
  return input as StartTimeInput;
}
