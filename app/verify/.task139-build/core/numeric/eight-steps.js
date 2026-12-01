/**
 * core/numeric/eight-steps.ts —— **八步更新式**(附录 §1;一个时间步长)
 *
 * 出处:`team/spec-stage3-appendix.md` §1(源 `派生量与动力学` §九 L703–745)。
 * 八步的**输入 → 输出**、**执行侧([模型]/[代码])**与**必须满足什么**都逐条载明;
 * 原文明写「每一格都已经有归属,没有空格」。
 *
 * ## 本文件的落位方式(按可判定性分三档)
 * 1. **式子已载、本文件直接实现**:第 4 步(VAD → 净值/矛盾度/唤醒)、
 *    第 6 步的三项派生、第 7 步的合成钳制;
 * 2. **执行侧＝[模型]**:第 1 步(评价六维)、第 8 步(表达 → 注入 → 输出)
 *    —— **必须由模型实现**,未注入 ⇒ `undetermined`;
 * 3. **[代码] 但内部公式未逐式转述**:第 2、3、5 步 —— 由调用方注入实现,未注入 ⇒ `undetermined`
 *    (**不自造公式**)。
 */
import { fingerprintOf } from '../compile/fingerprint.js';
import { composeDimension } from './compose.js';
import { composeVad } from './vad.js';
import { asymmetryMultiplier, isFamilyByAmbiguity, ratchetStage, stageFromAxes } from './structure.js';
import { undeterminedBecause } from './undetermined.js';
/** 八步规格(附录 §1 的表)。 */
export const EIGHT_STEPS = [
    {
        id: 1,
        side: '模型',
        headline: '输入 ＋ 当前状态 → 评价六维(受评价偏见影响,偏见输入是感情状态)',
        inputs: ['input', 'state', 'aff'],
        outputs: ['appr6'],
        requirement: '评价六维的产生**必须**经由模型;偏见**必须**是加性偏移',
    },
    {
        id: 2,
        side: '代码',
        headline: '评价六维 → 情绪八维(前四对);加上 记忆注入(经评价通路)/ 感知层调制 / 惯性残留',
        inputs: ['appr6', 'memoryInjection', 'perceptionModulation', 'previousDisplacement'],
        outputs: ['emo8'],
        requirement: '四个加项都要在场;惯性残留必须有位置(公式未逐式转述 ⇒ 由调用方注入)',
    },
    {
        id: 3,
        side: '代码',
        headline: '情绪八维 ＋ 感情状态 → 第五对(趋近/疏离)',
        inputs: ['emo8', 'aff'],
        outputs: ['emo_fifth_pair'],
        requirement: '第五对**必须**由前八维与感情共同产生(公式未逐式转述 ⇒ 由调用方注入)',
    },
    {
        id: 4,
        side: '代码',
        headline: '十维 → (P,N) → 净值/矛盾度/唤醒',
        inputs: ['emo8', 'vadWeights', 'arousalLoads'],
        outputs: ['valence', 'ambivalence', 'arousal'],
        requirement: '第五对**不参与**这一步(本步由 `composeVad` 实现)',
    },
    {
        id: 5,
        side: '代码',
        headline: '滑动窗口统计 → 感情六维:连续式 s·k·g(d) − d·r;离散式 冲击(θ 被焦虑调制、C 封顶)',
        inputs: ['window', 'g', 'beta', 'theta', 'capC'],
        outputs: ['aff6'],
        requirement: '两条通道都要有;g(d)/θ/C 的形状由调用方给(形状未逐式转述 ⇒ 注入)',
    },
    {
        id: 6,
        side: '代码',
        headline: '派生:依恋安全 (1−anx)(1−avo);关系阶段 = 当前分区 + 到达过;非对称性 = f(感情基础值)',
        inputs: ['anx', 'avo', 'stageAxes', 'stageBoundaries', 'baseline01', 'previousStage'],
        outputs: ['attachSecurity', 'stage', 'asymmetry'],
        requirement: '三项都是派生,不得当成可自由填的独立参数',
    },
    {
        id: 7,
        side: '代码',
        headline: '合成:final = clamp(基线 + Σ 染色)',
        inputs: ['baseline', 'stains', 'clampBounds'],
        outputs: ['final'],
        requirement: '钳制必须在合成之后(**先合成维度、再派生**)',
    },
    {
        id: 8,
        side: '模型',
        headline: '表达六维 → 注入 → 输出',
        inputs: ['expression6', 'archive', 'state'],
        outputs: ['injection'],
        requirement: '注入**必须**是第 8 步的产物,不是另起一路',
    },
];
/** 默认的 [代码] 实现:**只在式子已载时**给实现,其余返回未定。 */
const DEFAULT_CODE_STEPS = {
    4: (state) => composeVad(state['emo8'] ?? {}, state['vadWeights'] ?? null, state['arousalLoads'] ?? null),
    6: (state) => {
        const findings = [];
        const axes = state['stageAxes'];
        const boundaries = state['stageBoundaries'];
        let stageValue = null;
        if (axes === undefined || boundaries === undefined) {
            findings.push('关系阶段:轴取值或边界未提供');
        }
        else {
            const stage = stageFromAxes(axes, boundaries);
            if (stage.status === 'undetermined') {
                findings.push(`关系阶段:${stage.reason}`);
            }
            else {
                stageValue = stage.value;
            }
        }
        const baseline01 = state['baseline01'];
        let asymmetryValue = null;
        if (baseline01 === undefined) {
            findings.push('非对称性:归一化基线未提供');
        }
        else {
            const asymmetry = asymmetryMultiplier(baseline01);
            if (asymmetry.status === 'undetermined') {
                findings.push(`非对称性:${asymmetry.reason}`);
            }
            else {
                asymmetryValue = asymmetry.value;
            }
        }
        if (findings.length > 0) {
            return undeterminedBecause(findings.join('; '));
        }
        const previousStage = state['previousStage'] ?? 1;
        const anx = state['anx'] ?? 0;
        const avo = state['avo'] ?? 0;
        return {
            status: 'resolved',
            value: {
                attachSecurity: (1 - anx) * (1 - avo),
                stage: ratchetStage(previousStage, stageValue === null ? 1 : stageValue),
                asymmetry: asymmetryValue,
                familyByAmbiguity: isFamilyByAmbiguity(state['anxietyResponseToAmbiguity'] ?? 1),
            },
        };
    },
    7: (state) => composeDimension({
        baseline: state['baseline'] ?? 0,
        stains: state['stains'] ?? [],
        bounds: state['clampBounds'] ?? null,
    }),
};
/**
 * 跑一个时间步的八步。
 * ★ **纯确定性**:按 1→8 顺序执行;每步产出做指纹(便于「同输入重跑逐位相同」)。
 * ★ **[模型] 步未注入 ⇒ `undetermined`**(阶段 6 才接线真模型)。
 */
export async function runEightSteps(state, injected) {
    const values = { ...state };
    const trace = [];
    for (const step of EIGHT_STEPS) {
        const implementation = injected?.[step.id] ?? DEFAULT_CODE_STEPS[step.id];
        let outcome;
        if (implementation === undefined) {
            outcome = undeterminedBecause(step.side === '模型'
                ? `第 ${step.id} 步执行侧＝[模型];本阶段未接线模型 ⇒ 未定`
                : `第 ${step.id} 步的公式未逐式转述 ⇒ 需由调用方注入实现(不自造公式)`);
        }
        else {
            outcome = await implementation(values);
        }
        const digest = fingerprintOf({ step: step.id, status: outcome.status, value: outcome.status === 'resolved' ? outcome.value : outcome.reason });
        trace.push({ id: step.id, side: step.side, status: outcome.status, digest });
        if (outcome.status === 'resolved') {
            values[`step${step.id}`] = outcome.value;
            for (const output of step.outputs) {
                values[output] = outcome.value;
            }
        }
    }
    return { order: EIGHT_STEPS.map((step) => step.id), trace, values };
}
