/**
 * `ui-api-init-routes.ts` —— **初始化四步的写路由装配**（写档案／编译／确认／重来）。
 *
 * "确认后的只读快照"不在这里（`GET /init/state` 在 `ui-api-init-extra.ts`）；
 * 本件只搬路由与把原内联 handler 提成具名函数（判据与顺序一字未改）。
 */

// 〔权限〕用户直写窗口：建档完成（断面落盘）即关闭（`/init/archive`、`/init/render*`）。
import { assertUserWriteOpen } from '../core/init/write-window.js';
// 〔R56〕称呼两栏的接线（建档写／真轮次读）：前者进档案区块 `relation_anchor`，后者进认知层。
import { RELATION_ANCHOR_BLOCK, archiveWithFrame, writeIAmWhoAtArchive } from './address-frame-wire.js';
import { readAddressFields } from '../core/init/address-fields.js';
// `w2`（初始化接线）：`/init` 族＝`presetOf(bits)`＋`applyGain` 产草稿、预览给 26 实值＋3 待定、「确认」＝`confirmDraft` 一次原子提升
//   （实现在 `./init-preset.ts`，只为行数；**不新增写入口**——草稿写／丢、提升寄在既有 archive／restart／confirm 上）。
import { discardPresetDraft, presetPaths, writePresetDraftFromBody } from './init-preset.js';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { compileChain, validateArchive } from '../core/compile/chain.js';
import { stderr } from 'node:process';
import type { ArchiveInput } from '../types/archive.js';
import { writeDocument } from '../core/persist/store.js';
import type { ServiceRoute } from './local-service.js';
import { jsonOf } from './ui-api-route-json.js';
import { writeStableIdentity } from './ui-api-stable-identity.js';
import { confirmHandler, readWorldFromBody } from './ui-api-init-write.js';
import { siblingPath } from './draft-store.js';
import type { UiWriteApiConfig } from './ui-api-config.js';


/** 〔权限〕建档：写档案＋落稳定身份＋记人格区块（判据与写口一字未改）。 */
function initArchiveHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): unknown {
  /* 〔权限〕建档完成（断面已落盘）⇒ 用户的直接写窗口已关闭 */
  assertUserWriteOpen();
  const body = (request.body ?? {}) as { blocks?: unknown; world?: unknown; preset?: unknown; archive?: unknown; prose?: unknown; relation?: unknown };
  const blocks = body.blocks;
  if (typeof blocks !== 'object' || blocks === null) throw new Error('body.blocks 必填');
  const [selection, worldCheck, worldSeed] = readWorldFromBody(body.world);
  // 〔R56〕**称呼两栏**（可选段 `relation:{taIsWho, iAmWho}`；省略 ⇒ 与改前逐字相同）：
  // 前者并进档案区块 `relation_anchor`；后者写成**认知层条目**（不进档案）。两侧都可空。
  const addressFields = readAddressFields(body.relation);
  const blocksWithFrame = archiveWithFrame(blocks as Record<string, unknown>, addressFields) as unknown as Record<string, unknown>;
  const iAmWhoWrite = writeIAmWhoAtArchive(addressFields);
  // 校验通过后才写入（含"省略 world"的既有路径）。
  const archive = { blocks: blocksWithFrame } as unknown as ArchiveInput;
  config.session.archive = archive;
  // 〔提示词分层〕把不可变生理事实单独落成稳定件；name/self_claim 可改，不收。
  // 写走唯一入口（core/persist/store.ts）：写者 system、时刻由入口这只钟给、结构校验 + 原子写。
  try { writeStableIdentity(blocksWithFrame, config.clock.now().epochSeconds); } catch (error) {
    stderr.write(`[stable-identity] 写入失败：${error instanceof Error ? error.message : String(error)}\n`);
  }
  /* 〔人格区块落盘〕`trait`／`drive`／`self_concept_seed`／`safe_rules` 是建档页填的散文，
   * 此前只参与校验、**编译完就丢了**（实测：填了性格与驱动，死档案里一个字都没有）。
   * 这里原样落一份，提示词从它读（换行一条一行，不概括、不改写）。 */
  try {
    const personaRows: Record<string, unknown> = {};
    for (const key of ['trait', 'drive', 'self_concept_seed', 'safe_rules', 'notice_whitelist', 'address_terms']) {
      const value = blocksWithFrame[key];
      if (typeof value === 'string' && value.trim() !== '') personaRows[key] = value.trim();
      else if (Array.isArray(value) && value.length > 0) personaRows[key] = value.filter((row): row is string => typeof row === 'string' && row.trim() !== '');
    }
    if (Object.keys(personaRows).length > 0) {
      writeDocument({
        file: 'app/runtime/persona-blocks.json',
        schema: 'persona-blocks/v1',
        writers: ['system'],
        stampSchema: false,
        validate: (doc) => (typeof doc['blocks'] === 'object' && doc['blocks'] !== null ? null : 'blocks 必须是对象'),
      }, { writer: 'system', at: config.clock.now().epochSeconds, action: 'replace', doc: { schema: 'persona-blocks/v1', blocks: personaRows } });
    }
  } catch (error) {
    stderr.write(`[persona-blocks] 写入失败：${error instanceof Error ? error.message : String(error)}\n`);
  }
  if (selection !== null) config.session.world = selection;
  if (worldSeed !== null) config.session.worldSeed = worldSeed;
  // `w2`：**可选** `preset` 段（`{bits:"LRLR…", gains:"S1:1,…"}`）⇒ 产草稿（可无限覆盖）；省略 ⇒ 与改前逐字相同。
  // `B` 返工：同一段里可**原样携带**死档案表单 `archive` 与散文 `prose`（确认要三样；只搬不造、校验留给确认）。
  const preset = writePresetDraftFromBody(presetPaths(config).draftPath, body.preset, { ...(body.archive === undefined ? {} : { archive: body.archive }), ...(body.prose === undefined ? {} : { prose: body.prose }) });
  return jsonOf({
    note: '初始化①：写档案（**既定动作**）', written: true, archiveCheck: validateArchive(archive), world: worldCheck, preset,
    // 〔R56〕两栏落点逐条回交（前者在档案区块、后者在认知层；后者**不在**档案里 —— 见字段 `blocksRelationAnchor`）。
    addressFrame: {
      fields: addressFields,
      blocksRelationAnchor: (blocksWithFrame[RELATION_ANCHOR_BLOCK] as readonly string[] | undefined) ?? null,
      cognition: iAmWhoWrite,
      belongs: { taIsWho: '档案（区块 relation_anchor）', iAmWho: '认知层（条目「他认为我是…」；不进档案、不进心云、不进桩）' },
    },
  });
}

/** 初始化内部步骤：编译（**本地程序**；不改她）。 */
function initCompileHandler(config: UiWriteApiConfig): unknown {
  if (config.session.archive === null) throw new Error('尚未写档案（POST /init/archive）');
  const output = compileChain({ archive: config.session.archive, extraction: config.extraction, registry: config.registry, independentSetCount: config.independentSetCount });
  const text = JSON.stringify(output);
  const fingerprint = createHash('sha256').update(text, 'utf8').digest('hex');
  config.session.compileFingerprint = fingerprint;
  // `B`：**同一份编译回执**留在会话里——`GET /init/state` 与 `/init/compose` 都读它（不重算、不复述两份）。
  const outputKeys = Object.keys(output as unknown as Record<string, unknown>);
  config.session.compileSummary = { fingerprint, outputKeys, outputBytes: text.length };
  return jsonOf({ note: '初始化步骤：编译（**本地程序**；不改她）', fingerprint, archiveCheck: validateArchive(config.session.archive), outputKeys, outputBytes: text.length });
}

/** 初始化内部步骤：重来（**确认后拒绝**；仍 HTTP 200 ＋ 自持信封）。 */
function initRestartHandler(config: UiWriteApiConfig): unknown {
  /* 〔不存态〕`confirmedAtEpochSeconds` 是**进程内**标志（每次起服务都建为 null）⇒ 冻结判据必须看盘：
   * 死档案封存＝确认完成（确认时断面先写、封存最后写，只看断面会把「中途失败」误判成已确认）。
   * 只看会话标志的后果：确认后重启再调 /init/restart ⇒ 回 restarted:true，而 /init/archive
   * 立刻被「用户直写已关闭」拒 ⇒ 用户看到「重来成功」却再也建不了档（状态机死锁）。 */
  const snapshotFile = config.snapshotPath ?? presetPaths(config).snapshotPath;
  const frozenAt = config.session.confirmedAtEpochSeconds;
  const diskFrozen = existsSync(siblingPath(snapshotFile, 'dead-archive.json'));
  if (frozenAt !== null || diskFrozen) {
    const note = '重来＝初始化环节内部动作；**确认后拒绝**（冻结件 C2）';
    const why = frozenAt !== null
      ? `confirmedAtEpochSeconds=${String(frozenAt)}`
      : `盘上已有死档案（${siblingPath(snapshotFile, 'dead-archive.json')}）⇒ 本进程虽无确认标志，也算已确认`;
    return JSON.stringify({
      code: 'frozen-cannot-restart',
      reason: `已确认（${why}）⇒ 重来被拒：断面与会话状态一字未动（冻结件 C2）`,
      restarted: false,
      result: { note, restarted: false, code: 'frozen-cannot-restart' },
    });
  }
  config.session.archive = null;
  config.session.compileFingerprint = null;
  // 重来就是把这次没确认的东西全丢掉：世界／种子／编译回执／当次参数一并清（否则旧世界会被当成本次选择落盘）。
  config.session.compileSummary = null;
  config.session.world = null;
  config.session.worldSeed = null;
  config.session.initProfile = null;
  // `w2`：**重来＝丢草稿**（「点确认之前无限次数反悔」；缺草稿不算错）——仍不新增写入口。
  return JSON.stringify({
    code: 'ok',
    result: { note: '重来＝初始化环节内部动作（**确认前**）', restarted: true, code: 'restarted', draft: discardPresetDraft(presetPaths(config).draftPath) },
  });
}

/** `/init/*` 四条写动作的装配（条数／顺序＝原 `buildWriteRoutes` 的第四至第七条）。 */
export function initWriteRoutesOf(config: UiWriteApiConfig): readonly ServiceRoute[] {
  return [
    { method: 'POST', path: '/init/archive', handler: (request) => initArchiveHandler(config, request) },
    { method: 'POST', path: '/init/compile', handler: () => initCompileHandler(config) },
    { method: 'POST', path: '/init/confirm', handler: (request) => confirmHandler(config, request) },
    {
      method: 'POST',
  path: '/init/restart',
      // ★ `R1`：**本路由自持响应信封**（`raw` ＋ `contentType`，仍 HTTP 200）。
      //   病根：服务层对所有成功路由统一包成 `{ "code":"ok", result:{…} }`（`local-service.ts` 的转发口径），
      //   于是「确认后拒绝」这条**业务拒绝**被埋进 `result` 里，响应**主码仍是 `ok`**
      //   （实测原文 `{"code":"ok","result":{"code":"frozen-cannot-restart",…}}`）⇒ 读主码的一方看到"假成功"。
      //   改后：拒绝＝`200` ＋ 主码 `frozen-cannot-restart` ＋ `reason`（**不是 500**，业务拒绝不是故障）；
      //   `result` 里那份**逐字保留**（既有客户端读 `result.code`／`result.note`／`result.restarted` 的照旧能读）。
      //   **确认前**那一支的信封由本件自己拼成与改前**逐字相同**的 `{"code":"ok","result":{…}}`（字节不变）。
      //   ⚠️ 不新增写入口（`WRITE_ACTIONS` 一字未动）、不改判据（仍只看会话 `confirmedAtEpochSeconds`）。
      raw: true,
      contentType: 'application/json; charset=utf-8',
      handler: () => initRestartHandler(config),
    },
  ];
}
