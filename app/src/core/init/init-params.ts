/**
 * core/init/init-params.ts —— **初始化算出的那套人格参数：落盘格 ＋ 读回口**（R50 ①）
 *
 * ## 病根（R49 结论，逐条给行号）
 * `/init/profile` 算出的那套参数**只在请求体里**：`adapters/init-profile.ts:283 profileOf` → `:214 personaPositionsOf`
 * → `:294-312 resting／affection`；随后 `core/init/runtime-params.ts:399 runtimeParamsOf` 组装成
 * `dynamicsParams`，但**从不写盘**（`app/runtime/snapshot.json` 实测无 P1–P5 轴位／参数值）。
 * 于是下一轮 `/turn` 里 s6 的动力学（β／λ）**没有入参** ⇒ 回落分支一次都不进。
 *
 * ## 本件新增的那一格（**在既有 schema 版本内**：`snapshot/1`，不升版）
 * 断面顶层新增 `initParams` 块（`INIT_PARAMS_KEY`），与既有的「人格／参数」区并排
 * （顶层 `classId` ＋ `preset`，写者 `adapters/draft-store.ts`）：
 * ```
 * initParams: {
 *   version, at, classId,
 *   axes         : 13 根产品滑条的**原样**值（S1–S8、P1–P5，−100…+100）
 *   personaAxes  : P1–P5 的轴位 t（＝(滑条+100)/200，与 restingOf 同一把尺）
 *   resting      : 十维静息（`/init/profile` 那一次的产出，含人格端点表逐格系数）
 *   affectionBase: 六维感情基线（同一次产出）
 *   axisValues?  : 〔R109〕13 轴的**当前值**（＝初始值＋Σ 有效核心记忆在该轴的增量）；初始化那一刻＝`axes` 的拷贝
 *   source       : 这一份是「哪一次调用算的」
 * }
 * ```
 * **不发明数值**：这里写的每一个数都是 `profileOf` **当次**的返回值，本件只搬不算
 * （唯一容许的转换＝把对象里已有的数逐位抄进这个形状；抄不出／不是有限数 ⇒ **抛并点名**，不拿 0 顶）。
 *
 * ## 双向兼容（旧→新／新→旧，各一句）
 * - **旧 → 新**：旧断面没有 `initParams` ⇒ {@link readInitParams} 回 `{params:null, reason}`，
 *   **不抛、不补默认值**（`/turn` 据此照旧走「没有动力学参数」那条路，与改前逐字相同）。
 * - **新 → 旧**：`initParams` 是**新增的顶层键**；老读取口只认 `classId`／`preset`（`adapters/init-preset.ts`、
 *   `adapters/init-state.ts` 的 `identityIn`），多一个键不影响它们；写口是 `core/snapshot.ts:mergeSnapshot`
 *   （**合并写**，只覆盖 patch 里出现的键）⇒ 老进程写回断面时**不会抹掉**这一块。
 *   本件在自己的读取里也**只认自己认识的键**（多出来的键原样忽略、不据此报错）。
 *
 * ## 读写口（都只有一处）
 * - 写：{@link writeInitParams}（`mergeSnapshot` ＋ 写后**逐位回读**核对，不一致即抛）；
 * - 读：{@link readInitParams}（形状硬校验：有块但坏 ⇒ **抛**，不让坏块静默变成「没有参数」）
 *   ＋ {@link initParamsOfSnapshot}（从断面文件读）。
 */
import { mergeSnapshot, readSnapshotRaw } from '../snapshot.js';

/** 断面顶层的新增格（与 `classId`／`preset` 并排）。 */
export const INIT_PARAMS_KEY = 'initParams';
/** 本块自己的版本号（断面 schema 仍是 `snapshot/1`：这是**新增的可选块**，不是升版）。 */
export const INIT_PARAMS_VERSION = 'init-params/v1';
/** 落盘那一刻的来路（读数里回显，免得日后分不清「哪一次算的」）。 */
export const INIT_PARAMS_SOURCE = 'POST /init/profile → profileOf（adapters/init-profile.ts）';

/** 落盘的那一份参数（逐字段都是 `profileOf` 当次的返回值；本件只搬不算）。 */
export interface InitParams {
  readonly version: string;
  /** 落盘时刻（＝确认那一刻的时刻读数，由调用方给；本件不取时钟）。 */
  readonly at: number;
  readonly classId: string;
  /** 13 根产品滑条的原样值（S1–S8、P1–P5；−100…+100 的有限数）。**初始值，永不改。** */
  readonly axes: Readonly<Record<string, number>>;
  /**
   * 〔R109〕13 轴的**当前值**（`team/DECISIONS-xinyun.md` #52：`轴值 = 初始值 ＋ Σ 有效核心记忆在该轴的增量`）。
   * - 初始化那一刻＝`axes` 的逐位拷贝（此时还没有任何核心记忆 ⇒ 增量为 0）；
   * - 之后只在「升核／换核」时由 `core/memory/creed-growth.ts:rebaseAxes` 改写（`adapters/axis-writeback.ts` 落盘）；
   * - **旧断面没有这一格**（R109 之前的断面）⇒ 读回来是 `undefined`，轴值由 `recomputeAxes` 现算，
   *   **不拿 0 顶、也不拿 `axes` 冒充当前值**。
   */
  readonly axisValues?: Readonly<Record<string, number>>;
  /** P1–P5 的轴位 t∈[0,1]（`profileOf` 的 `profile.personaAxes`，逐位抄）。 */
  readonly personaAxes: Readonly<Record<string, number>>;
  /** 十维静息（`profileOf` 的 `resting.values`，逐位抄）。 */
  readonly resting: Readonly<Record<string, number>>;
  /** 六维感情基线（`profileOf` 的 `affection.values`，逐位抄）。 */
  readonly affectionBase: Readonly<Record<string, number>>;
  /** 这一份是「哪一次调用算的」。 */
  readonly source: string;
}

/** 读结果：没有这一块（旧断面）⇒ `params:null` ＋ 原因；有且合法 ⇒ `params`。 */
export interface InitParamsRead {
  readonly params: InitParams | null;
  readonly reason: string | null;
}

/** 判一块非空、逐值有限数（缺／非数 ⇒ **抛并点名**；不拿 0 顶、不丢键）。 */
function numberRecordOf(raw: unknown, where: string, minKeys: number): Readonly<Record<string, number>> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`[init-params] ${where} 应为对象（键→有限数）`);
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`[init-params] ${where}.${key} 不是有限数：${String(value)}（不拿 0 顶、不猜）`);
    out[key] = value;
  }
  if (Object.keys(out).length < minKeys) throw new Error(`[init-params] ${where} 只有 ${String(Object.keys(out).length)} 项（至少要 ${String(minKeys)} 项；缺项不补）`);
  return out;
}

/**
 * `POST /init/profile` 的返回体 ⇒ 落盘形状（**逐位搬，不算**）。
 *
 * 入参用**结构类型**（不 import adapters：`core/**` 不许反向依赖 `adapters/**`，见 `app/scripts/check-layers.mjs`）。
 * 缺块／形状不符 ⇒ **抛并点名**（`ok:false` 的响应不接受：那说明这次没算出参数）。
 */
export function initParamsOfProfile(profile: {
  readonly ok: boolean;
  readonly classId: string;
  readonly profile: Readonly<Record<string, unknown>>;
  readonly resting: { readonly values: Readonly<Record<string, number>> };
  readonly affection: { readonly values: Readonly<Record<string, number>> };
}, at: number): InitParams {
  if (profile.ok !== true) throw new Error('[init-params] 不给落盘：`/init/profile` 那一次 ok!==true（没算出参数，不能拿半份顶）');
  if (typeof profile.classId !== 'string' || profile.classId === '') throw new Error('[init-params] 不给落盘：profile.classId 为空');
  if (typeof at !== 'number' || !Number.isFinite(at) || at <= 0) throw new Error(`[init-params] 不给落盘：at（落盘时刻）须为正有限数，收到 ${String(at)}`);
  const axes = numberRecordOf(profile.profile['axes'], 'profile.axes', 1);
  const personaAxesRaw = profile.profile['personaAxes'];
  const personaAxes = numberRecordOf(personaAxesRaw, 'profile.personaAxes', 1);
  const resting = numberRecordOf(profile.resting.values, 'profile.resting.values', 1);
  const affectionBase = numberRecordOf(profile.affection.values, 'profile.affection.values', 1);
  return {
    version: INIT_PARAMS_VERSION, at, classId: profile.classId, axes,
    // 〔R109〕初始化那一刻：当前值＝初始值（还没有核心记忆 ⇒ 增量为 0）。**只是拷贝，不改 `axes`。**
    axisValues: Object.freeze({ ...axes }),
    personaAxes, resting, affectionBase, source: INIT_PARAMS_SOURCE,
  };
}

/** 一块读回来的 `initParams`：**只认自己认识的键**，多出来的忽略（新→旧兼容），缺的按形状硬校验。 */
export function readInitParams(raw: Record<string, unknown> | null): InitParamsRead {
  if (raw === null) return { params: null, reason: '断面文件不存在 ⇒ 没有初始化参数块（不造）' };
  const block = raw[INIT_PARAMS_KEY];
  if (block === undefined) {
    return { params: null, reason: `断面没有顶层 \`${INIT_PARAMS_KEY}\` 块（旧版断面／本次确认前没走 POST /init/profile）⇒ 读不到初始化参数；不拿 classId 现算一份顶替` };
  }
  if (typeof block !== 'object' || block === null || Array.isArray(block)) throw new Error(`[init-params] 断面里的 \`${INIT_PARAMS_KEY}\` 不是对象（坏块不静默当「没有」）`);
  const o = block as Record<string, unknown>;
  const version = typeof o['version'] === 'string' ? o['version'] : null;
  if (version === null) throw new Error(`[init-params] \`${INIT_PARAMS_KEY}.version\` 缺失／不是字符串（坏块不静默当「没有」）`);
  const at = o['at'];
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`[init-params] \`${INIT_PARAMS_KEY}.at\` 不是有限数：${String(at)}`);
  const classId = o['classId'];
  if (typeof classId !== 'string' || classId === '') throw new Error(`[init-params] \`${INIT_PARAMS_KEY}.classId\` 缺失／为空`);
  const source = typeof o['source'] === 'string' ? o['source'] : INIT_PARAMS_SOURCE;
  // 〔R109〕13 轴当前值：**可缺**（R109 之前的断面）。有 ⇒ 形状硬校验，且键集必须与 `axes` 逐键相同
  //   （当前值少一根／多一根都是坏块，不静默忽略）；没有 ⇒ `undefined`（读侧现算，不拿 0 顶）。
  const axes = numberRecordOf(o['axes'], `${INIT_PARAMS_KEY}.axes`, 1);
  const axisValues = o['axisValues'] === undefined
    ? undefined
    : axisValuesOf(o['axisValues'], axes, `${INIT_PARAMS_KEY}.axisValues`);
  return {
    params: {
      version,
      at,
      classId,
      axes,
      ...(axisValues === undefined ? {} : { axisValues }),
      personaAxes: numberRecordOf(o['personaAxes'], `${INIT_PARAMS_KEY}.personaAxes`, 1),
      resting: numberRecordOf(o['resting'], `${INIT_PARAMS_KEY}.resting`, 1),
      affectionBase: numberRecordOf(o['affectionBase'], `${INIT_PARAMS_KEY}.affectionBase`, 1),
      source,
    },
    reason: null,
  };
}

/** 〔R109〕读 13 轴当前值：形状硬校验 ＋ 键集必须与初始值 `axes` 逐键相同（坏块不静默当「没有」）。 */
function axisValuesOf(raw: unknown, axes: Readonly<Record<string, number>>, where: string): Readonly<Record<string, number>> {
  const values = numberRecordOf(raw, where, 1);
  const want = Object.keys(axes).sort().join(',');
  const got = Object.keys(values).sort().join(',');
  if (want !== got) throw new Error(`[init-params] ${where} 的键集与 axes 不一致（当前值不许少一根／多一根）：${got} ≠ ${want}`);
  return values;
}

/** 写后读数（落到哪个文件／写了几个键／回读是否逐位相等）。 */
export interface InitParamsWrite {
  readonly path: string;
  readonly key: string;
  readonly chars: number;
  readonly verified: true;
  readonly dims: { readonly personaAxes: number; readonly resting: number; readonly affectionBase: number; readonly axes: number };
}

/** 逐值比对两份记录（键集与每个数都要一致；不允许多／少／换值）。 */
function sameNumbers(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>, where: string): void {
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  if (ka.join(',') !== kb.join(',')) throw new Error(`[init-params] 回读键集不一致（${where}）：写入 ${ka.join('/')} ≠ 回读 ${kb.join('/')}`);
  for (const key of ka) if (a[key] !== b[key]) throw new Error(`[init-params] 回读值不一致（${where}.${key}）：写入 ${String(a[key])} ≠ 回读 ${String(b[key])}`);
}

/**
 * **落盘**：把这一份参数合并写进断面，并**从盘上读回逐位核对**（不一致即抛）。
 * 写口＝`core/snapshot.ts:mergeSnapshot`（既有原子写；不新增写入口）。
 */
export function writeInitParams(snapshotPath: string, params: InitParams): InitParamsWrite {
  const result = mergeSnapshot(snapshotPath, { [INIT_PARAMS_KEY]: params });
  const back = readInitParams(readSnapshotRaw(snapshotPath));
  if (back.params === null) throw new Error(`[init-params] 写后读不回 \`${INIT_PARAMS_KEY}\`（${snapshotPath}）：${back.reason ?? '（无原因）'}`);
  const disk = back.params;
  if (disk.classId !== params.classId) throw new Error(`[init-params] 回读 classId 不一致：写入 ${params.classId} ≠ 回读 ${disk.classId}`);
  sameNumbers(params.axes, disk.axes, 'axes');
  sameNumbers(params.personaAxes, disk.personaAxes, 'personaAxes');
  sameNumbers(params.resting, disk.resting, 'resting');
  sameNumbers(params.affectionBase, disk.affectionBase, 'affectionBase');
  // 〔R109〕13 轴当前值：写了就逐位回读核对；没写（不带这一格）⇒ 不核对、也不补。
  if (params.axisValues !== undefined) {
    if (disk.axisValues === undefined) throw new Error(`[init-params] 写后读不回 \`${INIT_PARAMS_KEY}.axisValues\`（${snapshotPath}）`);
    sameNumbers(params.axisValues, disk.axisValues, 'axisValues');
  }
  return {
    path: snapshotPath,
    key: INIT_PARAMS_KEY,
    chars: result.chars,
    verified: true,
    dims: { personaAxes: Object.keys(disk.personaAxes).length, resting: Object.keys(disk.resting).length, affectionBase: Object.keys(disk.affectionBase).length, axes: Object.keys(disk.axes).length },
  };
}

/** 从断面文件读（缺文件 ⇒ `params:null` ＋ 原因；有块但坏 ⇒ 抛）。 */
export function initParamsOfSnapshot(snapshotPath: string): InitParamsRead {
  return readInitParams(readSnapshotRaw(snapshotPath));
}
