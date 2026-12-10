/**
 * adapters/ui-api-r37.ts —— **建档案页三条后端路由（＋一条只读查回）**（R37）
 *
 * | 路由 | 组 | 落到 |
 * |---|---|---|
 * | `GET /init/profile`  | 读 | `init-profile.ts:profileOf`（13 根产品轴 → classId → `restingOf`／`affectionBaseOf` → 端点表逐格系数） |
 * | `POST /init/profile` | 写（本单新增） | 同上（表单字段多、放 body 而不是 query；**不落盘**） |
 * | `POST /init/render`  | 写（本单新增） | `init-render.ts:renderOf`（**一次**模型调用 → 条目草案，**不落库**） |
 * | `POST /init/render/confirm` | 写（本单新增） | `init-render.ts:confirmOf`（memory ⇒ 心云记忆库合并写；cognition ⇒ `writeCognitionUnique`） |
 * | `GET /init/render/state` | 读 | `init-render.ts:readStateOf`（记忆库／认知层各查回一次） |
 *
 * ## 状态码（**业务拒绝不是故障**）
 * 本件三条写路由与一条读路由都**自持响应信封**（`raw:true` ＋ `responseOf`）：
 * - 成功 ⇒ `200` ＋ `{ code:'ok', result:{…} }`（与既有路由同一个信封形状）；
 * - 参数错／渲染解析失败 ⇒ **`400`** ＋ `{ code, reason, … }`（`raw` 原文随解析失败一起回）；
 * - 服务端真故障 ⇒ 仍由 `local-service.ts` 的 catch 回 `500`（本件不吞）。
 *
 * ## 写入口纪律（**既有红线一字未动**）
 * `adapters/ui-api.ts:WRITE_ACTIONS` 仍恰 5 条（`check-code-health.mjs`／`check-ascension.mjs` 等门禁按它计数）。
 * 本单新增的三条写路由登记在下面这个**独立常量**里，不让既有「恰 5」断言变成「恰 8」而失义；
 * 两者的关系在 `app/reports/REVIEW-R37-profile-render.md` 里逐条写明。
 */
import { COGNITION_STORE_FILE, RenderBadRequest, RenderParseError, confirmOf, readStateOf, renderOf } from './init-render.js';
import { ProfileBadRequest, profileOf } from './init-profile.js';
import type { ServiceRoute, ServiceResponse } from './local-service.js';
import type { Llm } from '../ports/llm.js';
import type { ClockSource } from '../ports/clock.js';
import type { InitSession } from './ui-api-world-types.js';
import { assertUserWriteOpen } from '../core/init/write-window.js';

/** 〔R50〕`/init/profile` 成功 ⇒ 把**当次算出的那一份**存进会话（确认那一刻再落盘）；没会话 ⇒ 只算不留痕。 */
function rememberProfile(config: R37RouteConfig, profile: ReturnType<typeof profileOf>): ReturnType<typeof profileOf> {
  if (config.session !== undefined && profile.ok) config.session.initProfile = profile;
  return profile;
}

/** 本单新增的写路由（**不并进 `WRITE_ACTIONS`**：既有门禁按恰 5 条计数，见文件头）。 */
export const R37_WRITE_ACTIONS: readonly string[] = ['POST /init/profile', 'POST /init/render', 'POST /init/render/confirm'];

export interface R37RouteConfig {
  /** 模型口（产品入口传 `createProductModel`：端点与模型名在运行时经 DSH 配置取）。 */
  readonly llm: Llm;
  readonly clock: ClockSource;
  /** 记忆库落点（缺省＝产品读口 `app/runtime/memory.json`）。 */
  readonly memoryPath?: string;
  /** 认知层落点（缺省＝`app/runtime/ cognition.json`：`init-render.ts` 的既有落点）。 */
  readonly cognitionPath?: string;
  /**
   * 〔R50〕初始化会话（**可选**；给了才把 `/init/profile` 当次算出的那一份存进 `session.initProfile`）。
   * 为什么存会话而不是落盘：`/init/profile` 现在就能被反复调（改滑条就重算），落盘点是**确认那一刻**
   * （`POST /init/confirm` 写断面 `initParams`，见 `core/init/init-params.ts`）——
   * 与「建档 → 确认」的既有次序一致（草稿在确认时提升为断面）。
   * 不给（既有调用方）⇒ 行为与改前逐字相同：只算、不留痕。
   */
  readonly session?: InitSession;
}

/** 成功信封（与既有路由同形）。 */
const ok = (result: unknown): ServiceResponse => ({ httpStatus: 200, body: JSON.stringify({ code: 'ok', result }) });
/** 业务拒绝：400 ＋ 点名（**不是 500**：调用方给错参数不是服务端故障）。 */
const bad = (code: string, reason: string, extra: Record<string, unknown> = {}): ServiceResponse =>
  ({ httpStatus: 400, body: JSON.stringify({ code, reason, ...extra }) });

/** 造三条后端路由 ＋ 一条只读查回。 */
export function buildR37Routes(config: R37RouteConfig): readonly ServiceRoute[] {
  const paths = {
    ...(config.memoryPath === undefined ? {} : { memoryPath: config.memoryPath }),
    ...(config.cognitionPath === undefined ? {} : { cognitionPath: config.cognitionPath }),
  };
  const jsonRoute = (method: 'GET' | 'POST', path: string, handler: (request: { readonly body: unknown; readonly query: Readonly<Record<string, string>> }) => Promise<ServiceResponse> | ServiceResponse): ServiceRoute =>
    ({ method, path, raw: true, contentType: 'application/json; charset=utf-8', responseOf: (result) => result as ServiceResponse, handler });
  return [
    // `GET` 支：同一份参数走 query（`axes`／`user`／`world` 用 JSON 串）——不带参数就是**参数错**（400），
    // 不在这里另编一份默认档案。
    jsonRoute('GET', '/init/profile', (request) => {
      try {
        return ok(rememberProfile(config, profileOf(bodyOfQuery(request.query))));
      } catch (error) {
        return profileFailure(error);
      }
    }),
    jsonRoute('POST', '/init/profile', (request) => {
      try {
        return ok(rememberProfile(config, profileOf(request.body)));
      } catch (error) {
        return profileFailure(error);
      }
    }),
    jsonRoute('POST', '/init/render', async (request) => {
      try {
        assertUserWriteOpen();
        return ok(await renderOf({ llm: config.llm, clock: config.clock, body: request.body }));
      } catch (error) {
        if (error instanceof RenderParseError) return bad(error.code, error.message, { raw: error.raw });
        if (error instanceof RenderBadRequest) return bad(error.code, error.message, { required: { freeText: '自由描述原文（非空）', deadlineEpochSeconds: '绝对截止时刻（epoch 秒），由调用方给' } });
        throw error;
      }
    }),
    jsonRoute('POST', '/init/render/confirm', (request) => {
      try {
        assertUserWriteOpen();
        return ok(confirmOf({ body: request.body, ...paths }));
      } catch (error) {
        if (error instanceof RenderBadRequest) return bad(error.code, error.message);
        throw error;
      }
    }),
    jsonRoute('GET', '/init/render/state', () => ok(readStateOf(paths))),
  ];
}

/** `/init/profile` 的拒绝信封：`ProfileBadRequest` ⇒ 400 ＋ `required`（点名缺什么）；其它 ⇒ 照抛（500）。 */
function profileFailure(error: unknown): ServiceResponse {
  if (error instanceof ProfileBadRequest) return bad(error.code, error.message, { required: error.required });
  throw error;
}

/**
 * `GET /init/profile` 的 query ⇒ 与 `POST` 同一份 body 形状（**适配层转换**）：
 * 嵌套字段（`axes`／`user`／`world`）收 JSON 串；`identityTags`／`callTags` 收逗号分隔或 JSON 串；
 * `ageAtBirth` 收数字串。**缺的字段一律不补**（缺就是缺，由 `profileOf` 点名拒）。
 */
export function bodyOfQuery(query: Readonly<Record<string, string>>): Record<string, unknown> {
  const json = (key: string): unknown => {
    const raw = query[key];
    if (raw === undefined || raw === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch (error) {
      throw new ProfileBadRequest(`query.${key} 应为 JSON 串（${error instanceof Error ? error.message : String(error)}；例如 axes={"S1":40,…}）`, { [key]: 'JSON 字符串' });
    }
  };
  const list = (key: string): unknown => {
    const raw = query[key];
    if (raw === undefined || raw === '') return undefined;
    const parsed = raw.trim().startsWith('[') ? json(key) : raw.split(',').map((item) => item.trim()).filter((item) => item !== '');
    return parsed;
  };
  const body: Record<string, unknown> = {};
  for (const key of ['name', 'sex', 'race', 'bornAt']) if (query[key] !== undefined) body[key] = query[key];
  if (query['ageAtBirth'] !== undefined) body['ageAtBirth'] = Number(query['ageAtBirth']);
  for (const key of ['axes', 'user', 'world']) {
    const value = json(key);
    if (value !== undefined) body[key] = value;
  }
  for (const key of ['identityTags', 'callTags']) {
    const value = list(key);
    if (value !== undefined) body[key] = value;
  }
  return body;
}

/** 认知层落点（读数用：报告与页面读回都引这一格，不另抄字面量）。 */
export const R37_COGNITION_STORE_FILE = COGNITION_STORE_FILE;
