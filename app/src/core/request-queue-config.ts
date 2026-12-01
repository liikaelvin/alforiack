/**
 * core/request-queue-config.ts —— **请求队列上限的数据件读口**（〔B-31〕⑥「给上限（数据件）」）
 *
 * ## 为什么上限进数据件
 * 「队列满了怎么办」是一条**产品决定**（不是代码里的一个魔法数）：上限、上限的出处、满了怎么报，
 * 都写在 `app/data/request-queue.json` 里；本件是唯一读口，代码里没有第二份阈值。
 *
 * ## 判据（缺一律抛，不补默认值）
 * - 文件在、是合法 JSON 对象；
 * - `kind` 逐字等于 `'request-queue'`（读错文件 ⇒ 当场抛，不静默当新版读）；
 * - `capacity` 是**正整数**（0／负数／小数／非数 ⇒ 抛）；
 * - `source` 是非空串（上限的出处原文，读数里原样带出，便于核对「这条上限是谁定的」）。
 *
 * ## 不做什么
 * 不读钟、不写盘、不判「队列怎么排」（那是 `core/request-queue.ts` 的事）；本件只把一个数读出来。
 * 也不给缺省值：文件缺 ⇒ 抛。产品装配要兜底时显式用 `DEFAULT_REQUEST_QUEUE_CAPACITY`，
 * 而不是在这里悄悄替一份没写的配置发言。
 */
import { existsSync, readFileSync } from 'node:fs';

/** 数据件路径（工作区根相对，与 `core/trigger/support/config.ts:TRIGGER_CONFIG_FILE` 同一口径）。 */
export const REQUEST_QUEUE_CONFIG_FILE = 'app/data/request-queue.json';
/** 数据件的 `kind`（对不上 ⇒ 抛）。 */
export const REQUEST_QUEUE_CONFIG_KIND = 'request-queue';

/** 读出来的配置（只有上限与其出处；排序规则不在数据件里）。 */
export interface RequestQueueConfig {
  readonly kind: typeof REQUEST_QUEUE_CONFIG_KIND;
  /** 队列上限（条，正整数）。 */
  readonly capacity: number;
  /** 上限的出处（非空串，读数原样带出）。 */
  readonly source: string;
  /** 数据件自己的说明（可空串；不参与判定）。 */
  readonly note: string;
}

/** 读并校验数据件；缺／坏 ⇒ 抛（带路径与字段名，不补默认值）。 */
export function readRequestQueueConfig(file: string = REQUEST_QUEUE_CONFIG_FILE): RequestQueueConfig {
  if (!existsSync(file)) {
    throw new Error('[request-queue-config] 数据件不在：' + file + '（上限只从这一处读，不拿代码里的兜底顶——要兜底请装配方显式用 DEFAULT_REQUEST_QUEUE_CAPACITY）');
  }
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error('[request-queue-config] 数据件不是合法 JSON：' + file + ' ⇒ ' + (error instanceof Error ? error.message : String(error)));
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('[request-queue-config] 数据件必须是 JSON 对象：' + file + ' ⇒ ' + JSON.stringify(parsed));
  }
  const body = parsed as Readonly<Record<string, unknown>>;
  const kind = body['kind'];
  if (kind !== REQUEST_QUEUE_CONFIG_KIND) {
    throw new Error('[request-queue-config] 数据件的 kind 必须是 ' + JSON.stringify(REQUEST_QUEUE_CONFIG_KIND) + '：' + file + ' ⇒ ' + JSON.stringify(kind));
  }
  const capacity = body['capacity'];
  if (typeof capacity !== 'number' || !Number.isInteger(capacity) || capacity <= 0) {
    throw new Error('[request-queue-config] capacity 必须是正整数：' + file + ' ⇒ ' + JSON.stringify(capacity));
  }
  const source = body['source'];
  if (typeof source !== 'string' || source.trim() === '') {
    throw new Error('[request-queue-config] source 必须是非空串（上限的出处）：' + file + ' ⇒ ' + JSON.stringify(source));
  }
  const note = body['note'];
  if (note !== undefined && typeof note !== 'string') {
    throw new Error('[request-queue-config] note 若给必须是字符串：' + file + ' ⇒ ' + JSON.stringify(note));
  }
  return { kind: REQUEST_QUEUE_CONFIG_KIND, capacity, source, note: note ?? '' };
}
