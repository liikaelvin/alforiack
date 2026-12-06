/**
 * core/pipeline-run-tail.ts —— **收尾读数**：s12 世界／s13 日记／s14 时间／s15 安全／s16 飞升，回合末 W2 写回，
 * 以及 `PipelineResult` 的装配（带宽／情绪十维／两个出口／影子读数／涌现材料／注意力窗口）。
 */

import { stderr } from 'node:process';
import { ascend } from './authority/ascension.js';
import { writePresentDay } from './diary/library.js';
import { impactOf } from './memory/impact-push.js';
import type { Impact } from './memory/impact-push.js';
import { bandwidthCoefficientOf, memoryIoFaceOf } from './numeric/bandwidth.js';
import { gateUserTurn } from './protection/refusal-turn-gate.js';
import { DeltaT } from './time.js';
import { WIRE_SPEAKER_HER, WIRE_SPEAKER_USER, wireTurnEnd } from './subconscious/turn-write.js';
import { nounFormsOf } from './subconscious/topic-index.js';
import { shadowRead } from './subconscious/shadow-read.js';
import { productSalienceReading } from './salience-wire.js';
import { loadGrowthParams } from './memory/growth.js';
import { loadEmotionDimensions } from './prompt/render.js';
import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot, MemoryOut, PipelineResult } from './pipeline-types-result.js';
import { produced, missing, recordSegment } from './pipeline-readings.js';
import { currentValuesOf } from './pipeline-helpers.js';
import type { PipelineRunState } from './pipeline-run-state.js';


  // 段 12 世界：**只回世界事实**（无任何角色字段）；进注入的那一段文本 `section` **取段 4 的感知产出**（不收世界原文）。
export async function worldStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): Promise<void> {
  S.r['s12'] = S.worldNow === undefined || S.shapeIn === undefined ? missing('世界形状：worldShape（两维＋种子＋权重＝初始化确认写进状态文件 world 块）')
    : produced({ nature: S.shapeIn.shape.nature, civ: S.shapeIn.shape.civ, seed: S.shapeIn.seed, weather: S.worldNow.weather, daypart: S.worldNow.daypart, tide: S.worldNow.tide, moon: S.worldNow.moon, events: S.worldNow.events, spaceChanges: S.worldNow.spaceChanges, ...(S.perception === undefined ? {} : { section: S.perception.environment }) });
  recordSegment(S.ctx, 's12', S.r['s12']);
  S.markSeg('s12');
  const diary = snap.diary === undefined ? undefined : writePresentDay(snap.diary.library, snap.diary.date, snap.diary.text);
  S.r['s13'] = diary === undefined ? missing('日记输入：diary（库＋日切键 date＋正文）') : produced(diary);
  recordSegment(S.ctx, 's13', S.r['s13']);
  S.markSeg('s13');
  S.r['s14'] = produced({ at: S.startedAt, deadline: snap.deadline, budget: DeltaT.between(S.startedAt, snap.deadline) });
  recordSegment(S.ctx, 's14', S.r['s14']);
  S.markSeg('s14');
  const gate = deps.semantic === undefined ? undefined : await gateUserTurn({ category: snap.wall?.category ?? '其它', payload: snap.sentence, atEpochSeconds: S.at, ...(snap.wall?.passphrase === undefined ? {} : { passphrase: snap.wall.passphrase }) }, { semantic: deps.semantic }, async () => null);
  S.r['s15'] = gate === undefined ? missing('语义判据：deps.semantic（壁含模型调用；不拿「未接线恒拒」顶替）') : produced({ decision: gate.decision, refused: gate.refused, userText: gate.userText, face: gate.face });
  /* 〔诊断〕拒答是「世界边界」的唯一出口，但以前只留一句给用户看、不留原因码。
   * 现在把壁的结论码与语义失败码打进 stderr（**不打印用户文本**），下次拒答时能一眼定位。 */
  if (gate !== undefined && gate.refused) {
    const wall = gate.decision as { readonly code?: unknown; readonly reason?: unknown; readonly semantic?: unknown; readonly semanticFailureCode?: unknown };
    stderr.write(`[wall-refused] result=拒绝 code=${String(wall.code ?? '?')} semantic=${String(wall.semantic ?? '?')}`
      + ` semanticFailureCode=${String(wall.semanticFailureCode ?? '-')} reason=${String(wall.reason ?? '?')}\n`);
  }
  recordSegment(S.ctx, 's15', S.r['s15']);
  S.markSeg('s15');
  S.r['s16'] = snap.ascension === undefined ? missing('飞升输入：ascension（三闸门产物；字段名由调用方给）') : produced(ascend(snap.ascension));
  recordSegment(S.ctx, 's16', S.r['s16']);
  S.markSeg('s16');
}


  // ── **W2 写入侧接线（回合末）** ───────────────────────────────────────────────
  // 口径与判据全在 `core/subconscious/turn-write.ts`（成云判据归 `ingest.ts`，本件不许重写）；
  // 这里只把**本轮已确证的事实**搬过去：用户句＋她的话（调用方给）／本轮时刻 `at`／情境标记／中断布尔。
  // 空句不喂（`ingest` 要非空原文；空句＝这轮没有说话，不拿空串占一个细节）。写失败由 `wireTurnEnd` 抛，本件不吞。
  // 〔H19·W1 订正〕情绪标签的取值：调用方显式给的优先；不给 ⇒ 本轮断面自己的当前十维（`currentValuesOf`）。
  // 产品 `/turn` 走断面 ⇒ `emotion.current`／`affection.emotion` 现成 ⇒ **产品链每轮都把当时情绪带进写入口**
  // （改前这一格没人传 ⇒ 产品路径上 `emotionTags` 恒为 `null`，W1 的行为一次都不发生）。
  // 〔H104·A-25〕没听见 ⇒ 这一轮**不喂任何句子**（用户那句没进耳朵，她也没说话），也**不打情绪标签**；
  // 不排队、不缓存 ⇒ 后续轮次不回填（spec-clarity「之前的仍当没听见」）。
export function writebackStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  const emotionCurrent = S.heard.unheard ? undefined : (deps.subconscious?.emotionCurrent ?? currentValuesOf(snap));
  const userSentence = S.heard.unheard || snap.sentence.trim() === '' ? [] : [{ text: snap.sentence, speaker: WIRE_SPEAKER_USER }];
  const herSentence = S.heard.unheard || deps.subconscious?.herWords === null || deps.subconscious?.herWords === undefined
    ? [] : [{ text: deps.subconscious.herWords, speaker: WIRE_SPEAKER_HER }];
  S.subconscious = deps.subconscious === undefined ? undefined : wireTurnEnd({
    stateFile: deps.subconscious.stateFile,
    now: S.at,
    sentences: [...userSentence, ...herSentence],
    scopes: deps.subconscious.scopes,
    interrupted: deps.subconscious.interrupted,
    // 〔H96·sd〕日界数：产品侧**不再声明**（该格已改可选）⇒ 给了才透传，**不拿 0 冒充**「没跨过日」。
    // 它只影响断情景判据②（`ingest.ts`），**不是**结算轴：结算触发＝长睡眠事件。
    ...(deps.subconscious.dayBoundariesCrossed === undefined
      ? {}
      : { dayBoundariesCrossed: deps.subconscious.dayBoundariesCrossed }),
    // F2：本轮「被打进材料」的意群＝回合首影子读取交出的那一份（未接影子读取 ⇒ 空数组，本轮无激活）。
    activatedThisRound: S.shadowReading === undefined ? [] : S.shadowReading.activatedThisRound,
    // H19·W2：把**旧信条链路的信条 id** 并列交过去（`memoryMaterial.creedIds`＝`tier:'creed'` 的条目）；
    // 只作对照展示，旧件一行不改、不替旧链造轴偏移。库空／未给读侧材料 ⇒ 空数组。
    oldCreedIds: S.memoryMaterial?.creedIds ?? [],
    // H19·W1：**当时情绪**（十维取值）交给写入口 ⇒ 本轮细节/点上落 1–2 个中文维名标签（不存数值）。
    emotionCurrent,
    // 〔R2／h34〕成长参数／情绪十维表：装配侧读好注入（缺 ⇒ `turn-write.ts` 抛并点名，不留默认值兜底）。
    growthParams: loadGrowthParams(),
    emotionDimensions: loadEmotionDimensions(),
    // 〔H172·tp〕话题层取名用的词性表：与档表**同一份缓存读数**（`productSalienceReading` 进程内只建一次）；
    // 纯增量注入，不改判据、不改事件层；不给这一格 ⇒ `turn-write.ts` 跳过话题登记（与改前逐字相同）。
    topicPosOf: (deps.salienceReading ?? productSalienceReading()).posOf,
    // 〔H191·evw〕事件层：切分器的内容名词取法＝**同一份**词性表（`topic-index.ts:nounFormsOf`，H176 验收用的同一支）。
    // 给了 ⇒ 回合末按库里已有句子重放切分器、写回 `store.events`／`store.expectations`；不给 ⇒ 事件层整段不发生。
    eventNounsOf: (text: string) => nounFormsOf([text], (deps.salienceReading ?? productSalienceReading()).posOf),
    ...(deps.subconscious.logFile === undefined ? {} : { logFile: deps.subconscious.logFile }),
  });
}


  // 〔H104·A-19〕记忆读写面（第二处消费）：系数与 `recall` 的窗口容量**同一个数**（同一件算式）；
  // 只报事实：系数、候选数、读预算、写保真比例。未注入 ⇒ 这一格缺席（不按 1 顶）。
  // 〔H207〕驱动量＝**同一个唤醒**：调用方显式给了 `arousal` 就用它，否则用本轮 `max(恐惧,怒,惊讶)`；
  // 两者都没有 ⇒ 不产这一格（不按 1 顶、不假装没降级）。
export function finishStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): PipelineResult {
  const bandwidthArousal = deps.bandwidth?.arousal ?? S.arousal10;
  const bandwidthReading = deps.bandwidth === undefined || bandwidthArousal === undefined ? undefined : (() => {
    const coefficient = bandwidthCoefficientOf(bandwidthArousal);
    return Object.freeze({ coefficient, memoryIO: memoryIoFaceOf(coefficient, deps.bandwidth!.memoryCandidates) });
  })();
  const emotion10Reading = S.emo10 === undefined || S.emo10Next === undefined || S.arousal10 === undefined
    ? undefined
    : Object.freeze({
      levels: S.emo10.levels, instantSurprise: S.emo10.instantSurprise, arousal: S.arousal10, nextState: S.emo10Next,
      pushes: S.pushes10 ?? {}, headrooms: S.headrooms10 ?? {},
      ...(S.relief === undefined ? {} : { relief: S.relief }),
    });
  // ── 〔H268〕**出口二：情绪冲击（每轮算一次，`null` 就不出声）** ─────────────────────
  // `push`＝本轮**七维推动量**（`delta6`：喜／悲／厌／怕／怒＋可选舒缓＋瞬时惊讶）——就是 s6 真吃掉的那一份。
  // θ／档数封顶（0.9／3 档）不在这里写死：由调用方经 `deps.impactPush` 给在册值（`memory/impact-push.ts` 头注有出处）。
  // **不给 `deps.impactPush` ⇒ 整段不发生**：不判冲击、读数里没有 impact 那一格（既有调用方逐字不变）。
  const pushOfRound: Readonly<Record<string, number>> | undefined = S.delta6 === undefined ? undefined : Object.freeze(Object.fromEntries(
    Object.entries(S.delta6).filter(([, value]) => typeof value === 'number' && Number.isFinite(value)) as [string, number][],
  ));
  const impact: Impact | null = deps.impactPush === undefined || pushOfRound === undefined
    ? null
    : impactOf({ ...deps.impactPush, push: pushOfRound });
  // 〔H268〕**本轮出声了没有**：冲击优先（一次最多一条），其次模型自己的检索回执（`deps.recallTrail`）。
  // 两个都没有 ⇒ **静默**：`memorySilent: true`、`memoryOut` 缺席——普通对话恒走这一支。
  const memoryOut: MemoryOut | undefined = impact !== null
    ? { channel: 'impact', impact }
    : deps.recallTrail === undefined
      ? undefined
      : { channel: 'recall', trail: deps.recallTrail };
  const memorySilent = memoryOut === undefined;
  return {
    readings: S.r, missing: Object.keys(S.r).filter((key) => S.r[key]?.status === 'missing'),
    modulation: S.mod.segment, modulationNulls: S.mod.nulls, memoryMaterial: S.memoryMaterial, memorySilent,
    ...(memoryOut === undefined ? {} : { memoryOut }),
    ...(deps.retrievalTool === undefined ? {} : { retrievalTool: deps.retrievalTool }),
    // 〔H45〕带外读数：每轮都给（未注入 ⇒ `not-injected`）；不占 16 段名字表、不进 `missing`。
    awareness: S.awareness,
    heard: S.heard,
    ...(bandwidthReading === undefined ? {} : { bandwidth: bandwidthReading }),
    // 〔H207〕键名沿用 `emotion9`（既有 API 名；类型与算式是十维，见 `PipelineResult.emotion9` 的注）。
    ...(emotion10Reading === undefined ? {} : { emotion9: emotion10Reading }),
    ...(S.subconscious === undefined ? {} : { subconscious: S.subconscious }),
    ...(S.shadowReading === undefined ? {} : { shadowRead: S.shadowReading }),
    // 〔H90·rw〕「没跑」也要留痕（原因）；跑了 ⇒ 这一格缺席（不记空串顶）。
    ...(S.shadowNotRun === undefined ? {} : { shadowReadNotRun: S.shadowNotRun }),
    // 〔H99·F-07〕实时没走 `m` 也要留痕（走了 `m` ⇒ 这一格缺席）。
    ...(S.mErosionNotRun === undefined ? {} : { mErosionNotRun: S.mErosionNotRun }),
    // 〔H90·rw〕涌现材料＝当轮内存字段（不落盘、不加写入口）；没跑影子读取 ⇒ 不给这个键。
    ...(S.emergentMaterial === null ? {} : { emergentMaterial: S.emergentMaterial }),
    // 〔H89·aw〕窗口＝影子读取里那一格**原样**搬过来（一处赋值；`null`＝本轮没调 `recall` ⇒ 不给这个键）。
    ...(S.shadowReading === undefined || S.shadowReading.window === null ? {} : { attentionWindow: S.shadowReading.window }),
  };
}
