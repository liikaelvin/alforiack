/**
 * core/pipeline-run-appraisal.ts —— **评价七数的三档来源**（act／local／cloud）＋ act 档内的**三段覆盖**
 * （认知层 → 感受 → 增益 → 期待；顺序由 `overlay-order.ts` 的顺序闸在运行时就红）。
 *
 * 拆前是 `runPipeline` 里最长的一段；分支、判据、错误文案、读数形状一字未改。
 */

import { parseAppraisalDelta } from './appraisal-delta.js';
import { inferAppraisalDeltaLocal } from './appraisal-delta-local.js';
import { factorsOf, judgeActWithContext, judgeActWithMargin, matrixRowOf, pushOfAct } from './act-judge.js';
import { judgeActByLlm, ACT_JUDGE_MODE, ACT_MARGIN_THRESHOLD } from './act-llm.js';
import { applyModulation as applyActModulation, modulationOfAct } from './act-modulate.js';
import { overlaySequencer } from './overlay-order.js';
import { feelOfAct, missingStateOf } from './act-feel.js';
import { lookup as cognitionLookup } from './cognition-store.js';
import { judgeRelapse } from './expectation-relapse.js';
import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { missing, samePush, addPushOf, cognitionPushOf, ZERO_PUSH } from './pipeline-readings.js';
import type { PipelineRunState } from './pipeline-run-state.js';


  // ── **情绪 v4（H179）＝评价七数 → 九维推进 → 唤醒 `max(九维)`**；〔H190〕七数改**本地优先** ──────────
  // 段 5 七数的来源：**本地优先**（一句话 ⇒ 七个数不再调云端）。
  // 0) 〔H233·单 A〕`deps.actDelta === true` ⇒ **第 0 档**：本机句行为判定（`core/act-judge.ts:actDeltaOf`）
  //    ＋ 矩阵查表得推动量，记 `source:'act'`；本档不碰下两档（本地服务／预录回复给了也不看、不联网）。
  // 1) `deps.appraisalDeltaLocal` 给了 ⇒ 先走本机常驻服务（`core/appraisal-delta-local.ts`），成功记 `source:'local'`。
  // 2) 本地失败 ⇒ **只有**同时给了旧 `appraisalDelta.reply`（预录云端回复）才解析它，记 `source:'cloud'`
  //    ＋ `fallbackReason`（本地错误原文）；**没有旧 reply 就抛**（不静默回退、不补 0）。
  // 3) 没给本地入口 ⇒ 旧 reply 分支照走（记 `source:'cloud'`）；两者都无 ⇒ s5 记 missing（不按 0 顶）。
export async function resolveAppraisalDelta(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): Promise<void> {
  S.deltaIn = deps.appraisalDelta;
  S.localIn = deps.appraisalDeltaLocal;
  if (deps.actDelta === true) {
    // 〔H242〕数据件由初始化侧装载后注入；缺 ⇒ 抛错点名（main 侧不读文件、不静默回退到本地／云端两档）。
    if (deps.actData === undefined) {
      throw new Error('[pipeline] s5 act 档缺 deps.actData（app/data 的 act-judge-model／act-weights／act-persona／act-relation／parameters 五件未装载）⇒ 由初始化侧 core/init/act-data.ts:loadActData(root) 装载并传 deps.actData；main 侧不读文件、不内置默认值');
    }
    S.actData = deps.actData;
    await actJudgeStep(S, deps, snap);
    actCognitionStep(S, deps, snap);
    actFeelStep(S, deps, snap);
    actGainExpectationStep(S, deps, snap);
  } else if (S.localIn !== undefined) {
    try {
      S.delta7 = (await inferAppraisalDeltaLocal(snap.sentence, S.localIn)).delta;
      S.deltaSource = 'local';
    } catch (error) {
      if (S.deltaIn === undefined) throw error; // 判据②：服务不可用且无预录回复 ⇒ 整轮 reject，错误原文含 s5／URL／cause
      S.fallbackReason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
  }
  if (S.delta7 === undefined && S.deltaIn !== undefined) {
    try { S.delta7 = parseAppraisalDelta(S.deltaIn.reply); S.deltaSource = 'cloud'; } catch (error) {
      S.deltaWhy = `评价七数解析失败（原文原样上报，不改写）：${error instanceof Error ? error.message : String(error)}`;
    }
  }
  if (S.delta7 === undefined && S.deltaIn === undefined && S.fallbackReason === undefined) {
    S.deltaWhy = '评价七数：deps.appraisalDeltaLocal（本机服务）或 deps.appraisalDelta.reply（预录回复；六推动量 −1…+1 ＋瞬时惊讶 0…1／null）';
  }
  S.delta6 = S.delta7;
}


  /* ── ① 客观判断（与「她是谁」无关，换谁听都一样）────────────────────────────────
   * 七行为／力度／确定性／〔H262〕表达情绪 —— 四项一次判完（同一串特征、同一个模型文件的四个头）。
   * 推动量＝矩阵行 × 力度 × 确定性（`pushOfAct`）；人格/关系/期待都属**覆盖**，在下面按固定顺序落。
   * 判定／查表抛错 ⇒ 就地冒泡（空句、数据件缺项一律点名）：不按 0 顶、不静默回退到本地／云端。
   * 〔H264→H265〕**第一级**：上下文（`snap.previousHerWords`）＋数据件 `models.implicature` 都在 ⇒
   *   `judgeActWithContext` **只判有没有言外之意**；判「有」也**不换行为**（不猜真意行为，`models.trueAct` 不参与），
   *   底下是什么交给下面的感受层用极性去读（`_implicature` 三档）。
   *   缺上下文或缺那一格模型 ⇒ 按「无」处理 ⇒ 与改前逐字相同（负控制）。
   *   三态：**没给上下文（`undefined`）⇒ 这一层不发生、读数一格不多**（负控制）；
   *   **给了但空串（首轮／快照取不到）⇒ 按「无」处理，并在读数记 `implicatureNotRun` 点名**；
   *   给了非空 ⇒ 读数带 `implicature`／`literal`／`literalAct` 三格。
   */
export async function actJudgeStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): Promise<void> {
  const contextOffered = snap.previousHerWords !== undefined;
  const contextReady = contextOffered && (snap.previousHerWords ?? '').trim().length > 0
    && S.actData.judge.models.implicature !== undefined;
  S.contextJudged = judgeActWithContext(snap.sentence, contextReady ? snap.previousHerWords : undefined, S.actData);
  // 行为类别永远取字面（命中言外之意也不换）⇒ 查矩阵／乘系数与改前逐位相同。
  S.judged = S.contextJudged.literal;
  /* 〔级联·所有者 2026-12-05〕本地判行「拿不准」（第一名与第二名分差 < 阈值）且有模型口 ⇒
   * 让模型补判一次。所有者口径：「规则不可用：主语变了，宾语变了，承前省略都没招」；
   * 「LLM 可以胜任，但成本延迟大」⇒ 只在这一档调，绝大多数句子仍走本地（0 ms、零成本）。 */
  S.actJudgedBy = 'local';
  const localVerdict = judgeActWithMargin(snap.sentence, S.actData);
  /* ── 判行分流（所有者 2026-12-05）──────────────────────────────────────────────
   * 「留着，但是先注释掉，用回退链直接走 LLM。等后面数据攒起来了，我们训练。」
   * 当前 `ACT_JUDGE_MODE='llm'`：每句直接问模型；本地判定只作失败回退。
   * 级联分支（本地先判、拿不准或判「平」才问模型）**保留在下面**，切 `ACT_JUDGE_MODE='cascade'` 即启用。 */
  const needsModelCheck = ACT_JUDGE_MODE === 'llm'
    || ((localVerdict.actMargin < ACT_MARGIN_THRESHOLD || localVerdict.act === '平')
      && ACT_JUDGE_MODE === 'cascade');
  if (needsModelCheck && deps.appraisal?.llm !== undefined) {
    try {
      const llm = await judgeActByLlm(snap.sentence, deps.appraisal.llm, {
        ...(deps.appraisal.deadline === undefined ? {} : { deadline: deps.appraisal.deadline }),
        ...(snap.previousHerWords === undefined ? {} : { context: snap.previousHerWords }),
      });
      S.judged = Object.freeze({
        act: llm.act,
        force: llm.force ?? S.judged.force,
        certainty: llm.certainty ?? S.judged.certainty,
        emotion: llm.emotion ?? S.judged.emotion,
      });
      S.actJudgedBy = 'llm';
    } catch (error) {
      S.actJudgedBy = 'local-fallback';
      S.actLlmGap = `低置信句（margin=${localVerdict.actMargin.toFixed(3)}）走模型判行失败 ⇒ 回退本地判定「${S.judged.act}」：${error instanceof Error ? error.message : String(error)}`;
    }
  }
  // 数据件没有那一格 ⇒ 读数一格不多（「不传模型」负控制）；给了上下文（含空串）且模型在 ⇒ 记读数。
  if (contextOffered && S.actData.judge.models.implicature !== undefined) {
    S.actContext = S.contextJudged;
  }
  S.row = matrixRowOf(S.judged.act, S.actData);
  S.factors = factorsOf(S.judged, S.actData);
  const objectivePush = pushOfAct(S.judged, S.actData).push;
  S.actEmotion = S.judged.emotion;
  S.actJudged = { act: S.judged.act, force: S.judged.force, certainty: S.judged.certainty, emotion: S.judged.emotion };
  S.push = objectivePush;
  S.overlay = overlaySequencer();
}


  /* ── ②-a 认知层覆盖（第 1 段）────────────────────────────────────────────────
   * 〔H251〕**认知层前置查一次**（`team/spec-cognition-layer.md` §一：能命中就不用猜）：
   * 纯字符串三级检索，不调模型、不读盘。**不给 `deps.cognitionLayer` ⇒ 这次调用都不发生**。
   * 命中（强）⇒ 这一段**覆盖**客观判断：有 `effect.emotion` 就用它当推动量（不查矩阵、不做增益）；
   * 只有 `effect.style` ⇒ 推动量压成 0（`pushSuppressed:true`，不是「恰好吃了个 0」）。
   * 未命中／只有弱触发 ⇒ 这一段**不改值**（弱触发只提高警觉，spec §六）⇒ 轨迹里不留空壳条目。
   */
export function actCognitionStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  S.overlay.enter('cognition');
const cognized = deps.cognitionLayer === undefined ? undefined : cognitionLookup(deps.cognitionLayer, snap.sentence);
  const cogStrong = cognized !== undefined && cognized.status === 'hit' && cognized.strength === 'strong';
  S.cognitionTookOver = false;
  if (cogStrong && cognized.entry.effect.emotion !== undefined) {
    const next = cognitionPushOf(cognized.entry.effect.emotion, cognized.entry.id);
    S.overlay.record({
      stage: 'cognition', status: 'applied', from: S.push, to: next,
      why: '强触发命中且条目有 effect.emotion ⇒ 用该条的 emotion 当推动量（覆盖客观判断的矩阵推动量）',
      detail: { id: cognized.entry.id, hitBy: cognized.hitBy, kind: cognized.entry.kind },
    });
    S.push = next;
    S.cognitionReading = { id: cognized.entry.id, hitBy: cognized.hitBy, kind: cognized.entry.kind };
    S.cognitionTookOver = true;
  } else if (cogStrong) {
    S.overlay.record({
      stage: 'cognition', status: 'suppressed', from: S.push, to: ZERO_PUSH,
      why: '强触发命中但条目只有 effect.style ⇒ 不产生推动（推动量被压成 0，只影响表达风格）',
      detail: { id: cognized.entry.id, hitBy: cognized.hitBy, style: cognized.entry.effect.style ?? '' },
    });
    S.push = ZERO_PUSH;
    S.cognitionReading = { id: cognized.entry.id, hitBy: cognized.hitBy, style: cognized.entry.effect.style ?? '' };
    S.pushSuppressed = true;
    S.cognitionTookOver = true;
  }
  // ④ 弱触发单独命中：只留标记，推动量仍是原判定（`cognitionWeakHint:true`）。
  //    强命中那几行**不记**这一格（`cognition` 已经说明了命中；强／弱同时给会让读数自相矛盾）。
  if (cognized !== undefined && cognized.status === 'hit' && !cogStrong) S.cognitionWeakHint = true;
  // ⑤ 未命中：查过但没中 ⇒ 留一格标记（推动量不变；不造条目、不改 strength 语义）。
  if (cognized !== undefined && cognized.status === 'miss') S.cognitionMiss = true;
}


  /* ── ②-a′ 感受（**认知层之后、增益之前**：所有者裁定的「拆 → 感受 → 覆盖」顺序）──────────────
   * 〔H263〕**状态影响评价的唯一接入点**：同一句客观含义，在「极性」这副有色眼镜下被读成不同的推动量。
   * - 极性只由**状态**算（`core/act-feel.ts:polarityOf`）：入参里没有句子、没有行为；
   * - 读法来自 `app/data/act-readings.json` 的端点（每格只有一个 `zero` 档，〔R91〕原 neg／pos 两档已删），
   *   推动量＝端点 × (2p − 1)（〔R90〕），不按档位硬切、不插值；
   * - 端点 `e` 取 `zero`（＝`act-weights.json` 现对应行，装载时逐位校验）；极性只作读数与叙述。
   * **不给 `deps.actFeel` ⇒ 这一整段不发生**，s5 读数一格不多（既有调用方逐字不变）。
   */
export function actFeelStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  if (deps.actFeel !== undefined) {
    const missingState = missingStateOf(deps.actFeel);
    if (S.cognitionTookOver) {
      S.feelNotRun = '认知层强命中已接管推动量（这份推动量不是客观判断的产物）⇒ 感受层不作用（顺序：认知层→拆→感受→增益）';
      S.overlay.recordFeel({ status: 'skipped', from: S.push, to: S.push, why: S.feelNotRun });
    } else if (missingState.length > 0) {
      // 缺十维或感情 ⇒ 极性算不出 ⇒ 该段不发生：**不按 0 顶、不默认中性**，在读数里点名。
      S.feelNotRun = `状态缺项（${missingState.join('；')}）⇒ 极性算不出 ⇒ 感受这一段不发生（不按 0 顶、不默认中性）`;
      S.overlay.recordFeel({ status: 'skipped', from: S.push, to: S.push, why: S.feelNotRun });
    } else {
      const felt = feelOfAct({
        act: S.judged.act, state: deps.actFeel, ranges: S.actData.ranges, readings: S.actData.readings,
        forceFactor: S.factors.forceFactor, certaintyFactor: S.factors.certaintyFactor,
        // 〔H265〕第一级命中 ⇒ 读法改从 `_implicature` 取（行为类别仍是字面那个，只读法换了）。
        implicature: S.contextJudged.implicature,
        // 〔R90〕矩阵件：数据件在 ⇒ 推动量＝端点 × (2p − 1)（p＝当前情感在 S 上的均值）；不在 ⇒ 这一格不传
        // （本段不作用，推动量退回端点位 × 力度 × 确定性）。
        ...(S.actData.matrix === undefined ? {} : { matrix: S.actData.matrix }),
      });
      S.polarityReading = felt.polarity;
      S.actReadingSelection = felt.reading;
      // 〔R90〕矩阵件的两态读数：**未作用**（未载／缺格／缺端点／读法维缺值 ⇒ 原话点名）与**作用了**（逐格读数）分开记。
      if (felt.matrix === undefined || felt.matrixWhy !== undefined) {
        S.feelMatrixNotRun = felt.matrixWhy ?? '矩阵件未作用（原因未登记）';
      } else {
        S.feelMatrix = {
          applied: true,
          leg: 'emotion',
          act: felt.matrix.act,
          cells: felt.matrix.cells.map((cell) => ({
            dim: cell.dim, read: cell.read, endpoint: cell.endpoint,
            p: cell.p, displacement: cell.displacement, basis: cell.basis,
          })),
          missing: felt.matrix.missing,
          push: felt.matrix.push,
        };
      }
      if (!samePush(S.push, felt.push)) {
        S.overlay.recordFeel({
          status: 'applied', from: S.push, to: felt.push,
          why: `状态 ⇒ 极性 p=${felt.polarity.value.toFixed(4)}${felt.polarity.neutral ? '（中性标记）' : ''} ⇒ 读法「${felt.reading.label}」（叙述）；推动量＝端点 × (2p−1) × 力度／确定性`
            + (felt.matrix === undefined || felt.matrixWhy !== undefined
              ? '；矩阵不可用 ⇒ 本段不作用（退回客观位移 e×力度×确定性）'
              : `；逐格：${felt.matrix.cells.map((cell) => `${cell.dim}(p=${cell.p.toFixed(3)},d=${cell.displacement.toFixed(6)})`).join('／')}`),
          detail: {
            polarity: felt.polarity.value, neutral: felt.polarity.neutral,
            reading: { act: felt.reading.act, label: felt.reading.label, name: felt.reading.name },
            ...(felt.matrix === undefined ? {} : {
              matrix: {
                leg: felt.matrix.leg,
                cells: felt.matrix.cells.map((cell) => ({ dim: cell.dim, read: cell.read, endpoint: cell.endpoint, p: cell.p, displacement: cell.displacement })),
                missing: felt.matrix.missing,
              },
            }),
          },
        });
      }
      S.push = felt.push;
    }
  }
}


  /* ── ②-b 增益（第 2 段）──────────────────────────────────────────────────────
   * 〔H234〕**人格/关系调制**：`D 性格 × E 关系` 两张矩阵按轴位插值。
   * 〔H237·单 B〕改**逐维**：`增益_d = 1 + Σ_轴(系数_d − 1)`，推动量**逐维**乘本维增益；
   * **总乘子闸 [0.3, 2.0] 作废**（极端就是极端），仍按矩阵口径界逐维截断（见 `core/act-modulate.ts`）。
   * 关系参数取上轮感情当前值（`snap.affectionPrevious`）；性格参数取 `deps.personaParams`；缺值⇒该轴跳过并登记。
   * 认知层已接管时这一段**跳过并留痕**（口径一字未改：认知层给的推动量不再吃人格/关系增益）。
   */
export function actGainExpectationStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  S.overlay.enter('gain');
  let modulation: ReturnType<typeof modulationOfAct> | undefined;
  if (S.cognitionTookOver) {
    S.overlay.record({
      stage: 'gain', status: 'skipped', from: S.push, to: S.push,
      why: '认知层已给出／压掉推动量（强命中）⇒ 增益不作用在这一份推动量上（H251 口径，本单不改）',
    });
  } else {
    modulation = modulationOfAct(S.judged.act, deps.personaParams ?? {}, snap.affectionPrevious ?? {}, S.actData);
    const modulated = applyActModulation(S.push, modulation);
    if (!samePush(S.push, modulated)) {
      S.overlay.record({
        stage: 'gain', status: 'applied', from: S.push, to: modulated,
        why: '人格（P1/P3/P4/P5）× 关系（S1–S6）逐维放大缩小：推动量逐维乘本维增益后按口径界截断',
        detail: {
          gainByDim: modulation.gainByDim, dominantDim: modulation.dominantDim,
          applied: modulation.applied, skipped: modulation.skipped,
        },
      });
    }
    S.push = modulated;
    S.actReading = {
      act: { act: S.judged.act, force: S.judged.force, certainty: S.judged.certainty },
      row: S.row, factors: S.factors, push: S.push, modulation,
    };
  }
  // 〔H244〕**期待落空**（第 3 段）：act 推动量算完之后（增益已落）判一次落空，把 `relationPush` **加性**并入
  // 同一份推动量 ⇒ `pushForDelta`＝合入后的那一份（s6 吃的就是它）。`actReading.push` 仍是**合入前**的原值，
  // 读数里两格分开记（见 s5 的 `actPush`／`expectationPush`／`pushMerged`），便于复算与回放。
  // **不给 `deps.expectations` ⇒ 这一整段不发生**：`overlayOrder` 里就没有 `expectation`，轨迹一格不多。
  let pushForDelta: Readonly<Record<string, number>> = S.push;
  if (deps.expectations !== undefined) {
    S.overlay.enter('expectation');
    const relapse = judgeRelapse({ expectations: deps.expectations, now: S.at });
    const merged = addPushOf(pushForDelta, relapse.relationPush);
    S.overlay.record({
      stage: 'expectation', status: samePush(pushForDelta, merged) ? 'skipped' : 'applied',
      from: pushForDelta, to: merged,
      why: samePush(pushForDelta, merged)
        ? '期待表里这一轮没有落空的（全 pending／被顶掉）⇒ 不加这一笔'
        : '他留下未闭合的起、到期没等到回应 ⇒ 落空的关系向度推动量加性并入（distance↑、acceptance↓、fear↑）',
      detail: { relationPush: relapse.relationPush, verdicts: relapse.verdicts, counts: relapse.counts },
    });
    pushForDelta = merged;
    S.expectationReading = {
      push: relapse.relationPush, pushMerged: pushForDelta,
      verdicts: relapse.verdicts, counts: relapse.counts,
    };
  }
  // 映射回评价层口径：`d_acceptance` 已于 H192 退役（属关系向度）⇒ **不进** `delta`，只留在读数里；
  // 瞬时惊讶按 `AppraisalDelta` 的 0…1 口径截断（与 `emotion10.ts:applyDelta` 的 clamp 同一结果），原值留读数。
  const rawSurprise = pushForDelta['surprise'];
  S.delta7 = {
    d_joy: pushForDelta['d_joy'] as number,
    d_sadness: pushForDelta['d_sadness'] as number,
    d_disgust: pushForDelta['d_disgust'] as number,
    d_fear: pushForDelta['d_fear'] as number,
    d_anger: pushForDelta['d_anger'] as number,
    ...(typeof pushForDelta['d_relief'] === 'number' ? { d_relief: pushForDelta['d_relief'] } : {}),
    surprise: typeof rawSurprise === 'number' ? Math.min(1, Math.max(0, rawSurprise)) : null,
  };
  S.deltaSource = 'act';
}
