/**
 * adapters/model/routes.ts —— **按路由表造 `Llm`**（M1 的适配层胶水）
 *
 * ## 与 `core/model/routes.ts` 的分工
 * - `core/model/routes.ts`：读表＝结构校验＋路由×用途→腿（**纯**）。
 * - 本件：**补三样宿主才能给的**——文件位置（仓根）、HTTP 能力、墙钟；并把腿造成 `Llm`。
 *   ⇒ 本件不重算任何判据、不改表里的数。
 * - 用户自填 API（OpenAI 兼容，H112）：`resolveUserApiConfig` 是 endpoint／modelName／apiKey
 *   三项「从哪取」的显式读点（**环境变量优先**，其次表值；密钥只透出变量名，值不入结构）。
 *
 * ## 三条硬口径（逐条落位）
 * 1. **缺密钥调云端 ⇒ 抛 `model-key-missing`，绝不回退本地**：`assertRouteKey` 在**造 `Llm` 之前**跑；
 *    它抛错，本件不 catch、不换路、不返回本地模型。想本地请显式选 `local-8089` 或用 `purpose:'background'`。
 * 2. **密钥只读环境变量名**：本件只经 `readEnv(name)` 取**是否存在**，密钥内容只交给既有适配器
 *    （`model-cloud.ts`／`model-remote.ts` 自己从环境变量读），本件**不打印、不落盘、不进错误消息**。
 * 3. **数值不自定**：`timeoutMs`／`maxRetries` 表里是 `null`（未载）就原样透出 `null`；本件不补默认值。
 *    真正生效的截止时刻仍由调用方经 `LlmRequest.deadline`（绝对时刻）下传（`ports/llm.ts` 裁决三）。
 *
 * ## 本件**不**做的事（如实登记）
 * - **不落实 `stream`**：表里的 `stream` 只是声明值，本件造的 `Llm` 仍是既有**非流式**适配器；
 *   流式（边显示边攒、聚合后才落盘）属 M2。
 * - **不落实 `maxRetries`**：未载 ⇒ 不重试（＝既有适配器行为）。
 *
 * ## 〔R23〕模型配置依赖 DSH（所有者裁定：「模型配置依赖dsh得了」）
 * **本地路的端点与模型名不再取表里的写死值**：`createRouteModel`／`resolveUserApiConfig` 对 `kind:'local'`
 * 一律在运行时经 `./dsh-config.js` 取（env `DSH_LLM_BASE_URL`／`DSH_LLM_MODEL` → DSH profile 的 `local-dsh`
 * → **抛 `dsh-model-config-missing`**）。表里的 `endpoint`／`model` 自此只作「缺省说明」，**不当真实端点**；
 * 读不到**不回退 8089**。云端路（`cloud-deepseek`）的读法一字未改。
 */

import { env } from 'node:process';
import { join } from 'node:path';

import type { Llm } from '../../ports/llm.js';
import type { ModelPurpose, ModelRoute, ModelRouteSummary, ModelRouteTable, RouteLeg, RouteLimits } from '../../core/model/routes.js';
import {
  MODEL_NAME_MISSING,
  ModelRouteError,
  assertRouteKey,
  legOf,
  limitsOfLeg,
  listModelRoutes,
  loadModelRoutes,
  MODEL_KEY_MISSING,
} from '../../core/model/routes.js';
import type { HttpPost } from '../model-remote.js';
import { createCloudModel } from '../model-cloud.js';
import { createLocalModel } from '../model-local.js';
import { createModelHttp } from './http.js';
import type { ModelHttpGet } from './http.js';
import { resolveDshModelConfig } from './dsh-config.js';
import type { DshModelConfig } from './dsh-config.js';

/** 仓根相对的路由表路径（与 `core/model/routes.ts` 的两个常量叠加成绝对路径）。 */
export interface RouteTableFiles {
  /** 仓根（缺省＝`.`, 即进程 cwd；仓内脚本一律显式给绝对仓根）。 */
  readonly root?: string;
}

/** 读表（缺件／结构坏 ⇒ `model-route-config-invalid`，点名文件）。 */
export function loadRouteTable(options: RouteTableFiles = {}): ModelRouteTable {
  const root = options.root ?? '.';
  const table = loadModelRoutes(join(root, 'app/data/model-routes.json'), join(root, 'app/data/model-limits.json'));
  return Object.freeze({ ...table, file: join(root, 'app/data/model-routes.json'), limitsFile: join(root, 'app/data/model-limits.json') });
}

/** 列路由（冒烟脚本／报告用；**不含密钥**）。 */
export function listRoutes(options: RouteTableFiles = {}): readonly ModelRouteSummary[] {
  return listModelRoutes(loadRouteTable(options));
}

/** 造一条路由模型要什么。 */
export interface RouteModelOptions extends RouteTableFiles {
  /** 路由 id（缺省＝表里的 `defaultRoute`＝`local-8089`；**该路的端点与模型名在运行时经 `./dsh-config.js` 取**，见表里的 `endpoint` 只作缺省说明）。 */
  readonly routeId?: string;
  /** 用途（缺省＝`chat`）：composed 按用途分腿；本地／云端各自承接自己的用途。 */
  readonly purpose?: ModelPurpose;
  /** 毫秒墙钟（截止检查用；宿主给）。 */
  readonly nowMilliseconds: () => number;
  /** 注入的 HTTP 能力（缺省＝`createModelHttp()`，http／https 都走）。 */
  readonly post?: HttpPost;
  readonly get?: ModelHttpGet;
  /** 读环境变量（缺省＝`process.env`；只读**变量名**）。 */
  readonly readEnv?: (name: string) => string | undefined;
}

/** 造出来的东西：腿＋额度＋声明值＋`Llm`。 */
export interface RouteModel {
  readonly leg: RouteLeg;
  readonly limits: RouteLimits;
  readonly stream: boolean;
  readonly timeoutMs: number | null;
  readonly maxRetries: number | null;
  readonly llm: Llm;
}

/**
 * 按路由表造 `Llm`。
 * **顺序即口径**：解析腿 → **查密钥（缺即抛 `model-key-missing`）** → 解析模型名 → 造 `Llm`。
 * 云端的密钥检查排在造模型之前 ⇒ 缺密钥时**不会**拿到一个能用的本地模型（不回退）。
 */
export async function createRouteModel(options: RouteModelOptions): Promise<RouteModel> {
  const readEnv = options.readEnv ?? ((name: string): string | undefined => env[name]);
  const table = loadRouteTable(options);
  const leg = legOf(table, options.routeId, options.purpose ?? 'chat');
  // 口径 1：缺密钥即抛（不 catch、不换路）。
  assertRouteKey(leg, readEnv);
  const io = { post: options.post ?? createModelHttp().post, get: options.get ?? createModelHttp().get };
  // 〔R23〕**本地路的端点与模型名在运行时取**（`./dsh-config.js`：env → DSH profile → 抛错）。
  // 表里的 `endpoint`／`model` 自此只作「缺省说明」，不再当真实端点；读不到 ⇒ `dsh-model-config-missing` 真抛（不回退 8089）。
  const dsh: DshModelConfig | null = leg.route.kind === 'local' ? resolveDshModelConfig({ readEnv }) : null;
  const model = dsh === null ? await resolveModelName(leg, io.get, readEnv) : dsh.model;
  const endpoint = dsh === null ? resolveEndpoint(leg.route, readEnv) : { url: dsh.endpoint, source: 'dsh' as const };
  const limits = limitsOfLeg(table, leg);
  const llm =
    leg.route.kind === 'cloud'
      ? createCloudModel({
          url: endpoint.url,
          model,
          credentialEnvName: leg.route.apiKeyEnv as string,
          httpPost: io.post,
          nowMilliseconds: options.nowMilliseconds,
        })
      : createLocalModel({ url: endpoint.url, model, httpPost: io.post, nowMilliseconds: options.nowMilliseconds });
  return Object.freeze({
    leg,
    limits,
    stream: leg.route.stream,
    timeoutMs: leg.route.timeoutMs,
    maxRetries: leg.route.maxRetries,
    llm,
  });
}

/* ── 用户自填 API（OpenAI 兼容通用接口；H112 收口）──────────────────────── */

/** 用户自填 API 读点的入参（负控制／联调可注入已解析的表与读口）。 */
export interface UserApiOptions extends RouteTableFiles {
  /** 路由 id（缺省＝表里的 `defaultRoute`）。 */
  readonly routeId?: string;
  /** 用途（缺省＝`chat`）。 */
  readonly purpose?: ModelPurpose;
  /** 注入的 HTTP GET（本地腿模型名兜底解析用；缺省＝`createModelHttp().get`）。 */
  readonly get?: ModelHttpGet;
  /** 读环境变量（缺省＝`process.env`；只读**变量名**）。 */
  readonly readEnv?: (name: string) => string | undefined;
  /** 已解析的路由表（负控制喂合成表用；缺省＝读盘）。 */
  readonly table?: ModelRouteTable;
}

/** 解析结果：三项配置＋各自来源（**只有变量名，绝无密钥值**）。 */
export interface UserApiConfig {
  readonly routeId: string;
  readonly purpose: ModelPurpose;
  readonly endpoint: string;
  /** `dsh`＝本地路的运行时读口（`./dsh-config.js` 的 env／profile）；见本文件 `createRouteModel` 的同名注。 */
  readonly endpointSource: 'env' | 'table' | 'dsh';
  readonly endpointEnv: string | null;
  readonly modelName: string;
  /** `dsh`＝本地路的运行时读口取了 profile（env 来源仍记 `env`）。 */
  readonly modelSource: 'env' | 'table' | 'endpoint-models' | 'dsh';
  readonly modelEnv: string | null;
  /** 密钥所在环境变量名（值只从环境变量读；不进本结构、不回显）。 */
  readonly apiKeyEnv: string | null;
}

/**
 * 用户自填 API 的读点：endpoint／modelName／apiKey 各从哪取、优先级如何（H112 收口）。
 * - endpoint：`endpointEnv` 指向的环境变量（**优先**）→ 表 `endpoint`；表缺 `endpoint` 在读表时已点名
 *   （`model-route-config-invalid`，本读点不重复判）。
 * - modelName：`modelEnv` 指向的环境变量（**优先**）→ 表 `model` →（本地）端点 `/v1/models` 首项。
 * - apiKey：**只**从 `apiKeyEnv` 指向的环境变量取（绝不入表、不落盘、不回显）。
 * 顺序即口径（与 `createRouteModel` 同序）：解析腿 → **查密钥（缺即抛 `model-key-missing`，点名变量）**
 * → 解析模型名（缺即抛 `model-name-missing`）→ 解析端点。不回退 stub、不回退本地。
 */
export async function resolveUserApiConfig(options: UserApiOptions = {}): Promise<UserApiConfig> {
  const readEnv = options.readEnv ?? ((name: string): string | undefined => env[name]);
  const table = options.table ?? loadRouteTable(options);
  const leg = legOf(table, options.routeId, options.purpose ?? 'chat');
  // 口径 1 同款：缺密钥即抛（在一切解析之前）。
  assertRouteKey(leg, readEnv);
  const get = options.get ?? createModelHttp().get;
  // 〔R23〕本地路同上：端点／模型名在运行时经 `./dsh-config.js` 取（读不到真抛，不回退 8089）。
  const dsh = leg.route.kind === 'local' ? resolveDshModelConfig({ readEnv }) : null;
  const modelName = dsh === null ? await resolveModelName(leg, get, readEnv) : dsh.model;
  const endpoint = dsh === null ? resolveEndpoint(leg.route, readEnv) : { url: dsh.endpoint, source: 'dsh' as const };
  const fromModelEnv = leg.route.modelEnv === null ? null : readEnv(leg.route.modelEnv) ?? null;
  const modelSource = dsh !== null
    ? (dsh.modelSource === 'env' ? 'env' as const : 'dsh' as const)
    : fromModelEnv !== null && fromModelEnv !== '' ? 'env' as const : leg.route.model !== null ? 'table' as const : 'endpoint-models' as const;
  return Object.freeze({
    routeId: leg.routeId,
    purpose: leg.purpose,
    endpoint: endpoint.url,
    endpointSource: endpoint.source,
    endpointEnv: leg.route.endpointEnv,
    modelName,
    modelSource,
    modelEnv: leg.route.modelEnv,
    apiKeyEnv: leg.route.apiKeyEnv,
  });
}

/** 端点：`endpointEnv` 指向的环境变量（用户自填，**优先**）→ 表 `endpoint`；空串视为未设。 */
function resolveEndpoint(route: ModelRoute, readEnv: (name: string) => string | undefined): { readonly url: string; readonly source: 'env' | 'table' } {
  const fromEnv = route.endpointEnv === null ? undefined : readEnv(route.endpointEnv);
  if (fromEnv !== undefined && fromEnv !== '') return { url: fromEnv, source: 'env' };
  return { url: route.endpoint, source: 'table' };
}

/** 模型名：表的显式值 → `modelEnv` 覆盖 → （本地）端点 `/v1/models` 首项 → 点名报错。 */
async function resolveModelName(leg: RouteLeg, get: ModelHttpGet, readEnv: (name: string) => string | undefined): Promise<string> {
  const route = leg.route;
  const fromEnv = route.modelEnv === null ? undefined : readEnv(route.modelEnv);
  const override = fromEnv === undefined || fromEnv === '' ? null : fromEnv;
  if (route.model !== null) return override ?? route.model;
  if (override !== null) return override;
  if (route.kind !== 'local') {
    throw new ModelRouteError(
      MODEL_NAME_MISSING,
      `[model-routes] model-name-missing：路由 ${route.id} 没给模型名，环境变量 ${route.modelEnv ?? '<未登记>'} 也没设；不发明模型名`,
    );
  }
  return firstModelId(route.endpoint, get);
}

/** 从端点 `GET <origin>/v1/models` 取首项 `id`（与 `cli/product-model.ts` 同一读法；取不到即抛）。 */
async function firstModelId(endpoint: string, get: ModelHttpGet): Promise<string> {
  const modelsUrl = endpoint.replace(/\/v1\/chat\/completions$/u, '/v1/models');
  if (modelsUrl === endpoint) {
    throw new ModelRouteError(MODEL_NAME_MISSING, `[model-routes] model-name-missing：端点 ${endpoint} 不是 /v1/chat/completions 形状，推不出 /v1/models（不发明模型名）`);
  }
  const response = await get(modelsUrl);
  if (response.status < 200 || response.status >= 300) {
    throw new ModelRouteError(MODEL_NAME_MISSING, `[model-routes] model-name-missing：${modelsUrl} 返回 HTTP ${String(response.status)}（未设 modelEnv；不发明模型名）`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(response.body);
  } catch {
    throw new ModelRouteError(MODEL_NAME_MISSING, `[model-routes] model-name-missing：${modelsUrl} 返回的不是 JSON（不发明模型名）`);
  }
  const data = (parsed as { data?: unknown }).data;
  const first: unknown = Array.isArray(data) ? data[0] : undefined;
  const id = typeof first === 'object' && first !== null ? (first as { id?: unknown }).id : undefined;
  if (typeof id !== 'string' || id === '') {
    throw new ModelRouteError(MODEL_NAME_MISSING, `[model-routes] model-name-missing：${modelsUrl} 的 data[0].id 不是非空字符串（不发明模型名）`);
  }
  return id;
}

/** 失败码再导出（调用方只需认这一个常量，不必去 core 里找）。 */
export { MODEL_KEY_MISSING, ModelRouteError };
