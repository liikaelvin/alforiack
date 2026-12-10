/**
 * core/subconscious/detail-m-erosion.ts —— **读侧按模糊度 `m` 出文本**（`fw` 的 F-b 支路；默认关）
 *
 * ## 出处（逐条，不新造）
 * - `team/spec-forgetting.md:8`「细节存全文，按细节自身的性质算一个模糊度，**按比例**把它最不重要的意群
 *   替换成乱码」——`m` 算在**细节**上（`Detail`），作用单位是**意群**（`:53-55`）；
 * - `:13-16` `保留率 = 曲线(龄期) × 情绪调制 × 激活叠加`、`m = 1 − 保留率`：曲线本体**不在本件**，
 *   本件只调 `core/numeric/retention-curve.ts` 的 `requireRetentionParams`／`retentionOf`（不复制式子）；
 * - `:39-49` 激活＝**新增一条细节绑同一点**，**不改旧细节的 `m`** ⇒ 本件是纯函数，没有写口；
 * - 载荷三项（`weight`／`shock`／`consolidationLevel`）来自**入库时写下的** `Detail.forgetting`
 *   （`./model.ts` 的可选键，`./ingest.ts` 的 `IngestRequest.forgetting` 注入），情绪标签取 `Detail.emotionTags`
 *   （H19 路径写）；**缺任何一格即抛**，不代拟。
 *
 * ## 与既有产品路的关系（**默认关，原路逐字不变**）
 * 产品链当前的侵蚀是**可读度台账 `f` 按字换 `▓`**（`./recall.ts:detailViewOf` → `erodeByReadable`）。
 * 本件是**并列的第二条支路**：只有 `RecallRequest.mErosion` 注入时，`detailViewOf` 才把这一条细节交给本件；
 * 不注入 ⇒ 一个字节都不变（`PLAN-run-mw0s540j-2z6c.md` D6）。本件**不读也不改**台账 `f`。
 *
 * ## 丢序：**本件不自造「意群重要度」**
 * 全仓没有意群重要度字段（`./model.ts` 的 `SenseGroup` 只有 `text/start/end/sentenceId/t/f/scopes`；
 * `./erode-by-m.ts:15-19` 已同样申报）⇒ 丢序由**调用方注入**：`order` 是意群键（`sentenceId@start`）
 * 的**全序**，升序＝最不重要在前；不是该细节全部意群的一个排列 ⇒ 抛（不兜底、不补齐）。
 *
 * ## 纪律
 * - **纯函数**：不读时钟／环境／随机；`elapsedSeconds`（龄期）由调用方给；
 * - **不删原文**：产物与原文等长、未丢位置逐字相同（`erodeByOpacity` 已自证，本件再验「逐意群切片拼得回产物」）；
 * - **不静默**：缺载荷／缺情绪标签／缺意群／丢序不合法／参数缺项，一律抛并**点名**。
 */

import { requireRetentionParams, retentionOf, type RetentionParams } from '../numeric/retention-curve.js';
import {
  makeDetailForgettingPayload,
  type DetailForgettingPayload,
} from './detail-forgetting-payload.js';
import { erodeByOpacity, type OpacityGroup } from './erode-by-m.js';
import { erosionRatioOf, replaceableCountOf } from './erode.js';
import { assertDetail, assertSenseGroup, type Detail, type SenseGroup } from './model.js';
import { hasReadableChar, readStateOfText } from './read-state.js';
import { senseKey } from './readability.js';
import type { RecallDetailView, RecallSenseView } from './recall.js';

/** 统一抛法（同仓 subconscious 风格）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function assertKeys(value: Record<string, unknown>, expected: readonly string[], where: string): void {
  const actual = Object.keys(value).sort().join(',');
  const want = [...expected].sort().join(',');
  if (actual !== want) fail(`${where} 键不符（应为 ${want}）：${actual}`);
}

/** 本件入参的严格键集。〔H137〕P0：增 `emotionStrength`——载荷严格键集（H136 起）含这一格，缺注入必抛。
 *  〔H170〕增 `covered`——遗忘下界二分要「该细节是否被 ≥1 个记忆点绑定」，缺注入必抛（不按 false 顶）。 */
const INPUT_KEYS: readonly string[] = ['detail', 'senseGroups', 'params', 'elapsedSeconds', 'order', 'emotionStrength', 'covered'];

/**
 * 一次「按 `m` 出文本」的输入（全部由调用方给；本件不取默认值）：
 * - `detail`：要渲染的细节（**必须**带 `forgetting` 与 `emotionTags`）；
 * - `senseGroups`：该细节的全部意群（`SenseGroup`；本件校验归属／偏移／原文，不用别的口径）；
 * - `params`：曲线六参数（`RETENTION_PARAM_PENDING` 六项；**产品链一个数都没有** ⇒ 只能注入）；
 * - `elapsedSeconds`：该细节的龄期（秒，有限且 ≥ 0；时钟由调用方给）；
 * - `order`：丢序（意群键全序，升序＝最不重要在前）；
 * - `emotionStrength`：该细节**当时情绪强度**（有限数；〔H137〕P0 修复——载荷严格键集
 *   `detail-forgetting-payload.ts` 自 H136 起含 `emotionStrength`，构造载荷必须给这一格。
 *   来源＝调用方注入的 `emotionStrengthOf(detailId)`（`recall.ts` 的 `RecallMErosion`）；
 *   **缺注入或非有限数 ⇒ 抛并点名，不按 0 顶、不默认「无情绪」**。不新增落盘字段，
 *   「强度该存哪」属所有者裁定（PLAN §6 R-1））。
 * - `covered`：〔H170〕**该细节是否被覆盖**（被 ≥1 个记忆点绑定；由调用方按 `Store` 现算，
 *   `recall.ts:RecallMErosion.coveredOf`）。喂遗忘下界二分 `L = covered ? coveredFloor : uncoveredFloor`；
 *   **缺注入／非布尔 ⇒ 抛**，不按 `false` 顶。
 */
export interface DetailMInput {
  readonly detail: Detail;
  readonly senseGroups: readonly SenseGroup[];
  readonly params: RetentionParams;
  readonly elapsedSeconds: number;
  readonly order: readonly string[];
  readonly emotionStrength: number;
  readonly covered: boolean;
}

/** 本次 `m` 支路的读数（供核验方复算；`m`／`τ`／保留率都来自 `retention-curve.ts`）。 */
export interface DetailMReading {
  /** 模糊度 `m = 1 − 保留率`（0–1）。 */
  readonly m: number;
  /** 保留率（0–1，下界＝`floor`）。 */
  readonly retention: number;
  /** 〔H170〕本次用的下界 `L`（`covered ? coveredFloor : uncoveredFloor`；供核验方复算）。 */
  readonly floor: number;
  /** 〔H170〕本次的覆盖事实（是否被 ≥1 个记忆点绑定）。 */
  readonly covered: boolean;
  /** 本次用的 `τ`（秒）。 */
  readonly tauSeconds: number;
  /** 被换成 `▓` 的字数。 */
  readonly replacedChars: number;
  /** 全文可替换字数（分母）。 */
  readonly replaceableCount: number;
  /** 被整组丢掉的组序（升序＝最不重要在前）。 */
  readonly replacedGroupOrders: readonly number[];
  /** 被丢掉的意群键（与 `replacedGroupOrders` 同序）。 */
  readonly expiredSenseKeys: readonly string[];
}

/**
 * 取该细节的遗忘载荷（三项来自入库注入、情绪标签来自 H19 路径；缺即抛、不代拟）。
 *
 * 〔H137〕P0 修复（A6）：载荷严格键集（`detail-forgetting-payload.ts`）自 H136 起含 `emotionStrength`，
 * 而本函数原来只给六格 ⇒ `detailMViewOf` 每次调用必抛「键不符」。现改为**必须由注入面给强度**：
 * `emotionStrength` 是本件入参（来源＝`RecallMErosion.emotionStrengthOf(detailId)`），
 * 缺／非有限数 ⇒ 抛并点名（不按 0 顶、不默认「无情绪」；`Detail`／`Store` 落盘形状零改动）。
 */
function payloadOfDetail(detail: Detail, emotionStrength: number): DetailForgettingPayload {
  if (detail.forgetting === undefined) {
    fail(
      `细节 ${JSON.stringify(detail.id)} 没有遗忘载荷（Detail.forgetting 缺键）⇒ 算不出 τ／L／m：`
        + '载荷由入库注入（IngestRequest.forgetting），缺即抛，不代拟 weight／shock／consolidationLevel',
    );
  }
  if (detail.emotionTags === undefined) {
    fail(
      `细节 ${JSON.stringify(detail.id)} 缺 Detail.emotionTags（写入侧 H19 路径未写标签）⇒ 不代拟「无情绪」：`
        + '本件只把标签记进载荷（不改算式），缺这一格即抛',
    );
  }
  if (typeof emotionStrength !== 'number' || !Number.isFinite(emotionStrength)) {
    fail(
      `细节 ${JSON.stringify(detail.id)} 的 emotionStrength 缺注入或非有限数（${JSON.stringify(emotionStrength)}）：`
        + '载荷严格键集要求这一格（H136 起）；它只由调用方注入（recall.ts 的 mErosion.emotionStrengthOf(detailId)），'
        + '缺即抛、不按 0 顶、不默认「无情绪」',
    );
  }
  return makeDetailForgettingPayload({
    detailId: detail.id,
    text: detail.text,
    weight: detail.forgetting.weight,
    emotionTags: detail.emotionTags,
    emotionStrength,
    shock: detail.forgetting.shock,
    consolidationLevel: detail.forgetting.consolidationLevel,
  });
}

/** 校验并排序该细节的意群（归属／偏移／原文／不重叠；空即抛——意群是侵蚀的单位）。 */
function orderedGroupsOf(detail: Detail, senseGroups: readonly SenseGroup[]): readonly SenseGroup[] {
  if (!Array.isArray(senseGroups) || senseGroups.length === 0) {
    fail(
      `细节 ${JSON.stringify(detail.id)} 没有意群（SenseGroup）⇒ 按 m 侵蚀的单位是意群（spec-forgetting.md:53），`
        + '缺即抛，不退回按字丢',
    );
  }
  const ordered = [...senseGroups].sort((a, b) => a.start - b.start || a.end - b.end);
  let cursor = 0;
  for (const group of ordered) {
    assertSenseGroup(group);
    if (group.sentenceId !== detail.id) {
      fail(`意群不属于这条细节：${JSON.stringify(group.sentenceId)} ≠ ${JSON.stringify(detail.id)}`);
    }
    if (group.start < cursor) fail(`意群重叠或乱序（start=${group.start} < 上一段末尾 ${cursor}）：${JSON.stringify(detail.id)}`);
    if (group.end > detail.text.length) fail(`意群越界（end=${group.end} > 句长 ${detail.text.length}）：${JSON.stringify(detail.id)}`);
    const slice = detail.text.slice(group.start, group.end);
    if (slice !== group.text) fail(`意群原文与句原文不符（原文不得改写）：${JSON.stringify(group.text)} ≠ ${JSON.stringify(slice)}`);
    cursor = group.end;
  }
  return Object.freeze(ordered);
}

/** 把注入的丢序（意群键全序）落成 `erodeByOpacity` 要的 `{order,start,end}` 表；不是全序即抛。 */
function opacityGroupsOf(
  groups: readonly SenseGroup[],
  order: readonly string[],
): readonly OpacityGroup[] {
  if (!Array.isArray(order)) fail(`丢序（order）须为意群键数组：${JSON.stringify(order)}`);
  if (order.length !== groups.length) {
    fail(`丢序条数与意群数不符：${order.length} ≠ ${groups.length}（丢序须是该细节全部意群的全序）`);
  }
  const rank = new Map<string, number>();
  for (let index = 0; index < order.length; index += 1) {
    const key = order[index];
    if (typeof key !== 'string' || key === '') fail(`丢序[${index}] 须为非空意群键：${JSON.stringify(key)}`);
    if (rank.has(key)) fail(`丢序含重复意群键：${JSON.stringify(key)}`);
    rank.set(key, index);
  }
  const result: OpacityGroup[] = [];
  for (const group of groups) {
    const key = senseKey(group.sentenceId, group.start);
    const at = rank.get(key);
    if (at === undefined) fail(`丢序里没有意群 ${JSON.stringify(key)}（须是全部意群的全序，缺即抛）`);
    result.push(Object.freeze({ order: at, start: group.start, end: group.end }));
  }
  return Object.freeze(result);
}

/**
 * 从**侵蚀产物**逐意群切片出读出视图（不另算一遍），并自证「拼回去逐字相等」。
 *
 * `readable` 只取 `1`／`0`：`m` 支路按**整组丢**，一组要么一字不剩、要么整组原样 —— 由文本判（`hasReadableChar`），
 * 不读可读度台账（台账 `f` 与该支路无关，见头注）。
 */
function senseViewsOf(
  groups: readonly SenseGroup[],
  opacityGroups: readonly OpacityGroup[],
  eroded: { readonly text: string; readonly replacedGroupOrders: readonly number[] },
): { readonly views: readonly RecallSenseView[]; readonly rankOf: ReadonlyMap<string, number> } {
  const selected = new Set<number>(eroded.replacedGroupOrders);
  const rankOf = new Map<string, number>();
  for (const group of opacityGroups) rankOf.set(`${group.start}`, group.order);

  const views: RecallSenseView[] = [];
  let cursor = 0;
  let assembled = '';
  for (const group of groups) {
    const slice = eroded.text.slice(group.start, group.end);
    assembled += eroded.text.slice(cursor, group.start);
    assembled += slice;
    cursor = group.end;
    const wasExpired = selected.has(rankOf.get(`${group.start}`) as number);
    const replaceableCount = replaceableCountOf(group.text);
    const readableChar = hasReadableChar(slice);
    if (wasExpired && readableChar) fail(`被丢的意群仍有可读字（整组丢必须无可读字）：${JSON.stringify(slice)}`);
    if (!wasExpired && !readableChar) fail(`未丢的意群一个可读字都没有（原文本身全不可读）：${JSON.stringify(slice)}`);
    const readable = readableChar ? 1 : 0;
    views.push(
      Object.freeze({
        sentenceId: group.sentenceId,
        start: group.start,
        end: group.end,
        readable,
        erosionRatio: erosionRatioOf(readable),
        state: readStateOfText(slice),
        text: slice,
        replacedCount: wasExpired ? replaceableCount : 0,
        replaceableCount,
      }),
    );
  }
  assembled += eroded.text.slice(cursor);
  if (assembled !== eroded.text) fail('逐意群切片拼不回侵蚀产物（读出的意群视图不是从产物派生的）');
  return { views: Object.freeze(views), rankOf };
}

/**
 * **按 `m` 渲染一条细节**（返回与 `recall.ts` 原路同形的 `RecallDetailView`，另带 `path`／`mReading`）。
 *
 * - `m` 由 `retentionOf({params, payload, elapsedSeconds})` 现算（**不存 `m`**：本件没有写口）；
 * - 丢的是**最不重要的意群**，按 `ceil(m × 可替换字数)` 的预算整组丢（`./erode-by-m.ts`）；
 * - 每条意群的读出文本＝**从侵蚀产物切片**（不是另算一遍），拼回去不逐字等于产物即抛；
 * - `readable`：`m` 支路按**整组丢**，故只取 `0`（该组已无可读字）或 `1`——判据是文本（`hasReadableChar`），
 *   不是台账（台账 `f` 本件不读，见头注）。
 */
export function detailMViewOf(input: DetailMInput): RecallDetailView {
  if (!isRecord(input)) fail(`m 支路入参须为对象：${JSON.stringify(input)}`);
  assertKeys(input, INPUT_KEYS, 'm 支路入参');

  const detail = input.detail;
  assertDetail(detail);
  const params = requireRetentionParams(input.params);
  const elapsedSeconds = input.elapsedSeconds;
  if (typeof elapsedSeconds !== 'number' || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
    fail(`m 支路入参.elapsedSeconds 须为有限非负数（秒；由调用方给龄期）：${JSON.stringify(elapsedSeconds)}`);
  }

  const payload = payloadOfDetail(detail, input.emotionStrength);
  const covered = input.covered;
  if (typeof covered !== 'boolean') {
    fail(`m 支路入参.covered 须为布尔（该细节是否被 ≥1 个记忆点绑定）：${JSON.stringify(covered)}；`
      + '缺即抛、不按 false 顶（遗忘下界二分 L = covered ? coveredFloor : uncoveredFloor）');
  }
  const reading = retentionOf({ params, payload, elapsedSeconds, covered });
  const groups = orderedGroupsOf(detail, input.senseGroups);
  const opacityGroups = opacityGroupsOf(groups, input.order);
  const eroded = erodeByOpacity({ text: payload.text, groups: opacityGroups, m: reading.m });

  const { views, rankOf } = senseViewsOf(groups, opacityGroups, eroded);
  const unreadableSenseCount = views.filter((view) => !hasReadableChar(view.text)).length;
  const readableSenseCount = views.length - unreadableSenseCount;
  const expiredSenseKeys = [...eroded.replacedGroupOrders]
    .map((rank) => groups.find((group) => rankOf.get(`${group.start}`) === rank) as SenseGroup)
    .map((group) => senseKey(group.sentenceId, group.start));

  const mReading: DetailMReading = Object.freeze({
    m: reading.m,
    retention: reading.retention,
    floor: reading.floor,
    covered: reading.covered,
    tauSeconds: reading.tauSeconds,
    replacedChars: eroded.replacedChars,
    replaceableCount: eroded.replaceableCount,
    replacedGroupOrders: eroded.replacedGroupOrders,
    expiredSenseKeys: Object.freeze(expiredSenseKeys),
  });

  return Object.freeze({
    detailId: detail.id,
    listed: readableSenseCount > 0,
    measured: true,
    text: eroded.text,
    senseGroups: Object.freeze(views),
    readableSenseCount,
    unreadableSenseCount,
    path: 'm-erosion' as const,
    mReading,
  });
}
