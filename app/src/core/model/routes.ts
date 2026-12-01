/**
 * core/model/routes.ts —— **模型路由表**（M1 路由配置化；纯校验＋纯解析）
 *
 * ## 是什么
 * `app/data/model-routes.json` 的**唯一读口**（结构校验、缺件点名报错），并把「路由 id × 用途」解析成
 * **一条可用的腿**（`local-8089`／`cloud-deepseek`／`hybrid` 的两条腿）。造 `Llm` 的活不在本件
 * （`adapters/model/routes.ts`）——本件**只读文件、不连网、不取墙钟、不碰环境变量**（除 `assertRouteKey` 读的是注入的读取器）。
 *
 * ## 三条硬口径（本批 · 任务简报 m1）
 * 1. **三条路由**：`local-8089`（缺省，值不变）／`cloud-deepseek`（`https://api.deepseek.com`，
 *    `apiKeyEnv: DSH_LLM_API_KEY`）／`hybrid`（对话云端／后台本地）。
 * 2. **缺密钥调云端 ⇒ 抛 `model-key-missing`，绝不回退本地**：`assertRouteKey` 是**抛错**，不返回布尔、不换路。
 * 3. **数值不自定**：`limits` 的**唯一事实源是 `app/data/model-limits.json`**；本件把路由表里的 `limits`
 *    当**副本**逐字比对，不等即红（`model-route-config-invalid`）。`timeoutMs`／`maxRetries` 全库无依据
 *    ⇒ 表里是 `null`（＝未载），本件**不补默认值**（`team/spec-stage1.md`：超时秒数「由宿主传入，不发明默认值」）。
 *
 * ## 失败码（字符串码，与 `adapters/world-refusal-code.ts` 同族：`Error.code` 带码）
 * - `model-key-missing`：云端腿的 `apiKeyEnv` 未设／为空。
 * - `model-route-config-invalid`：表结构坏、缺件、额度副本与档位表不等、hybrid 平坦字段与对话腿不等。
 * - `model-route-unknown`：路由 id 或用途不认识（不猜、不取第一个）。
 */

import { readFileSync } from 'node:fs';

import { loadModelLimits, MODEL_LIMITS_FILE, MODEL_TIERS } from '../prompt/budget.js';
import type { ModelLimitsTable, ModelTier } from '../prompt/budget.js';

/** 路由表文件（仓根相对写法，与 `MODEL_LIMITS_FILE` 同形）。 */
export const MODEL_ROUTES_FILE = 'app/data/model-routes.json';
/** 缺省路由：**本地**，与改前一致（简报「local-8089（默认不变）」）。 */
export const DEFAULT_ROUTE_ID = 'local-8089';
/** 用途：对话（用户可见那条）／后台（日记、压缩等）。 */
export type ModelPurpose = 'chat' | 'background';
export const MODEL_PURPOSES: readonly ModelPurpose[] = ['chat', 'background'];
/** 路由形态：本地一条腿／云端一条腿／composed 由两条腿拼。 */
export type ModelRouteKind = 'local' | 'cloud' | 'composed';
/** 失败码（**逐字**；不在别处另写一份取值）。 */
export const MODEL_KEY_MISSING = 'model-key-missing';
export const MODEL_ROUTE_CONFIG_INVALID = 'model-route-config-invalid';
export const MODEL_ROUTE_UNKNOWN = 'model-route-unknown';
/** 模型名解析不出来（本地未设 `modelEnv` 且端点 `/v1/models` 给不出首项 id）时的码。 */
export const MODEL_NAME_MISSING = 'model-name-missing';

/** 带失败码的错误（`code` 由服务层照抄进信封，与既有细分码同一用法）。 */
export class ModelRouteError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ModelRouteError';
    this.code = code;
  }
}

/** 三处额度（字段名逐字取 `app/data/model-limits.json` 的档位字段）。 */
export interface RouteLimits {
  readonly inputBudgetChars: number;
  readonly reserveChars: number;
  readonly maxReplyChars: number;
}

/** 一条路由（表里的**原始声明**；composed 的平坦字段＝对话腿的副本）。 */
export interface ModelRoute {
  readonly id: string;
  readonly label: string;
  readonly kind: ModelRouteKind;
  /** 端点；composed 的平坦字段（＝对话腿）。 */
  readonly endpoint: string;
  /** 端点覆盖的环境变量名（用户自填入口：**环境变量优先**于表值）；`null` ⇒ 只用表值。 */
  readonly endpointEnv: string | null;
  /** 模型名；`null` ⇒ 取 `modelEnv`，再取端点 `/v1/models` 首项（本地）或点名报错。 */
  readonly model: string | null;
  readonly modelEnv: string | null;
  /** **只给变量名**；`null` ⇒ 本路不需要密钥。 */
  readonly apiKeyEnv: string | null;
  /** `null` ＝**未载**（不补默认值）。 */
  readonly timeoutMs: number | null;
  /** `null` ＝**未载**；loader 不重试。 */
  readonly maxRetries: number | null;
  readonly limits: RouteLimits;
  readonly limitsTier: ModelTier;
  /** 是否流式（M2 落实；本件只声明与透出）。 */
  readonly stream: boolean;
  readonly purposes: readonly ModelPurpose[];
  /** composed：用途 → 被组合路由 id；其余为 `null`。 */
  readonly compose: Readonly<Record<ModelPurpose, string> | null>;
  /** composed：用途 → 档位（额度按用途取自档位表）；其余为 `null`。 */
  readonly limitsByPurposeTier: Readonly<Partial<Record<ModelPurpose, ModelTier>> | null>;
  readonly notes: readonly string[];
}

/** 整张路由表（含档位表快照，校验副本用）。 */
export interface ModelRouteTable {
  readonly file: string;
  readonly limitsFile: string;
  readonly defaultRoute: string;
  readonly routes: Readonly<Record<string, ModelRoute>>;
  readonly gaps: readonly string[];
  readonly tiers: ModelLimitsTable;
}

/** 解析出的一条腿：`routeId` 是**表里真正拿来实现**的那条（composed 已落到被组合路由）。 */
export interface RouteLeg {
  readonly purpose: ModelPurpose;
  /** 调用方点的那个 id（可能是 composed）。 */
  readonly askedRouteId: string;
  /** 真正实现这条腿的路由 id。 */
  readonly routeId: string;
  readonly route: ModelRoute;
}

const bagOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/** 造一个「配置坏」错误（**调用点一律 `throw invalid(...)`**：显式 throw，不靠 never 返回的类型推论）。 */
const invalid = (detail: string): ModelRouteError => new ModelRouteError(MODEL_ROUTE_CONFIG_INVALID, `[model-routes] ${detail}`);

const textOf = (bag: Record<string, unknown>, key: string, where: string): string => {
  const value = bag[key];
  if (typeof value !== 'string' || value.trim() === '') throw invalid(`${where} 的 ${key} 必须是非空字符串，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  return value as string;
};

const optionalText = (bag: Record<string, unknown>, key: string, where: string): string | null => {
  const value = bag[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw invalid(`${where} 的 ${key} 必须是字符串或 null，实得 ${JSON.stringify(value)}`);
  return value === '' ? null : (value as string);
};

const positiveIntOrNull = (bag: Record<string, unknown>, key: string, where: string): number | null => {
  if (!Object.prototype.hasOwnProperty.call(bag, key)) throw invalid(`${where} 缺键 ${key}（未载也要显式写 null）`);
  const value = bag[key];
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw invalid(`${where} 的 ${key} 必须是正整数或 null（未载），实得 ${JSON.stringify(value)}`);
  }
  return value as number;
};

const boolOf = (bag: Record<string, unknown>, key: string, where: string): boolean => {
  const value = bag[key];
  if (typeof value !== 'boolean') throw invalid(`${where} 的 ${key} 必须是布尔，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  return value as boolean;
};

const limitsOf = (bag: Record<string, unknown>, where: string): RouteLimits => {
  const limits = bagOf(bag['limits']);
  if (limits === null) throw invalid(`${where} 缺 limits 对象（三处额度必齐）`);
  const pick = (key: keyof RouteLimits): number => {
    const value = (limits as Record<string, unknown>)[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
      throw invalid(`${where} 的 limits.${key} 必须是正整数，实得 ${JSON.stringify(value) ?? 'undefined'}`);
    }
    return value as number;
  };
  return Object.freeze({ inputBudgetChars: pick('inputBudgetChars'), reserveChars: pick('reserveChars'), maxReplyChars: pick('maxReplyChars') });
};

const tierOf = (bag: Record<string, unknown>, key: string, where: string): ModelTier => {
  const value = bag[key];
  if (value !== 'local' && value !== 'cloud') throw invalid(`${where} 的 ${key} 必须是 ${MODEL_TIERS.join('／')}，实得 ${JSON.stringify(value)}`);
  return value as ModelTier;
};

const purposesOf = (bag: Record<string, unknown>, where: string): readonly ModelPurpose[] => {
  const value = bag['purposes'];
  if (!Array.isArray(value) || value.length === 0) throw invalid(`${where} 的 purposes 必须是非空数组`);
  const out: ModelPurpose[] = [];
  for (const item of value as readonly unknown[]) {
    if (item !== 'chat' && item !== 'background') throw invalid(`${where} 的 purposes 里有不认识的用途 ${JSON.stringify(item)}`);
    out.push(item as ModelPurpose);
  }
  return Object.freeze(out);
};

const stringsOf = (bag: Record<string, unknown>, key: string, where: string): readonly string[] => {
  const value = bag[key];
  if (value === undefined) return Object.freeze([]);
  if (!Array.isArray(value) || (value as readonly unknown[]).some((item) => typeof item !== 'string')) {
    throw invalid(`${where} 的 ${key} 必须是字符串数组`);
  }
  return Object.freeze([...(value as readonly string[])]);
};

/** 副本比对：`limits` 与档位表同档逐个相等（**数字只有 `model-limits.json` 一处权威**）。 */
const assertLimitsCopy = (route: ModelRoute, tiers: ModelLimitsTable): void => {
  const tier = tiers.tiers[route.limitsTier];
  const where = `${route.id} 的 limits（limitsTier=${route.limitsTier}）`;
  for (const key of ['inputBudgetChars', 'reserveChars', 'maxReplyChars'] as const) {
    if (route.limits[key] !== tier[key]) {
      throw invalid(`${where} 的 ${key}=${String(route.limits[key])} 与档位表 ${tiers.file} 的 tiers.${route.limitsTier}.${key}=${String(tier[key])} 不等（额度唯一事实源是档位表）`);
    }
  }
  // `limitsByPurposeTier` 的取值在解析时已限死 local／cloud（档位表只有这两档），此处不再二次解释。
};

/** composed 的平坦字段必须逐字等于对话腿（不存第二套语义）。 */
const assertComposedMirrors = (route: ModelRoute, routes: Readonly<Record<string, ModelRoute>>): void => {
  const compose = route.compose;
  if (compose === null) return;
  const chatLegId = compose.chat;
  const chat = routes[chatLegId];
  if (chat === undefined) throw invalid(`${route.id} 的 compose.chat 指向不存在的路由 ${chatLegId}`);
  const pairs: readonly (readonly [string, unknown, unknown])[] = [
    ['endpoint', route.endpoint, chat.endpoint],
    ['endpointEnv', route.endpointEnv, chat.endpointEnv],
    ['model', route.model, chat.model],
    ['modelEnv', route.modelEnv, chat.modelEnv],
    ['apiKeyEnv', route.apiKeyEnv, chat.apiKeyEnv],
    ['timeoutMs', route.timeoutMs, chat.timeoutMs],
    ['maxRetries', route.maxRetries, chat.maxRetries],
    ['stream', route.stream, chat.stream],
    ['limitsTier', route.limitsTier, chat.limitsTier],
    ['limits', JSON.stringify(route.limits), JSON.stringify(chat.limits)],
  ];
  for (const [field, mine, leg] of pairs) {
    if (mine !== leg) throw invalid(`${route.id} 的平坦字段 ${field}=${String(mine)} 与其对话腿 ${chatLegId} 的 ${field}=${String(leg)} 不等（composed 只许一层语义）`);
  }
  const backgroundLeg = compose.background;
  if (routes[backgroundLeg] === undefined) throw invalid(`${route.id} 的 compose.background 指向不存在的路由 ${backgroundLeg}`);
};

/** 解析一条路由（纯）。 */
function parseRoute(id: string, raw: unknown, tiers: ModelLimitsTable): ModelRoute {
  const bag = bagOf(raw);
  if (bag === null) throw invalid(`routes.${id} 必须是对象`);
  const where = `routes.${id}`;
  const kind = bag['kind'];
  if (kind !== 'local' && kind !== 'cloud' && kind !== 'composed') throw invalid(`${where} 的 kind 必须是 local／cloud／composed，实得 ${JSON.stringify(kind)}`);
  const composeBag = bag['compose'] === undefined || bag['compose'] === null ? null : bagOf(bag['compose']);
  if (kind === 'composed' && composeBag === null) throw invalid(`${where} 是 composed 但没有 compose 对象`);
  if (kind !== 'composed' && composeBag !== null) throw invalid(`${where} 不是 composed 却给了 compose 对象`);
  let compose: Readonly<Record<ModelPurpose, string>> | null = null;
  if (composeBag !== null) {
    const chat = textOf(composeBag, 'chat', `${where}.compose`);
    const background = textOf(composeBag, 'background', `${where}.compose`);
    compose = Object.freeze({ chat, background });
  }
  const byPurposeBag = bag['limitsByPurposeTier'] === undefined || bag['limitsByPurposeTier'] === null ? null : bagOf(bag['limitsByPurposeTier']);
  let limitsByPurposeTier: Readonly<Partial<Record<ModelPurpose, ModelTier>> | null> = null;
  if (byPurposeBag !== null) {
    const out: Partial<Record<ModelPurpose, ModelTier>> = {};
    for (const purpose of MODEL_PURPOSES) {
      const value = byPurposeBag[purpose];
      if (value === undefined) continue;
      if (value !== 'local' && value !== 'cloud') throw invalid(`${where}.limitsByPurposeTier.${purpose} 必须是 local／cloud，实得 ${JSON.stringify(value)}`);
      out[purpose] = value as ModelTier;
    }
    limitsByPurposeTier = Object.freeze(out);
  }
  const route: ModelRoute = Object.freeze({
    id,
    label: textOf(bag, 'label', where),
    kind: kind as ModelRouteKind,
    endpoint: textOf(bag, 'endpoint', where),
    endpointEnv: optionalText(bag, 'endpointEnv', where),
    model: optionalText(bag, 'model', where),
    modelEnv: optionalText(bag, 'modelEnv', where),
    apiKeyEnv: optionalText(bag, 'apiKeyEnv', where),
    timeoutMs: positiveIntOrNull(bag, 'timeoutMs', where),
    maxRetries: positiveIntOrNull(bag, 'maxRetries', where),
    limits: limitsOf(bag, where),
    limitsTier: tierOf(bag, 'limitsTier', where),
    stream: boolOf(bag, 'stream', where),
    purposes: purposesOf(bag, where),
    compose,
    limitsByPurposeTier,
    notes: stringsOf(bag, 'notes', where),
  });
  assertLimitsCopy(route, tiers);
  if (route.kind === 'cloud' && route.apiKeyEnv === null) throw invalid(`${where} 是云端路却没有 apiKeyEnv（缺密钥必须能点名）`);
  return route;
}

/**
 * **纯解析**：已解析的 JSON → 路由表（结构＋额度副本＋composed 平坦字段全校验）。
 * 负控制可直接喂坏表，不碰盘。
 */
export function parseModelRoutes(raw: unknown, tiers: ModelLimitsTable, file: string = MODEL_ROUTES_FILE): ModelRouteTable {
  const root = bagOf(raw);
  if (root === null) throw invalid(`${file} 不是 JSON 对象`);
  const routesBag = bagOf(root['routes']);
  if (routesBag === null) throw invalid(`${file} 缺 routes 对象`);
  const routes: Record<string, ModelRoute> = {};
  for (const [id, value] of Object.entries(routesBag)) {
    if (id.trim() === '') throw invalid(`${file} 的 routes 里有空 id`);
    routes[id] = parseRoute(id, value, tiers);
  }
  const ids = Object.keys(routes);
  if (ids.length === 0) throw invalid(`${file} 的 routes 为空`);
  for (const route of ids.map((id) => routes[id])) assertComposedMirrors(route, routes);
  const defaultRoute = textOf(root, 'defaultRoute', file);
  if (routes[defaultRoute] === undefined) throw invalid(`${file} 的 defaultRoute=${defaultRoute} 不在 routes 里`);
  for (const [id, route] of Object.entries(routes)) {
    if (route.purposes.length === 0) throw invalid(`${file} 的 routes.${id} 没有用途`);
  }
  return Object.freeze({
    file,
    limitsFile: tiers.file,
    defaultRoute,
    routes: Object.freeze(routes),
    gaps: stringsOf(root, 'gaps', file),
    tiers,
  });
}

/** 读盘解析（缺文件即点名抛，不补默认表）。 */
export function loadModelRoutes(file: string = MODEL_ROUTES_FILE, limitsFile: string = MODEL_LIMITS_FILE): ModelRouteTable {
  const tiers = loadModelLimits(limitsFile);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw invalid(`读不到或读不成 JSON：${file}（${error instanceof Error ? error.message : String(error)}）`);
  }
  return parseModelRoutes(raw, tiers, file);
}

/** 取一条路由；id 缺省＝`defaultRoute`（**不取 routes 的第一个**）。 */
export function routeOf(table: ModelRouteTable, routeId?: string): ModelRoute {
  const id = routeId ?? table.defaultRoute;
  const route = table.routes[id];
  if (route === undefined) {
    throw new ModelRouteError(MODEL_ROUTE_UNKNOWN, `[model-routes] 不认识的路由 ${id}（已知：${Object.keys(table.routes).join('／')}；缺省＝${table.defaultRoute}）`);
  }
  return route;
}

/**
 * 把「路由 id × 用途」解析成一条腿：composed 按 `compose[purpose]` 落��被组合路由；
 * 非 composed 自己实现自己的全部 `purposes`；用途不在该路 `purposes` 里 ⇒ 抛（不猜另一条路）。
 */
export function legOf(table: ModelRouteTable, routeId: string | undefined, purpose: ModelPurpose): RouteLeg {
  const askedRouteId = routeId ?? table.defaultRoute;
  const asked = routeOf(table, askedRouteId);
  if (!asked.purposes.includes(purpose)) {
    throw new ModelRouteError(MODEL_ROUTE_UNKNOWN, `[model-routes] 路由 ${askedRouteId} 不承接用途 ${purpose}（它承接：${asked.purposes.join('／')}）`);
  }
  const composed = asked.compose;
  if (composed !== null) {
    const legId = composed[purpose];
    const leg = routeOf(table, legId);
    return Object.freeze({ purpose, askedRouteId, routeId: leg.id, route: leg });
  }
  return Object.freeze({ purpose, askedRouteId, routeId: asked.id, route: asked });
}

/** 一条腿的额度：composed 按 `limitsByPurposeTier[purpose]`（缺则按被组合路由自己的档），其余按自身档。 */
export function limitsOfLeg(table: ModelRouteTable, leg: RouteLeg): RouteLimits {
  const declared = leg.askedRouteId === leg.routeId ? null : table.routes[leg.askedRouteId]?.limitsByPurposeTier ?? null;
  const tier = declared?.[leg.purpose] ?? leg.route.limitsTier;
  const row = table.tiers.tiers[tier];
  return Object.freeze({ inputBudgetChars: row.inputBudgetChars, reserveChars: row.reserveChars, maxReplyChars: row.maxReplyChars });
}

/** 读密钥的入参（**只读变量名**；默认 `process.env`，测试可注入）。 */
export type EnvReader = (name: string) => string | undefined;

/** 该腿需要的密钥变量名；`null` ⇒ 不需要（本地）。 */
export function keyEnvOf(leg: RouteLeg): string | null {
  return leg.route.apiKeyEnv;
}

/**
 * **缺密钥即抛 `model-key-missing`（绝不回退本地）**。
 * - 不需要密钥的腿 ⇒ 直接返回（本地）。
 * - 云端腿缺 `apiKeyEnv` 名 ⇒ 配置坏（`model-route-config-invalid`）。
 * - 环境变量未设／为空 ⇒ `model-key-missing`；消息里**只有变量名**，不含密钥内容。
 */
export function assertRouteKey(leg: RouteLeg, readEnv: EnvReader): string | null {
  const name = keyEnvOf(leg);
  if (name === null) return null;
  const value = readEnv(name);
  if (value === undefined || value === '') {
    throw new ModelRouteError(
      MODEL_KEY_MISSING,
      `[model-routes] model-key-missing：路由 ${leg.routeId}（用途 ${leg.purpose}）需要环境变量 ${name}，未设置或为空；云端路不回退本地（要本地请显式选 ${DEFAULT_ROUTE_ID}）`,
    );
  }
  return value;
}

/** 可打印的路由摘要（冒烟脚本／报告用；**不含密钥**）。 */
export interface ModelRouteSummary {
  readonly id: string;
  readonly kind: ModelRouteKind;
  readonly endpoint: string;
  readonly model: string | null;
  readonly apiKeyEnv: string | null;
  readonly timeoutMs: number | null;
  readonly maxRetries: number | null;
  readonly limits: RouteLimits;
  readonly limitsTier: ModelTier;
  readonly stream: boolean;
  readonly purposes: readonly ModelPurpose[];
  readonly compose: Readonly<Record<ModelPurpose, string>> | null;
}

/** 列出全部路由（排序稳定：按表内书写顺序）。 */
export function listModelRoutes(table: ModelRouteTable): readonly ModelRouteSummary[] {
  return Object.freeze(
    Object.keys(table.routes).map((id) => {
      const route = table.routes[id];
      return Object.freeze({
        id: route.id,
        kind: route.kind,
        endpoint: route.endpoint,
        model: route.model,
        apiKeyEnv: route.apiKeyEnv,
        timeoutMs: route.timeoutMs,
        maxRetries: route.maxRetries,
        limits: route.limits,
        limitsTier: route.limitsTier,
        stream: route.stream,
        purposes: route.purposes,
        compose: route.compose,
      });
    }),
  );
}
