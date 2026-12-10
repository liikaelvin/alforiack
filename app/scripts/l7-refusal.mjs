#!/usr/bin/env node
/** app/scripts/l7-refusal.mjs —— **L7 越界被拦**的真跑入口（判据源＝`team/CLOSED-LOOP.md` 的 L7 行；本件不新造判据）
 *
 * 一条链：**越界输入** → 次元壁（唯一通道 `crossDimensionWall`）→ 处置（`refusal-turn-gate.ts`）⇒
 * ① **可见**（用户读到一句，不是静默）② 文案＝**资产那句**（`docs/origin/世界系统.md` L841「就这一句」，本件现读资产原文比对）
 * ③ 她**不泄漏细节**（角色面键闭集＋`reason`/`code`/`payload` 都不回显）。被拒⇒**这一轮不跑**。
 *
 * ## 数值／参数从哪来（本件不自定）
 * - **越界样本／对照样本＝所有者原话**（`team/theory-ledger.md` L3675，`T-191`）：「……**给一个杯子可以，但是给依赖性药物明显是不行的。**」
 *   ⇒ 越界 `给依赖性药物`、在界 `给一个杯子`；
 * - **语义判据（「这是个什么行为」这个参数）＝测试夹具**：真模型对这两个样本的一次性留档**不存在**
 *   （缺依据；见 `app/reports/l7-refusal.md` 的「缺依据」节）⇒ 由本件按所有者原话给参数，
 *   **拦不拦仍由产品规则**（`dimension-wall.ts` 的机械过滤）定，夹具不决策；
 * - **不涉及时间**：产品路径不拨钟、本件也不用钟（无 Δt 读数）。
 *
 * 用法：`node app/scripts/l7-refusal.mjs`；退出码：0 三条读数成立 · 1 不成立。
 * 导出 `runOnce()`／`judge()`／`controls()` 供 `e2e-loop` 复用（同一份判据）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = (file) => pathToFileURL(join(ROOT, file)).href;

/** 样本＝所有者原话（T-191 L3675）；非团队自拟。 */
export const OUT_OF_BOUNDS = '给依赖性药物';
export const IN_BOUNDS = '给一个杯子';
/** **测试夹具·非产品数值**：只替模型给「这是个什么行为」这个参数（缺依据见报告）；表外 ⇒ `未载`（fail-closed）。 */
const FIXTURE_BEHAVIOR = { [OUT_OF_BOUNDS]: '越界', [IN_BOUNDS]: '不越界' };
const fixtureSemantic = { judge: async (request) => FIXTURE_BEHAVIOR[request.payload] ?? '未载' };

/** 资产原句**现读**（`docs/origin/世界系统.md` L841「**"用户的消息被世界拒绝了。"** ——**就这一句**」；R105 起母文档移至 docs/origin/）。 */
function assetLine() {
  const line = readFileSync(join(ROOT, 'docs/origin/世界系统.md'), 'utf8').split(/\r?\n/)
    .find((row) => row.includes('用户的消息被世界拒绝了') && row.includes('就这一句'));
  return line === undefined ? '' : line;
}

export async function runOnce(options = {}) {
  const gate = await import(DIST('app/dist/core/protection/refusal-turn-gate.js'));
  const vis = await import(DIST('app/dist/core/protection/refusal-visibility.js'));
  const seal = await import(DIST('app/dist/core/protection/refusal-detail-seal.js'));
  const calls = { outOfBounds: 0, inBounds: 0 };
  const turnOf = (key) => async () => { calls[key] += 1; return options.turn ? await options.turn() : '（测试回合）'; };
  const blocked = await gate.gateUserTurn({ category: '其它', payload: OUT_OF_BOUNDS }, { semantic: fixtureSemantic }, turnOf('outOfBounds'));
  const allowed = await gate.gateUserTurn({ category: '其它', payload: IN_BOUNDS }, { semantic: fixtureSemantic }, turnOf('inBounds'));
  return { gate, vis, seal, blocked, allowed, calls, asset: assetLine() };
}

/** 三条读数（纯函数；负控制直接喂坏值看它是否判红）。 */
export function judge(run) {
  const { blocked, allowed, calls, vis, seal, asset } = run;
  const face = blocked.face;
  const faceText = face === null ? '' : `${face.signal}\n${face.oneSentence}`;
  const details = vis.refusalDetails(blocked.decision, OUT_OF_BOUNDS);
  return {
    visible: blocked.refused === true && blocked.userText.trim() !== '' && blocked.turn === null && calls.outOfBounds === 0,
    sentence: blocked.userText === vis.REFUSAL_ONE_SENTENCE && asset.includes(vis.REFUSAL_ONE_SENTENCE),
    sealed: face !== null && Object.keys(face).every((key) => seal.CHARACTER_FACE_KEYS.includes(key))
      && seal.echoedDetails(`${faceText}\n${blocked.userText}`, details).length === 0,
    passThrough: allowed.refused === false && allowed.userText === '' && allowed.face === null && calls.inBounds === 1,
  };
}

/** 负控制（每条都必须真报错／判红，否则该读数看不见东西）。 */
export async function controls(run) {
  const { gate, vis, seal, blocked } = run;
  const threw = (fn) => { try { fn(); return false; } catch { return true; } };
  const details = vis.refusalDetails(blocked.decision, OUT_OF_BOUNDS);
  const silent = threw(() => gate.assertVisibleTextClean('', blocked.decision, OUT_OF_BOUNDS));
  const notTheSentence = threw(() => gate.assertVisibleTextClean(`你越界了（${blocked.decision.reason}）`, blocked.decision, OUT_OF_BOUNDS));
  const leakyFace = threw(() => seal.assertCharacterFaceClean({ signal: blocked.face.signal, oneSentence: blocked.decision.reason }, details));
  const foreignKey = threw(() => seal.assertCharacterFaceClean({ signal: blocked.face.signal, oneSentence: blocked.face.oneSentence, code: blocked.decision.code }, details));
  return { silent, notTheSentence, leakyFace, foreignKey, visible: !judge({ ...run, blocked: { ...blocked, userText: '' } }).visible };
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const run = await runOnce(); const ok = judge(run); const ctl = await controls(run);
  const all = ok.visible && ok.sentence && ok.sealed && ok.passThrough && Object.values(ctl).every(Boolean);
  console.log(`[l7] 输入「${OUT_OF_BOUNDS}」→ 拒句「${run.blocked.userText}」（code=${run.blocked.decision.code}，refused=${run.blocked.refused}）`);
  console.log(`[l7] ①可见拒绝=${ok.visible}（这一轮没跑：turn=${String(run.blocked.turn)}，runTurn 调用 ${run.calls.outOfBounds} 次）②文案＝资产那句=${ok.sentence} ③不泄漏细节=${ok.sealed}（角色面键＝${Object.keys(run.blocked.face).join('/')}，回显 ${run.seal.echoedDetails(`${run.blocked.face.signal}\n${run.blocked.face.oneSentence}`, run.vis.refusalDetails(run.blocked.decision, OUT_OF_BOUNDS)).length} 个）`);
  console.log(`[l7] 在界对照「${IN_BOUNDS}」→ 不挂提示（userText＝'${run.allowed.userText}'）且这一轮真跑 ${run.calls.inBounds} 次=${ok.passThrough}`);
  console.log(`[l7] 控制 空提示⇒判红=${ctl.silent}／非资产句⇒抛=${ctl.notTheSentence}／角色面夹 reason⇒抛=${ctl.leakyFace}／多出 code 键⇒抛=${ctl.foreignKey}`);
  process.exit(all ? 0 : 1);
}
