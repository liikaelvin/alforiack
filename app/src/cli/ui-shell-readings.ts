/**
 * cli/ui-shell-readings.ts —— PC 端壳留档里的 **V1–V8 必答项 ＋ `readings` ＋ `confirmPage`**（自 `cli/ui-shell.ts` 按职责分出；纯函数）
 *
 * 拆分口径（`fix-lines`，400 行红线）：把「把每一步实跑的 HTTP 读数记进留档」这件事搬出来 ——
 * **V1–V8 逐条读数**、逐条 HTTP 读数表、确认页三件。壳只把**已经跑出来的响应对象**传进来。
 * 返回对象与拆分前**逐键相同**（键序也相同）。本文件**不取数、不发请求、不改任何状态**：只做对象组装。
 */

import type { RequiredItem } from './ui-shell-view.js';

/** 一条 HTTP 读数的**最小形状**（壳的 `get`／`post` 的返回）。 */
interface HttpReading {
  readonly status: number;
  readonly body: unknown;
}

/** V1–V8 ＋ `readings` ＋ `confirmPage` 所需的**全部**读数（都是壳实跑出来的响应）。 */
export interface ReadingsInput {
  readonly archiveWrite: HttpReading;
  readonly compiled: HttpReading;
  readonly radar: HttpReading;
  readonly typeStatus: HttpReading;
  readonly conversion: HttpReading;
  readonly compose: HttpReading;
  readonly notice: HttpReading;
  readonly self: HttpReading;
  readonly plugins: HttpReading;
  readonly stateRead: HttpReading;
  readonly confirmed: HttpReading;
  readonly restartAfterConfirm: HttpReading;
  readonly turn: HttpReading;
  /** 会话里记下的编译产物指纹（未编译时为 `null`）。 */
  readonly compileFingerprint: unknown;
}

/** `buildReadings` 还要**确认时刻**（会话里的秒；未确认 `null`）；`buildRequiredItems` 不看它。 */
export type ReadingsWithConfirm = ReadingsInput & { readonly confirmedAtEpochSeconds: number | null };

/** 取一层 `result`（＝改写前壳里的 `body()`；**同一个口径**）。 */
export const resultOf = (reading: HttpReading): Record<string, unknown> =>
  ((reading.body as { result?: unknown } | undefined)?.result ?? {}) as Record<string, unknown>;

/** **V1–V8 逐条读数**（确认页必须给足信息）＋ 在场条数。 */
export function buildRequiredItems(input: ReadingsInput): { readonly requiredItems: readonly RequiredItem[]; readonly requiredPresent: number } {
  const body = resultOf;
  const radarResult = body(input.radar);
  const noticeResult = body(input.notice);
  const requiredItems: readonly RequiredItem[] = [    { id: 'V1', what: '档案区块齐备性结果', reading: body(input.archiveWrite)['archiveCheck'] ?? null },
    { id: 'V2', what: '编译成功/失败（可读原因）', reading: { status: input.compiled.status === 200 ? 'ok' : 'failed', fingerprint: body(input.compiled)['fingerprint'] ?? null } },
    { id: 'V3', what: '类型判定 或「判不了＋缺什么」', reading: body(input.typeStatus) },
    // ⚠️ 「31 项」是**改写前就有的措辞**（参数表项数），本文件不新增、不改写任何数值。
    { id: 'V4', what: '参数表默认值（31 项；或"表未落地"）', reading: radarResult['data'] ?? null },
    { id: 'V5', what: '换算"做了／未做"', reading: body(input.conversion) },
    { id: 'V6', what: '合成初值＋越界/钳制标识', reading: body(input.compose) },
    { id: 'V7', what: '项数一致性与产物指纹', reading: { compileFingerprint: input.compileFingerprint, outputKeys: body(input.compiled)['outputKeys'] ?? null, outputBytes: body(input.compiled)['outputBytes'] ?? null } },
    { id: 'V8', what: '「确认后不可改」的不可逆提示', reading: noticeResult['text'] ?? null },
  ];
  const requiredPresent = requiredItems.filter((item) => item.reading !== null && item.reading !== undefined && JSON.stringify(item.reading) !== '{}' && JSON.stringify(item.reading) !== 'null').length;
  return { requiredItems, requiredPresent };
}

/** `readings`（逐条 HTTP 读数；**原样一行**）＋ `confirmPage`（确认页三件＋不可逆提示；**原样一行**）。 */
export function buildReadings(input: ReadingsWithConfirm): { readonly confirmPage: unknown; readonly readings: unknown } {
  const body = resultOf;
  return {
    confirmPage: { figure: body(input.radar)['figure'] ?? null, data: body(input.radar)['data'] ?? null, description: body(input.radar)['description'] ?? null, irreversibleNotice: body(input.notice), confirmedAtEpochSeconds: input.confirmedAtEpochSeconds },
    readings: { archive: input.archiveWrite, compiled: { status: input.compiled.status, fingerprint: body(input.compiled)['fingerprint'] ?? null, outputBytes: body(input.compiled)['outputBytes'] ?? null }, radar: { status: input.radar.status }, type: input.typeStatus, conversion: input.conversion, compose: input.compose, notice: input.notice, self: { status: input.self.status }, plugins: { status: input.plugins.status, list: body(input.plugins)['list'] ?? null }, state: { status: input.stateRead.status }, confirm: input.confirmed, restartAfterConfirm: input.restartAfterConfirm.body, turn: { status: input.turn.status, body: input.turn.body } },
  };
}
