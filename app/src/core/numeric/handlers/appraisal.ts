/**
 * core/numeric/handlers/appraisal.ts —— **评价**模块的 `handle` 形态（D1：只包一层）
 *
 * ## 〔H179 v4〕**已退役**
 * 所有者定稿把评价层改成**七个数**（`core/appraisal-delta.ts`）、情绪改成**九维**（`core/emotion9.ts`），
 * 旧「六维 → 情绪前四对」的映射整条作废（`team/spec-emotion-v4.md` §6）⇒ 本模块**不再调用评价的旧实现**，
 * 收到信号即**抛并点名**（不静默给旧六维、不拿 0 顶）。
 * 产品路径改由 `core/pipeline.ts` 的段 5／段 6（七数 → 九维）承担；本模块的 `provides` 标签只留作登记对照。
 *
 * ## 读盘
 * **0**。本件不 import `node:fs`。
 *
 * ## 编排
 * 不 emits：段间跳转归 main 的分派（A3），模块不自造下一段。
 */
import type { HandlerContext, HandlerOutput, RegisteredModule } from '../../main.js';
import type { SignalId } from '../../events.js';

/** 模块 id＝它的缓存片区名（`patch.owner` 必须等于它）。 */
export const APPRAISAL_MODULE_ID = 'appraisal';
/** 只监听段 5（`PIPE_SEGMENTS` 的「评价」，唯一云端道）。 */
export const APPRAISAL_SIGNALS: readonly SignalId[] = ['s5.appraise'];

/** 评价：**已退役**（见文件头）——收到信号即抛并点名，不产出旧六维。 */
export async function handleAppraisal(context: HandlerContext): Promise<HandlerOutput> {
  const { signal } = context;
  if (!APPRAISAL_SIGNALS.includes(signal.id)) {
    throw new Error(`${APPRAISAL_MODULE_ID}：只处理 ${APPRAISAL_SIGNALS.join('／')}，收到「${signal.id}」（不自认信号）`);
  }
  throw new Error(
    `${APPRAISAL_MODULE_ID}：评价六维模块已退役（H179 v4：评价改七个数、情绪改九维；`
    + '旧「六维→情绪前四对」映射作废，见 team/spec-emotion-v4.md §6）⇒ 不产出 appraisal.dims／appraisal.importance',
  );
}

/** 契约（`requires`／`provides` 是**结构标签**，值域归 A1 参数登记表；本件不自造数值）。
 *  〔H179 v4〕`requires` 里的 `appraisal.materials`／`llm` 已随退役不再被读；标签暂留，避免改动 main 的登记表对照。 */
export const appraisalModule: RegisteredModule = {
  id: APPRAISAL_MODULE_ID,
  on: APPRAISAL_SIGNALS,
  requires: ['appraisal.materials', 'llm'],
  provides: ['appraisal.dims', 'appraisal.importance'],
  handle: handleAppraisal,
};
