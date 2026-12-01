/**
 * adapters/prompt-env.ts —— **U2 统一调用层的装配侧接线**（适配层；本文件只造「三个外来值」）
 *
 * ## 为什么要这一件
 * `core/prompt/` 的统一层每调一次模型要三个值：`model`（判档 → 预算／输出上限）、`clock`（记录里的 `ms`）、
 * `writer`（落缓存 `prompts` 片区）。这三项**在 core 里没有来源**（core 不读环境变量、不读真实时钟、不知道缓存根），
 * 唯一合法来源是**入口适配层**：
 * - `model`：与 `cli/main.ts` 的 `--model-name`／`DSH_API_MODEL_NAME`、`adapters/snapshot-entry.ts` 的
 *   `DSH_LOCAL_MODEL_GGUF` **同一批读点**（不新增变量、不自造名字）；
 * - `clock`：入口手里已有的毫秒源（`cli/main.ts` 的 `() => opts.now * 1000` 桥、`snapshot-entry.ts` 的 `Date.now()`）——
 *   本件只**接收**，不取时间；
 * - `writer`：`core/prompt/call.ts` 的 `promptPartitionWriter(cacheRoot)`，根＝入口自己的缓存根
 *   （`adapters/ui-api-wired.ts:MAIN_CACHE_ROOT`／`config.cacheRoot`／`MAIN_CACHE_ROOT`），不另立落点。
 *
 * ## 纪律
 * - **不发明值**：模型名为空 ⇒ 返回 `null`（调用方不传 env ⇒ 六处各自保留的原路照旧），**绝不编一个名字**；
 * - **不改业务**：本件只产一个**结构等价于六处 `*PromptEnv` 公共部分**的对象，六处各自的 `llm`／`deadline` 仍由调用点给；
 * - 六处的 env 类型是「各写一份等价形状」，本形状 `{model, tier?, clock, writer}` 可直接赋给它们（多余字段不传）。
 */
import { env } from 'node:process';
import { promptPartitionWriter } from '../core/prompt/index.js';
import type { ModelTier, PromptRecordWriter } from '../core/prompt/index.js';
import type { MillisecondSource } from '../types/model-wiring.js';

/** 装配侧 env：六处 `*PromptEnv` 的公共部分（各处的 `llm`／`deadline` 由调用点另给）。 */
export interface AdapterPromptEnv {
  readonly model: string;
  readonly tier?: ModelTier;
  readonly clock: MillisecondSource;
  readonly writer: PromptRecordWriter;
}

/** 模型名的**既有**读点（与 `cli/main.ts` 的 `--model-name` 缺省同源；本件不新增变量）。 */
export const PROMPT_MODEL_ENV = 'DSH_API_MODEL_NAME';
/** 本地模型名的**既有**读点（与 `adapters/snapshot-entry.ts:localCompressModel`／`cli/turn-local.ts` 同源）。 */
export const PROMPT_LOCAL_MODEL_ENV = 'DSH_LOCAL_MODEL_GGUF';

/**
 * 造装配侧 env。`model` 优先级：调用方显式给 > `DSH_API_MODEL_NAME` > `DSH_LOCAL_MODEL_GGUF`；
 * 都空 ⇒ `null`（**不编模型名** ⇒ 调用方不传 env，六处原路照旧）。
 */
export function promptEnvOf(opts: {
  /** 缓存根（`prompts` 记录落 `<root>/prompts.json`）；由入口给，缺省由调用方自己决定不再兜。 */
  readonly cacheRoot: string;
  /** 毫秒源（入口已有的桥，本件只接收）。 */
  readonly nowMilliseconds: () => number;
  /** 入口已知的模型名（如 CLI 探活通过的那一个）；不给 ⇒ 读环境变量。 */
  readonly model?: string;
  /** 入口已知的档位（如 CLI 的 `--model local|cloud`）；不给 ⇒ 由档位表按名册判、名单外按本地并记 gaps。 */
  readonly tier?: ModelTier;
  /** 读环境变量（默认 `process.env`；自跑可注入）。 */
  readonly readEnv?: (name: string) => string | undefined;
}): AdapterPromptEnv | null {
  const read = opts.readEnv ?? ((name: string) => env[name]);
  const model = (opts.model ?? read(PROMPT_MODEL_ENV) ?? read(PROMPT_LOCAL_MODEL_ENV) ?? '').trim();
  if (model === '') return null;
  const clock: MillisecondSource = { nowMilliseconds: opts.nowMilliseconds };
  return {
    model,
    ...(opts.tier === undefined ? {} : { tier: opts.tier }),
    clock,
    writer: promptPartitionWriter(opts.cacheRoot),
  };
}
