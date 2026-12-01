#!/usr/bin/env node
/**
 * check-init-visibility.mjs —— `task-48` 独立核仪器（verifier 自建；不引用 archivist 的脚本）
 *
 * 冻结判据（Lead 动手前冻结；不得改判据、不得加试，I-001）：
 * - VF-1 §2「必须看见」8 条的**理由栏**只走三条理由（该步的判定需要它／不看见就无法继续／不看见就会误判）；
 *        出现**设计口味类**（好看／习惯／行业常见／顺眼／美观／漂亮）即 FAIL。
 * - VF-2 「让玩家建档不后悔」**必须落在判据区**（★ 所有者判据块），且与「必须看见」勾连写清。
 * - VF-3 配色／排版／动效**只作非必须**（不得出现在 §1–§3 的「必须看见」列）；「不后悔」**未被扩写成数值／阈值**。
 * - VF-4 所有者两条答复**形态照实**（确认页＝图＋数据＋描述＋「所有者直发」；重来＝「旧的不留」＋「选项确认」）。
 * - VF-5 U1 **两栏未合并**（「库内未覆盖」＋「外部已取证／radar-chart-01.md」）——缺一即 FAIL。
 * - VF-6 冻结边界在场且正确（落在 `spec-ui.md` §3 **C7** 冻结格**之外**；欲改须**解冻／重新冻结**，T-236）。
 * - VF-7 「删档重开」**不得出现在任何可见项**（否定式边界陈述不算可见项）。
 *
 * 单进程零 spawn（R-005）；只读 ＋ 自算 SHA-256（R-015）。
 * **「实跑」与「推读」分开标注**（DF-010）：本脚本所有结论均为**对文件文本的实跑机械判定**；
 *   其中 VF-3 的「数值／阈值」与 VF-4 的「引号外不得写成他说的」两项为**启发式**，其口径在输出里写明。
 *
 * 用法：node check-init-visibility.mjs [--file=<path>]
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
const P = opt('file', `${WS}/team/spec-init-visibility.md`);
if (!existsSync(P)) { console.log(`无效：文件不存在 ${P}`); process.exit(3); }

const raw = readFileSync(P, 'utf8');
const lines = raw.split(/\r?\n/);
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = createHash('sha256').update(raw, 'utf8').digest('hex');
console.log(`[指纹] 被检文件=${sha}  （${String(lines.length)} 行）  ${P}`);

// ── 区段定位 ──
const idxOf = (re) => lines.findIndex((l) => re.test(l));
const ownerStart = idxOf(/所有者判据（本轮直发/);
const ownerEnd = ownerStart === -1 ? -1 : lines.findIndex((l, i) => i > ownerStart && /^---\s*$/.test(l));
const ownerBlock = ownerStart === -1 ? [] : lines.slice(ownerStart, ownerEnd === -1 ? ownerStart + 6 : ownerEnd);
const sec4Start = idxOf(/^### ④/);
const sec4End = sec4Start === -1 ? lines.length : lines.findIndex((l, i) => i > sec4Start && /^---\s*$/.test(l));

// ── 抽取 §2 的 8 行（# | 必须看见 | 理由 | 出处）──
const rows = [];
lines.forEach((l, i) => {
  const m = l.match(/^\|\s*\*{0,2}(V\d)\*{0,2}\s*\|(.*)\|\s*$/);
  if (m) {
    const cells = l.split('|').map((s) => s.trim());
    rows.push({ id: m[1], line: i + 1, seen: cells[2] ?? '', reason: cells[3] ?? '', src: cells[4] ?? '' });
  }
});
if (rows.length === 0) push('VF-1 解析', '无效', '§2 未解析出任何 V 行 ⇒ 判定无效（解析条数=0）');

// ── VF-1 ──
const ALLOW = ['该步的判定需要它', '不看见就无法继续', '不看见就会误判'];
const TASTE = ['好看', '习惯', '行业常见', '顺眼', '美观', '漂亮'];
const vf1bad = rows.filter((r) => TASTE.some((w) => r.reason.includes(w)));
const vf1noReason = rows.filter((r) => !ALLOW.some((w) => r.reason.includes(w)));
if (rows.length > 0) {
  push('VF-1 理由只走三条', vf1bad.length === 0 && vf1noReason.length === 0 ? 'PASS' : 'FAIL',
    `8 行中解析 ${rows.length} 行；口味词命中=${vf1bad.length}${vf1bad.length ? `（${vf1bad.map((r) => `${r.id}@L${r.line}`).join(',')}）` : ''}；三理由皆缺=${vf1noReason.length}${vf1noReason.length ? `（${vf1noReason.map((r) => `${r.id}@L${r.line}`).join(',')}）` : ''}`);
}
push('VF-1b 「必须看见」条数＝8', rows.length === 8 ? 'PASS' : 'FAIL', `实测 ${rows.length} 条`);

// ── VF-2 ──
const OWNER = '让玩家建档不后悔';
const LINK = '不看见就会后悔';
const inOwner = ownerBlock.some((l) => l.includes(OWNER));
const linkOk = ownerBlock.some((l) => l.includes(LINK) && l.includes('必须看见'));
push('VF-2 所有者判据落判据区', inOwner && linkOk ? 'PASS' : 'FAIL',
  `判据区块（L${ownerStart + 1}–L${ownerEnd}）含原话=${inOwner}；含勾连（「${LINK}」⇒「必须看见」）=${linkOk}`);

// ── VF-3 ──
const TASTEW = ['配色', '排版', '动效'];
const occ = [];
lines.forEach((l, i) => {
  for (const w of TASTEW) if (l.includes(w)) occ.push({ w, line: i + 1, text: l.trim().slice(0, 60), inSec4: sec4Start !== -1 && i >= sec4Start && i < sec4End });
});
const illegal = occ.filter((o) => !o.inSec4 && !/仍|只在|非必须|不进|不谈|不写|不涉及|不碰|禁止|不得|不新增/.test(o.text));
push('VF-3a 配色/排版/动效只在非必须节', illegal.length === 0 ? 'PASS' : 'FAIL',
  `口径＝§4④ 内为合规；**禁止式／边界陈述**（仍·只在·非必须·不进·不谈·不写·不涉及·不碰·禁止·不得）为合规；其余为违规。出现 ${occ.length} 处（§4④ 内 ${occ.filter((o) => o.inSec4).length}／边界陈述 ${occ.filter((o) => !o.inSec4 && !illegal.includes(o)).length}／违规 ${illegal.length}${illegal.length ? `（${illegal.map((o) => `${o.line}:${o.w}`).join(',')}）` : ''}）`);
// 判据区文本＝★ 判据区块（**VF-3 的判定范围**）／§2「为什么必须」栏（单列为 FACT，不作判定）
const stripRefs = (s) => s
  .replace(/§\s*\d+[④③②①]?/g, ' ')
  .replace(/\b[A-Z]{1,4}-?\d+/g, ' ')   // L34／R-006／G-008／T-236／B-254／DF-010
  .replace(/task-\d+/g, ' ')
  .replace(/[①②③④⑤⑥⑦⑧⑨]/g, ' ');
const THRESH = ['阈值', '百分比', '%', '至少', '不少于', '≤', '≥', '上限', '下限'];
const NEGMARK = /不得|禁止|不谈|不写|不产生|不涉及|不新增|不 |无 |勿/;
function scanDigits(text) {
  const found = [];
  let n = 0;
  for (const line of text.split('\n')) {
    const s = stripRefs(line);
    const d = s.match(/\d+/g) ?? [];
    n += (s.match(/\d/g) ?? []).length;
    if (d.length > 0) found.push(`${line.trim().slice(0, 46)} ⇒ ${d.join('/')}`);
  }
  const thr = text.split('\n').filter((line) => THRESH.some((w) => stripRefs(line).includes(w)) && !NEGMARK.test(line));
  return { n, found, thr };
}
const ownerScan = scanDigits(ownerBlock.join('\n'));
push('VF-3b 「不后悔」未被扩写成数值/阈值', ownerScan.n === 0 && ownerScan.thr.length === 0 ? 'PASS' : 'FAIL',
  `**判定范围＝★ 所有者判据区块**（「不后悔」的解读处）；剔除引用型字面量（§n／Ln／R-n／G-n／T-n／B-n／DF-n／task-n／圈码）后 数字=${ownerScan.n}｛${ownerScan.found.join(' | ') || '无'}｝；非禁止句阈值词=${ownerScan.thr.length}`);
const sec2Scan = scanDigits(rows.map((r) => r.reason).join('\n'));
push('VF-3c §2 理由栏的数字（FACT，不作 VF-3 判定）', 'FACT',
  `口径：§2 理由栏**引用既有判据值**（如「机检 0 缺」「29 项齐备」）不属「不后悔」的扩写 ⇒ **不据此判 FAIL**；但如实列出：数字=${sec2Scan.n}｛${sec2Scan.found.join(' | ') || '无'}｝；非禁止句阈值词=${sec2Scan.thr.length}`);

// ── VF-4 ──
const qa = lines.find((l) => /^\|\s*Q-a\s*\|/.test(l)) ?? '';
const qb = lines.find((l) => /^\|\s*Q-b\s*\|/.test(l)) ?? '';
const quoteOk = /「[^」]*像演示文稿[^」]*」/.test(raw);
const qaOk = qa.includes('所有者直发') && ['图', '数据', '描述'].every((w) => qa.includes(w));
const qbOk = qb.includes('选项确认') && qb.includes('旧的不留');
push('VF-4a 确认页形态照实', quoteOk && qaOk ? 'PASS' : 'FAIL', `原话在引号内=${quoteOk}；Q-a 标「所有者直发」且含图/数据/描述=${qaOk}`);
push('VF-4b 重来形态照实', qbOk ? 'PASS' : 'FAIL', `Q-b 标「选项确认」且含「旧的不留」=${qbOk}`);
// 启发式：凡含「原话」的行，其被归属给所有者的话须在「」内
const speechLines = lines.map((l, i) => ({ l, i: i + 1 })).filter((x) => x.l.includes('原话'));
const speechBad = speechLines.filter((x) => !/「[^」]+」/.test(x.l));
push('VF-4c 所有者话不得出现在引号外（启发式）', speechBad.length === 0 ? 'PASS' : 'FAIL',
  `口径＝含「原话」字样的行必须至少有一处「…」；违规行=${speechBad.length}${speechBad.length ? `（L${speechBad.map((x) => x.i).join(',L')}）` : ''}`);

// ── VF-5 ──
const u1 = lines.find((l) => /^\|\s*U1\s*\|/.test(l)) ?? '';
const hasK = u1.includes('库内未覆盖');
const hasE = u1.includes('外部已取证') || u1.includes('radar-chart-01.md');
push('VF-5 U1 两栏未合并', hasK && hasE ? 'PASS' : 'FAIL', `「库内未覆盖」=${hasK}；「外部已取证/引 radar-chart-01.md」=${hasE}`);

// ── VF-6 ──
const f6 = raw.includes('C7') && raw.includes('冻结') && (raw.includes('解冻') || raw.includes('重新冻结')) && raw.includes('T-236');
push('VF-6 冻结边界在场且正确', f6 ? 'PASS' : 'FAIL', `含 C7=${raw.includes('C7')}／冻结=${raw.includes('冻结')}／解冻或重新冻结=${raw.includes('解冻') || raw.includes('重新冻结')}／T-236=${raw.includes('T-236')}`);

// ── VF-7 ──
const NEG = /无|不得|不可|没有|禁止|不存在/;
const vf7 = [];
lines.forEach((l, i) => { if (l.includes('删档重开')) vf7.push({ line: i + 1, negated: NEG.test(l), text: l.trim().slice(0, 60) }); });
const vf7bad = vf7.filter((x) => !x.negated);
push('VF-7 「删档重开」不得作可见项', vf7bad.length === 0 ? 'PASS' : 'FAIL',
  `出现 ${vf7.length} 处，全部为否定式边界陈述=${vf7bad.length === 0}${vf7bad.length ? `（违规 L${vf7bad.map((x) => x.line).join(',L')}）` : `（L${vf7.map((x) => x.line).join(',L')}）`}`);

// ── 汇总 ──
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
console.log(`[summary] 项=${out.length} PASS=${out.filter((r) => r.mark === 'PASS').length} FAIL=${fails} 无法判定=${undet} 无效=${inval}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
