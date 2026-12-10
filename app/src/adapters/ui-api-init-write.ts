/**
 * `ui-api-init-write.ts` —— **初始化写动作**：写档案／编译／确认／重来，以及世界两维的读入。
 *
 * 落盘仍走既有写口（`writeDocument`／`mergeSnapshot`／`writeInitParams`）；不新增写入口。
 */

// `B`：`/init/type` 的 handler 搬去 `./init-status.ts`（降级：从预设库选型）⇒ 本文件只用 `LANDS_ON` 那行**字符串**做证据表，
//   语句层不再需要 `PROTOTYPE_LIBRARY_GAP`（该常量的消费点已随 handler 移到 `init-status.ts`）。
// `task-172`：世界两维（S1b）的**承载**与校验（**只承载、不计算**）。
// 〔R77〕`RETIRED_WORLD_SHAPE`：建档页只剩「与现实同步 是／否」后，两维取**废止占位**（数据键位不删）。
import { RETIRED_WORLD_SHAPE, validateWorld, type WorldSelection } from '../core/compile/world.js';
import { mergeSnapshot } from '../core/snapshot.js';
import { MAIN_CACHE_ROOT, PRODUCT_VAULT_DIR } from './ui-api-wired.js';
// 〔B-29 ①〕建档时刻 ⇒ `cache/lifecycle.json:lastSeenAt`（与断面 `at` 同一个数；写口是缓存层既有的 `openPartition`）。
import { seedLifecycleLastSeenAt } from './lifecycle-seed-wire.js';
// `task-177`：世界两维的**落盘与读回**（随既有 `/init/confirm` 写进既有 `statePath`）——
// **不新增写入口**（见文件头 `task-177` 段）；〔H53〕冷启那一路的补建见文件头 `〔H53〕` 段（`state-bootstrap.ts`）。
// `f1`（**写域外·越界申报**）：确认那一步把断面补成「输入与状态」齐（`at`／`world` 四项／`character`），
//   只补输入与状态、派生一条不写；实现与「先算后写」的自检在 `core/init/init-snapshot-complete.ts`。
import { completeInitSnapshot } from '../core/init/init-snapshot-complete.js';
// 〔R50〕**初始化参数落盘**：`/init/profile` 当次算出的那一份 ⇒ 确认那一刻写进断面顶层 `initParams`
//   （形状／读写口唯一份＝`core/init/init-params.ts`；落盘走既有 `mergeSnapshot`，**不新增写入口**）。
import { initParamsOfProfile, writeInitParams } from '../core/init/init-params.js';
// `f1`（同一处越界申报）：初始化那份记忆库（`memory-library.json`）→ **产品读口** `app/runtime/memory.json`。
import { ensureInitProductMemory } from '../core/init/init-product-memory.js';
import { persistWorldAtConfirm } from './ui-api-world.js';
// 〔H53〕**冷启补建状态文件**：`statePath` 从零不存在时，`world-persist.ts` 的「读既有文件」那一支会当场抛
//   （`不新建状态文件`），而 `/turn` 的注入状态只从那份文件读 ⇒ 四连的 ③④ 恒 500。本件补的是
//   **缺失的创建路径**（只在那份文件不存在时跑；文件在 ⇒ 一个字不写），不是放宽任何检查。
import { bootstrapStateAtConfirm } from './state-bootstrap.js';
// 〔H53〕冷启那一路要**先解析一次种子**（断面与状态文件共用同一个），不写盘。
import { resolveWorldSeedFromText } from '../core/init/world-seed.js';
// 〔H62〕**建档＝保险库初始化**：种子落盘之后把「目录＋密钥派生」落成软件低层的初始化件
//   （`PRODUCT_VAULT_DIR/vault-init.log`，形状与判定在 `core/init/vault-init.ts`）。
//   两个入口（HTTP／CLI）此后都不再传状态文件路径派钥（`adapters/diary-vault.ts` 从该件取钥）。
import { initializeVaultAtConfirm } from './vault-init-store.js';
import { existsSync } from 'node:fs';
import { presetPaths, promoteAtConfirm } from './init-preset.js';
// `task-182`／A3：世界门拒绝时**把细分码带进 HTTP 响应体**（走既有 `code` 字段，不新造信封）。
import { worldRefusalError } from './world-refusal-code.js';
import { readMemoryLibrary, writeMemoryEntries } from './memory-store.js';

import { UiWriteApiConfig, } from './ui-api-config.js';

/**
 * 把 `body.world` 读成一次世界选择（`task-172`；**省略它 ⇒ 行为与改前逐字相同**）。
 *
 * 〔R77〕**两维必选门已废止**（`team/DECISIONS-xinyun.md` §41）：建档页只剩「与现实同步 是／否」，
 * 于是本函数接受两种体：
 * - **新体**：带 `sync`（布尔）⇒ 两维**不再由用户挑**：落盘用 `RETIRED_WORLD_SHAPE` 那对**废止占位**
 *   （数据键位不删；`shapeOf` 仍要它们来驱动潮汐／事件，见 `core/compile/world.ts` 的注）。
 * - **旧体**：带 `nature`／`civ` ⇒ 原样按两维校验（老调用方／判据不改一行）。
 * 两者都不完整 ⇒ 抛（可见拒绝，码仍是那三个 `world-required-*`）。
 */
export function readWorldFromBody(raw: unknown): [WorldSelection | null, { provided: boolean; ok: boolean | null; code: string | null; missing: readonly string[]; message: string | null }, string | null] {
  const empty = { provided: false, ok: null, code: null, missing: [] as readonly string[], message: null };
  if (raw === undefined || raw === null) return [null, empty, null];
  const asRecord = raw as { nature?: unknown; civ?: unknown; description?: unknown; seed?: unknown; sync?: unknown };
  const syncGiven = typeof asRecord.sync === 'boolean' ? asRecord.sync : null;
  const natureGiven = typeof asRecord.nature === 'string' && asRecord.nature !== '' ? asRecord.nature : null;
  const civGiven = typeof asRecord.civ === 'string' && asRecord.civ !== '' ? asRecord.civ : null;
  // 〔R77〕新体：只给了开关 ⇒ 两维取废止占位（**不是**「用户挑了某一类」）。
  const candidate: WorldSelection = syncGiven !== null && natureGiven === null && civGiven === null
    ? {
      nature: RETIRED_WORLD_SHAPE.nature,
      civ: RETIRED_WORLD_SHAPE.civ,
      description: typeof asRecord.description === 'string' ? asRecord.description : '',
      sync: syncGiven,
    }
    : {
      nature: natureGiven,
      civ: civGiven,
      description: typeof asRecord.description === 'string' ? asRecord.description : '',
      ...(syncGiven === null ? {} : { sync: syncGiven }),
    };
  const verdict = validateWorld(candidate);
  if (!verdict.ok) {
    // `task-182`／A3：细分码随错误信封透出（`code`），**文案保持改前那句**（reason 不变）。
    throw worldRefusalError(verdict.code, `世界两维必选（S1b）：${String(verdict.message)}`);
  }
  const seed = typeof asRecord.seed === 'string' && asRecord.seed.trim() !== '' ? asRecord.seed : null;
  return [candidate, { provided: true, ok: verdict.ok, code: verdict.code, missing: verdict.missing, message: verdict.message }, seed];
}

/** **`POST /init/confirm`**（既定动作；`task-177`：世界两维**在此落盘**，见 `ui-api-world.ts`）。 */
export function confirmHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): unknown {
  if (config.session.archive === null) throw new Error('尚未写档案');
  const at = Number((request.body as { atEpochSeconds?: unknown } | null)?.atEpochSeconds ?? 0);
  // ★ `w2`：**「确认」＝一次原子提升**——草稿 → 断面（`confirmDraft`：`.tmp` → `rename` → 回读逐字校验），
  //   失败即抛（缺 `classId` 等）⇒ 不留"已确认但没落下"；草稿不在 ⇒ 如实 `promoted:false`（**不为老数据发明 classId**）。
  const paths = presetPaths(config);
  const preset = promoteAtConfirm(paths.draftPath, paths.snapshotPath);
  // ★ `task-177`：**先落盘再置确认时间**（落盘失败 ⇒ 可见报错，**不留下"已确认但没落盘"**）；
  //   会话里没挑过世界 ⇒ **什么都不写**（保持改前行为）。
  // 〔H53〕**冷启**（`statePath` 从零不存在）：原路 `persistWorldAtConfirm` 读不到既有文件当场抛
  //   ⇒ 这里先**不写**，改在断面补全之后用 `bootstrapStateAtConfirm` 造出那份文件、再用**同一个种子**写 `world`。
  //   文件存在（暖盘／重跑）⇒ 与原代码**同一个调用、同一个位置**，行为一字未改。
  const coldState = !existsSync(config.statePath);
  const coldSeed = coldState && config.session.world !== null && config.session.world !== undefined
    ? resolveWorldSeedFromText(config.session.worldSeed)
    : null;
  let worldPersisted = coldState ? null : persistWorldAtConfirm(config.session, config.statePath);
  // ★ `f1`（**写域外·越界申报**，见 `app/reports/f1-init-snapshot.md` §写域）：确认这一步此前只把**身份**
  //   （`schema`／`classId`／`preset`）提升进断面，`at`／`world` 四项／`character`（输入与状态）一概没落 ⇒
  //   紧接着 `POST /turn` 必 500（`[derive/snapshot-view] 缺 at（epoch 秒）…`，原文见 `app/reports/e2e2-s012.md` §4.1）。
  //   这里调 `core/init/init-snapshot-complete.ts` 的**一个函数**把它补齐；该函数**先跑派生视图自检**
  //   （算得出全部派生才落盘，否则抛错点名缺哪个字段），且**只写输入与状态**（派生一条不写）。
  //   落盘仍走既有原子写口 `core/snapshot.ts:mergeSnapshot` —— **不新增写入口**（`WRITE_ACTIONS` 仍恰 5 条）。
  //   创生时刻 `at`：调用方给了就用调用方的；没给 ⇒ 用**入口的时钟端口**（确认那一刻的时刻读数），不造常数。
  const resolvedAt = Number.isFinite(at) && at > 0 ? at : config.clock.now().epochSeconds;
  // 会话里没有世界两维（`/init/archive` 未带 `world`）⇒ **不补、不默认某一自然／人文**：如实标 `completed:false`
  // ＋原因。此时断面仍只有身份（`/turn` 会报缺 `at`／`world`，原文同 `app/reports/e2e2-s012.md` §4.1）。
  const initSnapshot = config.session.world === null || config.session.world === undefined
    ? {
      completed: false,
      reason: '会话里没有世界两维（POST /init/archive 未带 world）⇒ 断面 world 四项无从给起，本件不默认某一自然／人文；断面仍只有身份（/turn 会报缺 at／world）',
    }
    : {
      completed: true,
      reading: completeInitSnapshot({
        snapshotPath: paths.snapshotPath,
        atEpochSeconds: resolvedAt,
        // 〔H52〕种子**只解析一次**：`worldPersisted.seed` 就是刚落进状态文件的那个（与盘上 `world.seed`
        // 逐字同一个非空值）；断面不再自己抽第二次随机。改前这里传 `session.worldSeed ?? ''`，
        // 断面抽到随机值而状态文件落空串 ⇒ `/turn` 的日记保险库判「缺种子」500。
        world: { nature: config.session.world.nature ?? '', civ: config.session.world.civ ?? '', seed: coldSeed?.value ?? worldPersisted?.seed.value ?? '' },
        ...(coldSeed !== null ? { resolvedSeed: coldSeed } : worldPersisted === null ? {} : { resolvedSeed: worldPersisted.seed }),
      }, { readMemoryLibrary }),
    };
  // 〔H53〕**冷启那一路**：断面补全之后（`character.emotion`／`classId` 已在盘上），按既有派生出口造出状态文件，
  //   再用**上面同一个种子**走同一条世界落盘路径（`persistWorldToStateFile`，`validateWorld` 照旧）。
  //   文件本来就在 ⇒ `stateBootstrap.created === false`、本块一次都不进（暖盘行为一字未改）。
  let stateBootstrap: ReturnType<typeof bootstrapStateAtConfirm> | null = null;
  if (coldState && initSnapshot.completed && coldSeed !== null) {
    stateBootstrap = bootstrapStateAtConfirm({ statePath: config.statePath, snapshotPath: paths.snapshotPath });
    worldPersisted = persistWorldAtConfirm(config.session, config.statePath, coldSeed);
  }
  // 〔H62·所有者裁定〕**保险库初始化挪进建档**：「日记备份属软件低层，跟角色建档一起初始化」
  //   ⇒ 在种子**已解析并落盘之后**，把「目录＋密钥派生」落成低层初始化件（`vault-init-store.ts`）：
  //   - 暖盘：用 `worldPersisted.seed.value`（刚落进状态文件的那个种子）；冷启：同一格已被
  //     `persistWorldAtConfirm(…, coldSeed)` 换成 `coldSeed` 的落盘结果 ⇒ **两条路取的是同一份已落盘种子**；
  //   - 会话里没有世界 ⇒ `worldPersisted === null` ⇒ **不写件、不造种子**，回执如实给 `initialized:false` ＋原因；
  //   - 写失败 ⇒ **抛**（`/init/confirm` 可见报错；不留下「已确认但保险库没初始化」）。
  const vaultSeedValue = worldPersisted?.seed.value ?? null;
  const vaultInit = vaultSeedValue === null
    ? {
      initialized: false as const,
      reason: '会话里没有世界两维（POST /init/archive 未带 world）⇒ 没有可派生的种子 ⇒ 不写初始化件（本件不抽随机种子、不兜底派生）',
    }
    : initializeVaultAtConfirm({ dir: PRODUCT_VAULT_DIR, statePath: config.statePath, seed: vaultSeedValue, at: resolvedAt });
  // ★ `f1`（同一处越界申报）：初始化那份记忆落在**兄弟名** `memory-library.json`，而**产品读口**是
  //   `app/runtime/memory.json` ⇒ `/turn` 在「刷新主动表达率」这步真抛「缺文件（不补默认值）」。
  //   这里把初始化**已经产出的**条目按 `id` **合并写**进产品读口（已存在 ⇒ 一个字不写）；写口仍是既有
  //   `adapters/memory-store.ts:writeMemoryEntries`，**不新增写入口**、不造条目。
  //   ⚠️ 只在**真补全发生过**（`completed:true`，即这一步确实提升了断面＋记忆库）时才落：`promoted:false`
  //   （草稿不在／老数据）与「没有世界两维」两条现状**保持改前行为**（`/init/confirm` 仍 200，不因本件返 500）。
  const productMemory = initSnapshot.completed ? ensureInitProductMemory({ snapshotPath: paths.snapshotPath, atSeconds: config.clock.now().epochSeconds }, { readMemoryLibrary, writeMemoryEntries }) : null;
  // 〔R50·①〕**初始化参数落盘**（断面顶层 `initParams`，与既有 `classId`／`preset` 并排）：
  //   写进去的就是 `POST/GET /init/profile` **当次**算出的那一份（`session.initProfile`，由 `ui-api-r37.ts` 存），
  //   本处**一个数都不现算**（不拿 `classId` 现算一份顶替：那会是另一份参数）。落盘走 `mergeSnapshot` 并逐位回读。
  const initProfile = config.session.initProfile ?? null;
  const initParams = initProfile === null
    ? {
      written: false as const,
      reason: '本次确认前没走 `/init/profile`（会话里没有当次算出的那一份）⇒ 不落盘；不拿 classId 现算一份顶替（那会变成另一份参数）',
    }
    : initSnapshot.completed
      ? { written: true as const, reading: writeInitParams(paths.snapshotPath, initParamsOfProfile(initProfile, resolvedAt)) }
      : {
        written: false as const,
        reason: '断面这一步没补全（会话里没有世界两维 ⇒ `completed:false`）⇒ 不落初始化参数：断面仍是只有身份的那一份',
      };
  // 〔B-29 ①〕**建档 ⇒ 时间轴起点**：断面落完（`completed:true`）之后，把**同一个** `at`（`resolvedAt`）
  // 写进 `cache/lifecycle.json` 的台账 `lastSeenAt`。改前这条轴起点恒 `null`、只由第一次 `app.open` 写
  // ⇒ 「建档的 t0」与「离线判定的起点」是两个互不相干的数（`docs/CHAIN-CODE.md` §二-①）。
  // 写口仍是缓存层的既有 `openPartition`（不新增业务写入口；`WRITE_ACTIONS` 一字未动）。
  const lifecycleSeed = initSnapshot.completed
    ? seedLifecycleLastSeenAt({ at: resolvedAt, cacheRoot: config.cacheRoot ?? MAIN_CACHE_ROOT, trigger: 'init.confirm' })
    : {
      written: false as const,
      at: resolvedAt,
      path: '',
      reason: '断面这一步没补全（会话里没有世界两维 ⇒ `completed:false`）⇒ 不播种时间轴起点（不拿一个断面里没有的时刻顶上）',
      lastSeenAt: null,
    };
  config.session.confirmedAtEpochSeconds = Number.isFinite(at) && at > 0 ? at : 0;
  return {
    note: '初始化②：确认（**既定动作**；**确认后不可改**）',
    confirmedAtEpochSeconds: config.session.confirmedAtEpochSeconds,
    compileFingerprint: config.session.compileFingerprint,
    // `task-172`：确认时**回显**两维（选完 → 会话 → 确认那一刻仍在）；`task-177`：＋**落盘证据**。
    world: config.session.world ?? null,
    worldPersisted: worldPersisted?.write ?? null,
    // `f1`：断面的**输入与状态**补全读数（补了哪几格／几维／派生几条／写入前后自检读数）。
    initSnapshot,
    // 〔R50·①〕**初始化参数落盘读数**（断面顶层 `initParams`：写了哪几格、回读是否逐位相等；没写则给原因）。
    initParams,
    // 〔H53〕冷启补建状态文件的读数（`created:false` ＝ 文件本来就在、一个字没写；暖盘路径恒 `null`）。
    stateBootstrap,
    // 〔H62〕**保险库初始化读数**（建档那一步落定的初始化件：路径／`at`／`seedSha256`／`keySha256`／字节数）；
    //   没有世界 ⇒ `initialized:false` ＋原因（不造种子）。
    vaultInit,
    // `f1`：产品读口记忆库的落盘读数（已存在 ⇒ `existed:true`、未写一个字节）。
    productMemory,
    // 〔B-29 ①〕建档时刻 ⇒ `cache/lifecycle.json:lastSeenAt`（读数的回读也在里面：写没写成不靠信）。
    lifecycleSeed,
    // `w2`：确认那一步的**提升回执**（落到哪个断面、提了 `classId`＋26 值＋3 待定）；`promoted:false` 时给原因。
    preset,
    snapshotPath: paths.snapshotPath,
    irreversibleNotice: config.irreversibleNotice,
  };
}
