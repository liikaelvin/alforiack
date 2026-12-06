/**
 * core/support-dispatch.ts —— **支持库 → main 的唯一扩展点**（本单 S1／S2）
 *
 * ## 这一件是什么
 * `core/support-catalog.ts` 是 54 条动作的目录；本件把它接成**扩展点**：
 * 加一个功能＝加一条目录条目（`id` ＋ `extensible: true`）＋ 加一条 `SupportHandlerBinding`
 * （条目 id → 一个 `RegisteredModule`）。登记只走 `main.register`（main 的既有那一口），
 * 于是分派表、`handlers`、`buildDispatch` 全由 main 自己算——本件不另造第二张分派表。
 *
 * ## 白名单（为什么不是 54 条都登记）
 * 54 条历史动作里，绝大多数**已经**由 `main.ts` 内联执行；把它们也登记一遍＝同一件活跑两次。
 * 所以目录条目只加一个**可选**字段 `extensible?: true`，只给「扩展点执行」的条目用。
 * 目前只有一条真走扩展点：**T2 生命周期模块**（目录 `S07`「main.register(module)」）——
 * `TASK-SUPPORT-GAPS` 把它从 `main.ts` 的内联登记搬到 `SUPPORT_BINDINGS`，其余 53 条仍内联。
 *
 * ## 启动即拒（S2，不静默跳过）
 * 逐条核下面的形状，任何一条不满足就 `throw`，消息里**带条目 id**：
 * - 目录里重复 id；
 * - `extensible: true` 的条目没有 binding（缺处理者）；
 * - binding 的 id 不在目录里（未知条目）；
 * - 同一 id 两条 binding；
 * - 非扩展点条目被绑了处理者（会与 main 内联执行双跑）；
 * - `module.handle` 不是函数／`on` 为空／`on` 里有清单外信号；
 * - `main.register` 自己抛（如重复模块 id）⇒ 捕获后包一层 `[support] 条目 …`，仍能定位到条目。
 *
 * ## 纪律
 * - 只 `import type` main（`check-layers` L-R5：值 import `main.ts` 成环即红）；
 * - 不写盘、不读钟、不碰 `app/data/**`；本件只登记，不执行。
 */
import type { Main, RegisteredModule, TriggerWiringOptions } from './main.js';
import { isSignalId } from './events.js';
import { createLifecycleModule } from './lifecycle.js';
import { SUPPORT_ACTIONS, type SupportEntry, type SupportId } from './support-catalog.js';

/** 一条「目录条目 ↔ 处理者」绑定。`extensible: true` 的条目必须恰好有一条。 */
export interface SupportHandlerBinding {
  readonly id: SupportId;
  readonly module: RegisteredModule;
  /** `wiring()` 报告里的那行说明（缺省空串）。原写法在 `main.ts` 的 `notes.set(...)`。 */
  readonly note?: string;
  /** 这份装配要不要这条（缺省＝要）。`false` ⇒ 不登记、也不进报告面（例：`triggers.lifecycle === false`）。 */
  readonly enabled?: (options: TriggerWiringOptions) => boolean;
}

/**
 * 生产绑定的唯一清单。
 *
 * 〔TASK-SUPPORT-GAPS·H1〕**T2 生命周期模块**是本清单的第一条（也是目前唯一一条）：
 * 它原来在 `main.ts` 里内联 `register`，现在改由扩展点登记；`enabled` 保留 `triggers.lifecycle === false`
 * 的旧语义（关掉就既不登记、也不进 `wiring()`）。
 */
export const SUPPORT_BINDINGS: readonly SupportHandlerBinding[] = [
  {
    id: 'S07',
    module: createLifecycleModule(),
    note: 'T2：声明按清单 id 监听（turn.open／turn.close），事件名从 payload.event／trace.trigger 认；只写自己片区、永不 emits。',
    enabled: (options) => options.lifecycle !== false,
  },
];

/** 抛（统一前缀，消息里带条目 id）。 */
function fail(message: string): never {
  throw new Error(`[support] ${message}`);
}

/** 目录索引；重复 id ⇒ 当场抛（不自动去重）。 */
const catalogOf = (entries: readonly SupportEntry[]): ReadonlyMap<string, SupportEntry> => {
  const map = new Map<string, SupportEntry>();
  for (const entry of entries) {
    if (map.has(entry.id)) fail(`目录重复编号「${entry.id}」（一个编号只许一条）`);
    map.set(entry.id, entry);
  }
  return map;
};

/** 绑定索引；未知 id／同 id 两条 ⇒ 当场抛（消息带 id）。 */
const bindingsOf = (
  bindings: readonly SupportHandlerBinding[],
  catalog: ReadonlyMap<string, SupportEntry>,
): ReadonlyMap<string, SupportHandlerBinding> => {
  const map = new Map<string, SupportHandlerBinding>();
  for (const binding of bindings) {
    if (!catalog.has(binding.id)) fail(`条目「${binding.id}」的处理者绑定不在支持库目录里（未知编号，不自动登记）`);
    if (map.has(binding.id)) fail(`条目「${binding.id}」有两条处理者绑定（一个条目只有一个执行者）`);
    map.set(binding.id, binding);
  }
  return map;
};

/** 模块形状：`handle` 是函数、`on` 非空且每条都在信号清单里（错误带条目 id）。 */
const assertModuleOf = (id: string, module: RegisteredModule): void => {
  if (typeof module.handle !== 'function') fail(`条目「${id}」的处理者缺 handle（契约必须有 handle）`);
  if (!Array.isArray(module.on) || module.on.length === 0) fail(`条目「${id}」的处理者 on 为空（至少声明一条信号）`);
  for (const signal of module.on) {
    if (!isSignalId(signal)) fail(`条目「${id}」的处理者声明了清单外信号「${String(signal)}」（不自动登记）`);
  }
};

/**
 * 按目录登记扩展点处理者（唯一入口；默认目录＝`SUPPORT_ACTIONS`）。
 * 返回**实际登记**的条目 id（顺序＝目录顺序）；空绑定 ⇒ 什么都不登记、返回空表。
 */
export function registerSupportEntries(
  main: Pick<Main, 'register'>,
  bindings: readonly SupportHandlerBinding[],
  entries: readonly SupportEntry[] = SUPPORT_ACTIONS,
  options: TriggerWiringOptions = {},
): { readonly registered: readonly string[]; readonly active: readonly SupportHandlerBinding[] } {
  const catalog = catalogOf(entries);
  const bound = bindingsOf(bindings, catalog);
  const isOn = (binding: SupportHandlerBinding): boolean => binding.enabled === undefined || binding.enabled(options);
  const registered: string[] = [];
  const active: SupportHandlerBinding[] = [];
  for (const entry of entries) {
    const binding = bound.get(entry.id);
    if (entry.extensible !== true) {
      if (binding !== undefined) {
        fail(`条目「${entry.id}」不是扩展点条目（没有 extensible: true）却有处理者绑定（历史动作由 main 内联执行，再登记即双跑）`);
      }
      continue;
    }
    if (binding === undefined) fail(`条目「${entry.id}」缺处理者：extensible: true 的条目必须有一条 SupportHandlerBinding`);
    if (!isOn(binding)) continue;
    assertModuleOf(entry.id, binding.module);
    try {
      main.register(binding.module);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      fail(`条目「${entry.id}」的处理者登记失败：${reason}`);
    }
    registered.push(entry.id);
    active.push(binding);
  }
  return { registered, active };
}
