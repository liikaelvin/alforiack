/**
 * core/pipeline-run-s5.ts —— **评价段读数装配**：s5 的 value（七数来源＋act 档各格＋三段覆盖读数）与 missing；
 * 环境染色段（`tuning`）留到 s11 之后由本段再写一次（同一引用，非复制）。
 */

import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { produced, missing } from './pipeline-readings.js';
import type { PipelineRunState } from './pipeline-run-state.js';

export function s5Step(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  // 〔H268〕心云工具化：静默默认（这段 noticedLines 是拆前就有的死读，保留原样、不删）。
  const noticedLines = S.perception === undefined ? [] : [
    ...S.perception.noticedChanges, ...S.perception.spaceNoticed,
    ...(S.perception.modulation === null ? [] : [`天气＝${S.perception.modulation.weather}`, `时段＝${S.perception.modulation.daypart}`]),
  ];
  S.s5Value = s5ValueOf(S, deps, snap);
  S.r['s5'] = S.s5Value === undefined ? missing(S.deltaWhy ?? '评价七数未产出（未点名原因＝契约违例）') : produced(S.s5Value);
}


  // 〔H190〕s5 读数写明**走了哪条**：`source:'act'`（句行为判定，第 0 档）／`source:'local'`（本机编码器）／
  // `source:'cloud'`（预录云端回复；本地失败而回退时另带 `fallbackReason`＝本地错误原文）。〔H192〕`undetermined` 已摘除：
  // `d_acceptance` 不属本层（改关系向度）⇒ 六数里没有「恒 0 未判」这一项。
  // 〔H233·单 A〕act 档另带四格（其余路径**一格都不多**，逐字不变）：`act` 行为三元组／`actMatrixRow` 矩阵行原样（未乘系数）／
  // `actFactors` 两条系数／`actPush` 推动量（含 `d_acceptance` 与 `surprise` 原值，便于逐格复核）。
  // 〔H237·单 B〕D/E 改**逐维**后，`actModulation` 另带 `gainByDim`（逐维增益）与 `dominantDim`（读数用的主推维）；
  // `factor`／`gainExcess` 保留＝**主推维**那一格的增益（不是全维总和，别当总乘子读）。
  // 〔H238·单 P7 → H262 删〕`actRehash` 那一格**已删**（翻旧账旁路整条移除，读数里不再有它）。
  // 〔H262〕新增三格：`actEmotion`（客观判断第四项：表达情绪七类之一）／`overlayOrder`（实际走过的覆盖段顺序，
  // 写死为 认知层 → 增益 → 期待）／`overlayTrail`（每段改了什么：客观值 → 覆盖后值）。**只输出、不参与任何推动量公式**。
  // 〔H263〕`actPush` 的含义扩一位：现在＝**感受（极性读法）× 增益**之后的那份推动量（`p=0` 时与改前逐位相同）；
  // `actMatrixRow`／`actFactors` 仍是**拆**那一侧的原样（基线行与两条系数，未吃极性）。
  // 〔H264→H265〕第一级两格＋字面一份（**只在「上一轮她的话给了」且数据件带 `models.implicature` 时才有**；
  // 否则一格不多，与改前逐字相同）：`implicature`（判的 有／无）／`literal`（字面判定四项）／
  // `literalAct`（查矩阵用的那个行为＝字面行为）。**不记「真意行为」**——本单不猜（`models.trueAct` 不参与）。
  // 其余路径（local／cloud）**一格都不多** ⇒ 与改前逐字相同。
export function s5ValueOf(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): Readonly<Record<string, unknown>> | undefined {
  return S.delta6 === undefined ? undefined : {
    delta: S.delta6,
    source: S.deltaSource ?? 'cloud',
    /* 〔级联读数〕谁判的这条句行为：本地 / 模型兜底 / 模型失败回退本地。 */
    ...(S.actJudgedBy === undefined ? {} : { actJudgedBy: S.actJudgedBy }),
    /* 〔用户体验改进计划〕判行结果原样带出（记录「当时怎么判的」，供开源项目训练）。 */
    ...(S.actJudged === undefined ? {} : { judgedAct: S.actJudged.act, judgedForce: S.actJudged.force, judgedCertainty: S.actJudged.certainty }),
    ...(S.actLlmGap === undefined ? {} : { actLlmGap: S.actLlmGap }),
    ...(S.fallbackReason === undefined ? {} : { fallbackReason: S.fallbackReason }),
    ...(S.actEmotion === undefined ? {} : { actEmotion: S.actEmotion }),
    ...(S.actContext === undefined ? {} : {
      implicature: S.actContext.implicature,
      literal: {
        act: S.actContext.literal.act, force: S.actContext.literal.force,
        certainty: S.actContext.literal.certainty, emotion: S.actContext.literal.emotion,
      },
      literalAct: S.actContext.act,
      // 「给了上下文但取不到（空串）」时点名：不静默当成「没有言外之意」。
      ...(S.actContext.note === undefined ? {} : { implicatureNotRun: S.actContext.note }),
    }),
    ...(S.actReading === undefined ? {} : {
      act: S.actReading.act, actMatrixRow: S.actReading.row, actFactors: S.actReading.factors, actPush: S.actReading.push,
      actModulation: { factor: S.actReading.modulation.factor, gainExcess: S.actReading.modulation.gainExcess,
        dominantDim: S.actReading.modulation.dominantDim, gainByDim: S.actReading.modulation.gainByDim,
        applied: S.actReading.modulation.applied, skipped: S.actReading.modulation.skipped },
    }),
    ...(S.overlay === undefined ? {} : { overlayOrder: S.overlay.order, overlayTrail: S.overlay.trail }),
    // 〔H244〕落空那一段：`expectationPush`（原样＝模块判出来的关系向度推动量）／`pushMerged`（合入后的推动量，
    // s6 吃的是它）／`expectationVerdicts`＋`expectationCounts`（逐条复算用）。
    // **三格只在「给了 `deps.expectations` 且走了 act 档」时出现**；其余情形一格不多（与改前逐字相同）。
    // 给了期待表却没走 act 档 ⇒ 记 `expectationNotRun` 点名（不静默：没有 act 推动量就没有可并入的那一份）。
    ...(deps.expectations === undefined ? {} : S.expectationReading === undefined ? {
      expectationNotRun: '期待表已注入，但本轮 s5 没走 act 档（落空段只接在 act 推动量之后：没有 act 推动量就没有「同一份推动量」可并入）',
    } : {
      expectationPush: S.expectationReading.push,
      pushMerged: S.expectationReading.pushMerged,
      expectationVerdicts: S.expectationReading.verdicts,
      expectationCounts: S.expectationReading.counts,
    }),
    // 〔H251/R67〕认知层读数：**只在给了 `deps.cognitionLayer` 时才有**（命中／未命中／弱命中各一格）——
    // `cognition`（命中条目 id／命中方式／kind，或只有 style 时的 `{id,style}`）／
    // `pushSuppressed`（只有 style ⇒ 推动量被压成 0）／`cognitionWeakHint`（弱触发单独命中 ⇒ 原判定照走）／
    // `cognitionMiss`（〔R67〕查了没中 ⇒ 原判定照走；让窗口分得清「没查」与「查了没中」）。
    // 不给层 ⇒ 这四格一格都不出现（与改前逐字相同）。
    ...(S.cognitionReading === undefined ? {} : { cognition: S.cognitionReading }),
    ...(S.pushSuppressed === undefined ? {} : { pushSuppressed: S.pushSuppressed }),
    ...(S.cognitionWeakHint === undefined ? {} : { cognitionWeakHint: S.cognitionWeakHint }),
    ...(S.cognitionMiss === undefined ? {} : { cognitionMiss: S.cognitionMiss }),
    // 〔H263〕感受层三格（**只在 `deps.actFeel` 给了才有**；不给 ⇒ 一格不多，与改前逐字相同）：
    // `polarity`（p 值＋`neutral` 标记＋八个量归一化前/后的读数）／`reading`（选中/插值后的读法名、各档权重、
    // 插值后的八维推动量——**未乘**力度/确定性）／`feelNotRun`（点了 `actFeel` 却算不出时点名，含缺哪些键）。
    // 感受那一段改了什么，另在 `overlayTrail` 的 `{stage:'feel'}` 条目里（`from`→`to`＝客观推动量→她感到的推动）。
    ...(S.polarityReading === undefined ? {} : { polarity: S.polarityReading }),
    ...(S.actReadingSelection === undefined ? {} : { reading: S.actReadingSelection }),
    ...(S.feelNotRun === undefined ? {} : { feelNotRun: S.feelNotRun }),
    // 〔R90〕矩阵位移（情感 → 情绪推动）两格：`feelMatrix`（作用了 ⇒ 逐格 S／p／端点／位移＋缺格原因）／
    // `feelMatrixNotRun`（本段跑了但矩阵不可用 ⇒ 原话点名，推动量退回客观位移）。两格互斥；都没有 ⇒ 本段没跑。
    ...(S.feelMatrix === undefined ? {} : { feelMatrix: S.feelMatrix }),
    ...(S.feelMatrixNotRun === undefined ? {} : { feelMatrixNotRun: S.feelMatrixNotRun }),
    /* 本轮冲击信号（一轮内有效；不写进断面、不延续到下一轮）。 */
    ...(S.shock10 === undefined ? {} : { shock: S.shock10 }),
  };
}
