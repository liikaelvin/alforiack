/**
 * cli/product-model.ts —— **产品模型口（真模型）**：端点与模型名**在运行时经 DSH 配置取**
 *
 * ## 它是什么
 * 给**产品入口**（`cli/ui-shell.ts`／`cli/mobile-client-smoke.ts`／`cli/debug-page.ts`／`cli/stage107.ts`／
 * `cli/turn-local.ts`）用的一个 `Llm`：**不注入桩**，直连**DSH 配置里那个**本地模型端点。
 *
 * ## 口径（本批：产品路径一律真模型；桩只出现在负控制脚本）
 * - 〔R23〕**端点不再写死**（所有者裁定「模型配置依赖dsh得了」）：一律经
 *   `adapters/model/dsh-config.ts` 在运行时取——env `DSH_LLM_BASE_URL`／`DSH_LLM_MODEL` →
 *   DSH profile 的 `local-dsh`（`~/.dsh/profiles/<profile>/cordis.yml`）→ **抛 `dsh-model-config-missing`**。
 *   下面那个 `PRODUCT_MODEL_ENDPOINT` 自此**只作缺省说明**（历史字面量，不是真实端点）；
 *   **读不到就抛，绝不静默回退 8089**。
 * - 〔R38〕**缺省改走云端**（`PRODUCT_MODEL_TARGET` 缺省 `cloud`）：云端 provider `deepseek`，
 *   baseURL／model 从 env → DSH profile → 内置常量取；key 从 DSH 凭据取（`readDshModelApiKey`），
 *   **只拼进 `authorization` 头**（绝不打印／落盘／进读数）。`PRODUCT_MODEL_TARGET=local` 才走 8089 老路。
 * - **模型名不发明**：显式入参 → `dsh-config`（env／profile）→ 都没有才第一次真调用时问端点的
 *   `GET /v1/models` **首项 id**（真名，取自模型服务自己的列表）；取不到 ⇒ 抛（可见失败），**不猜、不退回桩**。
 * - **懒**：构造时**不发任何请求、不读配置**；第一次 `complete()` 才解析配置并建内层 `Llm`
 *   （只读页面类入口根本不调模型 ⇒ 零网络、零配置依赖）。
 * - **不是桩**：不暴露 `received` 记录数组（`adapters/model-route.ts:assertProductLlm` 判的桩形状）；
 *   失败只有一种表示＝`Promise` reject。
 * - **毫秒源由宿主给**：本件不读真实钟，`nowMilliseconds` 一律由调用方注入（截止检查用）。
 */

import type { Llm } from '../ports/llm.js';
import type { LlmRequest } from '../types/llm.js';
import { stderr } from 'node:process';

import { createLocalEndpointModel } from '../adapters/model-local-endpoint.js';
import { createHostSsePost } from '../adapters/model/sse-post.js';
import { createHostDelay } from '../adapters/model/delay.js';
import { preferencesStamp, readPreferences } from '../adapters/product-preferences.js';
// 〔共享模型路〕解析配置／取 key／建 http 都走同一个工厂（与压缩路 `snapshot-entry.ts:localCompressModel` 共用同一份缓存）。
import { getSharedModelHttp, resolveSharedModelClient } from '../adapters/model/shared-client.js';

/** **缺省说明**（历史字面量；本件**不再拿它建 `Llm`**）：真实端点由 `adapters/model/dsh-config.ts` 运行时给。 */
export const PRODUCT_MODEL_ENDPOINT = 'http://127.0.0.1:8089/v1/chat/completions';

/** 造产品模型口要什么（**只有宿主能给的三样**；端点／名字有省缺时才经 DSH 配置取）。 */
export interface ProductModelOptions {
  /** 端点（省缺＝`dsh-config` 的 `baseUrl + /chat/completions`；读不到 ⇒ 抛）。 */
  readonly endpoint?: string;
  /** 模型名（省缺＝`dsh-config` 的模型 id，再省缺＝端点的 `/v1/models` 首项）。 */
  readonly model?: string;
  /** 毫秒墙钟（截止检查用；宿主注入）。 */
  readonly nowMilliseconds: () => number;
}

/** 产品模型口：**懒建**的真模型 `Llm`（第一次 `complete()` 才解析 DSH 配置并连端点）。
 *
 *  〔B-14 之后·量速〕每次调用往 stderr 打一行读数 `[model-timing] #n elapsed=…ms prompt=… chars out=… chars`：
 *  一轮对话到底调了几次模型、每次多久，靠这一行看（`serve` 的 stderr 会被启动器收进 `state/logs/node.err.log`）。
 *  只加读数，不改调用语义。 */
export function createProductModel(options: ProductModelOptions): Llm {
  let inner: Llm | null = null;
  let innerStamp: string | null = null;
  let calls = 0;
  const model: Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } = {
    async complete(request: LlmRequest): Promise<string> {
      calls += 1;
      const call = calls;
      /* 偏好文件变了（页面里换了 key／模型）⇒ 重建议模型口，不要求重启进程 */
      const stamp = preferencesStamp();
      if (inner === null || innerStamp !== stamp) {
        inner = await build(options);
        innerStamp = stamp;
      }
      const started = options.nowMilliseconds();
      try {
        const text = await inner.complete(request);
        const chars = Array.isArray(request.messages)
          ? request.messages.reduce((sum, message) => sum + String(message?.content ?? '').length, 0)
          : 0;
        stderr.write(`[model-timing] #${String(call)} elapsed=${String(options.nowMilliseconds() - started)}ms prompt=${String(chars)} chars out=${String(text.length)} chars\n`);
        return text;
      } catch (error) {
        stderr.write(`[model-timing] #${String(call)} failed=${String(options.nowMilliseconds() - started)}ms ${error instanceof Error ? error.message.slice(0, 120) : 'unknown'}\n`);
        throw error;
      }
    },
  };
  model.takeUsage = () => {
    const reporter = inner as unknown as { takeUsage?: () => { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } | null;
    return reporter?.takeUsage?.() ?? null;
  };
  // 〔流式〕内层有 `stream` 就透传（同样打 `[model-timing]` 读数，且带首字延迟）；没有就不加这格。
  // 〔memory-v2·R6〕`onReasoning` 一并透传（思维链不进 text、不进显示；只交给调用方落 `角色[分析]`）。
  model.stream = async (request, onDelta, onReasoning) => {
    calls += 1;
    const call = calls;
    if (inner === null) inner = await build(options);
    if (typeof inner.stream !== 'function') throw new Error('stream-unsupported(内层没有流式实现)');
    const started = options.nowMilliseconds();
    let firstAt: number | null = null;
    const text = await inner.stream(request, (delta) => {
      if (firstAt === null) firstAt = options.nowMilliseconds() - started;
      onDelta(delta);
    }, onReasoning);
    stderr.write(`[model-timing] #${String(call)} stream first=${firstAt === null ? 'n/a' : String(firstAt)}ms total=${String(options.nowMilliseconds() - started)}ms out=${String(text.length)} chars\n`);
    return text;
  };
  return model;
}

/** 建内层 `Llm`：端点／名字**显式给就用**；缺一项才问 DSH 配置（env → profile → builtin，读不到即抛）；
 *  显式给了端点但没给名字（联调／负控制的自定端点）⇒ 问端点的 `/v1/models` 首项（不发明名字）。
 *  〔R38〕`config.target === 'cloud'` 时 key 从 DSH 凭据取（`readDshModelApiKey`，**取不到即抛**），
 *  **只拼进 `authorization` 头**；本地路（`PRODUCT_MODEL_TARGET=local`）与改前逐字相同（不发 authorization）。 */
async function build(options: ProductModelOptions): Promise<Llm> {
  let endpoint = options.endpoint;
  let name = options.model;
  let headers: Readonly<Record<string, string>> | undefined;
  /**
   * 〔一个软件·模型配置〕页面里保存的那份优先：`state/preferences.json` 的 `model` 段。
   * 有它就用它（baseUrl ＋ apiKey ＋ 模型名），没有再走 DSH 配置 —— 用户填的才算数。
   */
  const prefs = readPreferences();
  if (prefs.model !== null) {
    const base = prefs.model.baseUrl.replace(/\/+$/u, '');
    endpoint = `${base}/chat/completions`;
    name = prefs.model.model;
    headers = { authorization: `Bearer ${prefs.model.apiKey}` };
  } else if (endpoint !== undefined && name === undefined) {
    name = await nameFromModels(endpoint);
  } else if (endpoint === undefined || name === undefined) {
    // 共享工厂：解析配置＋取 key（cloud 时拼 authorization）各一次、进程内缓存；key 只进头，不打印／不进读数。
    const { config, headers: sharedHeaders } = resolveSharedModelClient();
    endpoint = endpoint ?? config.endpoint;
    name = name ?? config.model;
    headers = sharedHeaders;
  }
  const inner = createLocalEndpointModel({
    url: endpoint as string,
    model: name as string,
    // 〔R38〕http／https 都能走（云端是 https；`adapters/http-post.ts` 只处理 http://）。
    httpPost: getSharedModelHttp().post,
    nowMilliseconds: options.nowMilliseconds,
    ssePost: createHostSsePost(),
    // 〔T1〕**在途超时**：给了 delay，非流式调用到绝对截止时刻就 reject（不再无限等）。
    // 改前这一格漏了 ⇒ 端点卡住时 complete() 永不 settle，`gatedLlm` 的 finally 也不执行，
    // post 槽位（上限 1）被永久占住，之后所有整理／信念链／抄写都排队排死。
    // SsePost 那条本来就按 deadline 主动断开，这里补的是非流式那一支。
    delay: createHostDelay(),
    ...(headers === undefined ? {} : { headers }),
  });
  /* 〔TASK-MODEL-REASONING〕模型配置页的「思考等级」接到每一轮请求上：
   * 低/中/高 ⇒ low/medium/high；「默认」（或没存过／认不出的值）⇒ **不带字段**（与改前逐字相同）。 */
  const effort = reasoningEffortOf(prefs.model?.reasoning);
  if (effort === undefined) return inner;
  stderr.write(`[model] 思考等级=${effort}（reasoning_effort 随请求发送；端点不支持时会在报错里点名，不静默）\n`);
  return withReasoningEffort(inner, effort);
}

/** 把思考等级套到一只 `Llm` 上：**只补缺省**（请求自己带了 `reasoningEffort` 就不覆盖）。 */
export function withReasoningEffort(model: Llm, effort: 'low' | 'medium' | 'high'): Llm {
  const withEffort = (request: LlmRequest): LlmRequest => ({ ...request, reasoningEffort: request.reasoningEffort ?? effort });
  return {
    ...model,
    complete: (request: LlmRequest): Promise<string> => model.complete(withEffort(request)),
    ...(model.stream === undefined ? {} : {
      stream: (request: LlmRequest, onDelta: (delta: string) => void, onReasoning?: (text: string) => void): Promise<string> =>
        model.stream!(withEffort(request), onDelta, onReasoning),
    }),
  };
}

/** 配置页的「思考等级」→ 请求里的 `reasoning_effort`；认不出／「默认」⇒ `undefined`（不带字段）。 */
export function reasoningEffortOf(raw: string | undefined): 'low' | 'medium' | 'high' | undefined {
  if (raw === '低') return 'low';
  if (raw === '中') return 'medium';
  if (raw === '高') return 'high';
  return undefined;
}

/** 从端点的 `GET /v1/models` 取首项 `id`（**真名**；取不到即抛，不发明模型名）。 */
async function nameFromModels(endpoint: string): Promise<string> {
  const modelsUrl = endpoint.replace(/\/v1\/chat\/completions$/u, '/v1/models');
  const response = await getSharedModelHttp().get(modelsUrl);
  if (response.status < 200 || response.status >= 300) {
    throw new Error(
      `产品模型名未载：${modelsUrl} 返回 HTTP ${String(response.status)}（环境变量 DSH_LOCAL_MODEL_GGUF 未设；不发明模型名）`,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(response.body);
  } catch {
    throw new Error(`产品模型名未载：${modelsUrl} 返回的不是 JSON（不发明模型名）`);
  }
  const data = (parsed as { data?: unknown }).data;
  const first: unknown = Array.isArray(data) ? data[0] : undefined;
  const id = typeof first === 'object' && first !== null ? (first as { id?: unknown }).id : undefined;
  if (typeof id !== 'string' || id === '') {
    throw new Error(`产品模型名未载：${modelsUrl} 的 data[0].id 不是非空字符串（不发明模型名）`);
  }
  return id;
}
