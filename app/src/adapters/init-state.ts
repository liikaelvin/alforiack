/**
 * adapters/init-state.ts —— **`GET /init/state`**：确认后的**只读快照**（B 单新增；A 单 §4 指出"confirm 后缺读回接口"）
 *
 * ## 为什么要有它
 * A 核验（`app/reports/a-init-audit.md` §4）实测：确认后**六样里五样在 GET 面上零命中**——档案／十轴／
 * 编译摘要／确认时间／`canRestart`；这些值当时**只出现在 `POST /init/confirm` 的响应里**，事后读不回。
 * 本件就补这一条**只读**读回：不新增写入口（仍恰 5 条）、不新建状态文件、不改任何既有接口语义。
 *
 * ## 确认前怎么回（**"拒绝"的落法是 200＋`ready:false`，不是 500**）
 * 产品上「确认前没有快照可读」，但本单硬口径同时要求 **11 条 `/init/*` 零 500**。两者同时成立的唯一落法：
 * 确认前回 `200` ＋ `{confirmed:false, ready:false, reason}`，**且不给任何快照字段**（不拿草稿冒充已确认、
 * 不把"还没确认"读成"已确认但空"）。⇒ 「拒绝」＝**拒绝提供服务内容**，不是 HTTP 错误。
 * 确认后回 `200` ＋ 六样（档案／十轴／世界／编译摘要／确认时间／`canRestart`）。
 *
 * ## 数据源（每样都指得出出处，没有一样是本件造的）
 * | 快照项 | 出处 |
 * |---|---|
 * | 档案 | **会话** `session.archive`（`POST /init/archive` 写进去的那一份） |
 * | 十轴 | `classId`（草稿 `preset.values` 的身份）＋ `presetOf(classId)` **现算** 26 值（与生成器同一函数）＋ `pending` 名 |
 * | 世界 | 与 `GET /init/world` **同一个**解析器 `resolveWorldRead`（会话优先、其次既有 `statePath`） |
 * | 编译摘要 | **会话里的编译回执**（`POST /init/compile` 写；本单把 `compileFingerprint` 扩成含 keys／bytes 的回执） |
 * | 确认时间 | **会话** `confirmedAtEpochSeconds`（`POST /init/confirm` 置） |
 * | `canRestart` | ＝`confirmedAtEpochSeconds === null`（与 `POST /init/restart` 的判据**同源**：它拒的就是"已确认"） |
 *
 * ## 数值纪律
 * 一个数都不造：条数取自 `PRESET_VALUE_COUNT`／`PRESET_PENDING_COUNT`（生成器现算）；十轴值取自 `presetOf`；
 * 缺依据 ⇒ 该项回 `null` ＋ `reason`（不补 0、不拿默认值顶）。
 *
 * ## 「陈旧盘上数据」不越成 500（B 单返工；verifier §2①／§5.1）
 * 只读读回**不因文件里记的是旧版而报错**：`pending` 条数与生成器不符时，待裁名改取生成器、
 * 文件那份原样留在 `pendingFile`／`pendingMismatch`，并把不符写进 `reason`（事实不隐藏）。
 * 该文件的断言口径见 `app/reports/b-init-fix.md` §「零 500」一行。
 */
import { existsSync, readFileSync } from 'node:fs';
import { presetOf, PRESET_GEN_VERSION, PRESET_PENDING_COUNT, PRESET_VALUE_COUNT, type PresetValue } from '../core/init/preset-gen.js';
import { bitsOf, presetPaths } from './init-preset.js';
import { siblingPath } from './draft-store.js';
// 〔R50〕断面顶层 `initParams` 块的**只读读回**（形状与校验唯一份在 core；本件不重写、不补值）。
import { INIT_PARAMS_KEY, readInitParams } from '../core/init/init-params.js';
import { readSnapshotRaw } from '../core/snapshot.js';
import { resolveWorldRead } from './ui-api-world.js';
import type { InitSession } from './ui-api-world-types.js';
import type { CompileReceipt } from './init-status.js';
import type { ServiceRoute } from './local-service.js';

/** 快照要的配置（本件**只读**；不写任何文件）。 */
export interface InitStateConfig {
  /** ⚠️ **可选**：`buildUiRoutes` 的 `session` 本就可选（既有调用方不传）⇒ 不 404、不抛，如实回"无会话"。 */
  readonly session: InitSession | undefined;
  readonly statePath: string;
  /** 草稿（`classId`／`pending` 的出处）；缺省＝断面的同目录 `draft.json`（与 `/init/*` 其余路由同一推导）。 */
  readonly draftPath?: string;
  readonly snapshotPath?: string;
  /** 编译回执（`POST /init/compile` 写进会话；缺 ⇒ `null`）。 */
  readonly compileReceipt: () => CompileReceipt | null;
}

/** 十轴块（**认不出的项一律 `null` ＋ 原因**，不补值）。 */interface TenAxisView {
  readonly classId: string | null;
  readonly presetVersion: string | null;
  readonly valueCount: number | null;
  readonly values: Readonly<Record<string, PresetValue>> | null;
  /** 待裁名＝**生成器现算**（`presetOf(...).pending`；数据件是唯一事实源）。 */
  readonly pending: readonly string[] | null;
  /** 文件里（断面／草稿）记的那份待裁名——**只作事实留痕**，不拿它判 500。 */
  readonly pendingFile: readonly string[] | null;
  /** 文件与生成器**不符**时把两边都摆出来（相符／文件没这个字段 ⇒ `null`）。 */
  readonly pendingMismatch: { readonly file: readonly string[]; readonly expected: readonly string[] } | null;
  readonly source: string;
  readonly reason: string | null;
}

/** 一个「身份来源」的读结果（断面优先、其次草稿；都没有 ⇒ `null` ＋ 原因）。 */
interface Identity {
  readonly classId: string;
  readonly version: string | null;
  readonly pending: readonly string[] | null;
  readonly source: string;
}

/** 读一个 JSON 身份（断面／草稿同形：顶层 `classId` ＋ `preset.version`／`preset.pending`）；缺文件 ⇒ `null`。 */
function identityIn(file: string, label: string): Identity | null {
  if (!existsSync(file)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`[init-state] ${label}读不出（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as { readonly classId?: unknown; readonly preset?: unknown };
  if (typeof record.classId !== 'string' || record.classId === '') return null;
  const preset = typeof record.preset === 'object' && record.preset !== null ? (record.preset as { readonly version?: unknown; readonly pending?: unknown }) : {};
  return {
    classId: record.classId,
    version: typeof preset.version === 'string' ? preset.version : null,
    pending: Array.isArray(preset.pending) ? preset.pending.filter((item): item is string => typeof item === 'string') : null,
    source: `${label}（${file}）`,
  };
}

/**
 * 十轴块：**断面优先、其次草稿**拿 `classId`，再用生成器**现算**值
 * （不读第二份表、不手抄数值；`preset-gen.ts` 的 `presetOf(classId)` 与初始化生成用的是同一个函数）。
 *
 * ## 盘上数据陈旧**不得变成 500**（B 单返工：verifier §2①）
 * 真盘 `app/runtime/snapshot.json` 的 `preset.pending` 是**旧版 3 项**（`emo_surprise` 已从
 * `app/data/preset-axis.json` 裁掉，生成器现算 2 项）⇒ 原先这里 `throw` 让产品默认路径上的
 * `GET /init/state` 直接 500。只读读回不因"盘上记的是旧版"而不可读：
 * - **26 值**照 `presetOf(classId)` 现算（断言用现算条数，与文件里的值表无关）；
 * - **待裁名**取生成器（数据件是唯一事实源），文件里那份**原样留在 `pendingFile`／`pendingMismatch`**，
 *   并写进 `reason`——**事实不隐藏、也不据此报错**。
 */
function tenAxisOf(snapshotPath: string, draftPath: string): TenAxisView {
  const fromSnapshot = identityIn(snapshotPath, '断面');
  const fromDraft = fromSnapshot === null ? identityIn(draftPath, '草稿') : null;
  const identity = fromSnapshot ?? fromDraft;
  if (identity === null) {
    return {
      classId: null,
      presetVersion: null,
      valueCount: null,
      values: null,
      pending: null,
      pendingFile: null,
      pendingMismatch: null,
      source: `section:${snapshotPath}｜draft:${draftPath}`,
      reason: `断面与草稿都没有 classId（${snapshotPath}｜${draftPath}）⇒ 十轴无身份，不发明某一类`,
    };
  }
  const generated = presetOf(bitsOf(identity.classId));
  const values = generated.values;
  const valueCount = Object.keys(values).length;
  const source = `${identity.source}（classId）＋ core/init/preset-gen.ts 现算（${valueCount} 值）`;
  // 生成器自身条数与常量不符＝生成器坏（不是盘上数据的问题）⇒ 值回 null ＋ 原因，仍不 500。
  if (valueCount !== PRESET_VALUE_COUNT) {
    return { classId: identity.classId, presetVersion: identity.version ?? PRESET_GEN_VERSION, valueCount, values: null, pending: generated.pending, pendingFile: identity.pending, pendingMismatch: null, source, reason: `生成器现算值条数 ${valueCount} ≠ ${PRESET_VALUE_COUNT}（core/init/preset-gen.ts）⇒ 十轴值不予给出` };
  }
  const pendingFile = identity.pending;
  const pendingMismatch = pendingFile !== null && pendingFile.length !== PRESET_PENDING_COUNT ? { file: pendingFile, expected: generated.pending } : null;
  return {
    classId: identity.classId,
    presetVersion: identity.version ?? PRESET_GEN_VERSION,
    valueCount,
    values,
    pending: generated.pending,
    pendingFile,
    pendingMismatch,
    source,
    reason: pendingMismatch === null ? null : `盘上这份是旧版：待裁 ${String(pendingFile?.length)} 项 ≠ 现算 ${String(PRESET_PENDING_COUNT)} 项（文件那份见 pendingFile／pendingMismatch）；待裁名按生成器给、26 值照现算，不据此报错`,
  };
}

/**
 * 〔R50〕**初始化参数块的只读读回**（断面顶层 `initParams`）。
 *
 * - 没有这一块（旧断面／本次确认前没走 `/init/profile`）⇒ `{present:false, reason}`，**不报错、不补值**；
 * - 有且合法 ⇒ `{present:true, fields}`：把**逐维值**原样回交（这就是「`/init/profile` 当次算出的那一份」，
 *   `POST /init/confirm` 落盘、`GET /init/state` 读回，两处同一份）；形状校验只调 `core/init/init-params.ts`；
 * - 有块但坏 ⇒ 交给 core 的 `readInitParams` **抛**（坏块不静默当「没有」）。
 */
function initParamsViewOf(snapshotPath: string): Record<string, unknown> {
  const read = readInitParams(readSnapshotRaw(snapshotPath));
  if (read.params === null) {
    return { present: false, path: INIT_PARAMS_KEY, reason: read.reason, source: 'core/init/init-params.ts:readInitParams（只读）' };
  }
  const params = read.params;
  return {
    present: true,
    path: INIT_PARAMS_KEY,
    reason: null,
    version: params.version,
    at: params.at,
    classId: params.classId,
    source: params.source,
    // 逐维原样：`/init/profile` 那一次的产出（轴位／十维静息／六维感情基线／13 根滑条）。
    personaAxes: params.personaAxes,
    resting: params.resting,
    affectionBase: params.affectionBase,
    axes: params.axes,
    dims: { personaAxes: Object.keys(params.personaAxes).length, resting: Object.keys(params.resting).length, affectionBase: Object.keys(params.affectionBase).length, axes: Object.keys(params.axes).length },
  };
}

/**
 * **`GET /init/state`**（**只读**；受鉴权、无写入口）。
 * 确认前 ⇒ `ready:false` ＋ 原因（**不给快照字段**）；确认后 ⇒ 六样齐全 ＋ 每样的出处。
 */
export function buildInitStateRoute(config: InitStateConfig): ServiceRoute {
  return {
    method: 'GET',
    path: '/init/state',
    handler: () => {
      const paths = presetPaths(config);
      const session = config.session;
      // `buildUiRoutes` 的 `session` 是**可选**的 ⇒ 没会话就如实说没有（不 404、不抛、不编）。
      if (session === undefined) {
        return {
          note: 'A 单 §4 的读回补口（**只读**）：本服务没给初始化会话 ⇒ 无快照可读',
          readOnly: true,
          confirmed: false,
          ready: false,
          reason: '本服务的 `buildUiRoutes` 没给 `session`（无初始化会话）⇒ 无快照',
          canRestart: null,
          confirmedAtEpochSeconds: null,
          paths,
        };
      }
      /**
       * 〔不存态〕确认过没有要**看盘上事实**：会话标志是进程内的，重启即丢 ⇒ 页面会误判「没建档」
       * 又一次走建档、最后被权限门拒。判据与 `core/init/write-window.ts` 完全同源：
       * **死档案封存**＝确认完成（断面先写、封存最后写，只看断面会把「中途失败」误判成已确认）。
       */
      const snapshotFile = config.snapshotPath ?? presetPaths(config).snapshotPath;
      const deadArchiveFile = siblingPath(snapshotFile, 'dead-archive.json');
      const diskConfirmedAtRaw = ((): number | null => {
        if (!existsSync(deadArchiveFile)) return null;
        const raw = readSnapshotRaw(snapshotFile);
        const at = raw === null ? undefined : raw['at'];
        return typeof at === 'number' && Number.isInteger(at) && at > 0 ? at : 0;
      })();
      const confirmedAt = session.confirmedAtEpochSeconds ?? diskConfirmedAtRaw;
      const canRestart = confirmedAt === null;
      // ── 确认前：**拒绝提供服务内容**（200＋ready:false；不给任何快照字段） ──
      if (canRestart) {
        return {
          note: 'A 单 §4 的读回补口（**只读**）：确认前**没有快照可读** ⇒ 本接口不给内容（不拿草稿冒充已确认）',
          readOnly: true,
          confirmed: false,
          ready: false,
          reason: '尚未确认（POST /init/confirm）⇒ 只读快照不提供；确认前可重来（canRestart:true）',
          canRestart: true,
          confirmedAtEpochSeconds: null,
          paths,
        };
      }
      // ── 确认后：六样（每样带出处；缺依据 ⇒ null ＋ 原因） ──
      const tenAxis = tenAxisOf(paths.snapshotPath, paths.draftPath);
      const world = resolveWorldRead(session, config.statePath);
      const receipt = config.compileReceipt();
      // ⑦ 〔R50〕**初始化参数块**（断面顶层 `initParams`；只读读回，形状校验在 `core/init/init-params.ts`）：
      //   这是「`/init/profile` 当次算出的那一套」落盘后**逐位可对**的读回口（没写 ⇒ `present:false` ＋ 原因）。
      return {
        initParams: initParamsViewOf(paths.snapshotPath),
        note: 'A 单 §4 的读回补口（**只读**）：确认后的快照——档案／十轴／世界／编译摘要／确认时间／canRestart／〔R50〕初始化参数；**不新增写入口、不新建状态文件**',
        readOnly: true,
        confirmed: true,
        ready: true,
        reason: null,
        confirmedAtEpochSeconds: confirmedAt,
        canRestart: false,
        // ① 档案（会话里那一份，原样回交；没写过 ⇒ null ＋ 原因）
        archive: session.archive ?? null,
        archiveReason: session.archive === null ? '会话里没有档案（本次确认前没走 POST /init/archive）' : null,
        // ② 十轴（classId ＋ 26 值 ＋ 待裁名；值由生成器现算）
        tenAxis,
        // ③ 世界（与 GET /init/world **同一个**解析器）
        world: { stored: world.stored, world: world.world, source: world.source, reason: world.reason },
        // ④ 编译摘要（会话里的编译回执；没编译过 ⇒ null ＋ 原因）
        compile: receipt === null
          ? { present: false, reason: '会话里没有编译回执（本次确认前没走 POST /init/compile）', fingerprint: session.compileFingerprint }
          : { present: true, reason: null, fingerprint: receipt.fingerprint, outputKeys: receipt.outputKeys, outputBytes: receipt.outputBytes, outputKeyCount: receipt.outputKeys === null ? null : receipt.outputKeys.length },
        // ⑤ 确认时间（上面 already 给了；这里复述一个同一份的字段名，便于客户端按名字取）
        confirmedAt: { epochSeconds: confirmedAt, source: 'session（POST /init/confirm 置）' },
        // ⑥ canRestart（＝未确认；与 POST /init/restart 的判据同源）
        restart: { canRestart: false, reason: '已确认 ⇒ 重来被拒（POST /init/restart 回 frozen-cannot-restart）' },
        sources: {
          archive: 'session.archive（POST /init/archive）',
          tenAxis: tenAxis.source,
          world: `resolveWorldRead（session｜${config.statePath}）`,
          compile: 'session（POST /init/compile 的回执）',
          confirmedAtEpochSeconds: 'session（POST /init/confirm）',
          canRestart: 'confirmedAtEpochSeconds === null',
        },
        paths,
      };
    },
  };
}
