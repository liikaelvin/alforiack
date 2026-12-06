/**
 * core/main-stubs.ts —— 六个业务模块的**空桩**（只有 id 与所听信号；没有一处业务）。
 */
import type { SignalId } from './events.js';
import type { RegisteredModule } from './main-contract.js';

/**
 * **空桩模块**：形状齐全、`handle` 什么都不做（`{patch: [], emits: []}`）。
 * `requires`／`provides` 留空数组＝**老实说「还没声明」**（D1 接线时按参数登记表补；本批不自造）。
 */
export function stubModule(spec: { readonly id: string; readonly on: readonly SignalId[] }): RegisteredModule {
  return { id: spec.id, on: [...spec.on], requires: [], provides: [], handle: () => ({ patch: [], emits: [] }) };
}

/**
 * 六个业务模块的**空桩**（只有 id 与所听的信号；**没有一处业务**）。
 * id 与派单 D1 的六件一一对应：评价／情绪／感情／表达／记忆／日记。
 */
export const STUB_MODULES: readonly RegisteredModule[] = [
  stubModule({ id: 'appraisal', on: ['s5.appraise'] }),
  stubModule({ id: 'emotion', on: ['s6.emotion'] }),
  stubModule({ id: 'affection', on: ['s7.affection'] }),
  stubModule({ id: 'memory', on: ['s8.memory-write', 's9.memory-read', 's10.forget'] }),
  stubModule({ id: 'expression', on: ['s11.expression'] }),
  stubModule({ id: 'diary', on: ['s13.diary'] }),
];
