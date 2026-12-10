/**
 * adapters/ui-api-absence.ts —— **`GET /absence/traces`**（B-24；`DECISIONS #61`／`#63`／`#66`）
 *
 * ## 端点契约（简报逐字）
 * ```
 * GET /absence/traces?from=&to=
 *   ⇒ { kind:'normal'|'hibernate', traces:[{at, kind:'action'|'dialogue', text}] }
 * 只取 ②动作 ＋ ①里 origin='idle' 的对话；日记内容永不出现
 * kind='hibernate' ⇒ span ≥5 天（读 #60 阈值）；空 ⇒ traces:[]
 * ```
 *
 * ## 三条口径（不发明）
 * 1. **只读**：本路由不写盘、不改任何状态（写侧在 `adapters/absence-wire.ts:appendAbsenceAction`）。
 * 2. **两端缺省不发明**：`from`／`to` 不给 ⇒ 该侧不设界、结局 `normal` 并在读数里写明「判不了冬眠」；
 *    `to` 缺省时才用**注入的钟**（`config.now`，产品入口＝`buildAllRoutes` 那只钟），`from` 缺省时才用
 *    既有的 `lastSeenAt`（`cache/hibernate.json`，`core/hibernate.ts:readState`）——两样都**只搬既有事实**。
 * 3. **参数错 ⇒ 400 ＋ `{code, reason}`**（不是 500：调用方给错参数不是服务端故障；与 `ui-api-r37.ts` 同形）。
 *
 * ## 为什么它不是写入口
 * `WRITE_ACTIONS` 一字未动（仍恰 5 条）；本路由是 `GET`，不进写动作清单。
 */

import { absenceKindOf } from '../core/absence/trace.js';
import { LIFECYCLE_PARAMS_FILE, loadLifecycleParams } from '../core/hibernate.js';
import type { ServiceResponse, ServiceRoute } from './local-service.js';
import { ABSENCE_CACHE_ROOT, ABSENCE_MEMORY_FILE, ABSENCE_TURNS_DIR, readAbsenceTraces, readLastSeenAt } from './absence-wire.js';

/** 路由名（唯一来源：页面脚本与探测计划都用这一条）。 */
export const ABSENCE_TRACES_PATH = '/absence/traces';

/** 路由配置（全部可选；缺省＝产品落点）。 */
export interface AbsenceRouteConfig {
  /** 记忆库（动作记录所在；缺省 `app/runtime/memory.json`）。 */
  readonly memoryFile?: string;
  /** 轮档目录（她说的话所在；缺省 `app/runtime/turns`）。 */
  readonly turnsDir?: string;
  /** 缓存片区根（`lastSeenAt` 所在；缺省 `app/runtime/cache`）。 */
  readonly cacheRoot?: string;
  /** 数据件（冬眠阈值所在；缺省 `app/data/lifecycle-params.json`）。 */
  readonly paramsFile?: string;
  /** 现在是几刻（epoch 秒）：`to` 缺省时才用，缺了就**不用**（不取系统钟）。 */
  readonly now?: () => number;
}

/** 成功信封（与既有路由同形：`{code:'ok', result}`）。 */
const ok = (result: unknown): ServiceResponse => ({ httpStatus: 200, body: JSON.stringify({ code: 'ok', result }) });
/** 业务拒绝：400 ＋ 点名（参数错不是服务端故障）。 */
const bad = (code: string, reason: string): ServiceResponse => ({ httpStatus: 400, body: JSON.stringify({ code, reason }) });

/** query 里的一格解析成整数秒（缺／空串 ⇒ `null`；非整数 ⇒ 抛 `AbsenceBadQuery`）。 */
class AbsenceBadQuery extends Error {
  constructor(readonly field: string, readonly raw: string) {
    super(`${field} 必须是整数秒（epoch 秒），收到 ${JSON.stringify(raw)}（不猜一个时刻顶替）`);
    this.name = 'AbsenceBadQuery';
  }
}

function secondsOf(query: Readonly<Record<string, string>>, field: 'from' | 'to'): number | null {
  const raw = query[field];
  if (raw === undefined || raw === '') return null;
  if (!/^-?\d+$/u.test(raw)) throw new AbsenceBadQuery(field, raw);
  return Number(raw);
}

/** **`GET /absence/traces`**（只读）。 */
export function buildAbsenceRoutes(config: AbsenceRouteConfig = {}): readonly ServiceRoute[] {
  const jsonRoute = (path: string, handler: (request: { readonly query: Readonly<Record<string, string>> }) => ServiceResponse): ServiceRoute =>
    ({ method: 'GET', path, raw: true, contentType: 'application/json; charset=utf-8', responseOf: (result) => result as ServiceResponse, handler });
  return [
    jsonRoute(ABSENCE_TRACES_PATH, (request) => {
      let from: number | null, to: number | null;
      try {
        from = secondsOf(request.query, 'from');
        to = secondsOf(request.query, 'to');
      } catch (error) {
        if (error instanceof AbsenceBadQuery) return bad('absence-bad-query', error.message);
        throw error;
      }
      // 两端缺省：只搬既有事实（最后在场／注入的钟），搬不到就空着 —— 不发明时刻。
      const resolvedFrom = from !== null ? from : readLastSeenAt(config.cacheRoot ?? ABSENCE_CACHE_ROOT);
      const resolvedTo = to !== null ? to : (config.now === undefined ? null : config.now());
      if (resolvedFrom !== null && resolvedTo !== null && resolvedTo < resolvedFrom) {
        return bad('absence-bad-span', `to（${String(resolvedTo)}）早于 from（${String(resolvedFrom)}）：不做符号翻转，按调用方错处拒`);
      }
      const run = readAbsenceTraces({
        from: resolvedFrom, to: resolvedTo,
        memoryFile: config.memoryFile ?? ABSENCE_MEMORY_FILE,
        turnsDir: config.turnsDir ?? ABSENCE_TURNS_DIR,
        params: loadLifecycleParams(config.paramsFile ?? LIFECYCLE_PARAMS_FILE),
      });
      // 结局**只按两端都真有的那一刻**判（缺一端 ⇒ 端点读侧给的是 normal，这里不改判）。
      const kind = resolvedFrom === null || resolvedTo === null ? 'normal' : absenceKindOf(resolvedFrom, resolvedTo, run.thresholdDays);
      return ok({ kind, traces: run.traces });
    }),
  ];
}
