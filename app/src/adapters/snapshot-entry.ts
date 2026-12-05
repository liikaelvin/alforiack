/**
 * adapters/snapshot-entry.ts —— **入口接断面：读 → 跑 → 写回**（`team/spec-snapshot.md` §五）
 * 回合开始 `readSnapshot`（缺文件＝初始断面，不填 0）⇒ 作为 `runPipeline` 的输入；回合结束把 `readings`
 * 写回**同一文件**（`turn`＋1、`at`＝时钟；原子写由 `core/snapshot.ts` 负责）。**默认不再依赖调用方传 JSON**。
 * 只搬源里已有的值：形状未载／映射不上的项进 `gaps`，**不自拟数值**（§二 规则 2）。
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { env, stderr } from 'node:process';

import { readSnapshot, readSnapshotRaw, writeSnapshot, SNAPSHOT_FILE, SNAPSHOT_SCHEMA, type Snapshot, type SnapshotCharacter, type SnapshotGates, type SnapshotWorld, type SnapshotWrite } from '../core/snapshot.js';
import { runEntryPipeline, type EntryPipelineDeps, type EntryPipelineInput, type EntryPipelineRun } from './entry-pipeline.js';
// 〔H258〕静息成长染色：装载器（一次性读盘；形状校验在纯函数件里）＋ 结果写回断面的版本常量。
import { loadRestingDriftTable } from '../core/init/resting-drift-table.js';
import { RESTING_DRIFT_VERSION, type DriftResult } from '../core/resting-drift.js';
// `B2`（停写派生）：派生块清单／读侧视图现算／原始断面→视图入参 —— 与 `core/derive/**`、核验共用同一份，不另抄口径。
import { DERIVED_SNAPSHOT_BLOCKS, applySnapshotView, blockAt, deriveSnapshotView, inputsOfSnapshot } from '../core/derive/index.js';
// `feed`：**`X1` 单后只剩共用件**（已批表／维常量／段 8 缺项明示）；静息值来路＝`preset-feed.ts:presetParams`。
import { memoryFeedGap } from './snapshot-params.js';
// `w3`：**消费侧从断面读**——`classId` ＋ `preset-gen/v2` 的 26 值＋3 待定 ⇒ 情绪段输入；缺 `classId` ⇒ 抛（提示重新初始化）。
import { CLASS_ID_FIELD, PRESET_FIELD, classIdError, presetParams, readSnapshotPreset, type SnapshotPreset } from './preset-feed.js';
// `B2`：瘦身后断面只落 `preset.version`／`preset.pending` ⇒ 版本／值条数口径仍取既有常量，不另写字面量
// （待裁条数**不再**在此判：`f2` 起按数据件现算，见 `pendingJudged`）。
import { DRAFT_PRESET_VERSION, PRESET_VALUE_COUNT } from './draft-store.js';
// `rate-wire`：**用户发言前**（回合开始）刷新主动表达率（事件驱动；不调模型）。
// `B2`：不再走 `adapters/proactive-refresh.ts:refreshProactive`——它从**盘上**读 `character.emotionResting`
// （`core/proactive-rate.ts:emotionLegOf` 硬判），而 `B2` 起该块是派生、不落盘。本件改为在**视图补全后的内存断面**上
// 调同一个纯函数（`core/proactive-refresh.ts:proactiveStamp`：同一算式／同一配置／同一事件留痕），随本轮写盘落 `character.proactive`。
import { proactiveStamp, withProactive } from '../core/proactive-refresh.js';
import type { ProactiveRateConfig } from '../core/proactive-rate.js';
import { PROACTIVE_CONFIG_FILE, PROACTIVE_MEMORY_FILE, proactiveAxesOrGap, readRateMemory } from './proactive-refresh.js';
// `g2` 两份值接线：静息值由轴给（`preset-gen/v4:restingOf`，**不变**）＋当前值初始化**拷贝一次**（`core/init/snapshot-emotion.ts`）；
// 感情同理（`affectionBase`／`affection`）。本件不另定数、不写「两份相等」的等式约束。
import { AFFECTION_BASE_FIELD, EMOTION_RESTING_FIELD, SNAPSHOT_AFFECTION_SOURCE, affectionBaseSeedOf, assertTwoValues, copyOnce, restingTenOf } from '../core/init/snapshot-emotion.js';
import { presetOf, restingOf, type Pole } from '../core/init/preset-gen.js';
// `f2`：待裁名的**已知 id 域**＝参数区间表的全部 id（`PARAM_RANGE_BANDS` 是 `parameters.json` 的编译侧同源件）＋数据件 pending。
import { PARAM_RANGE_BANDS } from '../core/compile/param-ranges.js';
import { AFFECTION_DIMENSIONS } from '../core/numeric/affection-impact.js';
// 〔R49·三〕感情六维**值域校验**：读入（断面 `character.affection`）与写入（段 7 的 `step.after`）两处边界都过它；
// 区间只来自 `core/compile/param-ranges.ts:PARAM_RANGE_BANDS`（#1–#6），本件不另存任何数值。
import { assertAffectionValuesWithinBand } from '../core/numeric/affection-state.js';
import type { PipelineResult } from '../core/pipeline.js';
// 〔R02〕感受层的状态类型（`feelStateOfSnapshot` 的返回形状；算式在 `core/act-feel.ts`，本件只搬值）。
import type { FeelState } from '../core/act-feel.js';
import type { Timestamp } from '../types/time.js';
// 〔B-19〕本进程那一只钟的取口（压缩端口的毫秒源不再自取系统钟）。
import { requireClockSource } from '../core/clock-holder.js';
// `e3`：断面 `world` 块的两维 ⇒ 世界形状（`shapeOf`：描述／天气权重／事件池唯一来源；非法两维真抛）。
import { shapeOf, type WorldShape } from '../core/perception/world-shape.js';
// `s12`：断面世界块 → `worldBlock`（`section`／`seed`／`weather`／`daypart` 逐字取；`anchor` 只认断面、缺即点名）。
import type { SectionWorld } from '../core/perception/section-world.js';
// `f2`：回合总装——轮末真调 `atomOf`（写回 `shock`／`arousal`）＋ `appendAtoms` ＋ `writeTurnContext`。
import { recordTurnAtom, turnContextOf, type TurnAtomRecord, RUNTIME_MEMORY_FILE, RUNTIME_TURNS_DIR } from './turn-assembly.js';
// `w1`：**写侧总装**——压缩（B4）／删小抄／日切巩固（M-06）／读后加固（M-07）／旧条目迁移，落盘只走 `memory.json`。
import { compressCluster, compressDue, type CompressModel, type CompressPromptEnv, type DueReason, type Slip } from '../core/memory/compress.js';
// `U2`：统一调用层的装配侧接线（模型名／毫秒源／记录写口；本件只把写侧已有的值递进去，不编名字）。
import { promptEnvOf } from './prompt-env.js';
import { MAIN_CACHE_ROOT } from './ui-api-wired.js';
import { dayRolledOver } from '../core/refresh.js';
import { REFRESH_CONFIG_FILE, parseRefreshConfig } from '../core/refresh-config.js';
import { loadEvolutionParams, type RecallEntry as EvolutionRecallEntry } from '../core/memory/evolution.js';
// 〔R23/R38·共享模型路〕压缩与回复路共用同一工厂（`adapters/model/shared-client.ts`）：解析配置／取 key／
// 建 http 各一次、进程内缓存；key 只进 authorization 头，不打印／不进读数（取不到即抛，不回退本地）。
import { createSharedModelLlm, resolveSharedModelClient } from './model/shared-client.js';
import { DshKeyError } from './model/dsh-config.js';
import type { Llm } from '../ports/llm.js';
import {
  deleteAtoms, readAtoms, seedEvolutionPlaceholders, writeDiaryConsolidation, writeRecallEntries,
  writeRecallStrengthen, type AtomRecord, type DiaryConsolidationRun, type RecallStrengthenRun,
} from './memory-store.js';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const field = (v: unknown, key: string): unknown => (isObj(v) ? v[key] : undefined);
const producedOf = (result: PipelineResult, segment: string): unknown => { const r = result.readings[segment]; return r !== undefined && r.status === 'produced' ? r.value : undefined; };
const numbers = (v: unknown): Record<string, number> | undefined => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'number')) as Record<string, number> : undefined);

/**
 * `g2`／`B2`：两份值的**内存对齐**——静息值／感情基线由**读侧视图**给（`deriveSnapshotView`：`classId` 现算，
 * 断面不落盘），当前值＝断面状态（已有 ⇒ 原样保留、**不追平**；没有 ⇒ 拷贝一次）。
 * 本件**不再把两个不变块塞进 `character`**：`B2` 起它们是派生块，写盘前一律被 `writePayloadOf` 摘掉；
 * 静息值来源只此一处（`preset-gen/v5:restingOf`），感情基线只此一处（`preset-gen/v8:affectionBaseOf`）。
 * 硬口径：**缺任一份 ⇒ 抛错**（`copyOnce`／`assertTwoValues`），不默认、不以一份顶另一份；`emotionResting` 维与轴不一致 ⇒ 抛错。
 * 旧开关路（显式 `emotionClass`、无断面预设）⇒ 不走本函数（`presetRaw === undefined`）。
 */
/** `f2` 接线（**替换**旧种子，旧种子已删）：感情基线的种子＝`preset-gen/v8:affectionBaseOf(bits)`
 *  （整套输入→加权组合→带 `[floor,band]`），**不再**取断面预设那六个 `aff_` 的端点值
 *  （旧种子＝亲密／承诺／信任／渴望 = 1 ⇒ 感情只会往下掉，正是本单病根）。
 *  映射与带内判据只在 `core/init/snapshot-emotion.ts:affectionBaseSeedOf` 一处，本件不复制数值。 */
function affectionSeedOf(bits: readonly Pole[]): Record<string, number> {
  return { ...affectionBaseSeedOf(bits) };
}

/**
 * `g2`／`Q`／`f2`：感情基线（不变值）的**权威源＝内存断面 `character.affectionBase`**（`B2` 起由视图现算补回，
 * 不入盘；口径 2：s7 的 `affection.resting` 就取这一份）。内存里**没有**该字段（视图未接／老路）才用
 * `seed`（＝`affectionBaseOf(bits)`）顶一次，并在 `gaps` 留痕。
 * 字段在但缺维／非有限数 ⇒ **真抛点名**（不按 0 顶）；字段在 ⇒ 种子**不覆盖**它。
 */
function snapshotAffectionBase(character: Record<string, unknown>, seed: Readonly<Record<string, number>>): { readonly base: Record<string, number>; readonly seeded: boolean } {
  const own = numbers(character[AFFECTION_BASE_FIELD]);
  if (own !== undefined && Object.keys(own).length > 0) {
    // 〔R01〕**必填维＝种子（＝`affectionBaseOf(bits)` 的产出）那几维，不是写死的六维**：
    // `aff_longing` 的权重行没有 `role=main` ⇒ 该维按所有者口径**不出值**
    // （`core/init/persona-endpoints.ts:20-22`「aff_longing 无基座 ⇒ 运行时不出值并逐条点名」），
    // 视图现算的感情基线因此恒为 5 维。改前要的是 `AFFECTION_DIMENSIONS` 全六维
    // ⇒ 初始化刚写下 5 维，`/turn` 首轮就在这里抛（原文见 `_tmp/r01/readback.md`）：读侧比写侧多要一维。
    // 种子缺的维照样抛（不按 0 顶）；断面自带 6 维（存量盘）原样保留、不截断。
    const lack = Object.keys(seed).filter((id) => typeof own[id] !== 'number' || !Number.isFinite(own[id]));
    if (lack.length > 0) throw new Error(`[snapshot-entry] 内存断面 character.${AFFECTION_BASE_FIELD} 缺维：${lack.join('、')}（感情基线以视图现算的该字段为唯一来源；缺即报错，不拿种子那几维顶）`);
    return { base: Object.fromEntries(AFFECTION_DIMENSIONS.filter((id) => typeof own[id] === 'number').map((id) => [id, own[id] as number])) as Record<string, number>, seeded: false };
  }
  return { base: { ...seed }, seeded: true };
}

/** `g2`／`B2`：对齐当前值（静息值／感情基线由视图给、**不落盘**；当前值拷贝一次）；返回本轮的读数与缺项。 */
function twoValuesOf(before: Snapshot, presetRaw: SnapshotPreset | undefined): { readonly snapshot: Snapshot; readonly gaps: readonly string[]; readonly resting: Readonly<Record<string, number>>; readonly affectionBase: Readonly<Record<string, number>> } {
  if (presetRaw === undefined) return { snapshot: before, gaps: [], resting: {}, affectionBase: {} };
  // 极性／轴数非法 ⇒ `restingOf` 抛（不猜默认极性）；静息值是人格参数，只由轴给。
  const bits = [...presetRaw.classId] as Pole[];
  const axis = restingOf(bits);
  // 〔R44·G2〕静息值**唯一出口＝十维**（`restingTenOf`：`restingOf` 九维＋端点表第十维 `emo_relief`）。
  // 改前这里直取 `restingOf(bits).resting`（九维）⇒ 与读侧派生视图（`deriveSnapshotView` → `emotionInitOfBits`，R44 起十维）
  // 比维数时必不一致 ⇒ `/turn` 首轮就抛「维与轴给的不一致」。两处都走同一个出口，口径只有一份。
  const ten = restingTenOf(bits);
  // `f2`：感情基线的种子改由 `affectionBaseOf(bits)` 给（与静息同一套「整套输入→加权组合」）。
  const affectionSeed = affectionSeedOf(bits);
  const character = before.character as Record<string, unknown>;
  const prior = numbers(character[EMOTION_RESTING_FIELD]);
  if (prior !== undefined && Object.keys(prior).length > 0) {
    const seen = Object.keys(prior).sort().join('／'), axes = Object.keys(ten.resting).sort().join('／');
    if (seen !== axes) throw new Error(`[snapshot-entry] 内存断面 character.${EMOTION_RESTING_FIELD} 维与轴给的不一致：断面 ${seen}／轴 ${axes}（静息值只由轴给，不一致即报错、不合并）`);
  }
  const emotion = assertTwoValues(copyOnce(ten.resting, numbers(character.emotion)), '情绪');
  const affectionOwn = snapshotAffectionBase(character, affectionSeed);
  // 〔R49·三〕读入边界：断面的**感情当前值**逐维按 `PARAM_RANGE_BANDS` 校验（负控制 intimacy=2／trust=−2／
  // commitment=−5 必须在这里抛，点名维与允许区间）。改前只把区间抄进 `affection-state.ts` 的 `bounds`、
  // 从不校验（审计 §二⑤：`intimacy=2` 原样被收下）。本行只判不改。
  const affectionCurrent = numbers(character.affection);
  if (affectionCurrent !== undefined) assertAffectionValuesWithinBand(affectionCurrent, '断面 character.affection（读入边界）');
  const affection = assertTwoValues(copyOnce(affectionOwn.base, affectionCurrent), '感情');
  // `B2`：**只写状态**（当前值）；两个不变块不塞进 `character`（写盘前会被派生块清单摘掉，塞了只会误导消费侧）。
  const next: Record<string, unknown> = { ...before.character, emotion: emotion.current, affection: affection.current };
  const gaps = [
    ...axis.pending.map((id) => `情绪「${id}」：无轴依据（预设待定）⇒ 静息值不给值、当前值不代拟`),
    ...ten.gaps.map((gap) => `静息｜${gap}`),
    ...emotion.gaps.map((gap) => `情绪｜${gap}`), ...affection.gaps.map((gap) => `感情｜${gap}`),
    // `f2`：种子来源留痕（只在视图没给该块、用种子顶的那一次出现）。带值不在此重写（归数据件）。
    ...(affectionOwn.seeded ? [`感情｜基线来源＝${SNAPSHOT_AFFECTION_SOURCE}:affectionBaseOf(${bits.join('')})（整套输入加权组合，Σ|w| 归一化不绕；带 [floor, band] 取数据件 affection-weights.json）${String(Object.keys(affection.base).length)} 维`] : []),
  ];
  return { snapshot: { ...before, character: next as SnapshotCharacter }, gaps, resting: emotion.base, affectionBase: affection.base };
}

/**
 * `e3`：**世界形状从断面递进 s12**——s12 要的 `worldShape`（两维＋种子＋权重）**不再要求调用方传**：
 * 断面 `world` 块的两维经 `shapeOf` 得形状（描述／天气权重／事件池都在其中，本件不另算），种子原样取。
 * **缺一维／缺种子／两维非法 ⇒ 抛错并点名**（不拿默认形状顶；非法标签由 `shapeOf` 点名）。
 */
export function worldShapeOfSnapshot(s: Snapshot): { readonly shape: WorldShape; readonly seed: string } {
  const nature = s.world.nature ?? ''; const civ = s.world.civ ?? ''; const seed = s.world.seed ?? '';
  const lack = [...(nature === '' ? ['world.nature（自然）'] : []), ...(civ === '' ? ['world.civ（人文）'] : []), ...(seed === '' ? ['world.seed（种子）'] : [])];
  if (lack.length > 0) throw new Error(`断面缺世界形状，s12 无法产出：world 块缺 ${lack.join('、')}（世界形状由初始化确认写进断面 world 块；不拿默认形状顶）`);
  return { shape: shapeOf(nature, civ), seed };
}

/**
 * `s12`／`s4`：**断面世界块 → `worldBlock`**（`core/pipeline.ts:PipelineSnapshot.worldBlock` ← `perception/section-world.ts:SectionWorld`）。
 * 四格 `section`／`seed`／`weather`／`daypart` **逐字取断面 `world` 块同名格**（不重算文本、不发明值）；`anchor`
 * （世界锚点＝**她的创生日**，epoch 秒）**只认断面 `world.anchor`**：
 * - 该格在而非法（非 ≥0 整数）⇒ **真抛点名**（不拿 `now` 顶、不猜日期）；
 * - 该格不在、断面连 `character.archive.birthday`（创生日）也没有 ⇒ **真抛点名**（口径 2「无创生日就报错」，不拿 now 顶）；
 * - 该格不在、但有 `birthday`（日期串）⇒ **不传**，把缺项逐条交回（日期→epoch 的时区／时刻口径仓内未载，属 `RULES.md` §3
 *   技术判定 ⇒ 不换算、不猜；段 4 只产 k₀ 段，`世界预设库.md` L132「k₀ 常数 0」）。
 * 注：`core/snapshot.ts` 的写回是**合并写**（`writeSnapshot` → `mergeSnapshot(file, ordered(snapshot))`，只覆盖 `ordered` 给出的键）
 * ⇒ 外部写进断面的 `world.anchor` 会在轮末**存活**（本单实测：副本断面写 anchor 后跑 `runSnapshotTurn`，盘上 `world` 仍 10 键含
 * `anchor`，见 `_tmp/p/verify3.mjs` F）。缺的不是写回通路，是**值本身**（谁写／日期串怎么换算＝裁定项）。
 */
export function worldBlockOfSnapshot(s: Snapshot): { readonly block: SectionWorld; readonly gaps: readonly string[] } {
  const w = s.world as SnapshotWorld & { readonly anchor?: unknown };
  const block: Record<string, string | number> = {};
  for (const key of ['section', 'seed', 'weather', 'daypart'] as const) {
    const value = w[key];
    if (typeof value === 'string' && value.trim() !== '') block[key] = value;
  }
  const anchor = w.anchor;
  if (anchor === undefined) {
    // 口径 2：`worldAnchor` 取**她的创生日**。断面里创生日只有 `character.archive.birthday`（日期串，如 `2006-03-04`）；
    // 日期→epoch 秒要**时区＋时刻**两条口径（`RULES.md` §3：换算属技术判定，归裁定方，非本件可自定）⇒ **不换算、不猜**。
    // 反证（本单实测，见 `_tmp/p/probe-anchor.mjs`）：按仓内最近的同式（`cli/stage5.ts` L102 `Date.UTC(日) − 偏移×3600`）
    // ＋`core/world/daypart.ts` 默认 UTC+8 折算，s12.weather 会由断面已确认的「雾」翻成「多云」——那是**覆写世界状态**，
    // 不是「只补入参」，故不自选该口径。
    const archive = s.character['archive'];
    const birthday = isObj(archive) ? archive['birthday'] : undefined;
    if (typeof birthday !== 'string' || birthday.trim() === '') {
      throw new Error('断面缺世界锚点（她的创生日）：world.anchor 与 character.archive.birthday 都没有 ⇒ 报错点名（口径 2「无创生日就报错」）；不拿 now 顶、不猜日期');
    }
    return { block: block as SectionWorld, gaps: [`世界锚点（她的创生日，epoch 秒）：断面 world 块无 anchor，创生日只有 character.archive.birthday＝${birthday}（日期串）；日期→epoch 的时区／时刻口径仓内未载（RULES.md §3 换算归裁定）⇒ 不换算、不猜、不拿 now 顶（段 4 只产 k₀ 段；世界预设库.md L132）`] };
  }
  if (typeof anchor !== 'number' || !Number.isInteger(anchor) || anchor < 0) {
    throw new Error(`断面 world.anchor（她的创生日，epoch 秒）必须是 ≥0 的整数，收到 ${String(anchor)} ⇒ 不拿 now 顶、不猜日期`);
  }
  return { block: { ...block, anchor } as SectionWorld, gaps: [] };
}

/**
 * `s7`：**感情静息值只由入口给**——口径 2：`affection.resting ← character.affectionBase`（断面现成，`aff_*` 六维）。
 * 段 7 侧（`core/numeric/affection-state.ts`）已改成**按六维值直取**（六维初值＝入参、区间＝`param-ranges` 按维、
 * θ／C／r／β／k＝已批表）——**不再认任何「类」**（`preset-library.json` 的「八类」整块已删）。故本常量只描述
 * 「段 7 仍未产出」这一事实，不预设原因：缺 `affectionBase`／六维里有非有限数／上游 s5–s6 缺依据 ⇒ 都会落到这里。
 * **不拿 `emotionResting` 顶 `affectionBase`**（口径 2；两份值的维名不同，顶了只会被段 7 点名缺项）。
 */
export const AFFECTION_S7_GAP = '感情静息值（段 7 的 `affection.resting`）：已按口径接断面 `character.affectionBase`（六维 `aff_*`，**断面该字段是唯一来源**；入口不再拿预设六维覆盖已存在的基线，也不拿 `emotionResting` 顶）；段 7 仍未产出 ⇒ 逐条看 `s7` 读数的缺口（缺 `character.affectionBase` 的哪一维／六维里有非有限数／或上游 s5 评价、s6 情绪未产出）';

/**
 * 断面 → `runPipeline` 入参：`appraisal`（六维＋`appr_importance`）＋ **`feed` 本单补的递参**
 * （`emotion`：断面 `character.emotion` 的当前值 ＋ 静息/区间/衰减率/β/k；`affection.resting`：断面 `character.affectionBase` 六维）。
 * `w3` **默认走断面**：`classId`＋`preset-gen/v2` 的 26 值＋3 待定（`preset-feed.ts`），**不再按类查 S4 表**；
 * 断面缺 `classId`（老数据）⇒ **抛错并提示重新初始化**，不默认某类。**`X1` 单：按类查 `s4-defaults.json` 的旧路已删**
 * （`--class` 显式给 `emotionClass` ⇒ **抛错点名**，不再静默换一套静息值）；静息值只有 `restingOf` 一条来路。
 * 显式直通的 `emotion`／`affection` 不被覆盖。
 * `presetRaw`＝入口**在任何写之前**读到的断面预设（`readSnapshotPreset`）；缺 classId 时这里拿不到它 ⇒ 抛。
 */
export function snapshotBlocks(s: Snapshot, emotionClass?: string, presetRaw?: SnapshotPreset & Partial<Pick<SnapshotPresetFromDisk, 'pendingFile' | 'pendingMismatch'>>): SnapshotBlocks {
  const appraisal = numbers(s.character.appraisal); const importance = appraisal?.['appr_importance'];
  const blocks: Partial<EntryPipelineInput> = { ...(importance === undefined ? {} : { appraisal: { dims: appraisal ?? {}, importance } }) };
  const current = numbers(s.character.emotion) ?? {};
  if (emotionClass !== undefined) throw new Error(`[snapshot-entry] 按类查 S4 表的旧递参路已删（--class ${emotionClass}，X1 单实现）：情绪静息值只由 preset-gen:restingOf 给；去掉 --class 后重跑（断面缺 classId 见 classIdError 的提示）`);
  if (presetRaw === undefined) throw new Error('断面预设未读（snapshotBlocks 缺 presetRaw）：入口须先 readSnapshotPreset(file)——不默认任何一类');
  const filled = presetParams(presetRaw, current);
  // 断面路读出预设身份（类／版本／待定）⇒ 一起回交，供入口打印「这轮的值从哪来」。
  const preset: SnapshotBlocks['preset'] = { classId: filled.classId, version: filled.version, pending: filled.pending };
  // 口径 2 的来源：`affection.resting ← character.affectionBase`（断面现成）。缺／非数值 ⇒ 点名，不拿 `emotionResting` 顶。
  // 注：`affectionBase` 不在 `SnapshotCharacter` 类型里（`core/snapshot.ts` 的 `CHARACTER_SECTIONS` 未收，写域外）⇒ 按键读。
  const affectionBase = numbers((s.character as Record<string, unknown>)[AFFECTION_BASE_FIELD]);
  const affectionLack = affectionBase === undefined || Object.keys(affectionBase).length === 0
    ? ['感情静息值（段 7 的 `affection.resting`）：断面 `character.affectionBase` 缺／非数值 ⇒ 不拿 `emotionResting` 顶（六维 `aff_*` 只能由断面给）'] : [];
  // `f2`：盘上那份待裁名与数据件现算不符时**如实报出**（事实不隐藏）——但不据此 5xx：待裁名以数据件为准。
  const mismatch = presetRaw.pendingMismatch ?? null;
  const pendingNote = mismatch === null ? []
    : [`断面 ${PRESET_FIELD}.pending 的盘上抄录与数据件现算不符：盘上 ${String(mismatch.file.length)} 项（${mismatch.file.join('／') || '无'}）≠ 现算 ${String(mismatch.expected.length)} 项（${mismatch.expected.join('／')}）⇒ 本轮待裁名取**数据件现算**（app/data/preset-axis.json 是唯一事实源）；盘上那份只作留痕，不据此报错`];
  return {
    blocks: {
      ...blocks,
      ...(filled.emotion === undefined ? {} : { emotion: filled.emotion }),
      // 口径 2：段 7 的 `affection.resting` ← 断面 `character.affectionBase`（六维现成）。段 7 只读 `resting`；
      // 情绪侧那十维（`emo_*`）**不喂段 7**（`feed` 的 `affectionResting` 已撤：维名不同，喂了只会被点名缺项）。
      // `emotion` 是该输入类型的必填位，原样给断面当前情绪（本段不读它，不造值）。
      ...(affectionBase === undefined ? {} : { affection: { emotion: current, resting: affectionBase } }),
    },
    gaps: [...filled.gaps, ...affectionLack, ...pendingNote, memoryFeedGap()],
    preset,
  };
}

/** 写回：`readings` 的有产值 → **内存断面**（没有的不写、不补 0）；映射不上的记 `gaps`。
 *  ⚠️ `B2`：派生块（`character.expression`／世界 `weather`／`daypart`／`section`／`gaps` 等）在这里仍进**内存断面**
 *  ——它们供本轮消费方（回合总装取 `where.weather`、`turnContextOf` 指纹）与打印；**落盘面**由 `writePayloadOf` 摘掉。 */
export function readingsToSnapshot(before: Snapshot, result: PipelineResult, at: Timestamp): Snapshot {
  const character: Record<string, unknown> = { ...before.character }; const world: Record<string, unknown> = { ...before.world };
  const gates: Record<string, unknown> = { ...before.gates }; const gaps: string[] = []; const filled: string[] = [];
  // 〔R03〕**十维 s6 的取值面是 `levels`**（改前读九维时代的 `values` ⇒ 切到 `emotion10` 后恒 `undefined`
  // ⇒ `character.emotion` 每轮都写不上 ⇒ 下一轮的 `emotion9.state` 没有上轮水平可读）。当轮瞬时惊讶加回
  // `emo_surprise` 一位（与「瞬时维只存在于当轮这一份取值」同口径，`core/pipeline.ts:1356-1358`）。
  /* 〔下一轮入参〕写回快照的是**下一轮要读的那份**：`s6.nextState.levels`（轮末 `clearInstant` 之后，
   * `emo_relief` 已按所有者口径归零——「舒缓单轮生效，下一句重判，不保留状态」）。
   * 没有 `nextState` 才退回当轮 `levels`（与改前逐字相同）。 */
  const emoRaw = field(field(producedOf(result, 's6'), 'nextState'), 'levels') ?? field(producedOf(result, 's6'), 'levels');
  const surprise = field(producedOf(result, 's6'), 'instantSurprise');
  const emo = numbers(isObj(emoRaw) && typeof surprise === 'number' && Number.isFinite(surprise)
    ? { ...emoRaw, emo_surprise: surprise } : emoRaw);
  if (emo !== undefined && Object.keys(emo).length > 0) { character['emotion'] = emo; filled.push('character.emotion'); } else gaps.push('本轮 character.emotion 缺依据：s6 未产出（评价／情绪参数未给）');
  const aff = numbers(field(field(producedOf(result, 's7'), 'step'), 'after'));
  // 〔R49·三〕写入边界：段 7 交出的六维在落进断面之前逐维校验（越界即抛、点名维与允许区间；
  // 不许「算出来的坏值」被静默收进断面，下一轮再当合法基线用）。
  if (aff !== undefined) assertAffectionValuesWithinBand(aff, '段 7 step.after（写入边界 → 断面 character.affection）');
  if (aff !== undefined && Object.keys(aff).length > 0) { character['affection'] = aff; filled.push('character.affection'); } else gaps.push('本轮 character.affection 缺依据：s7 未产出');
  const derived: Record<string, number> = {}; const rows = producedOf(result, 's3');
  if (Array.isArray(rows)) for (const row of rows) {
    if (!isObj(row) || row['status'] !== 'computed' || typeof row['value'] !== 'number') continue;
    const id = String(row['id']); const name = id === 'emo_valence' ? 'valence' : id === 'emo_ambivalence' ? 'ambivalence' : id === 'emo_arousal' ? 'arousal' : undefined;
    if (name !== undefined) derived[name] = row['value'] as number;
  }
  if (Object.keys(derived).length > 0) { character['derived'] = derived; filled.push('character.derived'); } else gaps.push('本轮 character.derived 缺依据：s3 三量（emo_valence／emo_ambivalence／emo_arousal）均未 computed');
  const dims = numbers(field(producedOf(result, 's5'), 'dims')); const importance = field(producedOf(result, 's5'), 'importance');
  if (dims !== undefined && typeof importance === 'number') { character['appraisal'] = { ...dims, appr_importance: importance }; filled.push('character.appraisal'); } else gaps.push('本轮 character.appraisal 缺依据：s5 未产出');
  const profile = field(producedOf(result, 's11'), 'profile'); const expression: Record<string, number | string> = {};
  for (const key of ['actionDensity', 'metaphorTemperature', 'selfDisclosure', 'initiative', 'addressForm']) { const v = field(profile, key); if (typeof v === 'number' || typeof v === 'string') expression[key] = v; }
  if (Object.keys(expression).length > 0) { character['expression'] = expression; filled.push('character.expression'); gaps.push('character.expression.sentenceLength 缺依据：六维句长是区间，§二示例是字符串「短句」（对应未载）'); } else gaps.push('本轮 character.expression 缺依据：s11 未产出');
  const library = field(producedOf(result, 's8'), 'library');
  if (Array.isArray(library)) { character['memory'] = { ...(isObj(character['memory']) ? character['memory'] as Record<string, unknown> : {}), count: library.length }; filled.push('character.memory'); gaps.push('character.memory.recent 缺依据：条数上限未载（本单只写 count）'); } else gaps.push('本轮 character.memory 缺依据：s8 未产出');
  // 段 12 世界：**世界形状 ⇒ 该时刻的世界状态**（`worldAt`）每轮刷新到断面 `world` 块；
  // `section` ＝ 段 4 感知产出（**不是世界原文**），进注入的就是这一段。
  const brief = producedOf(result, 's12');
  if (isObj(brief)) { for (const key of ['nature', 'civ', 'seed', 'weather', 'daypart', 'section']) { const v = brief[key]; if (typeof v === 'string') world[key] = v; } filled.push('world'); } else gaps.push('本轮 world 缺依据：s12 未产出（世界形状未给：初始化确认写下的 world 块）');
  const decision = field(producedOf(result, 's15'), 'decision'); const verdict = field(decision, 'result'); const code = field(decision, 'code');
  if (typeof verdict === 'string' && typeof code === 'string') { gates['wall'] = { ...(isObj(gates['wall']) ? gates['wall'] as Record<string, unknown> : {}), verdict, reason_code: code }; filled.push('gates.wall'); gaps.push('gates.wall.filter 缺依据：WallDecision 无对应字段（对应未载）'); } else gaps.push('本轮 gates.wall 缺依据：s15 未产出');
  // 上一轮 `gaps` 只保留**仍未填上**的结构缺项（`本轮 …` 是逐轮诊断，不跨轮累积）；读侧的 `withGaps` 会重算
  // 结构缺项 ⇒ 同一句可能出现两次，这里按原串去重（不丢项）。
  const prior = before.gaps.filter((g) => !g.startsWith('本轮 ') && !['turn', 'at', ...filled].some((path) => g.includes(path)));
  const merged = [...prior, ...gaps];
  // §六-1「跑两回合：第二回合开始时读到的断面 turn == 1」⇒ 首次写（`turn` 缺）即为第 1 回合。
  return { schema: SNAPSHOT_SCHEMA, at, turn: (before.turn ?? 0) + 1, character: character as SnapshotCharacter, world: world as SnapshotWorld, gates: gates as SnapshotGates, gaps: merged.filter((g, index) => merged.indexOf(g) === index) };
}

/**
 * 〔H258〕**漂移结果的持久化**：把本轮 `driftOf` 的产出写进断面 `character.restingDrift`（`core/snapshot.ts:ordered`
 * 单独搬这一行 ⇒ 真的落盘），并把漂移侧的缺口／夹住登记并进本轮 `gaps`（供读数与回合总装看见）。
 *
 * 记录里逐字写明 `basis:'init+current-drift'`：下一轮读到它只作**留痕**（知道上一轮染到哪），
 * **不拿它当下一轮的底**——再算时的底永远是初值（`entry-pipeline.ts:withRestingDrift` 的入参口径）。
 * `run.restingDrift === undefined`（没做漂移）⇒ 断面原样返回（不造空块，与改前逐字相同）。
 */
export function withRestingDriftRecord(after: Snapshot, run: EntryPipelineRun): Snapshot {
  const drift: DriftResult | undefined = run.restingDrift;
  if (drift === undefined) return after;
  const record: Record<string, unknown> = {
    version: RESTING_DRIFT_VERSION,
    basis: 'init+current-drift',
    dims: Object.keys(drift.rest).length,
    drift: drift.drift,
    rest: drift.rest,
    gaps: drift.gaps,
    clamped: drift.clamped,
  };
  const extra = run.driftGaps ?? [];
  const gaps = [...after.gaps, ...extra].filter((g, index, all) => all.indexOf(g) === index);
  return { ...after, character: { ...after.character, restingDrift: record } as SnapshotCharacter, gaps };
}

/* ── `B2` 停写派生：写入侧只落**输入与状态** ──────────────────────────────────────────────────
 * 口径（`app/data/param-registry.json` 的 `droppable` ＋ `core/derive/slim.ts`）：
 *   · 落盘＝`schema`／`classId`／`preset.version`／`preset.pending`／`character.archive`／`character.emotion`（状态）／
 *     `character.affection`（状态）／`character.memory.count`／世界四项（`nature`／`civ`／`seed`／`seedSource`）／`at`／`turn`；
 *   · 不落盘＝`DERIVED_SNAPSHOT_BLOCKS` 那 11 个块（53 条叶子）：读侧用 `applySnapshotView` 按 `classId`＋世界种子＋状态现算补回。
 * 本段的三个函数都不新造值：`writePayloadOf` 只**摘键**，`withSnapshotView` 只**补回**（调 B1 的视图），
 * `presetOfSnapshot` 只**转读**（老断面照旧走 `readSnapshotPreset`）。
 */
/** 删一个 `a.b.c` 路径（父块不在 ⇒ 什么都不做；不建块、不补值）。 */
function deletePath(root: Record<string, unknown>, path: string): void {
  const keys = path.split('.');
  let node: unknown = root;
  for (const key of keys.slice(0, -1)) { if (!isObj(node)) return; node = node[key]; }
  if (isObj(node)) delete node[keys[keys.length - 1] as string];
}

/** 删路径后把**因此变空的父块**一并删掉（`character.proactive` 里只装读数时会剩一个 `{}`）；
 *  `character`／`world`／`gates` 这些第一层块本身不删（它们还装状态）。 */
function deleteEmptyAncestors(root: Record<string, unknown>, path: string): void {
  const keys = path.split('.');
  for (let end = keys.length - 1; end >= 2; end -= 1) {
    const node = blockAt(root, keys.slice(0, end).join('.'));
    if (!isObj(node) || Object.keys(node).length > 0) break;
    const parent = blockAt(root, keys.slice(0, end - 1).join('.'));
    if (!isObj(parent)) break;
    delete parent[keys[end - 1] as string];
  }
}

/**
 * **写盘面**：入参是内存断面（含视图补回的派生块），返回**只留输入与状态**的同一份。
 * 逐条删 `DERIVED_SNAPSHOT_BLOCKS`；`gaps` 也删（`writeSnapshot` 的 `ordered` 恒带该键，`undefined` 由 JSON 序列化丢弃，
 * 故盘上不出现 `gaps` 键）。**不写盘、不合并、不补值** —— 写仍只走 `core/snapshot.ts:writeSnapshot`。
 */
export function writePayloadOf(s: Snapshot): Snapshot {
  // **深拷贝**再摘键：入参是**内存断面**（`after`），回合总装（`atomOf`／`turnContextOf`）在写盘**之后**还要用它；
  // 浅拷贝会让 `deletePath` 删到同一份嵌套对象上（`character.proactive` 之类），把内存面也改掉。
  // 断面全是 JSON 值（`at` 是 `{__kind, epochSeconds}`）⇒ 用 JSON 往返做深拷贝。
  const out = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  for (const path of DERIVED_SNAPSHOT_BLOCKS) { deletePath(out, path); deleteEmptyAncestors(out, path); }
  delete out['gaps']; // ⇒ `ordered()` 里 `gaps: undefined` ⇒ 不落盘
  return out as unknown as Snapshot;
}

/**
 * **盘上剪派生**（`R2`）：`writeSnapshot` 是**合并写**（`core/snapshot.ts:mergeSnapshot` 只覆盖 patch 里给出的键，
 * `undefined` 直接跳过）⇒ 只把派生键从**待写面**摘掉（`writePayloadOf`）**删不掉盘上早先落下的旧键**：
 * 旧派生块会原样存活，下一轮再被读到／再被改写（`turn≥1` 的断面上一轮落过就永远落着）。
 * 本函数按**同一份清单**（`DERIVED_SNAPSHOT_BLOCKS`）把盘上现存的这些路径删掉，并把因此变空的父块一并删掉
 * （只删 `character.*`／`world.*` 这两层里的空块；顶层键不删）。原子写（`.tmp` → `rename`）＋写后回读逐字校验，
 * 与 `core/snapshot.ts:writeAtomic` 同口径（本件不新增写入口，只是把**同一份断面**的派生键清干净）。
 * 返回被剪掉的路径（写入证据；没剪就返回空数组，不写盘）。
 */
export function pruneDerivedOnDisk(file: string): readonly string[] {
  if (!existsSync(file)) return [];
  const raw = readSnapshotRaw(file);
  if (raw === null) return [];
  const pruned = DERIVED_SNAPSHOT_BLOCKS.filter((path) => blockAt(raw, path) !== undefined);
  if (pruned.length === 0) return [];
  for (const path of pruned) {
    deletePath(raw, path);
    // 变空的父块一并删（`character.proactive` 里只放读数时会剩一个 `{}`）；`character`／`world` 本身不删。
    deleteEmptyAncestors(raw, path);
  }
  const text = `${JSON.stringify(raw, null, 2)}\n`;
  writeFileSync(`${file}.tmp`, text, 'utf8');
  renameSync(`${file}.tmp`, file);
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`剪派生块后回读不一致（${file}）：落盘 ${back.length} 字符 ≠ 待写 ${text.length} 字符`);
  return pruned;
}

/**
 * **读侧消费口**：原始断面对象 →（视图现算补回）→ 内存断面。派生块在文件里不存在（瘦身）时由
 * `core/derive/snapshot-view.ts:applySnapshotView` 按 `classId`＋世界四项＋`at`＋状态算回；文件里若仍带着老派生块
 * （老断面／别的写入口留下的），视图值**覆盖**它们（同一份清单、同一套算式）。`gaps` 取视图的（派生，不入盘）。
 */
export function withSnapshotView(s: Snapshot, raw: Record<string, unknown>): Snapshot {
  const filled = applySnapshotView(raw);
  const character = isObj(filled['character']) ? filled['character'] as SnapshotCharacter : s.character;
  const world = isObj(filled['world']) ? filled['world'] as SnapshotWorld : s.world;
  const gaps = Array.isArray(filled['gaps']) ? (filled['gaps'] as unknown[]).filter((g): g is string => typeof g === 'string') : s.gaps;
  return { ...s, character, world, gaps };
}

/**
 * `f2`：断面预设身份 **＋ 盘上那份待裁名的留痕**（`pendingFile`／`pendingMismatch`）。
 * 待裁名（`pending`）**永远取数据件现算**（`presetOf(classId).pending` ← `app/data/preset-axis.json`）；
 * 盘上 `preset.pending` 是数据件的**抄录**（`core/derive/slim.ts:INPUT_STATE_PATHS` 原话「数据件抄录」）⇒
 * 抄录陈旧只留痕、不报错，与 `adapters/init-state.ts`／`init-status.ts` 同一口径。
 */
export interface SnapshotPresetFromDisk extends SnapshotPreset {
  /** 盘上那份抄录（原样，不修、不补、不并）。 */
  readonly pendingFile: readonly string[];
  /** 盘上抄录 ≠ 数据件现算时为两侧原值；相等（或老断面路径）为 `null`。 */
  readonly pendingMismatch: { readonly file: readonly string[]; readonly expected: readonly string[] } | null;
}

/**
 * `w3`／`B2`：断面预设**身份＋值**。老断面（盘上有 `preset.values`）→ 既有口径 `readSnapshotPreset`（校验 26／3）；
 * 瘦身后（盘上只有 `preset.version`／`preset.pending`）→ 值由 `deriveSnapshotView(inputsOfSnapshot(raw)).preset.values`
 * **现算**，身份（`classId`／`version`）仍读盘、**待裁名改由数据件现算**（`pendingJudged`）。缺 `classId` ⇒ 同一句报错（带 `preset-classId-missing` 码）。
 */
export function presetOfSnapshot(file: string): SnapshotPresetFromDisk {
  const raw = readSnapshotRaw(file);
  if (raw === null) throw classIdError(file, '断面文件不存在＝初始断面');
  const preset = isObj(raw[PRESET_FIELD]) ? raw[PRESET_FIELD] as Record<string, unknown> : undefined;
  const diskValues = preset === undefined ? undefined : preset['values'];
  if (isObj(diskValues) && Object.keys(diskValues).length > 0) {
    // 老断面（盘上还带 `preset.values`）走既有口径 `readSnapshotPreset`（26 值／待定条数那两道闸都不在本单写域）。
    const legacy = readSnapshotPreset(file);
    return { ...legacy, pendingFile: legacy.pending, pendingMismatch: null };
  }
  const classId = raw[CLASS_ID_FIELD];
  if (typeof classId !== 'string' || classId === '') throw classIdError(file, classId === undefined ? '老数据无该字段' : `值不可用：${String(classId)}`);
  const reinit = '请重新初始化：七屏 1–4 写草稿 → 「确认」一次原子提升为 snapshot.json（`adapters/draft-store.ts`）';
  if (preset === undefined) throw new Error(`断面缺 ${PRESET_FIELD}（${file}）：${reinit}`);
  const version = preset['version'];
  if (version !== DRAFT_PRESET_VERSION) throw new Error(`断面 ${PRESET_FIELD}.version 不是 ${DRAFT_PRESET_VERSION}（${file}）：${String(version)}；${reinit}`);
  const judged = pendingJudged({ file, classId, onDisk: preset['pending'] });
  const values = deriveSnapshotView(inputsOfSnapshot(raw)).preset.values;
  if (Object.keys(values).length !== PRESET_VALUE_COUNT) throw new Error(`[snapshot-entry] 现算 preset.values 条数 ${String(Object.keys(values).length)} ≠ ${String(PRESET_VALUE_COUNT)}（${file}）：视图与常量口径不一致`);
  return { classId, version, values, pending: judged.pending, pendingFile: judged.pendingFile, pendingMismatch: judged.pendingMismatch };
}

/** `f2`：**待裁名按数据件判**（`preset.pending` 是 `preset-axis.json` 的**抄录**，见 `core/derive/slim.ts:INPUT_STATE_PATHS`；
 *  `core/init/preset-gen.ts:PRESET_PENDING_COUNT` 也现算自该数据件，不写死条数）。故：
 *  - **形状坏**（不是字符串数组）⇒ 抛；
 *  - **含数据件不认识的 id**（既不在参数区间表、也不在数据件 pending）⇒ 抛并点名——名字不能凭空多出；
 *  - **只是抄录陈旧**（条数／内容与现算不符，如旧断面仍把 `emo_surprise` 记作待定）⇒ **不据此报错**
 *    （与 `adapters/init-state.ts`／`init-status.ts` 同一口径：待裁名取数据件现算，文件那份原样留痕），
 *    判据仍然取**数据件现算**那份。
 */
function pendingJudged(input: { readonly file: string; readonly classId: string; readonly onDisk: unknown }): {
  readonly pending: readonly string[];
  readonly pendingFile: readonly string[];
  readonly pendingMismatch: { readonly file: readonly string[]; readonly expected: readonly string[] } | null;
} {
  const expected = presetOf(input.classId.split('') as Pole[]).pending;
  const known: ReadonlySet<string> = new Set([...PARAM_RANGE_BANDS.map((band) => band.id), ...expected]);
  const onDisk = input.onDisk;
  if (onDisk === undefined) return { pending: expected, pendingFile: [], pendingMismatch: { file: [], expected } };
  if (!Array.isArray(onDisk) || onDisk.some((id) => typeof id !== 'string' || id === '')) {
    throw new Error(`断面 ${PRESET_FIELD}.pending 不是字符串数组（${input.file}）：${JSON.stringify(onDisk)}`);
  }
  const filePending = onDisk as readonly string[];
  const unknown = filePending.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    throw new Error(`断面 ${PRESET_FIELD}.pending 含数据件不认识的项（${input.file}）：${unknown.join('／')}；` +
      `待裁名只有数据件 \`app/data/preset-axis.json\` 的 pending（现 ${String(expected.length)} 项：${expected.join('／')}）＋参数区间表里的维——名字不能凭空多出；` +
      '请重新初始化：七屏 1–4 写草稿 → 「确认」一次原子提升为 snapshot.json（`adapters/draft-store.ts`）');
  }
  const same = filePending.length === expected.length && expected.every((id) => filePending.includes(id));
  return { pending: expected, pendingFile: filePending, pendingMismatch: same ? null : { file: filePending, expected } };
}

/** `B2`：主动表达率配置读盘（同 `adapters/proactive-refresh.ts` 的默认路径；缺／坏 ⇒ 抛，不补默认值）。 */
function proactiveConfigOf(file: string = PROACTIVE_CONFIG_FILE): ProactiveRateConfig {
  if (!existsSync(file)) throw new Error(`刷新主动表达率缺文件（不补默认值）：${file}`);
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as ProactiveRateConfig; }
  catch (error) { throw new Error(`刷新主动表达率读到坏 JSON（${file}）：${(error as Error).message}`); }
}

/** 入口侧依赖：`snapshotFile` 缺省＝§一 的单一文件（只给自跑／测试换路径）。
 *  `turnFiles`（`f2`）：回合总装的两个落点覆盖（缺省＝真实运行目录；只给自跑换路径）。 */
export interface SnapshotTurnDeps extends EntryPipelineDeps {
  readonly snapshotFile?: string; readonly turnFiles?: { readonly memoryFile?: string; readonly turnsDir?: string };
  /** `w1`：**写侧总装**的可注入面（路径／压缩模型／读侧交回的名次结果／时刻／宿主给的 deadline）。缺省＝真实运行目录。 */
  readonly writeSide?: WriteSideDeps;
  /**
   * 〔R77〕**这一轮的世界行**（`core/perception/world-line.ts:worldLineOf` 的 `text`）。
   *
   * 为什么要有这个口：断面里存的 `world.section` 是**初始化那一刻**算出来的（改前还带「自然＝…｜人文＝…」），
   * 而 R77 起世界行必须**每轮按现实重算**（位置／天气／时段：同步＝现实天气＋城市；不同步＝马尔可夫链＋不报地名）。
   * 给了 ⇒ 覆盖断面的 `world.section` 再进 s4／s12／提示词第七段；不给（缺省）⇒ 与改前逐字相同。
   * 返回 `null` ⇒ 这一轮不改写（调用方拿不到线时），不拿假值顶。
   */
  readonly worldLine?: () => string | null;
}
/** `snapshotBlocks` 的回交：段输入 ＋ 递参缺项 ＋（断面路才有）读到的预设身份 `{classId, version, pending}`。 */
export interface SnapshotBlocks { readonly blocks: Partial<EntryPipelineInput>; readonly gaps: readonly string[]; readonly preset?: { readonly classId: string; readonly version: string; readonly pending: readonly string[] } }
/** 一次「读→跑→写回」的全部证据（改了哪、写回什么）＋ `feedGaps`（递参缺项，逐条明示）＋ `preset`（这轮的值从断面哪段来）
 *  ＋ `twoValuesOnDisk`（`H2`：两份值的维数读数；`B2` 起不变块不落盘，读数为**视图现算**、落盘面只有当前值；旧开关路没有这几件）。 */
export interface SnapshotTurnRun extends EntryPipelineRun { readonly before: Snapshot; readonly after: Snapshot; readonly write: SnapshotWrite; readonly feedGaps: readonly string[]; readonly preset?: SnapshotBlocks['preset']; readonly twoValuesOnDisk?: readonly string[]; readonly turnAtom?: TurnAtomRecord; readonly writeSide?: WriteSideRun;
  /** `R2`：本轮写后从盘上**剪掉**的派生路径（`DERIVED_SNAPSHOT_BLOCKS` 命中项；空数组＝盘上本来就干净）。 */
  readonly derivedPruned?: readonly string[] }

/**
 * **〔R02〕感受层（`core/act-feel.ts`）的状态来源＝断面现成的两片**：
 * - `levels` ← `character.emotion`（情绪维 `emo_*`；回合开始时读到的是**上一轮末写回**的水平值）；
 * - `affection` ← `character.affection`（感情维 `aff_*`，同上）。
 *
 * 本件**只搬值、不改值**：缺哪维就缺着交出去，由 `core/act-feel.ts:missingStateOf` 点名、
 * 该段不发生（`s5.feelNotRun`），**不按 0 顶、不默认中性**（`core/pipeline.ts:1129-1132`）。
 * 为什么单独开口：`runSnapshotTurn` 与 `_tmp/r02` 的读数件必须走**同一份**组装（不各写一遍）。
 */
export function feelStateOfSnapshot(s: Snapshot): FeelState {
  return {
    levels: numbers(s.character.emotion) ?? {},
    affection: numbers(s.character.affection) ?? {},
  };
}

/** 入口唯一实跑点：回合开始读断面 → 断面打底（含本单递参）、调用方显式段覆盖 → `runPipeline` → 写回断面。 */
export async function runSnapshotTurn(deps: SnapshotTurnDeps, input: EntryPipelineInput): Promise<SnapshotTurnRun> {
  const file = deps.snapshotFile ?? SNAPSHOT_FILE;
  // `w3`／`B2`：**先读断面预设（`classId`／`preset`），再让任何东西写这份断面**——`refreshProactive` 与回合末写回都走
  // `core/snapshot.ts:writeSnapshot`，而它的 `withGaps`／`ordered` 不搬这两个键（写域外，见报告「未决」）。
  // 缺 `classId` 即在这一步**抛错并提示重新初始化**（不默认某类）。瘦身后盘上没有 `preset.values` ⇒ `presetOfSnapshot` 现算。
  const presetRaw = input.emotionClass === undefined ? presetOfSnapshot(file) : undefined;
  // `rate-wire`／`B2`：「用户发言前」事件——在**视图补全后的内存断面**上算一次主动表达率（不调模型、无定时器、只在这一轮开始时一次），
  // 结果随本轮写盘落 `character.proactive`（与 `refreshProactive` 同一纯函数；差别只在**读的是视图而非盘上的派生块**）。
  const readBase = readSnapshot(file, deps.clock);
  const rawBefore = readSnapshotRaw(file);
  // `B2`：**读侧消费口**——盘上只有输入与状态 ⇒ 派生块在此按视图**现算补回内存**（不写盘）。下游（s6／s7／s12 递参、
  // 回合总装取 `world.weather` 等）拿到的仍是全值，与本单之前的读法一致。
  const readRaw = rawBefore === null ? readBase : withSnapshotView(readBase, rawBefore);
  const beforeTurnAt = deps.clock.now();
  // 〔B-39〕五个派生量的自变量：四根人格轴由**断面原文**现读。
  // 读不全（例：旧断面没有 `initParams`）⇒ **不算率、不编中位人**：跳过这一次打点，并往 `gaps` 里如实记一条
  // （缺轴抛会打红整轮 `/turn`——那不是「报缺」而是「把报缺变成故障」，见报告 §四）。
  const axesRead = proactiveAxesOrGap(rawBefore);
  const stamp = axesRead.axes === null ? null : proactiveStamp({
    snapshot: readRaw, memory: readRateMemory(PROACTIVE_MEMORY_FILE), now: beforeTurnAt.epochSeconds,
    config: proactiveConfigOf(), event: 'before-turn', axes: axesRead.axes,
  });
  const read = stamp === null
    ? { ...readRaw, gaps: [...readRaw.gaps, `主动表达率这一轮没算（〔B-39〕缺人格轴，不按 0.5 顶）：${axesRead.gap ?? ''}`] }
    : withProactive(readRaw, stamp);
  // `g2` 接线：静息值／感情基线由视图给、当前值**拷贝一次**（`B2` 起两个不变块不落盘；s6 有产出时当前值照旧被覆盖）。
  const seeded = twoValuesOf(read, presetRaw); const before = seeded.snapshot;
  // `e3`：世界形状从**断面**读（两维＋种子＋权重）；缺即抛、点名 —— 不再要求调用方经 `feed.worldShape` 传。
  const worldShape = worldShapeOfSnapshot(before);
  // `s12`／`s4`：断面世界块 → `worldBlock`（四格逐字取；锚点只认断面 `world.anchor`，缺即点名、不拿 now 顶）。
  // 〔R77〕世界行**每轮按现实重算**（位置／天气／时段）：给了 `deps.worldLine` 就覆盖断面里那份（初始化的旧文本）。
  // 这一格只改**进管道的 worldBlock**，不改盘上断面（`world.section` 属派生块，`writePayloadOf` 不落它）。
  const storedWorldSection = worldBlockOfSnapshot(before);
  const freshWorldLine = deps.worldLine === undefined ? null : deps.worldLine();
  const worldSection = freshWorldLine === null || freshWorldLine.trim() === ''
    ? storedWorldSection
    : { ...storedWorldSection, block: { ...storedWorldSection.block, section: freshWorldLine.trim() } };
  const { blocks, gaps: feedGaps, preset } = snapshotBlocks(before, input.emotionClass, presetRaw); const current = numbers(before.character.emotion);
  // `feed`：断面 emotion 就是当前值（§二）⇒ 递参的 `current` 一律取断面；调用方显式给的 `emotion` 优先（不被覆盖）。
  const emotion = input.emotion ?? (blocks.emotion === undefined || current === undefined ? undefined : blocks.emotion);
  // `percept`：**上一轮的时刻**取自断面 `at`（判「新的变化」用；首轮缺 ⇒ 无参照）；`section`（五项断面）产品侧未全，
  // 只接受调用方经 `body.pipeline.percept` 显式给——**不在本件造值**（缺 ⇒ 段 4 记 missing 并点名）。
  const givenPercept = input.percept;
  const percept = givenPercept === undefined ? undefined
    : { ...givenPercept, previousAtEpochSeconds: givenPercept.previousAtEpochSeconds ?? (before.at === null ? null : before.at.epochSeconds) };
  // `worldShape` 由断面给（上面的 `worldShapeOfSnapshot`）；`entrySnapshot` 把它并进快照（`feed.worldShape` 若显式给则优先）。
  // 〔R02〕**断面感情当前值 → `affectionPrevious`**（snapshot 既有字段，`core/pipeline.ts:453-462` 的注）：
  // 回合开始读到的 `character.affection` 就是**上一轮 s7 交出的当前值**（本轮 s7 还没算）⇒ 语义逐字对上。
  // 两个消费点都在 s5 act 档之后：①人格／关系**逐维增益**的关系侧六轴（`core/act-modulate.ts:202` 的 `relationValues`，
  // `core/pipeline.ts:1170`）——不给 ⇒ 六轴全 `skipped`、增益恒 1；②s6 的趋近／疏离（H193）。本件只搬值、不改值。
  // 断面缺这份 ⇒ 不塞（s5 增益照旧 skipped、s6 记 `source:'missing'`，与改前逐字相同）。
  const affectionPrevious = numbers(before.character.affection);
  // 〔R03〕**段 7 的静息六维（`affection.resting`）供给**——`/turn` 跑通所必需的最小补线（不是区④的审查结论）。
  // 改前这条路只认断面 `character.affectionBase`（`snapshotBlocks` 的 `:215-217`／`:229`）；而 `B2` 起两个
  // 不变块**不落盘**（`twoValuesOf` 只把当前值塞回 `character`，见 `:124-125`）⇒ 产品断面里根本没有那一块 ⇒
  // `affection.resting` 收 `undefined` ⇒ s7 抛「感情维 aff_longing 取不到值」⇒ 组话缺感情六维 ⇒ `POST /turn` 500
  // （本单实测原文见 `_tmp/r03/turn-full.json`）。这里给的正是**读侧刚算出来的那一份**
  // （`seeded.affectionBase`＝`affectionBaseOf(classId)` 的产出，与 `snapshotBlocks` 想读的是同一个来源），
  // 不新造值、不按 0.5 顶；调用方显式给的 `affection` 仍然优先（`...input` 在后面展开）。
  const affectionBlock = blocks.affection !== undefined && blocks.affection.resting !== undefined
    ? blocks.affection
    : Object.keys(seeded.affectionBase).length === 0 ? blocks.affection
      : { ...(blocks.affection ?? { emotion: current ?? {} }), resting: seeded.affectionBase };
  const turnInput = { ...blocks, ...(affectionBlock === undefined ? {} : { affection: affectionBlock }), ...input, worldShape, worldBlock: worldSection.block, ...(emotion === undefined ? {} : { emotion }), ...(percept === undefined ? {} : { percept }), ...(affectionPrevious === undefined ? {} : { affectionPrevious }) } as EntryPipelineInput;
  // 〔H258〕**静息成长染色的装配输入**（本件是装配侧，`main` 侧不读文件）：
  // ① 染色表＝`app/data/resting-drift.json`（一次性装载；形状校验在纯函数件 `core/resting-drift.ts` 里）；
  // ② 感情当前值＝断面 `character.affection` 六维（**每轮会变** ⇒ 不能塞进 `initProducts`）；
  // ③ **初值／感情基础值显式给**（`seeded.resting`／`seeded.affectionBase`＝读侧视图按 `classId` 现算的那一份，
  //    也就是初始化侧 `restingTenOf`（R44 起十维）／`affectionBaseOf` 的产出）——**不拿盘上/上一轮染过的 `rest` 当底**，
  //    这是「以初值为底 ＋ 当前漂移」的结构性保证（不是靠调用顺序碰巧对）。
  const driftInputs = deps.restingDrift ?? {
    table: loadRestingDriftTable(),
    affectionCurrent: numbers(before.character.affection) ?? {},
    initRest: seeded.resting,
    affectionBase: seeded.affectionBase,
  };
  const run = await runEntryPipeline(
    // 〔R02〕**感受层的状态（`deps.actFeel`）＝断面现成两片**（见 `feelStateOfSnapshot` 的注）：
    // `character.emotion` → `levels`，`character.affection` → `affection`。给了 `deps.actFeel` ⇒ 调用方优先。
    { ...deps, ...(deps.actFeel === undefined ? { actFeel: feelStateOfSnapshot(before) } : {}), restingDrift: driftInputs },
    turnInput,
  );
  const after = withRestingDriftRecord(readingsToSnapshot(before, run.result, deps.clock.now()), run);
  // `B2`：**写盘只落输入与状态**——把派生块逐条摘掉再走既有原子写；`after` 仍是**内存全值**断面
  // （回合总装要 `world.weather`／`world.daypart` 等），落盘面与内存面自此分离。
  // `R2`：合并写删不掉盘上旧键 ⇒ 写后再按同一份清单把盘上残留的派生键剪掉（`pruneDerivedOnDisk`），
  // 否则「跑一轮 ⇒ 断面又多出派生块」这条病在**老断面**上照旧成立。
  const write = writeSnapshot(writePayloadOf(after), file);
  const derivedPruned = pruneDerivedOnDisk(file);
  // `B2`：两个不变块（`emotionResting`／`affectionBase`）**不再补写**——它们是派生（视图现算），盘上不落；
  // 旧写法在这里 `mergeSnapshot` 补一次并在盘上回读断言四份值齐（`assertTwoValuesInFile`），`B2` 起该断言的前提（不变块落盘）已不成立。
  // 现在的读数＝视图现算的维数（落盘面只剩当前值），供入口打印。
  const twoValuesOnDisk = presetRaw === undefined ? undefined : [
    `character.${EMOTION_RESTING_FIELD} ${String(Object.keys(seeded.resting).length)} 维／character.${AFFECTION_BASE_FIELD} ${String(Object.keys(seeded.affectionBase).length)} 维：` +
    '视图现算（`B2` 起不落盘；落盘面只有当前值 `character.emotion`／`character.affection`）',
  ];
  // `f2`：**回合总装（写回断面之后＝轮末）**——真调 `atomOf`（判冲击／唤醒并写回同一个 ctx）→ `appendAtoms`
  // （`app/runtime/memory.json` 的 `atoms[]`，写后不可改）→ `writeTurnContext`（`app/runtime/turns/<turn>.json`，留 50 轮）。
  // **失败真抛**（不静默跳过）：小抄或缓存写不下去时本轮整体报错，不让「跑成功了但没落盘」再漏出去。
  const turnAtom = recordTurnAtom(turnContextOf(after, run.result, input.sentence), deps.turnFiles);
  // `w1`：**写侧总装（轮末，紧接小抄追加之后）**——压缩到期就压并删对应小抄／跨日就巩固／读侧交回的名次结果就加固落盘。
  // 位置＝既有回合总装的轮末那一步之后（不新开入口）；`memory.json` 是本段唯一写目标（断面数值字段一字不动）。
  // `C1`（压缩执行层）：**宿主给的截止时刻必须转给写侧**。`input.deadline` 就是本轮宿主给的绝对时刻
  // （`TurnInput.deadline`；`/turn` 的 `deadlineEpochSeconds`／CLI 的 `--deadline` 同一份），写侧压缩要的
  // `WriteSideDeps.deadline` 就是它——改前只透传 `deps.writeSide`，产品 HTTP 入口不给 ⇒ 压缩恒被挡在
  // `localCompressModel` 的「缺 deadline ⇒ 本轮不压」分支上：`compressDue` 判 due=true 也不真压（静默跳过）。
  // 显式 `deps.writeSide.deadline` 仍然优先（CLI 路径原样）。
  const writeSide = await applyWriteSide(after, turnAtom, {
    ...(deps.turnFiles?.memoryFile === undefined ? {} : { memoryFile: deps.turnFiles.memoryFile }),
    ...(deps.turnFiles?.turnsDir === undefined ? {} : { turnsDir: deps.turnFiles.turnsDir }),
    ...(deps.writeSide ?? {}),
    deadline: deps.writeSide?.deadline ?? input.deadline.epochSeconds,
  });
  // 段 7 已接线：只有它这一轮没产出时，才把「为何没产」那一句并入入口 `gaps`（逐段错因细节已在 s7 读数里）。
  const s7Read = run.result.readings['s7'];
  return { ...run, before, after, write, feedGaps: [...seeded.gaps, ...feedGaps, ...worldSection.gaps, ...(s7Read?.status === 'produced' ? [] : [AFFECTION_S7_GAP])], ...(preset === undefined ? {} : { preset }), ...(twoValuesOnDisk === undefined ? {} : { twoValuesOnDisk }), turnAtom, writeSide, derivedPruned };
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * `w1` · 写侧总装（W1 单）—— 每轮写／闲时压／日切巩固／读后落盘
 *
 * 接线点全部在**既有回合总装**上（`runSnapshotTurn` 的轮末，紧接着 `recordTurnAtom`），不新开入口：
 *   ① 每轮末：`atomOf(ctx)` → `atoms[]`（**既有**：`turn-assembly.ts:recordTurnAtom` → `memory-store.ts:appendAtoms`；
 *      写盘失败由 `appendAtoms` 的 `writeFileSync`／`renameSync` **真抛**，本段不 catch）；
 *   ② 回合末判 `compressDue`（§3：空闲 ≥5 分钟／话题断开 >10 分钟；阈值取 `core/memory/compress.ts` 的文档原数）
 *      ⇒ 到期调 B4 压缩 ⇒ `entries[]` 落库 ⇒ **删对应小抄**（原件仍在 `turns/*.json`）；
 *   ③ 跨日（`day_rollover` 同义）⇒ `consolidateOnDiary`：当天被取过的回忆各再加固一次（M-06）；
 *   ④ 读侧交回的名次结果（`recallTaken`）⇒ `onRecall` ⇒ 写回 `memory.json`（同轮同条只记一次）；
 *   ⑤ 旧 3 条迁移：`memory-store.ts:migrateLegacyEntries`（按 B2 表；一次性、可重复执行，见报告）。
 * **不写断面数值字段**：本段只碰 `app/runtime/memory.json`（断面由调用方既有的 `writeSnapshot` 负责，`turn`／`at` 之外不予改动）。
 * **不派生、不自定数值**：系数全部来自 `app/data/evolution-params.json`（经 `core/memory/evolution.ts`）、日切与阈值来自
 * `app/data/refresh-config.json`；本地模型的 **deadline 由宿主给**（同 `cli/turn-local.ts` 口径：不自造预算）。
 * ══════════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * **缺省说明**（〔R23〕起**不再是真实端点**）：本机懒代理的**历史字面量**，只留作读代码时的对照。
 * 真实端点在运行时由 `adapters/model/dsh-config.ts` 取（env `DSH_LLM_BASE_URL` → DSH profile 的
 * `local-dsh.baseURL` → **抛 `dsh-model-config-missing`**）；本常量**任何调用点都不再使用**，也不许拿来兜底。
 */
export const LOCAL_MEMORY_MODEL_ENDPOINT = 'http://127.0.0.1:8089/v1/chat/completions';

/** 写侧总装的可注入面（缺省＝真实运行目录；模型／名次结果／时刻只在自跑与读侧接线时给）。 */
export interface WriteSideDeps {
  readonly memoryFile?: string; readonly turnsDir?: string; readonly refreshConfigFile?: string;
  /** 压缩用的模型口（`core/memory/compress.ts` 的 `CompressModel`）；缺省＝懒代理本地模型（须 `deadline`）。 */
  readonly compressModel?: CompressModel;
  /** **U2**：压缩这一处的统一调用层接线（`llm`＋模型名＋毫秒源＋记录写口＋截止）；不给 ⇒ 默认由
   *  `localCompressModel` 拿到的本地端口按 `promptEnvOf` 造（模型名只从 `DSH_LOCAL_MODEL_GGUF` 来，不自造）。 */
  readonly prompts?: CompressPromptEnv;
  /** 宿主给的**绝对**截止时刻（epoch 秒）；缺 ⇒ 产品路**不压**（不发明预算），小抄留池。 */
  readonly deadline?: number;
  /** 读侧（检索）本轮取进材料的名次结果 id：轮末据此加固并写回（同轮同条只记一次）。 */
  readonly recallTaken?: readonly string[];
  /** 本轮时刻（缺省＝断面 `at`；两者都缺 ⇒ 抛，不猜时刻）。 */
  readonly now?: number;
}

/** 一次写侧总装的读数（哪一步做了什么、删了几条小抄、写回了哪几格）。 */
export interface WriteSideRun {
  readonly memoryPath: string; readonly atomIds: readonly string[]; readonly atomsTotal: number;
  readonly compress: {
    readonly due: boolean; readonly reason: DueReason; readonly silentFor: number; readonly ok: boolean;
    readonly entryIds: readonly string[]; readonly deletedAtomIds: readonly string[]; readonly gaps: readonly string[];
  } | null;
  readonly consolidation: DiaryConsolidationRun | null;
  readonly recall: RecallStrengthenRun | null;
  readonly gaps: readonly string[];
}

const bagOf = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {});
const numOrNull = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const strOrNull = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** 小抄（`atoms[]` 的一条）→ B4 的 `Slip`：**逐格搬运**，缺格给 `null`（不补值、不猜）。 */
export function slipOfAtom(atom: AtomRecord): Slip {
  const bag = bagOf(atom), who = bagOf(bag['who']), where = bagOf(bag['where']);
  const id = bag['id'];
  const texts = (value: unknown): readonly string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
  const shock = bag['shock'];
  return {
    id: typeof id === 'string' ? id : typeof id === 'number' ? String(id) : null,
    when: numOrNull(bag['when']),
    who: { speaker: strOrNull(who['speaker']), kind: strOrNull(who['kind']) },
    where: { weather: strOrNull(where['weather']), daypart: strOrNull(where['daypart']) },
    what: strOrNull(bag['what']), feeling: texts(bag['feeling']),
    shock: typeof shock === 'boolean' ? shock : null, arousal: numOrNull(bag['arousal']), tokens: texts(bag['tokens']),
  };
}

/**
 * 〔B-19〕压缩端口的**毫秒源**＝本进程那一只钟（`core/clock-holder.ts`，产品路径上由 `createMain` 登记
 * `MainDeps.clock`）；与产品入口同一口径（`ui-api-wired.ts:783` 的 `() => deps.clock.now().epochSeconds * 1000`）。
 * 改前这里是 `() => Date.now()`：**自取系统钟**，同一进程里就有了第二套时间。没登记钟 ⇒ `requireClockSource` 抛错点名。
 * 钟只给到秒 ⇒ 毫秒位恒 0；本值只用于**截止判定**（`nowMilliseconds() >= deadlineMs`）与记录时刻，而 `deadline`
 * 本身就是 epoch 秒 ⇒ 秒分辨率不丢判据（与入口那一路逐字同一算法）。
 */
const clockMilliseconds = (): number => requireClockSource('snapshot-entry：压缩端口的毫秒源').now().epochSeconds * 1000;

/** 压缩模型口 → `CompressModel`：**复用回复路同一个共享工厂**（`adapters/model/shared-client.ts`），
 *  端点／模型名／key／http 各解析一次、进程内缓存（与 `cli/product-model.ts` 同一份）⇒ 回复能通 ⇒ 压缩也能通。
 *  （〔R23〕改前是写死端点 ＋ 只读 `DSH_LOCAL_MODEL_GGUF`；〔R38〕缺省走云端，key 只进 authorization 头。）
 *  读不到 ⇒ **不压**并如实交回 `gap`（原文含缺哪一项；**不静默回退 8089**——本函数里没有端点字面量）。
 *  `deadline` 同样是宿主给的绝对时刻，缺失 ⇒ 同上不压（不发明预算）。
 *  **U2**：同时交回 `Llm` 端口与名字，供统一调用层接线（`llm` 为空 ⇒ 不接，走原路）。 */
function localCompressModel(deadline: number | undefined): { readonly model: CompressModel | null; readonly llm: Llm | null; readonly name: string; readonly gap: string | null } {
  let name: string;
  try {
    name = resolveSharedModelClient().config.model;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const kind = error instanceof DshKeyError ? 'key 未载' : '配置未载';
    return { model: null, llm: null, name: '', gap: `压缩模型${kind}：${detail} ⇒ 本轮不压、小抄留池（不回退 8089）` };
  }
  if (deadline === undefined || !Number.isFinite(deadline)) return { model: null, llm: null, name, gap: '压缩模型缺 deadline（宿主须给绝对时刻）⇒ 本轮不压、小抄留池（不自造预算）' };
  const llm = createSharedModelLlm(clockMilliseconds);
  return { llm, name, model: { complete: (prompt: string) => llm.complete({ system: '', messages: [{ role: 'user', content: prompt }], deadline: { __kind: 'timestamp', epochSeconds: deadline } }) }, gap: null };
}

/** **U2**：压缩这一处的统一调用层接线。`deps.prompts` 优先；否则由本地端口＋名字造（名字为空／缺 deadline ⇒ `undefined`＝不接）。
 *  毫秒源＝本进程那一只钟（`clockMilliseconds`，与 `localCompressModel` 同一写法；〔B-19〕改前是 `() => Date.now()`
 *  自取系统钟）；记录落 `MAIN_CACHE_ROOT` 的 `prompts` 片区。 */
function compressPromptEnvOf(llm: Llm | null, name: string, deadline: number | undefined): CompressPromptEnv | undefined {
  if (llm === null || name === '' || deadline === undefined || !Number.isFinite(deadline)) return undefined;
  const base = promptEnvOf({ model: name, tier: 'local', cacheRoot: MAIN_CACHE_ROOT, nowMilliseconds: clockMilliseconds });
  if (base === null) return undefined;
  return { ...base, llm, deadline: { __kind: 'timestamp', epochSeconds: deadline } };
}

/** 写侧总装（轮末一次）：② 压缩到期即压并删小抄 ③ 跨日巩固 ④ 读后加固写回。**失败真抛**（写不下就报错）。 */
export async function applyWriteSide(after: Snapshot, atom: TurnAtomRecord, deps: WriteSideDeps = {}): Promise<WriteSideRun> {
  const now = deps.now ?? (after.at === null ? null : after.at.epochSeconds);
  if (now === null) throw new Error('[snapshot-entry] 写侧总装缺时刻：断面 at 未载且未显式给 now（不猜时刻）');
  const memoryFile = deps.memoryFile ?? RUNTIME_MEMORY_FILE, gaps: string[] = [];
  const atoms = readAtoms(memoryFile);
  // 「上一活动的时刻」＝**本轮之前**最后一张小抄的 when（本轮小抄已由 `recordTurnAtom` 追加在尾）；没有上一张 ⇒ null（判不出空闲）。
  // `C1`（压缩执行层第二处）：**「本轮那张小抄」按队尾＋id／`when` 认，不单靠 `turn` 字段比**。改前写的是 `bagOf(item)['turn'] !== after.turn`，
  // 而小抄的 `turn` 由 `memory-store.ts:appendAtoms` 用 **`turns/` 目录最大序号** 定、断面 `turn` 是另一路计数——
  // 两者一旦不一致（真盘现状：`app/runtime/turns/` 到 47 而断面 `turn=1`），本轮这张就被当成「上一张」，
  // `previousWhen` 恒等于 `now` ⇒ `silentFor=0` ⇒ **`compressDue` 恒 false**，连「判该压」都判不出来。
  // 本函数入参 `atom` 就是本轮刚追加的那张（`recordTurnAtom` 的产物）；注意它的 `id` 是 `atomOf` 给的、盘上那条的 `id` 由
  // `appendAtoms` 重编（两者可能不同）⇒ 故**三路认**：队尾位置 ＋ id 相同 ＋ `when === now`，仍认不出才退回旧的 `turn` 口径。
  const currentId = bagOf(atom.atom)['id'];
  const tail = atoms.length === 0 ? null : atoms[atoms.length - 1];
  // 本轮那张在**队尾**（`recordTurnAtom` 刚 append 完）；认它的依据：id 相同，或 `when` 就是此刻 `now`（`turnContextOf` 用断面 `at`）。
  const tailIsCurrent = tail !== null && ((currentId !== undefined && String(bagOf(tail)['id']) === String(currentId)) || numOrNull(bagOf(tail)['when']) === now);
  const prior = atoms.filter((item, index) => {
    if (tailIsCurrent && index === atoms.length - 1) return false;
    if (currentId !== undefined && String(bagOf(item)['id']) === String(currentId)) return false;
    return bagOf(item)['turn'] !== after.turn;
  });
  const previousWhen = prior.length === 0 ? null : numOrNull(bagOf(prior[prior.length - 1])['when']);

  // ② 压缩：`compressDue(上一活动, now, nextTurnComing=false)`——本轮之前静默了多久，决定是否到期。
  const due = compressDue(previousWhen ?? now, now, false);
  let compress: WriteSideRun['compress'] = null;
  if (due.due) {
    // `U2`：模型口由调用方给（测试）或本地懒代理造；统一层接线由 `deps.prompts` 优先，否则从本地端口造（造不出＝不接，原路）。
    const built = deps.compressModel !== undefined
      ? { model: deps.compressModel, llm: null as Llm | null, name: '', gap: null as string | null }
      : localCompressModel(deps.deadline);
    if (built.model === null) {
      gaps.push(built.gap ?? '压缩模型未就绪 ⇒ 本轮不压');
      // 〔S4c 诊断〕到期却压不了：把原因打到 stderr（gate 用 stdio:inherit 会收进日志），不许再静默跳过。
      stderr.write(`[snapshot-entry] 压缩到期（reason=${due.reason} silentFor=${String(due.silentFor)}s）但模型未就绪 ⇒ 本轮不压：${built.gap ?? '无 gap 原文'}\n`);
      compress = { due: true, reason: due.reason, silentFor: due.silentFor, ok: false, entryIds: [], deletedAtomIds: [], gaps: [...gaps] };
    } else {
      const prompts = deps.prompts ?? compressPromptEnvOf(built.llm, built.name, deps.deadline);
      const result = await compressCluster(atoms.map(slipOfAtom), built.model, undefined, prompts);
      if (!result.ok) {
        // §3「失败：小抄不丢，下轮再压」——**不删任何小抄**，原文照 `gaps` 交回。
        gaps.push(...result.gaps);
        compress = { due: true, reason: due.reason, silentFor: due.silentFor, ok: false, entryIds: [], deletedAtomIds: [], gaps: [...result.gaps] };
      } else {
        const params = loadEvolutionParams();
        // `compress.ts` 的 `RecallEntry` 声明里没有 `who`／`where` 两格（它在 `core` 里带着，类型面未声明）⇒ 到演化侧时显式转。
        const seeded = result.entries.map((entry) => seedEvolutionPlaceholders(entry as unknown as EvolutionRecallEntry, params));
        writeRecallEntries(memoryFile, seeded); // 先落回忆
        const dropped = deleteAtoms(memoryFile, result.consumedAtomIds); // 再删对应小抄（§2.1）
        gaps.push(...(dropped.deleted === result.consumedAtomIds.length ? [] : [`小抄删除数 ${String(dropped.deleted)} ≠ 压缩计划 ${String(result.consumedAtomIds.length)}（原件仍在 turns/，如实交回）`]));
        compress = {
          due: true, reason: due.reason, silentFor: due.silentFor, ok: true,
          entryIds: seeded.map((entry) => entry.id), deletedAtomIds: result.consumedAtomIds, gaps: [...result.gaps],
        };
      }
    }
  }

  // ③ 跨日（`day_rollover` 同义）⇒ 巩固：当天被取过的回忆各再加固一次（M-06）。日切口径＝`refresh-config.json`。
  let consolidation: DiaryConsolidationRun | null = null;
  if (previousWhen !== null) {
    const configFile = deps.refreshConfigFile ?? REFRESH_CONFIG_FILE;
    const cut = parseRefreshConfig(JSON.parse(readFileSync(configFile, 'utf8')) as unknown).numbers.dayCut;
    const roll = dayRolledOver(previousWhen, now, cut);
    // 「当天被取过」＝**刚过完的那一天**（`prevDayKey`）窗口内的 `lastAt`；加固时刻＝日切这一刻（`now`）。
    if (roll.rolled && roll.prevDayKey !== null && roll.prevDayStart !== null) {
      const span = roll.dayEnd - roll.dayStart; // 一日的长度（两切点之差，不另写常数）
      consolidation = writeDiaryConsolidation(memoryFile, roll.prevDayKey, { start: roll.prevDayStart, end: roll.prevDayStart + span }, now);
    }
  }

  // ④ 读后加固落盘（读侧交回的名次结果；同轮同条只记一次由 `writeRecallStrengthen` 去重）。
  const recall = deps.recallTaken === undefined || deps.recallTaken.length === 0
    ? null : writeRecallStrengthen(memoryFile, deps.recallTaken, now);

  return {
    memoryPath: memoryFile, atomIds: [String(atom.atom.id ?? '')], atomsTotal: readAtoms(memoryFile).length,
    compress, consolidation, recall, gaps,
  };
}
