#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-emo2.mjs —— **未见211·情绪/感情(第三组)**的机检
 * （`task-miss-emo2`；单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * ## 它验的是「实现在不在」（不是「代码绿不绿」）
 * - **E1｜时间感知系数恰好读四维**（`感情更新机制.md` L681–686 表四行）＋
 *   **派生量不得作输入**（L688「本表删掉了一行 `aff_security`」·L694「规则:派生量不得作为任何更新的输入。」）；
 * - **E2｜「渴望 → 时间感知」这条边必须有饱和**（L742 正反馈式 · L753 裁定框 · L757「唯一一条输入与输出同为
 *   `aff_longing` 的边」· L764「具体上界待定」）；上界的**值**未载 ⇒ 必须回 `undetermined`；
 * - **E3｜感情更新的读面**（`派生量与动力学.md` L713–732／`刺激与接口.md` §5.2 表「记忆｜—｜不读」「日记｜—｜不读」）。
 *
 * ## 负控制（必须真报错 / 必须回 undetermined）
 * N1 系数输入里塞 `aff_security` ⇒ 抛；N2 系数缺一维 ⇒ 抛；N3 表外维 ⇒ 抛；
 * N4 自反馈边未声明上界 ⇒ 抛；N5 读面混进明写「不读」的 `memory` ⇒ 抛；N6 读面缺项 ⇒ 抛。
 *
 * 运行顺序（必须先构建）：
 *   1) `<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 *   2) `<node> app/selfcheck/check-miss-emo2.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（未构建 dist）。
 */

import { fileURLToPath } from 'node:url';

const DIST = new URL('../../dist/', import.meta.url);

let tp;
let edge;
let face;
try {
  tp = await import(new URL('core/numeric/time-perception.js', DIST).href);
  edge = await import(new URL('core/numeric/longing-time-edge.js', DIST).href);
  face = await import(new URL('core/numeric/affection-read-face.js', DIST).href);
} catch (error) {
  console.error(
    `[check-miss-emo2] 前置不满足：无法加载 ${fileURLToPath(DIST)}（先跑 tsc -p app/tsconfig.build.json）— ${String(error?.message ?? error)}`,
  );
  process.exit(2);
}

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (run) => {
  try {
    run();
    return false;
  } catch (error) {
    return error instanceof Error;
  }
};
const undetermined = (resolved) => resolved?.status === 'undetermined';

const FOUR = ['aff_attach_anx', 'aff_longing', 'aff_commitment', 'aff_attach_avo'];

// ─────────── E1｜时间感知系数:四维 ＋ 派生量不得作输入 ───────────
{
  check('E1a 四维系数的每维都登记了维度＋方向＋行号', tp.TIME_PERCEPTION_SPECS.length === 4
    && tp.TIME_PERCEPTION_SPECS.every((s) => typeof s.dimension === 'string' && typeof s.direction === 'string' && typeof s.sourceLine === 'string'));
  check(
    'E1b 四维 id 逐字对上 L681–686 表（焦虑/渴望/承诺/回避）',
    JSON.stringify([...tp.TIME_PERCEPTION_DIMENSIONS]) === JSON.stringify(FOUR),
    tp.TIME_PERCEPTION_DIMENSIONS.join(','),
  );
  check(
    'E1c 方向＝焦虑↑放大·渴望↑放大·承诺↑压缩·回避↑压缩（L683–686）',
    tp.TIME_PERCEPTION_SPECS.map((s) => s.direction).join(',') === 'amplify,amplify,compress,compress',
  );
  check(
    'E1d 两向都有（L697「焦虑与承诺是相反的」⇒ 符号 +1/−1 并存）',
    tp.TIME_PERCEPTION_DIRECTION_SIGN.amplify === 1 && tp.TIME_PERCEPTION_DIRECTION_SIGN.compress === -1,
  );
  check(
    'E1e 合形状的四维名单通过校验',
    tp.validateTimePerceptionInputs([...FOUR]) === true,
  );
}

// ─────────── E2｜自主边必须声明饱和；上界的值未载 ⇒ undetermined ───────────
{
  const selfLoop = {
    edgeId: 'edge.longing-time',
    target: 'aff_longing',
    selfInfluencedInput: 'aff_longing',
    inputIsSubjectiveDuration: true,
    declaresCap: true,
    bounds: { maxMultiplierByDimension: { aff_longing: 2 } },
  };
  check('E2a 输入与输出同为 aff_longing ⇒ 判定「上界必需」（L757）', edge.capRequired(selfLoop) === true);
  check('E2b 自反馈边声明了上界 ⇒ 结构校验通过', edge.validateAffectionTimeEdge(selfLoop) === true);
  check(
    'E2c 非自反馈边（输入 ≠ 输出）⇒ 不判「上界必需」',
    edge.capRequired({ ...selfLoop, selfInfluencedInput: 'aff_attach_anx', target: 'aff_longing' }) === false,
  );
  check(
    'E2d 上界的值由调用方给 ⇒ 取回调用方给的那个值（本文件无默认值）',
    edge.edgeMultiplierBound(selfLoop, 'aff_longing').value === 2,
  );
  check(
    'E2e 未给上界 ⇒ undetermined（L764「具体上界待定」）',
    undetermined(edge.edgeMultiplierBound({ ...selfLoop, bounds: null }, 'aff_longing')),
  );
  check(
    'E2f 给了 bounds 但该维缺上界 ⇒ undetermined（不补默认值）',
    undetermined(edge.edgeMultiplierBound({ ...selfLoop, bounds: { maxMultiplierByDimension: {} } }, 'aff_longing')),
  );
  check(
    'E2g 未定项带稳定 id（time_percept.bound）',
    tp.TIME_PERCEPTION_BOUND_UNDETERMINED_ID === 'time_percept.bound'
    && String(tp.timePerceptionBound('aff_longing', null).reason).includes('time_percept.bound'),
  );
}

// ─────────── E3｜读面（含资产明写「不读」的两项） ───────────
{
  const good = face.AFFECTION_READ_IDS.filter((id) => !face.AFFECTION_NOT_READ_IDS.includes(id));
  check('E3a 读面表登记了上游项 win_stats／percept_time_subjective', good.includes('win_stats') && good.includes('percept_time_subjective'));
  check(
    'E3b 明写「不读」的两项在册（memory／diary）',
    JSON.stringify([...face.AFFECTION_NOT_READ_IDS]) === JSON.stringify(['memory', 'diary']),
  );
  check('E3c 合形状的读面名单通过校验', face.validateAffectionReadFace([...good]) === true);
  check('E3d 上游项分组＝upstream', face.affectionReadFamily('win_stats') === 'upstream');
}

// ─────────── 负控制（必须真报错） ───────────
{
  check(
    'N1 系数输入塞派生量 aff_security ⇒ 抛（L688／L694）',
    throws(() => tp.validateTimePerceptionInputs([...FOUR, 'aff_security'])),
  );
  check('N2 系数缺一维（少 aff_longing）⇒ 抛', throws(() => tp.validateTimePerceptionInputs(['aff_attach_anx', 'aff_commitment', 'aff_attach_avo'])));
  check('N3 系数多一维表外项 ⇒ 抛', throws(() => tp.validateTimePerceptionInputs([...FOUR, 'aff_trust'])));
  check(
    'N4 自反馈边未声明上界 ⇒ 抛（L753「必须有饱和(或上限)」）',
    throws(() => edge.validateAffectionTimeEdge({ edgeId: 'edge.bad', target: 'aff_longing', selfInfluencedInput: 'aff_longing', inputIsSubjectiveDuration: true, declaresCap: false, bounds: null })),
  );
  check(
    'N5 读面混进明写「不读」的 memory ⇒ 抛',
    throws(() => face.validateAffectionReadFace([...face.AFFECTION_READ_IDS])),
  );
  check(
    'N6 读面缺项（少 win_stats）⇒ 抛',
    throws(() => face.validateAffectionReadFace(face.AFFECTION_READ_IDS.filter((id) => id !== 'win_stats' && !face.AFFECTION_NOT_READ_IDS.includes(id)))),
  );
}

for (const item of results) {
  console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.detail === undefined ? '' : ` — ${item.detail}`}`);
}
const failed = results.filter((item) => !item.ok).length;
console.log(`[check-miss-emo2] ${String(results.length - failed)}/${String(results.length)} passed`);
process.exit(failed === 0 ? 0 : 1);
