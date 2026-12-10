/**
 * core/loop/l5-recall.ts —— **L5 记忆可见**：第二轮检索到上一轮写入的记忆
 *
 * 出处：`team/CLOSED-LOOP.md` L5 行（①检索命中上轮记忆 ②激活值因检索而变 ③不出现「凭空知道」）；
 * 机制出处：`记忆系统.md` L244（激活值决定进不进上下文）、L252–258（`B_i = ln(Σ t_j^(−d))`；越频繁／越近期越高）、
 * L274（激活值超过阈值的记忆片段才会被检索）。
 *
 * **只编排、不取任何数值**：`τ`(检索阈值)／`A_min`／`span` 由调用方给（团队区间闸见 `numeric/mem-approved.ts`）；
 * 衰减参数 `d` 与「每次使用的增益」文档未载 ⇒ 由调用方给，本文件**不补默认值**。
 *
 * ②「激活值因检索而变」的读法：**两个同一时刻**的读数——`before`＝库未记这次使用、`after`＝库已记这次使用，
 * 都算在 `afterAtEpochSeconds`（必须晚于检索时刻：`t_j` 须为正）。两值的差只可能来自「这次检索被记成一次使用」。
 *
 * ③「不出现凭空知道」：`injection.ts` 没有记忆断面位（`types/injection.ts` 属别单写域）⇒ 记忆断面在本件
 * **按行拼接**并连同**实际送给模型的全文**逐字返回，供判据核对「回复里的内容确实在注入文本里」（未决项见报告）。
 */
import { activationAt } from '../memory/activation.js';
import { forgettingOfLibrary, loadForgettingCurve } from '../memory/forgetting-state.js';
import { BACKGROUND_MEMORY_ID_PREFIX, isBackgroundMemory, markUsed, retrieve } from '../memory/library.js';
import { worldBackgroundOf } from '../init/world-memory.js';
import type { LibraryForgetting } from '../memory/forgetting-state.js';
import type { BackgroundRecallPool } from '../memory/library.js';
import type { ForgettingCurve } from '../numeric/mem-approved.js';
import type { Llm } from '../../ports/llm.js';
import type { MemoryConfig, MemoryEntry } from '../../types/memory.js';
import type { Timestamp } from '../../types/time.js';

export interface L5Input {
  /** 上一轮写完之后的库（L4 的 `writeMemory([], …)` ⇒ 恰一条）。 */
  readonly library: readonly MemoryEntry[];
  /** 上一轮写入的条目 id（①要命中它）。 */
  readonly previousId: string;
  /** 第二轮检索时刻（须晚于写入时刻）。 */
  readonly retrieveAtEpochSeconds: number;
  /** 使用后读数时刻（须晚于检索时刻）。 */
  readonly afterAtEpochSeconds: number;
  readonly retrieval: Pick<MemoryConfig, 'retrievalThreshold' | 'activationDecayExponent' | 'usageBoost'>;
  /** **模糊阈值**（`记忆系统.md:321`／`参数清单.md` #55；**不在 `app/data` 登记** ⇒ 由调用方给）。
   * 不给 ⇒ 遗忘度照算、模糊不判（`forgetting.rows[].fuzzy === null`），**不按 0 或 70 顶**。 */
  readonly forgettingThreshold?: number;
  /** 曲线三参（缺 ⇒ 本件自读 `app/data/approved-values-memory.json` 的 `mem.forgetting_curve`，PO-18）。 */
  readonly forgettingCurve?: ForgettingCurve;
  /** 第二轮的注入正文（表达层断面，沿用同一会话的上一份）。 */
  readonly system: string;
  readonly sentence: string;
  readonly deadline: Timestamp;
  /**
   * **背景记忆的检索池**（`kind:'world-background'` 的触发词表＋裁定「高」对应的数值）。
   * `input` **由本件按 `sentence` 绑定**（相关性判定的依据必须就是这一轮的用户句）⇒ 调用方不给 `input`。
   * 缺 ⇒ 背景条目只进 `backgroundSkipped`（不猜触发、不进注入；不发明数值）。
   */
  readonly background?: Omit<BackgroundRecallPool, 'input'>;
}

export interface L5RecallResult {
  readonly recalled: readonly { readonly id: string; readonly activation: number }[];
  readonly hit: boolean;
  /** 同一时刻 `afterAtEpochSeconds`、**未记**这次使用。 */
  readonly activationBefore: number;
  /** 同一时刻、**已记**这次使用。 */
  readonly activationAfter: number;
  readonly memorySection: string;
  readonly systemText: string;
  readonly reply: string;
  /** **检索时刻的遗忘读数**（管道 10：真实 Δt → 遗忘度 →（阈值给了才判）模糊态）。 */
  readonly forgetting: LibraryForgetting;
}

function requireActivation(entry: MemoryEntry, at: number, config: { readonly activationDecayExponent: number }): number {
  const value = activationAt(entry, at, config);
  if (value.status === 'undetermined') throw new Error(`激活值未定（${entry.id}）：${value.reason}`);
  return value.value;
}

/** 跑第二轮：遗忘读数（管道 10）→ 检索 → 记使用 → 前后激活值 → 记忆断面注入 → 模型端口回话。 */
export async function runL5Recall(llm: Llm, input: L5Input): Promise<L5RecallResult> {
  // 管道 10：检索时刻逐条读遗忘度（曲线取批准文件；阈值缺 ⇒ 不判模糊，见 `forgetting-state.ts`）。
  // 背景记忆 `decayRate=0`（裁定「永不模糊」）不参与遗忘读数 ⇒ 只算普通条目。
  const forgetting = forgettingOfLibrary(
    input.library.filter((entry) => !isBackgroundMemory(entry)),
    input.retrieveAtEpochSeconds, input.forgettingCurve ?? loadForgettingCurve(), input.forgettingThreshold,
  );
  const outcome = retrieve(
    input.library, input.retrieveAtEpochSeconds, input.retrieval,
    input.background === undefined ? undefined : { ...input.background, input: input.sentence },
  );
  // L713–715「常规检索只收未模糊」：判为已模糊的条目不进召回（阈值缺席 ⇒ 该名单为空，行为不变）。
  const recalled = outcome.recalled.filter((row) => !forgetting.blurredIds.includes(row.id));
  const hit = recalled.some((row) => row.id === input.previousId);
  const used = markUsed(input.library, recalled.map((row) => row.id), input.retrieveAtEpochSeconds, input.retrieval.usageBoost);
  const before = input.library.find((entry) => entry.id === input.previousId);
  const after = used.find((entry) => entry.id === input.previousId);
  if (before === undefined || after === undefined) throw new Error(`记忆库里没有上轮条目 ${input.previousId}（不当命中）`);
  const activationBefore = requireActivation(before, input.afterAtEpochSeconds, input.retrieval);
  const activationAfter = requireActivation(after, input.afterAtEpochSeconds, input.retrieval);
  const backgroundEntry = worldBackgroundOf(input.library);
  const lines = recalled.map((row) => {
    const entry = used.find((item) => item.id === row.id);
    if (entry !== undefined) return `- ${entry.text}`;
    // 背景记忆以 `world-background:<seed>` 进池（库内那条本无 `id`）⇒ 正文取库内那条，按相关性进注入。
    if (backgroundEntry !== undefined && row.id === `${BACKGROUND_MEMORY_ID_PREFIX}${backgroundEntry.seed}`) {
      return `- ${backgroundEntry.text}`;
    }
    throw new Error(`检索命中的 ${row.id} 在库里取不到（不静默跳过）`);
  });
  const memorySection = ['记忆断面:', ...lines].join('\n');
  const systemText = `${input.system}\n${memorySection}`;
  const reply = await llm.complete({ system: systemText, messages: [{ role: 'user', content: input.sentence }], deadline: input.deadline });
  return { recalled, hit, activationBefore, activationAfter, memorySection, systemText, reply, forgetting };
}
