/**
 * core/pipeline-run-input.ts —— **输入归一／感知与调制**：觉醒度与「听没听见」、s1／s2、段 4 感知（含缺依据抛），
 * 以及注意 ⇒ 调制的档×幅度（落点三处与 s3 之前的数值基线）。
 *
 * 顺序与判据照拆前逐字不变：s1／s2 → 世界形状 ⇒ 状态 → 段 4 → （缺 ⇒ 整轮抛）→ 调制 → 基线。
 */

import { compileChain } from './compile/chain.js';
import { offsetForItem } from './init/s5-offset.js';
import { AMPLITUDE_MISSING_READING, applyModulation, modulationOf, modulationSegmentOf } from './numeric/modulation.js';
import { perceive } from './perception/perceive.js';
import { worldAt } from './perception/world-state.js';
import type { WorldState } from './perception/world-state.js';
import { s4ArgsOf, worldAtFromSection } from './perception/section-world.js';
import { heardReadingOf } from './awareness-heard.js';
import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { produced, missing, recordSegment } from './pipeline-readings.js';
import type { SegmentTimingSink } from './pipeline-readings.js';
import { withArousalBaseline, awarenessReadingOf } from './pipeline-helpers.js';
import type { PipelineRunState } from './pipeline-run-state.js';

export function openStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  S.awareness = awarenessReadingOf(deps.awareness);
  // 〔H104·A-25〕没醒 ⇒ 没听见：判定走唯一口（`core/awareness-heard.ts` → `core/reply.ts:awarenessReplyVerdict`）。
  // 本轮的话在下面的 s8 写入闸与回合末写入闸被丢弃（不回填）。
  S.heard = heardReadingOf(S.awareness, snap.sentence);
  S.r = {}; S.startedAt = deps.clock.now(); S.at = S.startedAt.epochSeconds;
  // 〔计时〕段与段之间的耗时（不给 sink ⇒ 什么都不做）
  let segMarkAt = Date.now();
  S.markSeg = (id: string): void => {
    const sink = (deps as { onSegmentTiming?: SegmentTimingSink }).onSegmentTiming;
    if (sink === undefined) return;
    const segNowAt = Date.now();
    sink(id, segNowAt - segMarkAt);
    segMarkAt = segNowAt;
  };
  S.ctx = deps.ctx; // 段写回口（不给 ⇒ 只回读数，一字不改旧路）
  const { slide, compile } = snap; S.derived = snap.derived; S.appraisal = snap.appraisal;
  S.r['s1'] = slide === undefined ? missing('滑档位：slide.item＋slide.position') : produced(offsetForItem(slide.item, slide.position));
  recordSegment(S.ctx, 's1', S.r['s1']);
  S.markSeg('s1');
  S.r['s2'] = compile === undefined ? missing('七步输入：compile') : produced(compileChain(compile));
  recordSegment(S.ctx, 's2', S.r['s2']);
  S.markSeg('s2');
  // 段 12 先算：**形状 ⇒ 某时刻的世界状态**（`perception/world-state.ts:worldAt`，不另写公式）；段 4 吃它的产出。
  // **s4 的两个入参从断面世界取**（`perception/section-world.ts`）：`section` ← 断面 `world.section`（断面没带
  // 这一格 ⇒ 由世界形状同一算式重算）；`worldAnchor` ← 断面 `world.anchor`。断面没有锚点 ⇒ **只产 k₀ 段**
  // （`世界预设库.md` L132「k₀ 常数 0」；不拿 `now` 顶段号、不猜日期），缺依据逐条写进 s4 读数。
  S.shapeIn = snap.worldShape; S.perceptIn = snap.percept;
  // 调用方显式给的 `worldAnchor` 优先于断面 `world.anchor`（两者都没有 ⇒ 只产 k₀ 段）。
  const worldBlock = snap.worldAnchor === undefined ? snap.worldBlock : { ...(snap.worldBlock ?? {}), anchor: snap.worldAnchor };
  const s4a = s4ArgsOf(S.shapeIn, worldBlock, S.at);
  const s4Gap = 'missing' in s4a ? s4a.missing : [];
  S.worldNow = S.shapeIn === undefined || 'missing' in s4a ? undefined
    : s4a.anchor !== null ? worldAt(S.shapeIn.shape, S.shapeIn.seed, S.at, s4a.anchor)
      : worldAtFromSection(S.shapeIn.shape, S.shapeIn.seed, S.at, s4a.weather);
  const previousAt = S.perceptIn?.previousAtEpochSeconds ?? null;
  const previous: WorldState | null = S.shapeIn === undefined || 'missing' in s4a || previousAt === null ? null
    : s4a.anchor !== null ? worldAt(S.shapeIn.shape, S.shapeIn.seed, previousAt, s4a.anchor)
      : worldAtFromSection(S.shapeIn.shape, S.shapeIn.seed, previousAt, s4a.weather);
  // 段 4 感知：**每轮跑一次**；判新基准＝上一轮的**真实时刻**（〔H39·FD·D-5〕改前传的是 `floor(previousAt/3600)`
  // 这个「小时格」序号 ⇒ 同一格里先后抽出的两条事件，后一条不会被发现；`hour` 只是 `world-events.ts` 的生成分辨率）。
  // 五项敏感度只有调用方能给（断面里没有）⇒ 未给时 `perceive` 不计算注意判定，环境描述用断面那一行文本。
  const perception = S.worldNow === undefined || 'missing' in s4a ? undefined
    : perceive({
      world: S.worldNow, previous, lastSeenEventAt: previousAt,
      ...(S.perceptIn?.section === undefined ? { sectionText: s4a.section } : { section: S.perceptIn.section }),
    });
  S.r['s4'] = perception === undefined || 'missing' in s4a ? missing(...s4Gap)
    : produced({ ...perception, s4Args: { section: s4a.source.section, anchor: s4a.source.anchor, notes: s4a.notes } });
  recordSegment(S.ctx, 's4', S.r['s4']);
  S.markSeg('s4');
  // 感知缺 ⇒ **整轮按 missing 抛**（`turn-cache-schema.json:modulation.note`）：不写 null 顶、不合成「未注意」。
  // 抛点放在段装配器（`modulationSegmentOf` 的 `missingInputs`）；其后的 throw 只保证类型收窄，正常到不了。
  if (perception === undefined) {
    modulationSegmentOf({ signal: null, section: null, amplitude: null, targets: null, landing: { appraisal: false, baseline: false, expression: false }, why: null, missingInputs: s4Gap });
    throw new Error(`[pipeline] s4 感知缺依据（${s4Gap.join('；')}）⇒ 整轮按 missing 抛（turn-cache-schema.json:modulation.note）`);
  }
  S.perception = perception;
}


  // ── 注意 ⇒ 调制（`numeric/modulation.ts` 的档×幅度；本件只装配入参与落点）：**未注意 ⇒ 不应用**。
export function modulationStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  S.sectionIn = S.perceptIn?.section ?? null;
  S.signal = S.perception!.modulation;
  S.tuned = S.signal === null || S.sectionIn === null || snap.modulationAmplitude === undefined
    ? undefined : applyModulation(modulationOf(S.signal, S.sectionIn).steps, snap.modulationAmplitude);
  // 落点三键＝**实际落点**（默认 false，谁真落了值谁为 true；装配段前逐处覆写）。
  S.landing = { appraisal: false, baseline: false, expression: false };
  // 每轮把「注意到什么、有没有真落值」如实登记（s5 的读数带出）；未落值即不落，不用 0 顶。
  // 〔R113〕幅度**仓内无来源**（`app/data` 里没有「一档＝多少」的取值表，`entry-pipeline.ts` 也标明只由调用方显式给）
  // ⇒ 缺振幅时**明写未载**：档照算、落值一个不给、不按 0 顶（读数原文＝`AMPLITUDE_MISSING_READING`，产品回执照抄）。
  S.tuningWhy = S.signal === null ? (S.perception!.sectionUndetermined ?? '感知层调制信号为 null（未注意世界）⇒ 不调制')
    : snap.modulationAmplitude === undefined ? `${AMPLITUDE_MISSING_READING}（ModAmplitude 无默认值）⇒ 只产档、不落值、不按 0 参与`
      : null;
  // ② 数值基线：唤醒基线吃 `baselineArousal`；段 3 因此排在感知之后（先感知 → 调制 → 再算基线）。
  S.baseline = S.tuned === undefined || S.derived === undefined ? { derived: S.derived, landed: false } : withArousalBaseline(S.derived, S.tuned.baseline.arousalDelta);
  S.landing.baseline = S.baseline.landed;
}
