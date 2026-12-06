/**
 * core/pipeline-run-emotion.ts —— **情绪与情感**：s6 十维推进（含动力学回落／趋近疏离）、s6 读数与回合对象写回、
 * s7 感情一步（回归／漂移／驱动／期待／沉淀／行为推动腿 ＋ 腿二矩阵位移）。
 *
 * 算式唯一份仍在 `emotion10.ts`／`segments/steps.ts`／`numeric/**`；本件只装配入参与读数，顺序照拆前。
 */

import { impulseOfAct } from './numeric/affection-impulse.js';
import { matrixLegOf } from './matrix-fn.js';
import { applyDelta, approachOf, arousalOf as emotion10ArousalOf, clearInstant, distanceOf } from './emotion10.js';
import type { Emotion10Levels } from './emotion10.js';
import { dynamicsReadingOf, missingRestingOf, resolveDecayDelta, resolveEmotionDynamics, resolveEmotionHalfLife, stepEmotionByAbsoluteTime } from './numeric/emotion-dynamics.js';
import { affectionOfEmotion } from './segments/steps.js';
import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { produced, missing, recordSegment, lack } from './pipeline-readings.js';
import type { PipelineRunState } from './pipeline-run-state.js';


  // 〔H207〕十维一步：`applyDelta`（六推动维 `level += d×coeff`，clamp 0–1；惊讶只写当轮字段）；
  // 轮末 `clearInstant` ⇒ `emo10Next`（下一轮入参）；唤醒＝`arousalOf`（`max(恐惧,怒,惊讶)`，舒缓不进）。
export function emotionStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  S.emo10In = snap.emotion9;
  
  
  // 〔H237·单 C〕s6 的**动力学读数**：只在 `deps.dynamicsParams` 给了时才有这一格（不给 ⇒ 与改前逐字相同）。
  
  if (S.delta6 === undefined) {
    S.emo10Why = '上游评价（s5）未产出 ⇒ 十维不推进';
  } else if (S.emo10In === undefined) {
    S.emo10Why = '情绪十维入参：emotion9（上轮 state ＋ 六个拉动系数 coeffs；系数由调用方给，本件不自定）';
  } else if (deps.dynamicsParams === undefined) {
    // **负控制**：不传动力学参数 ⇒ 与改前逐字相同（一行不多、一式不改）。
    S.emo10 = applyDelta(S.emo10In.state, S.delta6, S.emo10In.coeffs);
  } else {
    const resolved = resolveEmotionDynamics(deps.dynamicsParams);
    const resting = deps.dynamicsParams.resting ?? snap.emotion?.resting;
    if (resolved.status !== 'resolved') {
      S.dynamicsReading = { status: 'undetermined', why: resolved.reason };
      S.emo10 = applyDelta(S.emo10In.state, S.delta6, S.emo10In.coeffs);
    } else if (resting === undefined) {
      S.dynamicsReading = {
        status: 'missing',
        why: '静息水平未给：deps.dynamicsParams.resting 与 snapshot.emotion.resting 都没有 ⇒ 算不出位移 d=current−resting（不按 0 顶）',
      };
      S.emo10 = applyDelta(S.emo10In.state, S.delta6, S.emo10In.coeffs);
    } else {
      const gaps = missingRestingOf(S.delta6, resting);
      if (gaps.length > 0) {
        S.dynamicsReading = {
          status: 'missing',
          why: `静息水平缺维：${gaps.join('、')}（位移 d=current−resting 无基线 ⇒ 不猜；本轮回退 applyDelta）`,
        };
        S.emo10 = applyDelta(S.emo10In.state, S.delta6, S.emo10In.coeffs);
      } else {
        // 〔H260〕**按绝对时间回落**：Δt 三路来源（显式 → 上一轮时刻 → 标称 1 轮，缺项点名）；
        // P2 只进乘数 m(t)（t=0.5 ⇒ 精确 1.0）；随后逐维「先降后推」。
        const halfLife = resolveEmotionHalfLife(deps.dynamicsParams);
        const decayDelta = resolveDecayDelta({
          explicitSeconds: deps.decayDeltaSeconds,
          previousAtEpochSeconds: snap.percept?.previousAtEpochSeconds ?? null,
          atEpochSeconds: S.at,
          nominalSecondsPerRound: halfLife.nominalSecondsPerRound,
        });
        const stepped = stepEmotionByAbsoluteTime({
          state: S.emo10In.state, delta: S.delta6, coeffs: S.emo10In.coeffs, resting,
          dynamics: resolved.value, halfLife, decayDelta,
        });
        S.emo10 = stepped.state;
        S.dynamicsReading = dynamicsReadingOf(resolved.value, stepped.reading);
      }
    }
  }
}


  // ── 〔H193〕**趋近／疏离**：由**上一轮感情**定（滞后一轮；顺序约束已定，不改 s6／s7 次序）──────────────
  // 落点选择＝「s6 之后（推进算式 `applyDelta` 已算完）、s7 之前」，具体插在 `clearInstant`／唤醒／s6 读数之前，理由两条：
  // ① **单一事实源**：s6 读数、`nextState`、s7 的上游十维、表达上游、唤醒必须是**同一份**十维。若放在 s7 之后再覆盖，
  //    s6 读数里的两维就与 `nextState` 不一致（要么二次改写已交出的读数，要么同时存在两份真值）；
  // ② 唤醒在覆盖**之后**算 ⇒ 判据「把趋近／疏离推满，唤醒不变」是对**最终值**的负控制，不是对中间值。
  // 算式（含系数）只在 `core/emotion10.ts`：本件只装配入参、只覆盖这两维，一字不改系数。
  // 感情层缺键 ⇒ `approachOf`／`distanceOf` **原地抛错点名**（外层不接、不按 0 顶 —— 缺一份感情＝没判，不是「零冲动」）。
export function relationStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  
  if (S.emo10 !== undefined) {
    const affPrev = snap.affectionPrevious;
    if (affPrev === undefined) {
      // 不给上一轮感情 ⇒ **保持上轮值**：`applyDelta` 不拉这两维，这里一字不改；如实记 `missing` 并点名。
      S.relationImpulse = Object.freeze({
        approach: S.emo10.levels.emo_approach, distance: S.emo10.levels.emo_distance, source: 'missing' as const,
        why: '上一轮感情当前值未给：snapshot.affectionPrevious（趋近／疏离不按 0 顶、不猜 ⇒ 保持上轮值）',
      });
    } else {
      const approach = approachOf({ affection: affPrev, levels: S.emo10.levels });
      const distance = distanceOf({ affection: affPrev, levels: S.emo10.levels });
      S.relationImpulse = Object.freeze({ approach, distance, source: 'previous-affection' as const });
      S.emo10 = Object.freeze({
        levels: Object.freeze({ ...S.emo10.levels, emo_approach: approach, emo_distance: distance }) as Emotion10Levels,
        instantSurprise: S.emo10.instantSurprise,
      });
    }
  }
  S.emo10Next = S.emo10 === undefined ? undefined : clearInstant(S.emo10);
  S.arousal10 = S.emo10 === undefined ? undefined : emotion10ArousalOf(S.emo10);
}


  // 段 6 情绪（〔H207〕**十维**）：`applyDelta` 推进九个持续维 ＋ 当轮惊讶；`arousal`＝`max(恐惧,怒,惊讶)`；
export function emotionRecordStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  // `nextState`＝轮末已清惊讶。`relief`＝舒缓维的来路（`judged`／`missing`，见上）。
  // 〔H193〕趋近／疏离两维已在上一步由**上一轮感情**覆盖（`relationImpulse` 随本段交出：两个数＋来源＋缺席点名）。
  // 〔H237·单 C〕给了 `deps.dynamicsParams` ⇒ 本段另带 `dynamics` 一格（t／β／十维 λ 或未定原因）；
  // 不给 ⇒ 这一格不出现（负控制：读数形状与改前逐字相同）。
  S.r['s6'] = S.emo10 === undefined || S.emo10Next === undefined || S.arousal10 === undefined
    ? missing(S.emo10Why ?? '情绪十维未推进（未点名原因＝契约违例）')
    : produced({
      levels: S.emo10.levels, instantSurprise: S.emo10.instantSurprise, arousal: S.arousal10, nextState: S.emo10Next, relationImpulse: S.relationImpulse,
      ...(S.relief === undefined ? {} : { relief: S.relief }),
      ...(S.dynamicsReading === undefined ? {} : { dynamics: S.dynamicsReading }),
    });
  recordSegment(S.ctx, 's6', S.r['s6']);
  S.markSeg('s6');
  // 〔H179 v4〕**数值消费者改读一个量**：唤醒写进回合对象（`ctx.arousal`）并进 `ctx.derived['emo_arousal']`；
  // 同时按 `pushesOf`／`headroomsOf` 的产出写 `pushes`／`headrooms`（**已写过的不重写**：`turn-assembly` 的既有写点优先）。
  if (S.ctx !== undefined && S.arousal10 !== undefined) {
    if (S.ctx.arousal === null) S.ctx.setArousal(S.arousal10);
    if (!('emo_arousal' in S.ctx.derived)) S.ctx.setDerived('emo_arousal', S.arousal10);
    for (const [dim, value] of Object.entries(S.pushes10 ?? {})) if (!(dim in S.ctx.pushes)) S.ctx.setPush(dim, value);
    for (const [dim, value] of Object.entries(S.headrooms10 ?? {})) if (!(dim in S.ctx.headrooms)) S.ctx.setHeadroom(dim, value);
  }
}


  // 段 7：`affection.resting` 由**入口按断面**给（`character.affectionBase` 六维，`aff_*`）——本段**不认任何「类」**
  // （`preset-library.json` 的「八类」整块已删、按类反查的那个函数已删）。入参已给而段内真抛（如六维缺项）⇒ **只把该段的错因原文
  // 记进 s7 读数**，不吞、不默认；其余段照常跑（冒泡会让整轮全断，连其它段读数都看不到）。
  // 算式一字未动：仍走 `segments/steps.ts:affectionOfEmotion`；上游取值＝**九维原样**（含当轮惊讶）。
export function affectionInputsStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  const affIn = snap.affection; S.affResting = affIn?.resting;
  // 〔R49·二〕**感情当前值＝断面 `character.affection`**（入口按断面 `affectionPrevious` 给，见
  // `adapters/snapshot-entry.ts:543-548`「回合开始读到的就是上一轮 s7 交出的当前值」）。
  // 改前这一格没接：`buildAffectionState` 拿基线当当前值 ⇒ 位移恒 0 ⇒ 回归量 `−d·r`（§9.3）恒 0
  // ⇒ 四轮 `s7.changed=[]`（审计 §二③）。本件**只装配入参**：算式仍在 `segments/steps.ts:affectionOfEmotion`
  // 与 `numeric/affection-impact.ts`，一个字不改。不给 `affectionPrevious` ⇒ 与改前逐字相同（current 取基线）。
  S.affCurrent = snap.affectionPrevious;
  // 〔R54·G12〕漂移腿（偏移量）的输入：逐感情维的「窗口统计值」。给了 ⇒ `affectionStep` 落
  // `(窗口统计值 − 当前值) × aff.drift_coefficient(#29=0.03)`；不给 ⇒ 只走回归腿（#30=0.02）并记原话 gap。
  S.affWindowStat = snap.windowStat;
  // 〔R60〕驱动维（`aff_longing`）的驱动源读数：给了 ⇒ 值直接落 `after`（不走回归／漂移腿）；不给 ⇒ 该维进 `skipped`。
  S.affDriverValues = snap.driverValues;
  // 〔R87〕**期待结账的信任位移**（`{aff_trust: ±δ}`）：给了 ⇒ 作为又一条染色落进 s7（读数 `step.expectation`）；
  // 不给（没有新定论／只悬着）⇒ 这条腿不发生、信任 Δ=0；基线一格不动（基线只由升核改）。
  S.affExpectation = snap.expectationTrust;
  // 〔R110·B-37／E-1〕**沉淀层给的落点偏移**（六维，有符号）：给了 ⇒ `affectionStep` 的回归目标
  //   `base → base + settle_d`（读数 `step.settle`）；不给（缺窗口／缺映射件／缺端点）⇒ 目标仍是 `base`，
  //   与改前逐位相同，且 s7 的 `settle.why` 写「没给」的原话（不按 0 顶）。`nowMs` 早已由入口用本轮
  //   `roundAt` 算好（#67：算式侧不再读钟），本件只搬值。
  S.affSettle = snap.affectionSettle;
  // 〔R71·#39／R83〕**行为推动腿**的输入：本轮判出来的行为＋力度 ⇒ 幅度表里**那一行为**的逐感情维幅度
  // （R83：表按七行为建行、行为直接查表；「七行为→四类事件」的折叠层已删）。
  // 行为／力度来自 s5 的 act 档读数（`actReading`）；没走 act 档 ⇒ 不知道是哪个行为，这条腿不发生（不猜）。
  S.impulseLeg = deps.impulseTable === undefined || S.actReading === undefined
    ? null
    : impulseOfAct(deps.impulseTable, S.actReading.act.act, S.actReading.act.force, deps.impulseAxes);
  // 〔R90·腿二〕**情感波动的位移**：`push_d = e_d × (2p_d − 1)`，`e_d` ＝ #39 那一格的幅度（`impulseOfAct` 的 `perDim`，
  // 力度换算与 #35 钳位在原处）、`p_d` ＝ 这一格的 S 上当前情感的均值（`deps.actFeel.affection`；与腿一同一个位置源）。
  // - 翻转点由结构给在 1/2（位置的定义域是 [0,1]），代码里没有阈值／权重／地板／曲线；
  // - 数据件未载 ⇒ `undefined` ⇒ 这条腿与改前**逐位相同**（只用 #39 表值），读数点名「未载」（不冒充 ×1）；
  // - 缺 S／缺端点／读法维缺值 ⇒ 该维进 `missing`、**不落位移**（不按 0 顶、不退回常数）；
  // - `aff_longing` 不在这一腿（期待链驱动），读数 `notCovered` 点名；
  // - `deps.actData` 缺（没走 act 档）⇒ `impulseLeg` 本来就是 `null`，这一层不发生。
  S.affectMatrixFile = deps.actData?.matrix;
  S.impulseMatrix = 
    S.impulseLeg === null || S.affectMatrixFile === undefined
      ? undefined
      : matrixLegOf(S.affectMatrixFile, 'affect', S.impulseLeg.act, S.impulseLeg.perDim, deps.actFeel?.affection ?? {});
  S.affImpulse = S.impulseLeg === null
    ? null
    : S.impulseMatrix === undefined ? S.impulseLeg.perDim : S.impulseMatrix.push;
}

export function affectionStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
   let affWhy: string | undefined;
  if (S.levels10withSurprise !== undefined && S.affResting !== undefined) {
    try {
      S.affection = affectionOfEmotion(
        S.levels10withSurprise, S.affResting, {}, S.affCurrent, S.affWindowStat, S.affDriverValues, S.affImpulse, S.affExpectation, S.affSettle,
        /* 〔所有者 2026-12-05〕冲击＝一次全系统信号：本段读 s5 那一份，不自己再判。 */
        S.shock10 === undefined ? null : { shock: S.shock10.shock, basis: S.shock10.note },
      );
    } catch (error) { affWhy = error instanceof Error ? error.message : String(error); }
  }
  // `resting` **原样随产出交出**（同一引用，不重算、不四舍五入）⇒ 核验口：`s7.value.resting` 与断面 `character.affectionBase` 逐位相同。
  // 〔R71·#39／R83〕读数：行为／代表力度／力度换算／逐维幅度／档数／被上限钳住的维／不落值的维。
  // 〔R90·腿二〕**在表值那一格旁边**再记两格（`perDim` 仍是**端点 e**＝表值，一格不改；位移后的那一份进 `displacedPerDim`）：
  // - `matrix`（作用了）：逐格 S／p／端点／位移／缺格原因／不覆盖的维（`aff_longing`）；
  // - `matrixNotRun`（未载）：原话点名「未载」⇒ 退回旧行为（`affImpulse === perDim`），不冒充「位移等于端点」。
  const impulseReading = S.impulseLeg === null
    ? {
      applied: false,
      why: deps.impulseTable === undefined
        ? '感情推动幅度表未载（`deps.impulseTable` 未给；参数清单 #39）⇒ 行为推动腿不启用（不按 0 顶）'
        : '本轮没有行为判定（s5 未走 act 档）⇒ 不知道是哪个行为（哪一行），行为推动腿不发生（不猜）',
    }
    : {
      ...S.impulseLeg,
      ...(S.impulseMatrix === undefined
        ? {
          matrixNotRun: S.affectMatrixFile === undefined
            ? 'app/data/act-matrix.json 未载（`deps.actData.matrix` 未给）⇒ 腿二不作用：情感波动退回旧行为（行为推动量＝#39 表值 ×1，逐位与改前相同）；不按「位移等于端点」冒充已载'
            : '腿二没算（`matrixLegOf` 未被调用）⇒ 行为推动量＝#39 表值（不猜位置）',
        }
        : {
          displacedPerDim: S.affImpulse ?? {},
          matrix: {
            applied: true,
            leg: S.impulseMatrix.leg,
            cells: S.impulseMatrix.cells.map((cell) => ({
              dim: cell.dim, read: cell.read, endpoint: cell.endpoint,
              p: cell.p, displacement: cell.displacement, basis: cell.basis,
            })),
            missing: S.impulseMatrix.missing,
            notCovered: S.impulseMatrix.notCovered,
          },
        }),
    };
  S.r['s7'] = S.affection !== undefined && S.affResting !== undefined ? produced({ ...S.affection, resting: S.affResting, impulseLeg: impulseReading })
    : affWhy !== undefined ? missing(`感情段抛出（入参已给：affection.resting ← 断面 character.affectionBase）：${affWhy}`)
      : missing(...lack([[S.levels10withSurprise !== undefined, '上游情绪：s6'], [S.affResting !== undefined, '感情静息值：affection.resting（断面 character.affectionBase 六维 aff_*）']]));
  recordSegment(S.ctx, 's7', S.r['s7']);
  S.markSeg('s7');
}
