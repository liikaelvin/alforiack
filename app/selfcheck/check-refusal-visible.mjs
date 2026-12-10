#!/usr/bin/env node
/**
 * app/selfcheck/check-refusal-visible.mjs —— **拒绝可见**的机检（单进程；R-005）
 *
 * ## 依据（动手前冻结；逐字）
 * - `team/spec-god-behavior.md` **L3**（所有者裁定）：「**只要按照当前核心理论被认为越界了，都叫上帝行为，拦住，给提示。**」
 * - 同件 **L16**：「**处置＝拦住（拦下该次写入）＋ 给提示**；**提示对用户可见**」。
 * - 同件 **L25**：「她**知道「有件事被拒了」**，**不知道内容**（理由／细节不回显）」。
 * - `team/spec-refusal-visibility.md` **L51**（逐字）：「**她知道『刚才有件事被拒绝了』，但不知道内容**」；**L52**「**细节不回显**」。
 *
 * ## 判据（三条 ＋ 负控制 ≥2）
 * ① **拦下就有用户可见提示**（`拒绝` ⇒ `userText` 非空）且**不宣称她受伤**（不出现「受伤／疼／痛／难过／伤心」）；
 * ② **角色知晓**（`拒绝` ⇒ `signal` 非空）**但不知细节**（signal 不含 `reason`／`code`／`payload`／`越界`）；
 * ③ **不是拒绝就不挂**（`不生效` ⇒ 两条都空；`通过` ⇒ 两条都空）；
 * ④（附加）**不改写入口**：`WRITE_ACTIONS` 仍恰 5 条。
 * **负控制**：把实现改坏（拦下不给提示／信号静默／把细节泄给角色）⇒ 判据**必须报出 FAIL**。
 *
 * 用法：`node app/selfcheck/check-refusal-visible.mjs`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC = fileURLToPath(new URL('../src/core/protection/refusal-visibility.ts', import.meta.url));
const MODULE = fileURLToPath(new URL('../dist/core/protection/refusal-visibility.js', import.meta.url));
const UI_API_SRC = fileURLToPath(new URL('../src/adapters/ui-api.ts', import.meta.url));

/** “她受伤了”类措辞（`spec-god-behavior` L16：给提示≠宣告她受伤）。 */
const HURT_WORDS = ['受伤', '疼', '痛', '难过', '伤心', '委屈'];
/** 不得进角色信号的**细节**字样（`spec-refusal-visibility` L52 细节不回显）。 */
const DETAIL_WORDS = ['越界', '世界法则级', '口令', 'semantic', '拦截'];

const decision = (result, code, reason) => ({ result, code, reason, semantic: '越界' });
const REFUSED = decision('拒绝', 'world-law-blocked', '世界法则级事项不得越界(次元壁拦截)');

/**
 * **判据本体**：对**任意一份实现**（真件／被改坏的件）求值 ⇒ 负控制复用。
 * @param {object} mod 模块导出面
 */
export async function evaluate(mod) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });
  const notice = mod.createRefusalNotice;
  if (typeof notice !== 'function') {
    return [{ name: '前置:导出 createRefusalNotice', ok: false, detail: `typeof=${typeof notice}` }];
  }
  let src = '';
  try {
    src = readFileSync(SRC, 'utf8');
  } catch (error) {
    return [{ name: '前置:源码可读', ok: false, detail: String(error.message) }];
  }
  push(
    '①-0 源码载**判据出处**（spec-god-behavior ＋ spec-refusal-visibility ＋ 逐字原话）',
    src.includes('spec-god-behavior.md') &&
      src.includes('spec-refusal-visibility.md') &&
      src.includes('细节不回显') &&
      src.includes('刚才有件事被拒绝了'),
    '出处字样在场（未声称穷尽）',
  );

  const details =
    typeof mod.refusalDetails === 'function' ? mod.refusalDetails(REFUSED, '给依赖性药物') : { reason: '', code: '', payload: '' };
  const hit = notice(REFUSED);

  // ① 用户可见提示
  push(
    "①-1 被拒 ⇒ **用户可见提示在场**（非空）",
    hit.refused === true && typeof hit.userText === 'string' && hit.userText.trim() !== '',
    `refused=${String(hit.refused)};userText=${JSON.stringify(hit.userText)}`,
  );
  push(
    '①-2 提示**不宣称她受伤**（不出现“受伤／疼／痛／难过／伤心／委屈”）',
    !HURT_WORDS.some((word) => String(hit.userText).includes(word)),
    `命中=${String(HURT_WORDS.filter((word) => String(hit.userText).includes(word)))}`,
  );

  // ② 角色知晓但不知细节
  push(
    '②-1 被拒 ⇒ **角色一线信号在场**（非空；不得静默）',
    typeof hit.signal === 'string' && hit.signal.trim() !== '',
    `signal=${JSON.stringify(hit.signal)}`,
  );
  const leaks = [details.reason, details.code, details.payload, ...DETAIL_WORDS].filter(
    (word) => word !== '' && String(hit.signal).includes(word),
  );
  push(
    '②-2 角色信号**不含细节**（reason／code／payload／判据字样一律不出现）',
    leaks.length === 0,
    `泄露命中=${JSON.stringify(leaks)}`,
  );

  // ③ 不是拒绝就不挂
  for (const result of ['不生效', '通过']) {
    const silent = notice(decision(result, 'not-interfering', '语义判据＝不越界 且 非世界法则级'));
    push(
      `③-1 \`${result}\` ⇒ **不挂拒绝提示**（两条都空）`,
      silent.refused === false && silent.userText === '' && silent.signal === '',
      `refused=${String(silent.refused)};userText=${JSON.stringify(silent.userText)};signal=${JSON.stringify(silent.signal)}`,
    );
  }

  // ④ 不改写入口（仍恰 5 条）
  try {
    const uiSrc = readFileSync(UI_API_SRC, 'utf8');
    const decl = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/.exec(uiSrc);
    const count = decl === null ? -1 : (decl[1].match(/'[^']*'/g) ?? []).length;
    push('④ 写入口**仍恰 5 条**（本单不改写域）', count === 5, `WRITE_ACTIONS 字面量计数=${String(count)}`);
  } catch (error) {
    push('④ 写入口计数', false, String(error.message));
  }
  return out;
}

let mod;
try {
  mod = await import(pathToFileURL(MODULE).href);
} catch (error) {
  console.error(`[check-refusal-visible] 前置不满足：导不进 ${MODULE}（先构建 dist）：${String(error.message)}`);
  process.exit(2);
}

const real = await evaluate(mod);

// ─────────── 负控制：把实现改坏 ⇒ 本件**必须**报出 FAIL ───────────
const faults = [
  {
    name: '负控制A「拦下却不给提示」（用户提示置空）',
    module: {
      ...mod,
      createRefusalNotice: (d) =>
        d.result === '拒绝' ? { refused: true, userText: '', signal: mod.REFUSAL_SIGNAL_TEXT } : { refused: false, userText: '', signal: '' },
    },
  },
  {
    name: '负控制B「拦下但静默」（角色信号置空）',
    module: {
      ...mod,
      createRefusalNotice: (d) =>
        d.result === '拒绝' ? { refused: true, userText: mod.REFUSAL_USER_TEXT, signal: '' } : { refused: false, userText: '', signal: '' },
    },
  },
  {
    name: '负控制C「把细节泄露给角色」（信号＝reason）',
    module: {
      ...mod,
      createRefusalNotice: (d) =>
        d.result === '拒绝'
          ? { refused: true, userText: mod.REFUSAL_USER_TEXT, signal: d.reason }
          : { refused: false, userText: '', signal: '' },
    },
  },
];
const nc = [];
for (const fault of faults) {
  const results = await evaluate(fault.module);
  nc.push({ name: fault.name, reported: results.some((item) => !item.ok) });
}

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-refusal-visible] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
for (const item of nc) {
  console.log(`[check-refusal-visible] ${item.name} ⇒ ${item.reported ? '报出 FAIL（有效）' : '**未报出 ⇒ 该检查无效**'}`);
}
console.log(`[check-refusal-visible] 被检模块=${MODULE}`);

const failed = real.filter((r) => !r.ok).length;
const ncAllReported = nc.every((item) => item.reported);
process.exitCode = failed === 0 && ncAllReported ? 0 : 1;
