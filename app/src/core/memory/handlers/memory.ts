/**
 * core/memory/handlers/memory.ts —— **记忆**模块的 `handle` 形态（D1：只包一层）
 *
 * ## 包了什么
 * - `s8.memory-write` → 既有 `core/memory/library.ts:writeMemory`（不可变库：入参库 → 新库）；
 * - `s9.memory-read`  → 既有 `core/memory/library.ts:retrieve`（激活值 > 阈值；未定条目不按 0 顶）。
 * 算式与判据**一字未动**（`activation.ts`／`memory-kind.ts` 等仍由既有件管）。
 *
 * ## 读盘
 * **0**。库与配置（`MemoryConfig` 口径）都由 main 注入：本件不调 `load*`／不 import `node:fs`。
 *   （`memory/**` 其余件的「默认参读盘」不在本单写域与口径内；本件只保证**这两个 handler 零读盘**。）
 *
 * ## 编排
 * 不 emits：段间跳转归 main 的分派（A3）。
 */
import { retrieve, writeMemory, type BackgroundRecallPool } from '../library.js';
import type { HandlerContext, HandlerOutput, RegisteredModule } from '../../main.js';
import type { SignalId } from '../../events.js';
import type { MemoryConfig, MemoryEntry } from '../../../types/memory.js';
import { asFiniteNumber, asNonEmptyString, asRecord, optionalField, requireField } from '../../numeric/handlers/payload.js';

/** 模块 id＝它的缓存片区名。 */
export const MEMORY_MODULE_ID = 'memory';
/** 段 8（写）＋段 9（读）：同一片区的两个动作，按 `signal.id` 分派。 */
export const MEMORY_SIGNALS: readonly SignalId[] = ['s8.memory-write', 's9.memory-read'];

/** 库：必须是数组（空库允许 —— 空不是缺）。 */
function libraryOf(payload: Readonly<Record<string, unknown>>): readonly MemoryEntry[] {
  const raw = requireField(payload, 'library', MEMORY_MODULE_ID);
  if (!Array.isArray(raw)) throw new Error(`${MEMORY_MODULE_ID}：library 必须是数组（收到 ${typeof raw}）`);
  return raw as readonly MemoryEntry[];
}

/** 写一条：`library` ＋ `inputs` ＋ `config` → 新库。 */
function writeOne(payload: Readonly<Record<string, unknown>>): HandlerOutput {
  const library = libraryOf(payload);
  const inputs = asRecord(requireField(payload, 'inputs', MEMORY_MODULE_ID), MEMORY_MODULE_ID, 'inputs');
  const config = asRecord(requireField(payload, 'config', MEMORY_MODULE_ID), MEMORY_MODULE_ID, 'config');
  const initialActivation = requireField(config, 'initialActivation', MEMORY_MODULE_ID);
  if (typeof initialActivation !== 'number' || !Number.isFinite(initialActivation)) {
    throw new Error(`${MEMORY_MODULE_ID}：config.initialActivation 必须是有限数（由装配层给，不发明初始激活值）`);
  }
  const next = writeMemory(library, {
    id: asNonEmptyString(requireField(inputs, 'id', MEMORY_MODULE_ID), MEMORY_MODULE_ID, 'inputs.id'),
    text: asNonEmptyString(requireField(inputs, 'text', MEMORY_MODULE_ID), MEMORY_MODULE_ID, 'inputs.text'),
    atEpochSeconds: asFiniteNumber(requireField(inputs, 'atEpochSeconds', MEMORY_MODULE_ID), MEMORY_MODULE_ID, 'inputs.atEpochSeconds'),
    ...(optionalField(inputs, 'memoryType') === undefined ? {} : { memoryType: optionalField(inputs, 'memoryType') as string }),
    ...(optionalField(inputs, 'importance') === undefined ? {} : { importance: optionalField(inputs, 'importance') as number }),
    ...(optionalField(inputs, 'associationTags') === undefined ? {} : { associationTags: optionalField(inputs, 'associationTags') as readonly string[] }),
  }, { initialActivation });
  return { patch: [{ owner: MEMORY_MODULE_ID, data: { 'memory.library': [...next], 'memory.count': next.length } }], emits: [] };
}

/** 检索一次：`library` ＋ `atEpochSeconds` ＋ `config`（＋可选背景池）→ 检索读数。 */
function readOne(payload: Readonly<Record<string, unknown>>): HandlerOutput {
  const library = libraryOf(payload);
  const atEpochSeconds = requireField(payload, 'atEpochSeconds', MEMORY_MODULE_ID);
  if (typeof atEpochSeconds !== 'number' || !Number.isFinite(atEpochSeconds)) {
    throw new Error(`${MEMORY_MODULE_ID}：atEpochSeconds 必须是有限数（时钟由入口给，本件不取时）`);
  }
  const config = asRecord(requireField(payload, 'config', MEMORY_MODULE_ID), MEMORY_MODULE_ID, 'config');
  const retrievalThreshold = requireField(config, 'retrievalThreshold', MEMORY_MODULE_ID);
  const activationDecayExponent = requireField(config, 'activationDecayExponent', MEMORY_MODULE_ID);
  const usageBoost = requireField(config, 'usageBoost', MEMORY_MODULE_ID);
  for (const [key, value] of Object.entries({ retrievalThreshold, activationDecayExponent, usageBoost })) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${MEMORY_MODULE_ID}：config.${key} 必须是有限数`);
  }
  const background = optionalField(payload, 'background') as BackgroundRecallPool | undefined;
  const outcome = retrieve(library, atEpochSeconds, {
    retrievalThreshold: retrievalThreshold as number,
    activationDecayExponent: activationDecayExponent as number,
    usageBoost: usageBoost as number,
  }, background);
  return { patch: [{ owner: MEMORY_MODULE_ID, data: { 'memory.retrieval': { ...outcome, recalled: outcome.recalled.map((row) => ({ ...row })) } } }], emits: [] };
}

/** 记忆：按 `signal.id` 分派到「写一条」或「检索一次」。 */
export async function handleMemory(context: HandlerContext): Promise<HandlerOutput> {
  const { signal } = context;
  if (!MEMORY_SIGNALS.includes(signal.id)) {
    throw new Error(`${MEMORY_MODULE_ID}：只处理 ${MEMORY_SIGNALS.join('／')}，收到「${signal.id}」（不自认信号）`);
  }
  return signal.id === 's8.memory-write' ? writeOne(signal.payload) : readOne(signal.payload);
}

/** 契约（`requires`／`provides` 是结构标签；阈值等值域归 A1／所有者，本件不自造）。 */
export const memoryModule: RegisteredModule = {
  id: MEMORY_MODULE_ID,
  on: MEMORY_SIGNALS,
  requires: ['memory.library', 'memory.config', 'memory.writeInputs', 'memory.retrievalInputs'],
  provides: ['memory.library', 'memory.retrieval', 'memory.count'],
  handle: handleMemory,
};

/** `MemoryConfig` 的口径提醒（类型只在编译期用；值一律由装配层给）。 */
export type MemoryConfigPort = Pick<MemoryConfig, 'retrievalThreshold' | 'activationDecayExponent' | 'usageBoost'>;
