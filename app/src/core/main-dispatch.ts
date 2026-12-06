/**
 * core/main-dispatch.ts —— 登记校验、分派表（由 `on[]` 反向生成）、`handle` 产出校验、
 * 过期清理读数折叠与扫描根：只判形状，不跑业务。
 */
import { SIGNAL_IDS, isSignalId, type SignalId } from './events.js';
import type { CacheSweep } from './cache/disk-port.js';
import type { HandlerOutput, Patch, RegisteredModule } from './main-contract.js';
import type { MainDeps } from './main-deps.js';
import { requireInjected } from './main-errors.js';

/** 登记校验：id 非空且不重复、`on[]` 每条都在清单里且不重复、`requires/provides` 非空串、`handle` 是函数。 */
export function assertModule(module: RegisteredModule): void {
  if (typeof module.id !== 'string' || module.id.trim() === '') throw new Error('模块必须给非空 id（id 同时是它的缓存片区名）');
  if (!Array.isArray(module.on) || module.on.length === 0) throw new Error(`模块「${module.id}」的 on[] 为空：不监听任何信号的处理器不是处理器（不登记）`);
  const seen = new Set<string>();
  for (const id of module.on) {
    if (!isSignalId(id)) throw new Error(`模块「${module.id}」监听未知信号「${String(id)}」（必须取自 SIGNAL_IDS，不自动登记）`);
    if (seen.has(id)) throw new Error(`模块「${module.id}」重复监听「${id}」（不静默去重）`);
    seen.add(id);
  }
  for (const key of ['requires', 'provides'] as const) {
    const list = module[key];
    if (!Array.isArray(list)) throw new Error(`模块「${module.id}」的 ${key} 必须是数组（空桩写 []，不写 undefined）`);
    for (const item of list) if (typeof item !== 'string' || item.trim() === '') throw new Error(`模块「${module.id}」的 ${key} 里有空项`);
  }
  if (typeof module.handle !== 'function') throw new Error(`模块「${module.id}」缺 handle（契约必须有 handle）`);
}

/** 分派表：每个信号 id 都出现在表里（没人听＝`[]`），表由 `on[]` 反向生成，不手写。 */
export function buildDispatch(modules: readonly RegisteredModule[]): Readonly<Record<SignalId, readonly string[]>> {
  const table: Partial<Record<SignalId, string[]>> = {};
  for (const id of SIGNAL_IDS) table[id] = [];
  for (const module of modules) for (const id of module.on) table[id]!.push(module.id);
  return table as Readonly<Record<SignalId, readonly string[]>>;
}

/** 校验过的一条 emit（`id` 已收窄为清单里的信号）。 */
interface CheckedEmit {
  readonly id: SignalId;
  readonly trigger?: string;
  readonly payload?: Readonly<Record<string, unknown>>;
}

/** 校验一个 `handle` 产出：形状对不对、`patch` 有没有越界、`emits` 是不是清单里的信号。 */
export function readOutput(moduleId: string, output: HandlerOutput): { readonly patch: readonly Patch[]; readonly emits: readonly CheckedEmit[] } {
  if (output === null || typeof output !== 'object') throw new Error(`模块「${moduleId}」的 handle 返回值不是对象：${JSON.stringify(output)}`);
  const patch = output.patch ?? [];
  if (!Array.isArray(patch)) throw new Error(`模块「${moduleId}」的 patch 不是数组`);
  for (const item of patch) {
    if (item === null || typeof item !== 'object') throw new Error(`模块「${moduleId}」的 patch 项不是 {owner,data}：${JSON.stringify(item)}`);
    if (typeof item.owner !== 'string' || item.owner.trim() === '') throw new Error(`模块「${moduleId}」的 patch 项缺 owner`);
    if (item.owner !== moduleId) throw new Error(`越界 patch：模块「${moduleId}」只能写自己的片区，实际写了「${item.owner}」（不代写、不转手）`);
    if (item.data === null || typeof item.data !== 'object' || Array.isArray(item.data)) throw new Error(`模块「${moduleId}」的 patch.data 必须是对象（片区整片数据）`);
  }
  const emits = output.emits ?? [];
  if (!Array.isArray(emits)) throw new Error(`模块「${moduleId}」的 emits 不是数组`);
  const checked: CheckedEmit[] = [];
  for (const emit of emits) {
    if (emit === null || typeof emit !== 'object' || typeof emit.id !== 'string') throw new Error(`模块「${moduleId}」的 emits 项缺 id`);
    if (!isSignalId(emit.id)) throw new Error(`模块「${moduleId}」试图排一条清单外的信号「${emit.id}」（不自动登记）`);
    checked.push({ id: emit.id, ...(emit.trigger === undefined ? {} : { trigger: emit.trigger }), ...(emit.payload === undefined ? {} : { payload: emit.payload }) });
  }
  return { patch, emits: checked };
}

/** 把一个未知返回值**当读数看**：形如 `CacheSweep` 才取；否则 `null`（不把「返回了个东西」当「清了」。） */
export function asSweep(value: unknown): CacheSweep | null {
  if (value === null || typeof value !== 'object') return null;
  const box = value as { readonly owners?: unknown; readonly dropped?: unknown; readonly written?: unknown; readonly exempt?: unknown; readonly foreign?: unknown };
  if (!Array.isArray(box.owners) || !Array.isArray(box.written)) return null;
  const dropped = typeof box.dropped === 'number' ? box.dropped : null;
  if (dropped === null) return null;
  // 〔R78〕兄弟件读数：只认字符串项（读不懂的项不认，也不把它当成「没有」）
  const foreign: string[] = [];
  if (Array.isArray(box.foreign)) {
    for (const item of box.foreign) if (typeof item === 'string') foreign.push(item);
  }
  // 〔H39·FD·D-1〕豁免读数：形状不对 ⇒ 一条不认（不把「读不懂」当成「没有豁免」）
  const exempt: { readonly owner: string; readonly entries: number; readonly chars: number }[] = [];
  if (Array.isArray(box.exempt)) {
    for (const item of box.exempt) {
      if (item === null || typeof item !== 'object') continue;
      const row = item as { readonly owner?: unknown; readonly entries?: unknown; readonly chars?: unknown };
      if (typeof row.owner !== 'string' || typeof row.entries !== 'number' || typeof row.chars !== 'number') continue;
      exempt.push({ owner: row.owner, entries: row.entries, chars: row.chars });
    }
  }
  return { owners: box.owners as readonly string[], dropped, written: box.written as readonly string[], exempt, foreign };
}

/**
 * 过期清理要扫哪个目录：**只认注入的 `cacheRoot`**（〔H35·F1〕删掉 `CACHE_ROOT` 缺省那一档）。
 * 端口既不自报根、又没实现 `expire` 时，本件仍按注入的根自扫——`rootSource` 恒为 `'cacheRoot'`
 * （不再有「`default`＝本件只是猜」的状态；要给别的根就注入别的 `cacheRoot`）。
 */
export function sweepRootOf(deps: MainDeps): { readonly root: string; readonly source: 'cacheRoot' } {
  return { root: requireInjected(deps.cacheRoot, 'MainDeps.cacheRoot'), source: 'cacheRoot' };
}
