/**
 * adapters/ui-api-wired-turn-chain.ts —— 六段片区（wall→appraisal→emotion→affection→expression→speech→turn-write）
 * 的装配侧喂入参＋端口：数只从断面／数据件／既有实现体来，端口接产品实现（本件只装配）。
 *
 * 从 `ui-api-wired.ts` 按职责拆出；`turnChainWiringOf` 再按「入参／端口／出话」三段拆到 ≤80 行，
 * 判定、顺序与错误文案逐字未改。
 */

import { stderr } from 'node:process';

import { judgeOnce } from './wall-judge-cache.js';
import { createProductModel } from '../cli/product-model.js';
import { SNAPSHOT_FILE, readSnapshot, readSnapshotRaw } from '../core/snapshot.js';
import { createSemanticFilterFromModel } from '../core/protection/dimension-wall.js';
import { emotionValues, loadEmotionKernelCoefficients } from '../core/numeric/appraisal-emotion.js';
import { affectionBaseSeedOf } from '../core/init/snapshot-emotion.js';
import { presetOf, restingOf, type Pole } from '../core/init/preset-gen.js';
import { expressionBaselineFrom } from '../core/derive/expression-baseline.js';
import { derivedRowsLive } from '../core/derive/live-derived.js';
import { composeReplyFromReadings } from '../core/reply.js';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
import { TURN_SEGMENT_SCHEMA, type TurnChainOptions } from '../core/modules/turn-chain.js';
import type { CachePort } from '../core/main.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { FeedEmotion } from './snapshot-params.js';
import { presetParams } from './preset-feed.js';
import { gatedLlm } from './ui-api-wired-model-gate.js';
/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔H35·F5〕**六段片区的装配侧注入**（`TurnChainOptions.inputs` ＋ `TurnChainOptions.ports`）
 *
 * ## 判据（本单冻结）
 * 跑一轮（`/turn` 与三条生命周期路由都经 `createSignalBridge`）后，六个段各自的片区
 * （`<cacheRoot>/<段 id>.json`）**非空且 `status` 不是 `missing`**、`out` 有实际内容；
 * 每段片区里的 `reads`（`core/modules/turn-chain.ts` 写入）记着它**从上游片区读到的**。
 *
 * ## 本层只做装配：入参逐个有出处（没有一项是本层自拟的数／自造的类别）
 * | 段 | 入参 | 来源（唯一实现） |
 * |---|---|---|
 * | wall | `category`／`passphrase` | 载荷 `payload.wall.*`；载荷没声明类别 ⇒ `'其它'`（**产品口径**：`core/turn.ts:367` 与 `core/pipeline.ts:543` 的 `input.wall?.category ?? '其它'`，本层不自造第三类） |
 * | emotion | `emotionDims[维] = {s,current,resting,bounds,beta,gain,rate}` | `s` ← `core/numeric/appraisal-emotion.ts:emotionValues`（评价六维**从 appraisal 片区现读**）；`current` ← 断面 `character.emotion`；`resting`／`bounds`／`rate`／`beta`／`gain` ← `adapters/preset-feed.ts:presetParams`（＝`core/init/preset-gen.ts:restingOf` ＋ `app/data/approved-values-stage3.json` ＋ `core/compile/param-ranges.ts`） |
 * | affection | `resting`（六维 `aff_*`） | `core/init/snapshot-emotion.ts:affectionBaseSeedOf`（＝`preset-gen/v8:affectionBaseOf`，断面 `character.affectionBase` 的同一出口）。**当前情绪不在这里给**：由上游 `emotion` 片区的 `values` 交接（下游读上游） |
 * | expression | `baseline`（五标量＋句长区间＋称呼） | `core/derive/expression-baseline.ts:expressionBaselineFrom(preset.values, resting)`（与断面派生视图 `snapshot-view.ts` 同一个出口） |
 * | speech | 出话体 | `core/reply.ts:composeReplyFromReadings`（与 `/turn` 同一个出话实现）；材料＝本链**上游各段片区的产出**（`emotion.values`／`affection.after`／`expression.profile`）＋`derivedRowsLive` 现算的 s3 三量＋载荷给的截止时刻；档案 ← 断面 `character.archive`（`core/derive/live-persona.ts` 现算 persona） |
 * | turn-write | （不喂） | 只按上游片区组装写回载荷（段体自己的职责） |
 *
 * ## 端口
 * - `wallSemantic` ← `core/protection/dimension-wall.ts:createSemanticFilterFromModel`（真模型口；截止＝载荷的绝对时刻，
 *   载荷没给 ⇒ 这一拍**不接模型**（判 `未接线`，壁按 fail-closed 拒），不自造秒数）；
 * - `appraise` ← `core/appraisal.ts:appraise`（与 `/turn` 的段 5 同一个实现）；
 * - `compose` ← 见上表 speech 一行。
 *
 * ## 缺什么会怎样（不静默、不顶）
 * - 断面文件不在／缺 `classId` ⇒ **只喂 wall**，其余段照旧 `missing` 并各自点名缺项；原因写进信号日志
 *   （`[turn-chain] 六段入参：…`），不发明 classId、不按 0 顶情绪；
 * - 递参不足（`presetParams` 的 gaps）⇒ 情绪段这一拍 `missing`，gaps 里点名（段体职责）；
 * - 出话体的上游不全／没有截止时刻 ⇒ `compose` 返回空串 ⇒ 说话段记 `missing`（「出话体的返回文本」那条 gap）。
 *
 * ## 本层**不做**的
 * 不写任何片区（写＝段模块经 main 的补丁）、不写盘、不落轮档（那是 `main.io` 的活）、不改段体一个字。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 〔H35·F5〕本拍（一条信号）的上下文：`inputs()` 每段进来时记一次；端口在同一个闭包里读**同一份**（不跨拍复用）。 */
interface TurnChainBeat {
  readonly seq: number;
  readonly now: number;
  readonly payload: Readonly<Record<string, unknown>>;
  /** 断面事实（每拍读一次；断面在两拍之间会被入口写回 ⇒ 不跨拍沿用）。 */
  readonly facts: TurnChainFacts | null;
}

/** 〔H35·F5〕断面事实（取不到的项一律 `null` ＋一条 `notes`；不补值）。 */
interface TurnChainFacts {
  readonly emotion: Readonly<Record<string, number>>;
  readonly archive: Readonly<Record<string, string>> | undefined;
  /** 情绪逐维的静息／区间／衰减率／β／k（`presetParams` 的产出；递参不足 ⇒ `null`）。 */
  readonly emotionFeed: FeedEmotion | null;
  /** 感情基线六维 `aff_*`（断面 `character.affectionBase` 的产出；取不到 ⇒ `null`）。 */
  readonly affectionResting: Readonly<Record<string, number>> | null;
  /** 表达基线（五标量＋句长区间＋称呼；取不到 ⇒ `null`）。 */
  readonly expressionBaseline: ReturnType<typeof expressionBaselineFrom>['profile'] | null;
  /** 这一拍取数时遇到的缺口（只进日志；段体的 gaps 自有其口径）。 */
  readonly notes: readonly string[];
}

const plainRecordOf = (value: unknown): Readonly<Record<string, unknown>> | null =>
  (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : null);
const finiteNumberOf = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** 载荷里的**宿主给的绝对截止时刻**（epoch 秒）；没有 ⇒ `null`（本层不发明秒数）。 */
function deadlineOfPayload(payload: Readonly<Record<string, unknown>>): number | null {
  return finiteNumberOf(payload['deadlineEpochSeconds']);
}

/**
 * 壁的类别：载荷声明（`payload.wall.category`）优先；没声明 ⇒ `'其它'`。
 * 依据＝**产品既有口径**（不是本层新定）：`core/turn.ts:367`／`core/pipeline.ts:543` 的
 * `input.wall?.category ?? '其它'`——普通一句话仍要过壁，类别按「其它」。
 */
function wallCategoryOf(payload: Readonly<Record<string, unknown>>): '世界法则级' | '其它' {
  const wall = plainRecordOf(payload['wall']);
  return (wall === null ? undefined : wall['category']) === '世界法则级' ? '世界法则级' : '其它';
}

/** 某段片区在**本信号**上的 `out`（`schema`／`seq`／`segment` 任一不符 ⇒ `null`：不跨信号复用、不猜）。 */
function chainOutOf(cache: CachePort, owner: string, seq: number): Readonly<Record<string, unknown>> | null {
  const data = cache.read(owner);
  if (data === null) return null;
  if (data['schema'] !== TURN_SEGMENT_SCHEMA) return null;
  if (data['seq'] !== seq || data['segment'] !== owner) return null;
  return plainRecordOf(data['out']);
}

/** 断面 → 这一拍的事实（缺文件／缺 classId ⇒ `gap`，**不默认一类**）。 */
function turnChainFactsOf(snapshotFile: string): { readonly facts: TurnChainFacts } | { readonly gap: string } {
  const raw = readSnapshotRaw(snapshotFile);
  if (raw === null) {
    return { gap: `断面文件不在（${snapshotFile}；缺文件＝初始断面：没有 classId／character ⇒ 静息值、当前情绪、档案都无从取；不默认一类、不按 0 顶）` };
  }
  const classId = raw['classId'];
  if (typeof classId !== 'string' || classId === '') {
    return { gap: `断面缺 classId（${snapshotFile}）：本层不默认任何一类（重新初始化见 adapters/preset-feed.ts:classIdError）` };
  }
  const bits = classId.split('') as readonly Pole[];
  const snapshot = readSnapshot(snapshotFile);
  const emotion = snapshot.character.emotion ?? {};
  const preset = presetOf(bits);
  const notes: string[] = [];
  let emotionFeed: FeedEmotion | null = null;
  try {
    const feed = presetParams(preset, emotion);
    emotionFeed = feed.emotion ?? null;
    if (emotionFeed === null) notes.push(`情绪递参不足（${feed.gaps.join('；')}）⇒ 情绪段这一拍记 missing（段体点名）`);
  } catch (error) {
    notes.push(`情绪递参抛错：${error instanceof Error ? error.message : String(error)}`);
  }
  let affectionResting: Readonly<Record<string, number>> | null = null;
  try {
    affectionResting = affectionBaseSeedOf(bits);
  } catch (error) {
    notes.push(`感情基线取不到（affectionBaseOf）：${error instanceof Error ? error.message : String(error)}`);
  }
  let expressionBaseline: TurnChainFacts['expressionBaseline'] = null;
  try {
    expressionBaseline = expressionBaselineFrom(preset.values, restingOf(bits).resting).profile;
  } catch (error) {
    notes.push(`表达基线取不到（expressionBaselineFrom）：${error instanceof Error ? error.message : String(error)}`);
  }
  return {
    facts: { emotion, archive: snapshot.character.archive, emotionFeed, affectionResting, expressionBaseline, notes },
  };
}

/** 〔H35·F5〕装配点要的那三样（缓存读口／钟／日志）；快照文件由本层给产品常量（调用方要换盘走 `chdir`，与既有件同口径）。 */
export interface TurnChainFeedDeps {
  readonly cache: CachePort;
  readonly clock: ClockSource;
  readonly log: (line: string) => void;
  /** 断面文件（缺省＝`core/snapshot.ts:SNAPSHOT_FILE`，与 `/turn` 读同一个文件）。 */
  readonly snapshotFile?: string;
}

/**
 * 〔H35·F5〕造 `createTurnChainSpecs` 的挂载选项（`inputs` ＋ `ports`）。
 * 建桥时装一次；`inputs()` 每段进来刷新本拍上下文，`ports` 读同一个闭包（不读模块、不自定位）。
 */
export function turnChainWiringOf(deps: TurnChainFeedDeps): TurnChainOptions {
  const snapshotFile = deps.snapshotFile ?? SNAPSHOT_FILE;
  // 产品模型口：懒建（构造不发请求）；`/turn` 那条链本来就要调模型，这里只是把同一个口交给段 2／段 6。
  // 〔双泵·并发闸〕**包一层闸再交出去**：这一路是**前台**（用户那一轮里的段调用）⇒ `source:'turn'`；
  // 与后台整理共用一个进程级闸（`MODEL_CONCURRENCY_LIMIT`=2、前台优先）。
  const llm = gatedLlm(createProductModel({ nowMilliseconds: () => deps.clock.now().epochSeconds * 1000 }), 'turn', deps.log);
  /** 评价→情绪 的系数（`app/data/eval-emo-coefficients.json`）：读一次、用完留住（单进程只读一次盘）。 */
  let coefficients: ReturnType<typeof loadEmotionKernelCoefficients> | null = null;
  const coefficientsOf = (): ReturnType<typeof loadEmotionKernelCoefficients> => {
    if (coefficients === null) coefficients = loadEmotionKernelCoefficients();
    return coefficients;
  };
  /** 本拍上下文（`inputs()` 每段进来刷一次；`ports` 读同一份，不跨拍复用）。 */
  const beatRef: { current: TurnChainBeat | null } = { current: null };
  let factsCache: { readonly seq: number; readonly facts: TurnChainFacts | null } | null = null;

  /** 本拍事实：同一 `seq` 只读一次断面（段是逐段进来的，8 段共用一个拍）。 */
  const factsOf = (seq: number): TurnChainFacts | null => {
    if (factsCache !== null && factsCache.seq === seq) return factsCache.facts;
    const read = turnChainFactsOf(snapshotFile);
    const facts = 'facts' in read ? read.facts : null;
    if (facts === null) deps.log(`[turn-chain] 六段入参：${(read as { readonly gap: string }).gap} ⇒ 只喂壁的类别，其余段记 missing（不发明值）`);
    else if (facts.notes.length > 0) deps.log(`[turn-chain] 六段入参缺口：${facts.notes.join('｜')}`);
    factsCache = { seq, facts };
    return facts;
  };
  const ports = turnChainPortsOf(deps, { llm, beatOf: () => beatRef.current });
  const inputs = turnChainInputsOf(deps, { factsOf, setBeat: (beat) => { beatRef.current = beat; }, coefficientsOf });
  return { inputs, ports };
}

/** 端口：壁的语义过滤＋出话（`/turn` 的同一个实现）；旧六维评价端口已退役，不在这里重建。 */
function turnChainPortsOf(
  deps: TurnChainFeedDeps,
  runtime: { readonly llm: Llm; readonly beatOf: () => TurnChainBeat | null },
): NonNullable<TurnChainOptions['ports']> {
  return {
    // 壁的语义过滤：与 `/turn` 的 s15 同一个实现（`createSemanticFilterFromModel`），截止＝宿主给的绝对时刻。
    wallSemantic: {
      judge: async (request) => {
        const beat = runtime.beatOf();
        const deadline = beat === null ? null : deadlineOfPayload(beat.payload);
        if (deadline === null) return '未接线';
        stderr.write('[wall-judge] source=turn-chain\n');
        return await judgeOnce(`wall:${request.payload}`, Date.now(), () => createSemanticFilterFromModel(runtime.llm, deadline).judge(request));
      },
    },
    // 评价：〔H179 v4〕旧六维端口**已退役**（评价改七个数、情绪改九维 ⇒ 本链的段 2 如实记 missing，
    // 不在这里重建一套六维实现；产品路径见 `core/pipeline.ts` 的段 5／段 6）。
    // 说话：`/turn` 的出话实现（`composeReplyFromReadings`），材料＝本链上游各段片区在本信号上的产出。
    compose: turnChainComposeOf(deps, runtime),
  };
}

/** 出话端口：材料＝上游 emotion／affection／expression 片区在本信号上的产出；缺一项就不出话（不编）。 */
function turnChainComposeOf(
  deps: TurnChainFeedDeps,
  runtime: { readonly llm: Llm; readonly beatOf: () => TurnChainBeat | null },
): NonNullable<NonNullable<TurnChainOptions['ports']>['compose']> {
  return async ({ sentence }) => {
    const current = runtime.beatOf();
    if (current === null) return { text: '' };
    const emotionOut = chainOutOf(deps.cache, 'emotion', current.seq);
    const affectionOut = chainOutOf(deps.cache, 'affection', current.seq);
    const expressionOut = chainOutOf(deps.cache, 'expression', current.seq);
    const values = emotionOut === null ? null : (plainRecordOf(emotionOut['values']) as Readonly<Record<string, number>> | null);
    const after = affectionOut === null ? null : (plainRecordOf(affectionOut['after']) as Readonly<Record<string, number>> | null);
    const profile = expressionOut === null ? null : plainRecordOf(expressionOut['profile']);
    const deadline = deadlineOfPayload(current.payload);
    if (values === null || after === null || profile === null || deadline === null) {
      deps.log(
        `[turn-chain] 说话段：上游片区不全或缺截止时刻（emotion=${values === null ? '无' : '有'}／affection=${after === null ? '无' : '有'}`
          + `／expression=${profile === null ? '无' : '有'}／deadline=${deadline === null ? '无' : String(deadline)}）⇒ 本段无产出（不出话、不编一句）`,
      );
      return { text: '' };
    }
    const derived = derivedRowsLive({ values });
    if (derived.status !== 'rows') {
      deps.log(`[turn-chain] 说话段：s3 三量现算缺输入（${derived.missing.join('；')}）⇒ 本段无产出`);
      return { text: '' };
    }
    const readings: Readonly<Record<string, { readonly status: 'produced'; readonly value: unknown }>> = {
      s3: { status: 'produced', value: derived.rows },
      s6: { status: 'produced', value: { values } },
      s7: { status: 'produced', value: { step: { after } } },
      s11: { status: 'produced', value: { profile } },
      s14: { status: 'produced', value: { deadline: { __kind: 'timestamp' as const, epochSeconds: deadline } } },
    };
    const reply = await composeReplyFromReadings(readings, runtime.llm, {
      // 档案＝断面 `character.archive`（六字段形状；`core/derive/live-persona.ts:personaOfArchive` 现算 persona）。
      archive: current.facts === null ? {} : (current.facts.archive ?? {}),
      sentence,
      constraint: DEFAULT_CONSTRAINT,
    });
    return { text: reply.text };
  };
}

/** 入参：段 1（壁）恒喂；断面事实在时再喂情绪／感情／表达（每项都有出处，缺就不喂）。 */
function turnChainInputsOf(
  deps: TurnChainFeedDeps,
  feed: {
    readonly factsOf: (seq: number) => TurnChainFacts | null;
    readonly setBeat: (beat: TurnChainBeat) => void;
    readonly coefficientsOf: () => ReturnType<typeof loadEmotionKernelCoefficients>;
  },
): NonNullable<TurnChainOptions['inputs']> {
  return ({ seq, now, payload }) => {
    const facts = feed.factsOf(seq);
    feed.setBeat({ seq, now, payload, facts });
    const injection: Record<string, Record<string, unknown>> = {
      // 段 1：类别／口令（载荷声明；没声明 ⇒ 产品口径「其它」，见本节文件头）。
      wall: {
        category: wallCategoryOf(payload),
        ...((): Record<string, string> => {
          const wall = plainRecordOf(payload['wall']);
          const passphrase = wall === null ? undefined : wall['passphrase'];
          return typeof passphrase === 'string' && passphrase !== '' ? { passphrase } : {};
        })(),
      },
    };
    if (facts === null) return injection;
    // 段 3：情绪逐维——`s`（评价六维的推动量）从**上游 appraisal 片区**现读现算（下游读上游）。
    const feedEmotion = facts.emotionFeed;
    if (feedEmotion !== null) {
      const appraisalOut = chainOutOf(deps.cache, 'appraisal', seq);
      const appraisalDims = appraisalOut === null ? null : plainRecordOf(appraisalOut['dims']);
      if (appraisalDims !== null) {
        const push = emotionValues(appraisalDims as Readonly<Record<string, number>>, feed.coefficientsOf());
        const rows: Record<string, Record<string, unknown>> = {};
        for (const [dim, readout] of Object.entries(push)) {
          if (readout.status !== 'resolved') { deps.log(`[turn-chain] 情绪维「${dim}」推动量未定：${readout.reason}`); continue; }
          const current = feedEmotion.current[dim];
          const resting = feedEmotion.resting[dim];
          const bounds = feedEmotion.bounds[dim];
          const rate = feedEmotion.decayRate[dim];
          if (current === undefined || resting === undefined || bounds === undefined || rate === undefined) {
            deps.log(`[turn-chain] 情绪维「${dim}」断面／已批表缺一项（current=${String(current)}／resting=${String(resting)}／bounds=${String(bounds)}／rate=${String(rate)}）⇒ 不喂该维`);
            continue;
          }
          rows[dim] = { s: readout.value, current, resting, bounds: [bounds[0], bounds[1]], beta: feedEmotion.beta, gain: feedEmotion.gain, rate };
        }
        if (Object.keys(rows).length > 0) injection['emotion'] = { emotionDims: rows };
      } else {
        deps.log(`[turn-chain] 情绪段：appraisal 片区没有本信号（seq=${String(seq)}）的 dims ⇒ 本拍不喂推动量（段体点名缺项）`);
      }
    }
    // 段 4：感情静息六维（当前情绪由上游 emotion 片区交接，本层不另给）。
    if (facts.affectionResting !== null) injection['affection'] = { resting: facts.affectionResting };
    // 段 5：表达基线（五标量＋句长区间＋称呼）。
    if (facts.expressionBaseline !== null) injection['expression'] = { baseline: facts.expressionBaseline };
    return injection;
  };
}
