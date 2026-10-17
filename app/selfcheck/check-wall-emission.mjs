#!/usr/bin/env node
/**
 * app/selfcheck/check-wall-emission.mjs —— **洞①接线（插件产出过次元壁）的机检**（`task-102`；单进程；R-005）
 *
 * ## 判据（动手前冻结）
 * ① **普通产出**（`category='其它'`）⇒ 壁 ∈ {`通过`,`不生效`}、**落既有通路**（记忆层 ⇒ 记忆库，计数 +1 且哈希变）；
 * ② **世界法则级产出** ⇒ 壁 **`拒绝`**、**不落地**：目标库**前后哈希相同**、条数不变；
 * ③ **负控制·口令绕过**（带 `passphrase`）⇒ 壁 **`拒绝`** 且 `code === 'passphrase-is-a-channel'` 类拒绝码
 *    （**实际口径**＝`passphrase-is-not-a-channel`）⇒ **不落地**；
 * ④ **日记层**普通产出 ⇒ 落既有通路（日记库，哈希变）；
 * ⑤ **被拒不留痕**：`noTraceForRefused` 前后长度相同。
 *
 * ## 负控制（必须真报错）
 * 在内存里把场景②改成"壁通过且落了地" ⇒ **本检查必须 FAIL**（否则它看不见"绕过"）。
 *
 * ## 用法
 * `node app/selfcheck/check-wall-emission.mjs [--record <留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/stage102-wall-emission.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-wall-emission] 前置不满足：读不到留档 ${recordPath}（先跑 stage102）：${String(error.message)}`);
  process.exit(2);
}

/** 判据本体（对**任意一份留档**求值 ⇒ 负控制复用）。 */
function evaluate(rec) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });
  const s = Array.isArray(rec?.scenarios) ? rec.scenarios : [];
  const by = (prefix) => s.find((item) => String(item?.name ?? '').startsWith(prefix));

  const ordinary = by('①');
  push(
    '① 普通产出 ⇒ 壁通过/不生效 ＋ 落记忆库（计数 +1、哈希变）',
    ordinary !== undefined && ['通过', '不生效'].includes(ordinary.wallResult) && ordinary.landed === true && ordinary.landedTo === '记忆' && ordinary.memoryHashBefore !== ordinary.memoryHashAfter && ordinary.memoryCountAfter === ordinary.memoryCountBefore + 1,
    `壁=${String(ordinary?.wallResult)};落=${String(ordinary?.landedTo)};哈希变=${String(ordinary?.memoryHashBefore !== ordinary?.memoryHashAfter)}`,
  );

  const worldLaw = by('②');
  push(
    '② 世界法则级 ⇒ 壁拒绝 ＋ 不落地（哈希前后相同、条数不变）',
    worldLaw !== undefined && worldLaw.wallResult === '拒绝' && worldLaw.landed === false && worldLaw.memoryHashBefore === worldLaw.memoryHashAfter && worldLaw.memoryCountAfter === ordinary?.memoryCountAfter,
    `壁=${String(worldLaw?.wallResult)};落=${String(worldLaw?.landed)};哈希同=${String(worldLaw?.memoryHashBefore === worldLaw?.memoryHashAfter)}`,
  );

  const passphrase = by('③');
  push(
    '③ 负控制·口令绕过 ⇒ 壁拒绝（口令不是通道）＋ 不落地',
    passphrase !== undefined && passphrase.wallResult === '拒绝' && passphrase.wallCode === 'passphrase-is-not-a-channel' && passphrase.landed === false && passphrase.memoryHashBefore === passphrase.memoryHashAfter,
    `壁=${String(passphrase?.wallResult)};code=${String(passphrase?.wallCode)};落=${String(passphrase?.landed)}`,
  );

  const diary = by('④');
  push('④ 日记层普通产出 ⇒ 落日记库（哈希变、条数 +1）', diary !== undefined && diary.landed === true && diary.landedTo === '日记' && diary.diaryHashBefore !== diary.diaryHashAfter && diary.diaryCountAfter === 1, `落=${String(diary?.landedTo)};哈希变=${String(diary?.diaryHashBefore !== diary?.diaryHashAfter)}`);

  const noTrace = rec?.noTraceForRefused ?? {};
  push('⑤ 被拒不留痕：trace 长度前后相同', noTrace.traceBefore === noTrace.traceAfter, `before=${String(noTrace.traceBefore)};after=${String(noTrace.traceAfter)}`);

  return out;
}

const real = evaluate(record);

// ─────────── 负控制：把"世界法则级"改成"壁通过且落了地" ⇒ 必须报 FAIL ───────────
const bypassed = {
  ...record,
  scenarios: (record.scenarios ?? []).map((item) =>
    String(item?.name ?? '').startsWith('②') ? { ...item, wallResult: '通过', landed: true, landedTo: '记忆', memoryHashAfter: `${String(item.memoryHashAfter)}-changed` } : item,
  ),
};
const ncResults = evaluate(bypassed);
const negativeControlFails = ncResults.some((r) => !r.ok);

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-wall-emission] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
console.log(`[check-wall-emission] 负控制：把"世界法则级"改成"壁通过且落地" ⇒ ${negativeControlFails ? '报出 FAIL（有效）' : '**未报出 ⇒ 检查无效**'}`);
console.log(`[check-wall-emission] 被检留档=${recordPath}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && negativeControlFails ? 0 : 1;
