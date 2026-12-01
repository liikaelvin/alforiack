/**
 * core/memory/token-assign-port.ts —— **赋义（`assigned`）档：只留写入接口，不含任何推导**（H103）
 *
 * ## 本件是什么（一句话）
 * **空实现·待认知层设计完成后接入**：`assignMeaning` 是**薄写入通道**——调用方给什么就存什么
 * （往 `personal.assigned` 追加一条 `{form, evidenceIds}`），校验与冻结**全部复用**
 * `makeTwoTierLexicon`／`assertAssignedRecords`，本件**不另写一套校验**（避免与 H102 判据件语义漂移）。
 *
 * ## 口径出处（逐条，不新造）
 * - 档位语义与「赋义＝被认知层重新解释过、最高档」：`team/spec-token-groups.md:56-89`（§8）；
 * - 读写形状（`form`／`evidenceIds` 非空、词形不重复、`merged` 与 `assigned` 撞车即抛）：
 *   `./token-two-tier.js:55-58`（`AssignedTokenRecord`）、`:120-162`（`assertAssignedRecords`）、
 *   `:236-244`（同词形撞车，`mem.token_tier_conflict`）——**本件只调用，不改**；
 * - **为什么没有自动推导**：认知层**未完成设计**（`team/spec-cognition-todo.md:3`），
 *   且「『雪→孤独』这类意义联系被用来给 token 升层，具体怎么查」**未定**（`:20`）⇒ **缺依据，本件不写**。
 *   本件**不读**认知层、**不猜**比喻／象征／隐喻，也不从任何文本推「这个词有特殊意义」。
 *
 * ## 预期状态（不是缺陷）
 * 仓内**没有任何调用点**（见 `app/scripts/h103-assign-port-check.mjs` 判据 F）⇒ 实际无人写入，
 * 全库 `personal.assigned` 为空、`tierOf` 永不返 `assigned`。**这正是本单要的状态**：
 * 通道在、逻辑空。何时接、按什么判据接，归认知层设计（所有者），不归本件。
 *
 * ## 数值纪律
 * 本件**不产生任何数值**（无阈值、无权重、无次数下限）：档位是枚举（`./token-significance.js`
 * 唯一真源），证据 id 是**调用方给的串**，本件只透传、不校验其来源、不查证据是否成立。
 *
 * ## 纪律
 * - **纯函数**：不读时钟／环境／随机；不 import 文件系统模块（fs）；不写盘；入参不动；返回冻结新对象。
 * - **不静默**：形状不合抛（复用 `makeTwoTierLexicon`）、同词形重复赋义抛并点名（登记
 *   `mem.token_assign_duplicate`，见 `ASSIGN_DUPLICATE_PENDING_ID`）、与合并词撞车抛（沿用 H102）。
 */

import type { AssignedTokenRecord, TwoTierLexicon } from './token-two-tier.js';
import { assignedOf, makeTwoTierLexicon } from './token-two-tier.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

/**
 * 「同一词形被赋义两次」的登记 id（口径**未裁定**：既不静默覆盖，也不静默合并证据 id ⇒ 本件抛）。
 * 登记为 pending，由所有者／Lead 裁；置此常量便于判据件点名，不预设结论。
 */
export const ASSIGN_DUPLICATE_PENDING_ID = 'mem.token_assign_duplicate';

/**
 * 一次赋义请求（**调用方给**）。
 * - `form`：词形（非空串）；
 * - `evidenceIds`：证据 id 列表（**非空**串数组；「单次赋义也算」⇒ 无次数下限，见 `token-two-tier.ts:50-58`）。
 *   本件**不查证**这些 id 指向什么——认知层未设计完，查证归接入方。
 */
export interface AssignMeaningRequest {
  readonly form: string;
  readonly evidenceIds: readonly string[];
}

/**
 * **打标（赋义写入通道）**：把一条赋义记录追加进个性化库，返回**冻结的新两层词库**。
 *
 * 纯函数：不改 `lexicon`、不写盘、不读时钟。**没有任何自动来源**——只能由外部显式调用。
 *
 * 失败语义（一律抛，不兜底）：
 * - `lexicon` 形状不合 ⇒ 由 `assignedOf`／`makeTwoTierLexicon` 的断言抛并点名；
 * - `form` 非空串／`evidenceIds` 为空数组或含非空串之外的元素 ⇒ 由
 *   `assertAssignedRecords`（`token-two-tier.ts:148-158`）抛并点名词形；
 * - `form` 已在 `personal.merged` ⇒ 由 `makeTwoTierLexicon`（`:236-244`）抛，串内含
 *   `mem.token_tier_conflict`（合并／赋义两类判据不得混，优先级沿用 H102 裁定：抛）；
 * - `form` 已在 `personal.assigned` ⇒ 本件抛并点名，串内含 `mem.token_assign_duplicate`。
 */
export function assignMeaning(lexicon: TwoTierLexicon, request: AssignMeaningRequest): TwoTierLexicon {
  const payload = (request ?? undefined) as AssignMeaningRequest | undefined;
  const form = payload?.form;
  const evidenceIds = payload?.evidenceIds;

  // 先查「同一词形已赋义」：不静默覆盖、不静默并 id（否则 `assertAssignedRecords` 只会报「含重复词形」，
  // 丢失「这是重复赋义、口径待裁」这一事实）。
  if (assignedOf(lexicon, form as string) !== undefined) {
    fail(
      `同一词形重复赋义：${JSON.stringify(form)}`
        + `（不静默覆盖、不静默合并证据 id；口径未裁定，登记 ${ASSIGN_DUPLICATE_PENDING_ID}）`,
    );
  }

  const record = { form, evidenceIds } as unknown as AssignedTokenRecord;
  // 校验＋冻结全交给 H102 的建档函数：本件不复制任何一条断言。
  return makeTwoTierLexicon({
    base: lexicon.base,
    personal: {
      merged: lexicon.personal.merged,
      assigned: [...lexicon.personal.assigned, record],
    },
  });
}
