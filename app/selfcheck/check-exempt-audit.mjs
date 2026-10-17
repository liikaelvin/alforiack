#!/usr/bin/env node
/** app/selfcheck/check-exempt-audit.mjs —— 豁免审计：总闸 skipList **逐件单跑**（反「靠豁免藏红」）
 * 口径：`check-all.mjs` 的只读口径把「多进程件／写盘件」跳过 ⇒ 这些件**总闸一次都不查**。本检把 skipList
 * 里的件**逐件另起子进程单跑**取退出码，红即报；跳过理由必须能在清单里读到（空理由＝清单坏了，判失效）。
 * 清单**实读**：跑一次 check-all 取其汇总里的 skipList，不复制它的判定规则（口径只有一份）。自身除外＝
 * 单跑自身必然递归，与总闸「跳过自身」同一条理由。被检件一个字不动；单跑副作用（被豁免件自己的产物）
 * 按**前后指纹差**列出。写盘：`app/reports/exempt-audit.md`。
 * 用法：`node app/selfcheck/check-exempt-audit.mjs [--timeout ms]`；退出码：0＝全绿且四项控制都有效 · 1＝有豁免件红（finding）· 2＝本检失效（无法判定）。 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(import.meta.url), dir = resolve(here, '..'), root = resolve(dir, '../..'), SELF = basename(here);
const FIX = join(root, '_tmp/exempt-audit/fixture'), OUT = join(root, 'app/reports/exempt-audit.md');
const ti = process.argv.indexOf('--timeout'), T = ti === -1 ? 300000 : Number(process.argv[ti + 1]);
const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const why = (e) => String((e && e.reason) || '').trim();
function walk(d, out = []) { for (const e of readdirSync(d, { withFileTypes: true })) { const a = join(d, e.name); e.isDirectory() ? walk(a, out) : out.push(a); } return out; }
const fp = () => new Map(walk(join(root, 'app')).filter((p) => statSync(p).isFile()).map((p) => [p.slice(root.length + 1), `${statSync(p).size}:${sha16(readFileSync(p))}`]));
function runPath(abs, timeout) { // 单跑一件：另起进程，只认退出码（超时＝红，不给它算过）
  const r = spawnSync(process.execPath, [abs], { cwd: root, encoding: 'utf8', timeout, maxBuffer: 64 << 20 });
  const to = r.signal === 'SIGTERM' || (r.error && r.error.code === 'ETIMEDOUT');
  return { exit: to ? 'TIMEOUT' : String(r.status), ok: !to && r.status === 0, tail: (`${r.stdout || ''}${r.stderr || ''}`.trim().split(/\r?\n/u).pop() || '').slice(0, 200) };
}
const all = spawnSync(process.execPath, [join(dir, 'check-all.mjs')], { cwd: root, encoding: 'utf8', timeout: T, maxBuffer: 128 << 20 });
const m = (all.stdout || '').match(/\[check-all\] (\{[^]*\})\s*$/u);
if (!m) { console.log(`[exempt-audit] VERDICT: FAIL(无法判定)｜check-all 汇总读不到 exit=${all.status}｜${(all.stderr || '').slice(-200)}`); process.exit(2); }
const sum = JSON.parse(m[1]), list = sum.skipList || [], missing = list.filter((e) => !why(e));
const before = fp(), rows = [], self = list.find((e) => e.file === SELF);
for (const e of list) if (e.file !== SELF) rows.push(Object.assign({ file: e.file, reason: why(e) }, runPath(join(dir, e.file), T)));
const red = rows.filter((r) => !r.ok), after = fp();
const add = [...after.keys()].filter((k) => !before.has(k)), gone = [...before.keys()].filter((k) => !after.has(k)), mod = [...after.keys()].filter((k) => before.has(k) && before.get(k) !== after.get(k));
// 负控制（必须真报错）＋正控制（必须能过）：写死样本，判定通路走同一个 runPath
mkdirSync(FIX, { recursive: true });
writeFileSync(join(FIX, 'green.mjs'), 'process.exit(0);\n'); writeFileSync(join(FIX, 'red.mjs'), 'process.exit(1);\n'); writeFileSync(join(FIX, 'hang.mjs'), 'setTimeout(() => {}, 1e6);\n');
const c1 = runPath(join(FIX, 'green.mjs'), 20000).ok === true;
const c2 = runPath(join(FIX, 'red.mjs'), 20000).ok === false;
const c3 = runPath(join(FIX, 'hang.mjs'), 1500).exit === 'TIMEOUT';
const c4 = [{ file: 'fake.mjs', reason: '   ' }].filter((e) => !why(e)).length === 1 && list.every((e) => why(e) !== '' ? !missing.includes(e) : true);
const C = [['正·绿样本⇒过', c1], ['负·红样本⇒红', c2], ['负·挂死样本⇒TIMEOUT 红', c3], ['负·空理由⇒清单坏', c4]], badC = C.filter(([, v]) => !v), ok = missing.length === 0 && badC.length === 0;
const exit = !ok ? 2 : red.length > 0 ? 1 : 0, verdict = ok ? (red.length ? 'FAIL' : 'PASS') : 'FAIL(无法判定)';
const L = [`# 豁免审计：总闸 skipList 逐件单跑`, '', `- 生成：\`node app/selfcheck/${SELF} --timeout ${T}\`；检件自身 fingerprint sha256_16=\`${sha16(readFileSync(here))}\``,
  `- 清单来源：\`app/selfcheck/check-all.mjs\` sha256_16=\`${sha16(readFileSync(join(dir, 'check-all.mjs')))}\`；总闸口径 total=${sum.total} passed=${sum.passed} failed=${sum.failed} skipped=${sum.skipped}`,
  `- 读数：**跳过 ${list.length} 件**，单跑 ${rows.length} 件（自身除外 ${self ? 1 : 0}：${self ? '`' + SELF + '`＝单跑即递归' : '无'}），**其中红 ${red.length} 件**；理由缺失 ${missing.length} 件`, '',
  '## 逐件单跑', '', '| # | 件 | 清单给的跳过理由 | 单跑退出码 | 判定 |', '|---|---|---|---|---|'];
rows.forEach((r, i) => L.push(`| ${i + 1} | \`${r.file}\` | ${r.reason || '（空）'} | ${r.exit} | ${r.ok ? '绿' : '**红**'} |`));
L.push('', `## 被跳过且有红的件（${red.length}）`, '');
if (red.length) red.forEach((r) => L.push(`- \`${r.file}\`（豁免理由：${r.reason}）exit=${r.exit}｜末行：${r.tail.replace(/\|/gu, '\\|')}`));
else L.push('- 无（skipList 里每一件单跑都退出 0）');
L.push('', '## 控制（判定通路自证）', '', ...C.map(([k, v]) => `- ${k}：${v ? '响（有效）' : '**没响（本检无效）**'}`),
  '', '## 单跑窗口内 app/ 的盘面变动（含并发其他会话改动，不全部归因于本检）', '',
  `- 新增 ${add.length} 件 / 改动 ${mod.length} 件 / 消失 ${gone.length} 件`, ...[...add, ...mod.map((k) => `${k}（改）`)].slice(0, 40).map((k) => `- \`${k}\``),
  '', `## 结论：${verdict}`, '', ok ? `本检有效；豁免件红 ${red.length} 件${red.length ? '＝「总闸不查」的件里有真红，不能靠豁免藏' : '，当前无红'}` : `本检失效：理由缺失 ${missing.length} 件／控制没响 ${badC.length} 项 ⇒ 以上读数**无法判定**`, '');
writeFileSync(OUT, `${L.join('\n')}\n`);
console.log(`[exempt-audit] 跳过 ${list.length} 件（单跑 ${rows.length}，自身除外）｜其中红 ${red.length} 件${red.length ? '：' + red.map((r) => `${r.file}=${r.exit}`).join('、') : ''}`);
console.log(`[exempt-audit] 控制 ${C.map(([k, v]) => `${k}⇒${v ? '响' : '没响'}`).join('｜')}｜理由缺失 ${missing.length}｜写盘 ${OUT}`);
console.log(`[exempt-audit] 检件指纹=${sha16(readFileSync(here))}｜清单指纹=${sha16(readFileSync(join(dir, 'check-all.mjs')))}`);
console.log(`[exempt-audit] VERDICT: ${verdict}${exit === 1 ? '（豁免件有红＝finding）' : exit === 2 ? '（本检失效，无法判定）' : ''}`);
process.exit(exit);
