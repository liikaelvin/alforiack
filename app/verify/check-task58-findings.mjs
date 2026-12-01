#!/usr/bin/env node
/**
 * check-task58-findings.mjs —— `task-61` 独立核仪器（verifier 自建；**不引用** archivist/dev-core 的脚本）
 *
 * 冻结判据（Lead 动手前冻结，F1–F7；不得改判据、不得加试，I-001）：
 * - F1 端口四支并列正确（**期望值来自我对 `E:\local-ai\*.ps1` 的独立实读**，硬编码在下方）；
 * - F2 `design-gaps.md` 的 C-1 **端口句只写"待定"**（不得出现"可用"／"不可用"）；
 * - F3 残留边界在场且正确（两处都写"与 `E:\local-ai\` 无关＋不读/不改/不清理"，且**不得把 `E:\local-ai\` 写成不可用**）；
 * - F4 操作规约第 12／13 条在场，且第 12 条给可执行做法；
 * - F5 `session-defects.md` 的 DF-012 相邻处**只留指针**且 DF-012 仍在；
 * - F6 `write-log` 的 `B-267` 那处「L6 vs L5」是否被订正（未订正 ⇒ 报事实：**行号错、端口值 8085 正确**，不得被读成端口错）；
 * - F7 登记三步痕迹 ＋ 台账条目在场 ＋ 生成器幂等（幂等读数由实跑给出，见报告）。
 *
 * 单进程零 spawn（R-005）；只读 ＋ 自算 SHA-256（R-015）。
 * **实跑 vs 推读（DF-010）**：本脚本结论均为**对文本的实跑机械判定**；F1 的期望值来自我对 E 盘脚本的**实跑 grep**（报告给出原样行）。
 *
 * 用法：node check-task58-findings.mjs [--history=..] [--gaps=..] [--readme=..] [--defects=..] [--writelog=..] [--ledger=..]
 * 退出码：0 全过 · 1 有 FAIL · 2 有无法判定 · 3 有步骤无效 · 9 用法错
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const eq = argv.find((a) => a.startsWith(`--${k}=`));
  if (eq !== undefined) return eq.slice(k.length + 3);
  const i = argv.indexOf(`--${k}`);
  const v = i === -1 ? undefined : argv[i + 1];
  return v === undefined || v.startsWith('--') ? d : v;
};
const F = {
  history: opt('history', `${WS}/team/sync/stage6-trigger-history.md`),
  gaps: opt('gaps', `${WS}/team/design-gaps.md`),
  readme: opt('readme', `${WS}/team/tools/README.md`),
  defects: opt('defects', `${WS}/team/session-defects.md`),
  writelog: opt('writelog', `${WS}/team/write-log.md`),
  ledger: opt('ledger', `${WS}/team/theory-ledger.md`),
};
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);

// ── F1 的期望值＝我对 E:\local-ai 的**独立实读**（硬编码，不从被检文件取）──
const EXPECT = [
  { file: 'run-real-trigger-probe.ps1', line: 'L5', port: '8085' },
  { file: 'run-product-prompt.ps1', line: 'L6', port: '8086' },
  { file: 'run-demo-ab.ps1', line: 'L8', port: '8087' },
];
const NEG = { port: '8099', where: { 'run-product-prompt.ps1': 'L58', 'run-real-trigger-probe.ps1': 'L64' } };

const hist = read(F.history); const gaps = read(F.gaps); const rd = read(F.readme);
const defs = read(F.defects); const wl = read(F.writelog); const ledger = read(F.ledger);
for (const [k, t] of Object.entries({ history: hist, gaps, readme: rd, defects: defs, writelog: wl, ledger })) {
  if (t === null) push(`输入(${k})`, '无效', `不存在：${F[k]}`);
}
if (out.length) { out.forEach((r) => console.log(`${r.mark}  ${r.id}  ${r.detail}`)); process.exit(3); }
for (const [k, p] of Object.entries(F)) console.log(`[指纹] ${k}=${sha(Buffer.from(read(p)))}`);
console.log(`[指纹] history=${sha(Buffer.from(hist))}`);
console.log(`[指纹] gaps=${sha(Buffer.from(gaps))}`);
console.log(`[指纹] readme=${sha(Buffer.from(rd))}`);
console.log(`[指纹] defects=${sha(Buffer.from(defs))}`);

// ── F1 ──
const hLines = hist.split(/\r?\n/);
const miss1 = [];
for (const e of EXPECT) {
  const hit = hLines.some((l) => l.includes(e.file) && l.includes(e.line) && l.includes(e.port));
  if (!hit) miss1.push(`${e.file}/${e.line}/${e.port}`);
}
const twoNegLines = hLines.some((l) => l.includes('8099') && l.includes('L58') && l.includes('L64') && /只见|只出现|仅见/.test(l));
const noAllScripts = hLines.filter((l) => l.includes('各脚本内'));
const noAllScriptsBad = noAllScripts.filter((l) => !/不写成|不得写|不是/.test(l));
const saysOption = /四支|不同入口|按脚本分别给|按入口/.test(hist);
// 「8086 说成错」须排除否定式（如文档明写「8086 不算错」）
const errHits = [...hist.matchAll(/8086[^。\n]{0,12}错/g)].map((m) => m[0]);
const bad8086 = errHits.some((t) => !/(不|没|无)[^。\n]{0,4}错/.test(t));
push('F1 端口四支并列（对照我方 E 盘实读）', miss1.length === 0 && twoNegLines && noAllScriptsBad.length === 0 && saysOption && !bad8086 ? 'PASS' : 'FAIL',
  `四支缺=${JSON.stringify(miss1)}；8099 只见于两支=${String(twoNegLines)}；"各脚本内"非否定式命中=${String(noAllScriptsBad.length)}；含"四支/不同入口"=${String(saysOption)}；把 8086 说成错=${String(bad8086)}`);

// ── F2 ──
const c1Line = gaps.split(/\r?\n/).find((l) => l.startsWith('| C-1 |')) ?? '';
const portClauseRaw = (c1Line.match(/端口[^。]*待定[\s\S]*$/) ?? [''])[0];
// 口径：判定"是否断言可用/不可用"时，去掉 ① **改前**引文（历史文本）② 元陈述「本行不写"可用"、也不写"不可用"」（禁止句，非断言）
// 注意：改前与改后**各自**包在「」里 ⇒ **不能整段去引号**（会把含四端口的改后块一起删掉）
const portClause = portClauseRaw
  .replace(/\*\*改前\*\*＝「[^」]*」/g, ' ')
  .replace(/本行不写\s*\*{0,2}"?可用"?\*{0,2}\s*、\s*也不写\s*\*{0,2}"?不可用"?\*{0,2}/g, ' ');
const portHasAvail = /可用|不可用/.test(portClause);
const portHasPending = /待定/.test(portClause);
const portHas4 = ['8085', '8086', '8087', '8099'].every((p) => portClause.includes(p));
const allAvail = c1Line.split(/可用|不可用/).length - 1;
push('F2 C-1 端口句只写"待定"', !portHasAvail && portHasPending && portHas4 ? 'PASS' : 'FAIL',
  `端口子句命中"可用/不可用"=${String(portHasAvail)}；含"待定"=${String(portHasPending)}；含四端口=${String(portHas4)}；**全行**"可用/不可用"字位=${String(allAvail)}（口径：其中属**改前引文**与**"「C-1＝不可用」这一结论不成立"否定句**者不算违规）`);

// ── F3 ──
const histF3 = /\.ignored_/.test(hist) && /不读/.test(hist) && /不清理/.test(hist) && /E:\\local-ai/.test(hist);
const rd13 = /\.pnpm-store/.test(rd) && /\.ignored_/.test(rd) && /不读/.test(rd) && /不改/.test(rd) && /不清理/.test(rd) && /E:\\local-ai/.test(rd);
const badUnavail = /E:\\local-ai[^。\n]{0,40}不可用/.test(hist) || /E:\\local-ai[^。\n]{0,40}不可用/.test(rd);
push('F3 残留边界在场且未把 E:\\local-ai 写成不可用', histF3 && rd13 && !badUnavail ? 'PASS' : 'FAIL',
  `history §1.4 要素齐=${String(histF3)}；README 第13条要素齐=${String(rd13)}；把 E:\\local-ai 写成不可用=${String(badUnavail)}`);

// ── F4 ──
const r12 = rd.split(/\r?\n/).slice(rd.split(/\r?\n/).findIndex((l) => /^12\.\s/.test(l)), rd.split(/\r?\n/).findIndex((l) => /^13\.\s/.test(l))).join('\n');
const r13Line = rd.split(/\r?\n/).find((l) => /^13\.\s/.test(l)) ?? '';
const r12ok = /先列入口/.test(r12) && /文件名＋行号＋取值/.test(r12) && /按入口分别给/.test(r12);
push('F4 规约第 12／13 条在场且第 12 条可执行', r12ok && r13Line !== '' ? 'PASS' : 'FAIL',
  `第12条三要素（先列入口／文件名＋行号＋取值／按入口分别给）=${String(r12ok)}；第13条在场=${String(r13Line !== '')}`);

// ── F5 ──
const df012 = defs.split(/\r?\n/).find((l) => l.startsWith('| **DF-012**')) ?? '';
const pointer = defs.split(/\r?\n/).filter((l) => l.includes('DF-012') && /指针/.test(l));
const mergedNew = /DF-013/.test(defs);
push('F5 DF-012 在 ＋ 相邻处只留指针（未新增合并条目）', df012 !== '' && pointer.length > 0 && !mergedNew ? 'PASS' : 'FAIL',
  `DF-012 行在场=${String(df012 !== '')}；含"指针"的相邻行=${String(pointer.length)}；出现 DF-013（疑新增条目）=${String(mergedNew)}`);

// ── F6 ──
const b267 = wl.split(/\r?\n/).find((l) => l.startsWith('| B-267 ')) ?? '';
if (b267 === '') push('F6 B-267 分歧点明', '无效', '未找到 B-267 行');
else {
  const m = b267.match(/run-real-trigger-probe\.ps1`?\s*\*?\*?\s*(L\d)/);
  const said = m === null ? '（未找到该文件名后的行号）' : m[1];
  const corrected = said === 'L5';
  push('F6 B-267 的「L6 vs L5」', corrected ? 'PASS' : 'FACT',
    `B-267 写=${said}；**我方实读＝L5（L6 实为 \`$srvout = …\`）** ⇒ ${corrected ? '已订正' : '**未订正：行号错（L6→应 L5）、端口值 8085 正确 ⇒ 不得被读成端口错**'}`);
}

// ── F7 ──
const threeStep = /读盘|回读/.test(b267) && /三步/.test(b267);
const ledgerEntries = ['T-252', 'T-254'].filter((t) => new RegExp(`^## ${t}`, 'm').test(ledger));
push('F7 三步痕迹 ＋ 台账条目', threeStep && ledgerEntries.length === 2 ? 'PASS' : 'FAIL',
  `B-267 含"三步"且含读盘/回读=${String(threeStep)}；台账在场条目=${JSON.stringify(ledgerEntries)}（幂等由实跑 \`ledger-index.mjs --check\` 另给，见报告）`);

// ── 汇总 ──
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} FACT=${String(out.filter((r) => r.mark === 'FACT').length)} 无法判定=${String(undet)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
