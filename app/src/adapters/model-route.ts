/**
 * adapters/model-route.ts —— **统一模型路**：云／本地**同一端口、同一调法**，启动探活，不退 stub
 *
 * 口径（本批 · 所有者原话：「模型调用都应该是同一条路（云端或者本地）」）：
 * 1. **同一端口**：两条路都返回 `ports/llm.ts` 的 `Llm`；调用方只认 `complete(request)`。
 * 2. **默认 local**：缺省＝`local`；显式 `--model cloud|local` 才换。
 * 3. **启动探活**：一轮之前打一次 HTTP GET（本地 `/health`、云端 `/v1/models`）；不可达／缺凭证／凭证被拒 ⇒ **报错写清端口或凭证变量名**。
 * 4. **stub 不得进产品路径**：`resolveModelKind('stub')` 直接报错；`assertProductLlm` 对桩形状再拦一道。
 *    连不上就是**可见失败**，绝不退回桩冒充成功。
 *
 * 本文件只做**选路＋探活编排**；端点与模型名一律由宿主给（本文件不给默认值）。
 */

import type { Llm } from '../ports/llm.js';
import type { HttpPost } from './model-remote.js';
import { createCloudModel, cloudProbeRequest } from './model-cloud.js';
import { createLocalModel, localProbeUrl, assertRouteFields } from './model-local.js';
import { parseHttpUrl } from './http-post.js';

/** 模型路只有两条（**没有 stub**）。 */
export type ModelKind = 'cloud' | 'local';

/** 宿主注入的 HTTP GET 能力（探活用；`adapters/http-post.ts` 的 `createHostHttpGet` 即此形）。 */
export type HttpGet = (url: string, headers?: Readonly<Record<string, string>>) => Promise<{ readonly status: number; readonly body: string }>;

/** 选路配置（**全部由宿主给**；`credentialEnvName` 仅云端需要）。 */
export interface ModelRouteConfig {
  readonly url: string;
  readonly model: string;
  /** 云端：凭证所在的环境变量名（**只给名字**）。 */
  readonly credentialEnvName?: string;
  readonly httpPost: HttpPost;
  readonly httpGet: HttpGet;
  readonly nowMilliseconds: () => number;
  /** 读环境变量（默认 `process.env`；测试可注入）。 */
  readonly readEnv?: (name: string) => string | undefined;
}
/** 默认走本地（口径 2）。 */
export const DEFAULT_MODEL_KIND: ModelKind = 'local';
/** `--model` 取值 ⇒ 模型路：缺省＝`local`；`stub` ⇒ **报错**（绝不进产品路径）；其他 ⇒ 未知取值。 */
export function resolveModelKind(raw: string | undefined): ModelKind {
  if (raw === undefined || raw === '') return DEFAULT_MODEL_KIND;
  if (raw === 'cloud' || raw === 'local') return raw;
  if (raw === 'stub') throw new Error('stub 不得进产品路径：统一模型路只接受 cloud／local（桩只在测试里显式注入）');
  throw new Error(`未知模型路：${raw}（只接受 cloud／local；缺省＝local）`);
}
/** 桩形状识别：桩会暴露 `received` 数组。**用结构判、不 import 桩**（免得把桩打进产品包）。 */
export function assertProductLlm(llm: Llm): void {
  if (Array.isArray((llm as unknown as { readonly received?: unknown }).received)) {
    throw new Error('stub 不得进产品路径：检测到桩模型（带 received 请求记录）');
  }
}
/** 按选定的路造 `Llm`（**同一个端口**）；造完再拦一道 stub。 */
export function createModelRoute(kind: ModelKind, config: ModelRouteConfig): Llm {
  assertRouteFields(config.url, config.model, kind);
  const llm =
    kind === 'cloud'
      ? createCloudModel({
          url: config.url,
          model: config.model,
          credentialEnvName: config.credentialEnvName ?? '',
          httpPost: config.httpPost,
          nowMilliseconds: config.nowMilliseconds,
        })
      : createLocalModel({ url: config.url, model: config.model, httpPost: config.httpPost, nowMilliseconds: config.nowMilliseconds });
  assertProductLlm(llm);
  return llm;
}
/** 端点 `host:port`（报错用；解析不了就原样回）。 */
function endpointLabel(url: string): string {
  try {
    const target = parseHttpUrl(url);
    return `${target.host}:${String(target.port)}`;
  } catch {
    return url;
  }
}
/** **启动探活**：跑一轮之前打一次 HTTP GET；失败一律抛（**不退回 stub**）。 */
export async function probeModelRoute(kind: ModelKind, config: ModelRouteConfig): Promise<void> {
  assertRouteFields(config.url, config.model, kind);
  const label = endpointLabel(config.url);
  const target =
    kind === 'cloud'
      ? cloudProbeRequest(config.url, config.credentialEnvName ?? '', config.readEnv)
      : { url: localProbeUrl(config.url), headers: {} as Readonly<Record<string, string>> };
  let response: { readonly status: number; readonly body: string };
  try {
    response = await config.httpGet(target.url, target.headers);
  } catch (error) {
    throw new Error(`${kind} 路探活失败：端点不可达（${label}）；${error instanceof Error ? error.message : String(error)}`);
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error(`cloud 路探活失败：凭证被拒（端点 ${label}；环境变量 ${config.credentialEnvName ?? '<未给>'}；HTTP ${String(response.status)}）`);
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`${kind} 路探活失败：${target.url} 返回 HTTP ${String(response.status)}（端点 ${label}）`);
  }
}
