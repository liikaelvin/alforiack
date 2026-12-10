/**
 * adapters/cognition-api.ts —— 认知层的**两条产品路由**（她写便签 ＋ 一条读口）
 *
 * | 路由 | 谁用 | 落到 |
 * |---|---|---|
 * | `GET /cognition/read?part=` | **她**（查认知层） | `cognition-read.ts:cognitionViewOf`（整份／只取一块） |
 * | `POST /cognition/note` | **她**（贴／改／删／置顶便签） | `cognition-write.ts:her*` |
 *
 * ## 〔DECISIONS #81〕工作块摘出
 * 原来第三条 `POST /hand/work`（**手**写工作窗口）随工作块一并删除：没有手，也没有工作窗口。
 * 本件**不新增**任何写入口 —— 少了一条。
 *
 * ## 状态码（业务拒绝不是故障，同 `ui-api-r37.ts` 的口径）
 * 本件两条都**自持信封**（`raw:true` ＋ `responseOf`）：
 * - 成功 ⇒ `200` ＋ `{code:'ok', result:{…}}`；
 * - 参数错／缺项／写不进去 ⇒ `400` ＋ `{code, reason}`（**不是 500**）；
 * - 服务端真故障（例如盘上文件坏了）仍照抛 ⇒ `local-service` 的 500。
 *
 * ## 写入口纪律
 * `adapters/ui-api.ts:WRITE_ACTIONS` **一字未动**（仍恰 5 条，`selfcheck/check-code-health.mjs` 按它计数）；
 * 本件的写路由登记在下面的独立常量里（与 `ui-api-r37.ts:R37_WRITE_ACTIONS` 同形）。
 */
import type { ServiceResponse, ServiceRoute } from './local-service.js';
import type { ClockSource } from '../ports/clock.js';
import { COGNITION_PARTS, cognitionPartOf, type CognitionPart } from '../core/retrieval-tools.js';
import { cognitionPartOfView, cognitionViewOf } from './cognition-read.js';
import { herDeleteNote, herEditNote, herPinNote, herWriteNote } from './cognition-write.js';

/** 本件新增的写路由（**不并进 `WRITE_ACTIONS`**：既有门禁按恰 5 条计数）。 */
export const COGNITION_WRITE_ACTIONS: readonly string[] = ['POST /cognition/note'];

/** 路由配置：钟与两个落点（都可由调用方覆盖 ⇒ 自测／门禁不碰真实运行态）。 */
export interface CognitionRouteConfig {
  readonly clock: ClockSource;
  /** 认知层槽位文件（缺省＝`app/runtime/cognition.json`）。 */
  readonly cognitionPath?: string;
  /** 认知层副状态文件（缺省＝`app/runtime/cognition-side.json`）。 */
  readonly sidePath?: string;
}

/** 成功信封（与既有路由同形）。 */
const ok = (result: unknown): ServiceResponse => ({ httpStatus: 200, body: JSON.stringify({ code: 'ok', result }) });
/** 业务拒绝：400 ＋ 点名（**不是 500**）。 */
const bad = (code: string, reason: string): ServiceResponse => ({ httpStatus: 400, body: JSON.stringify({ code, reason }) });

/** 入参不是对象 ⇒ 抛（调用方给错就 400，由 handler 的 catch 翻）。 */
function bagOf(body: unknown, where: string): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new BadRequest('body-invalid', `${where} 的 body 须为对象：${JSON.stringify(body)}`);
  return body as Record<string, unknown>;
}

/** 非空串校验。 */
function textOf(value: unknown, key: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new BadRequest('field-invalid', `${key} 须为非空字符串：${JSON.stringify(value)}`);
  return value;
}

/** 可空串校验（`about` 在规格里是可空串：`''` 合法）。 */
function textOrEmpty(value: unknown, key: string): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  throw new BadRequest('field-invalid', `${key} 须为字符串（可空串）：${JSON.stringify(value)}`);
}

/** 业务拒绝（转成 400 ＋ code；不是故障）。 */
class BadRequest extends Error {
  readonly code: string;
  constructor(code: string, message: string) { super(message); this.code = code; this.name = 'BadRequest'; }
}

/** `part` 校验（不认识 ⇒ 400 并点名合法值；缺 ⇒ `null`＝整份）。 */
function partOf(query: Readonly<Record<string, string>>): CognitionPart | null {
  try {
    return cognitionPartOf(query['part']);
  } catch (error) {
    throw new BadRequest('part-invalid', `${error instanceof Error ? error.message : String(error)}（合法值：${COGNITION_PARTS.join('／')}）`);
  }
}

/**
 * **两条认知层路由**：读口（她）＋写口（她写便签）。
 *
 * `now` 一律取 `config.clock`（产品钟）；**不**在路由里造时刻——测试时钟由 `/dev/clock` 那套既有机制拨。
 */
export function buildCognitionRoutes(config: CognitionRouteConfig): readonly ServiceRoute[] {
  const paths = {
    ...(config.cognitionPath === undefined ? {} : { cognitionPath: config.cognitionPath }),
    ...(config.sidePath === undefined ? {} : { sidePath: config.sidePath }),
  };
  const jsonRoute = (
    method: 'GET' | 'POST',
    path: string,
    handler: (request: { readonly body: unknown; readonly query: Readonly<Record<string, string>> }) => ServiceResponse,
  ): ServiceRoute => ({ method, path, raw: true, contentType: 'application/json; charset=utf-8', responseOf: (result) => result as ServiceResponse, handler });
  const refusal = (error: unknown): ServiceResponse | null => {
    if (error instanceof BadRequest) return bad(error.code, error.message);
    return null;
  };
  return [
    // ── 她：查认知层（整份／`part` 只取一块） ───────────────────────────────
    jsonRoute('GET', '/cognition/read', (request) => {
      try {
        const now = config.clock.now().epochSeconds;
        const part = partOf(request.query);
        const view = part === null ? cognitionViewOf({ now, ...paths }) : cognitionPartOfView({ now, part, ...paths });
        return ok({ part: part ?? 'all', view });
      } catch (error) {
        const refused = refusal(error);
        if (refused !== null) return refused;
        throw error;
      }
    }),
    // ── 她：便签（贴／改／删／置顶；只有她能写） ─────────────────────────────
    jsonRoute('POST', '/cognition/note', (request) => {
      try {
        const body = bagOf(request.body, 'POST /cognition/note');
        const now = config.clock.now().epochSeconds;
        const action = textOf(body['action'], 'action');
        if (action === 'write') {
          const text = textOf(body['text'], 'text');
          const about = textOrEmpty(body['about'], 'about');
          const pinned = body['pinned'] === true;
          const result = herWriteNote({ text, about, pinned }, now, config.sidePath);
          return ok(result);
        }
        if (action === 'edit') {
          const id = textOf(body['id'], 'id');
          const patch = {
            ...(body['text'] === undefined ? {} : { text: textOf(body['text'], 'text') }),
            ...(body['about'] === undefined ? {} : { about: textOrEmpty(body['about'], 'about') }),
            ...(body['pinned'] === undefined ? {} : { pinned: body['pinned'] === true }),
          };
          return ok(herEditNote(id, patch, now, config.sidePath));
        }
        if (action === 'delete') return ok(herDeleteNote(textOf(body['id'], 'id'), config.sidePath));
        if (action === 'pin') return ok(herPinNote(textOf(body['id'], 'id'), body['pinned'] === true, config.sidePath));
        return bad('action-unknown', `便签动作只认 write／edit／delete／pin（读到 ${JSON.stringify(action)}）`);
      } catch (error) {
        const refused = refusal(error);
        if (refused !== null) return refused;
        throw error;
      }
    }),
  ];
}
