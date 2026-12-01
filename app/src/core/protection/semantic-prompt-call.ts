/**
 * core/protection/semantic-prompt-call.ts —— **次元壁的语义调用（U2：走统一调用层）**
 *
 * 为什么单开一件：`dimension-wall.ts` 本已接近单文件 400 行红线（`check-code-health` ①），
 * U2 的接线若写在里面就越线 ⇒ 把「问模型那一下」抽到这里，壁本体只保留判定与三态。
 *
 * ## 口径（不变）
 * - 《提示词口径（原规格文件已删，以此处与 kinds.ts 为准）》 §3.6：凡调用模型一律经统一层。`kind='wall'` 的提示词骨架与判定细则
 *   现在**只有一份**（`core/prompt/kinds.ts` 的 `kindParts('wall')`，逐字搬自本目录旧的 `buildSemanticRequest`）。
 * - 模型只给**参数**（`{"behavior":"越界"}`／`{"behavior":"不越界"}`）；拦不拦由壁的规则定。
 * - 失败**一律 fail-closed**（由壁拒），三种失败仍分得开（见 `failureFlagOf` 的映射与登记）。
 * - 记录（恰九键）落缓存 `prompts` 片区，`kind='wall'`。
 */
import { callModel, fixedMaterials, renderPrompt } from '../prompt/index.js';
import type { ModelTier, PromptMaterialsSource, PromptRecordWriter } from '../prompt/index.js';
import type { Llm } from '../../ports/llm.js';
import type { MillisecondSource } from '../../types/model-wiring.js';
import type { DimensionFlag, WallRequest } from './dimension-wall.js';

/** 统一调用层接线（六处迁移点各写一份等价形状）：`model` 判档、`clock` 计时、`writer` 落记录。 */
export interface WallPromptEnv {
  readonly model: string; readonly tier?: ModelTier; readonly replyCapChars?: number;
  readonly clock: MillisecondSource; readonly writer: PromptRecordWriter;
  /** 材料来源口（§3.6 hard 1「只给 cache 与 kind」）：给了 ⇒ 材料由它供（`cache.materials(kind, ctx)`）；
   *  不给 ⇒ 用本件的「用户那句话」兜（壁只判这一句，装配侧接线前唯一可用来源）。 */
  readonly cache?: PromptMaterialsSource;
}

/**
 * 走统一调用层问一次模型：材料＝用户那句话（`wall` 只判这一句），提示词由 `renderPrompt` 拼；
 * `callModel` 已做完输出校验（单行 JSON、键闭集 `behavior`、值闭集）并落记录。
 */
export async function askWall(env: WallPromptEnv, llm: Llm, request: WallRequest, atEpochSeconds: number): Promise<string> {
  const rendered = renderPrompt(env.cache ?? fixedMaterials({ sentence: request.payload }), 'wall', {
    model: env.model,
    ...(env.tier === undefined ? {} : { tier: env.tier }),
    ...(env.replyCapChars === undefined ? {} : { replyCapChars: env.replyCapChars }),
    userMessage: request.payload,
  });
  const call = await callModel('wall', rendered, {
    llm, clock: env.clock, writer: env.writer,
    deadline: { __kind: 'timestamp', epochSeconds: atEpochSeconds },
  });
  return call.text;
}

/**
 * 统一层抛出的错 → 语义失败三态（**仍一律 fail-closed**，不因换层而放宽）。
 * - 端口 reject（`callModel` 的「调用失败」） ⇒ `模型不可达`；
 * - 值不在闭集词表（`kinds.validateWall` 的「behavior 只能是…」） ⇒ `模型说判不了`；
 * - 其余（坏 JSON／多键／缺键／含换行） ⇒ `格式错`。
 * ⚠️ 这三条是**从错误消息分类**（`PromptCallError` 不带机器可读的分因位）——口径本身未变，只是入口换了；
 *    若要机器可读分因，得改 `core/prompt/call.ts`（U1 写域），不在本单。
 */
export function failureFlagOf(why: unknown): DimensionFlag {
  const message = why instanceof Error ? why.message : String(why);
  if (message.includes('调用失败')) return '模型不可达';
  if (message.includes('behavior 只能是')) return '模型说判不了';
  return '格式错';
}
