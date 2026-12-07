/**
 * adapters/request-executor.ts —— **请求的执行器**：把合法请求交给**既有工具注册表**（不新开写路）
 *
 * 口径（R3／R8）：写只落既有工具写范围（`edit_cognition` 的那几栏），读走三件只读工具；
 * 只读命名空间（`world`／`archive`／`settings`／`state`）由调用方注入读取器，缺读取器 ⇒ 如实拒（`executor-rejected`）。
 *
 * **不自己判权限**：写/删的权限表、先读后写都在 `core/tools/model-tools.ts` 的执行器里——
 * 本件只把请求翻好的那一次调用原样交过去，把工具结论翻成请求响应的形状。
 */
import type { RequestExecutor, RequestExecutorResult } from '../core/request-dispatch.js';
import type { ExternalRequest } from '../core/request-protocol.js';
import type { ToolCall } from '../core/tools/model-tools.js';
import type { ToolContext } from '../core/tools/registry.js';
import { PRODUCT_TOOL_REGISTRY } from '../core/tools/product-registry.js';

/** 只读命名空间的读取器（产品侧注入；缺 ⇒ 该 target 的读请求如实拒）。 */
export type RequestReaders = Readonly<Record<string, () => unknown>>;

export interface RequestExecutorInput {
  /** 每次执行现建工具上下文（时刻/记忆切片等由装配层给；本件不读盘）。 */
  readonly context: () => ToolContext;
  /** 只读命名空间读取器（`world`／`archive`／`settings`／`state`）。 */
  readonly readers?: RequestReaders;
}

export function createRequestExecutor(input: RequestExecutorInput): RequestExecutor {
  return {
    execute: (request: ExternalRequest, call: ToolCall | null): RequestExecutorResult => {
      if (call === null) {
        const reader = input.readers?.[request.target];
        if (reader === undefined) {
          throw Object.assign(new Error(`target=${request.target} 没有本机读取器（这个命名空间只读且未装配）`), { code: 'executor-rejected' });
        }
        const data = reader();
        return { data, receipt: `read ${request.target}：已返回本机读到的内容（不落盘、不改状态）` };
      }
      const result = PRODUCT_TOOL_REGISTRY.executeOne(call, input.context());
      if (!result.ok) {
        throw Object.assign(new Error(result.reason ?? `工具「${call.tool}」拒绝执行`), { code: 'executor-rejected' });
      }
      return {
        data: result.result,
        receipt: result.content ?? `已执行 ${call.tool}：${JSON.stringify(result.result)}`,
      };
    },
  };
}
