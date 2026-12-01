// 独立复核 · NEGATIVE CONTROL 套件（负控制必须真报错，不红即判该检查无效）
// 手法：把**同一批检查逻辑**（与 a2/a4 同式）分别喂给
//   ① 被检产物（正样本，应全绿）
//   ② 人工合成的坏样本（必须红）
// 所有样本都在内存里构造，不落盘、不改任何文件。
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const PUNCT = /[\s，。、；：？！「」『』“”‘’"'（）()【】\[\]{}<>《》〈〉…—–\-─|｜~～·．.,;:!?/\\+=*&$#@^`]/g;
const norm = (s) => s.replace(PUNCT, '');
const FILES = ['理论总纲', '世界系统', '刺激与接口', '定义层'];
const SRC = {};
for (const f of FILES) SRC[f] = readFileSync(`${ROOT}/${f}.md`, 'utf8').split(/\r?\n/);

const RANGE = /(?<![0-9.])(?:L)?(\d{1,5})(?:\s*[-–]\s*(?:L)?(\d{1,5}))?/g;
function checkCite(text, off) {           // 返回 {units, pass, fail[]}
  const rows = [];
  for (const line of text.split('\n')) { const m = /^\|\s*(INV-\d{3})\s*\|/.exec(line); if (m) rows.push({ id: m[1], cells: line.split('|').map((s) => s.trim()) }); }
  if (rows.length === 0) return { units: 0, pass: 0, fail: ['FATAL 解析条数=0 ⇒ 本步无效'] };
  let units = 0, pass = 0; const fail = [];
  for (const r of rows) {
    const cite = r.cells[3] || '';
    const marks = [...cite.matchAll(new RegExp(`(${FILES.join('|')})(?:\\.md)?`, 'g'))];
    for (let k = 0; k < marks.length; k++) {
      const file = marks[k][1];
      const body = cite.slice(marks[k].index + marks[k][0].length, k + 1 < marks.length ? marks[k + 1].index : cite.length);
      const clean = body.replace(/「[^」]*」/g, '');
      const rs = [...clean.matchAll(RANGE)].map((m) => ({ lo: +m[1], hi: m[2] ? +m[2] : +m[1] })).filter((x) => x.lo > 0);
      for (const q of [...body.matchAll(/「([^」]*)」/g)].map((m) => m[1])) {
        units++;
        const nq = norm(q), frags = q.split(/…/).map(norm).filter((s) => s.length > 0);
        const ok = rs.some((x) => {
          let a = x.lo + off - 1, z = x.hi + off; if (a < 0) a = 0; if (z > SRC[file].length) z = SRC[file].length;
          const w = norm(SRC[file].slice(a, z).join('\n'));
          return w.includes(nq) || (frags.length > 1 && frags.every((fr) => w.includes(fr)));
        });
        if (ok) pass++; else fail.push(`${r.id} ${file} L${rs.map((x) => x.lo + (x.hi !== x.lo ? '-' + x.hi : '')).join(',')} 「${q}」`);
      }
    }
  }
  return { units, pass, fail };
}
function countInv(text) { return [...text.split('\n')].filter((l) => /^\|\s*INV-\d{3}\s*\|/.test(l)).length; }
function gradeCounts(text) {
  const c = { 机械: 0, 语义: 0, 待定: 0, 其它: 0 };
  for (const l of text.split('\n')) { const m = /^\|\s*(INV-\d{3})\s*\|/.exec(l); if (!m) continue; const g = l.split('|')[4].trim(); if (g in c) c[g]++; else c.其它++; }
  return c;
}
function onepageCheck(oneText, tableText) {
  const byId = new Map();
  for (const l of tableText.split('\n')) { const m = /^\|\s*(INV-\d{3})\s*\|/.exec(l); if (m) byId.set(m[1], l.split('|')[4].trim()); }
  let refs = 0, missing = 0, mismatch = 0;
  for (const l of oneText.split('\n')) for (const g of l.matchAll(/（([^）]*)）/g)) {
    if (!/INV-\d{3}/.test(g[1])) continue;
    const lab = /机械/.test(g[1]) ? '机械' : (/语义/.test(g[1]) ? '语义' : 'NONE');
    for (const id of [...g[1].matchAll(/INV-(\d{3})/g)].map((x) => 'INV-' + x[1])) {
      refs++;
      if (!byId.has(id)) { missing++; continue; }
      if (lab !== 'NONE' && byId.get(id) !== lab) mismatch++;
    }
  }
  return { refs, missing, mismatch };
}
const capCheck = (n, cap) => (n <= cap ? 'PASS' : 'FAIL');

const GOOD = readFileSync(ROOT + '/app/reports/god-block-invariants.md', 'utf8');
const ONEP = readFileSync(ROOT + '/app/reports/god-block-onepage.md', 'utf8');
const goodPhys = checkCite(GOOD, 0), goodCtx = checkCite(GOOD, 1);
console.log('=== NC 套件 · 同式检查器 ===');
console.log(`[正样本·产物] 引用单元=${goodPhys.units} 物理口径 pass=${goodPhys.pass} fail=${goodPhys.fail.length} / ctx口径 pass=${goodCtx.pass} fail=${goodCtx.fail.length}`);
console.log(`[正样本·产物] INV 行=${countInv(GOOD)} 判列=${JSON.stringify(gradeCounts(GOOD))} 行数封顶=${capCheck(countInv(GOOD), 120)}`);

// --- NC-1 引用行号错位（把一条已落地引文的 L 改成 +7）
let nc1 = GOOD.replace('理论总纲 L361「安全判定不是角色状态的函数」', '理论总纲 L368「安全判定不是角色状态的函数」');
const r1 = checkCite(nc1, 0);
console.log(`\nNC-1 引用行号偏移(+7)：改动生效=${nc1 !== GOOD} → 物理口径 fail=${r1.fail.length}（要求 ≥1）⇒ ${r1.fail.length >= 1 ? '红·检查有效' : '未红·检查无效'}`);
if (r1.fail.length) console.log('   ' + r1.fail.slice(0, 2).join('\n   '));

// --- NC-2 引文改字（把引文里一个汉字换掉）
let nc2 = GOOD.replace('「安全模块不得读取任何角色状态,这是静态可查的」', '「安全模块不得读取任何角色状态的备份,这是静态可查」');
const r2 = checkCite(nc2, 0);
console.log(`\nNC-2 引文改字：改动生效=${nc2 !== GOOD} → 物理口径 fail=${r2.fail.length}（要求 ≥1）⇒ ${r2.fail.length >= 1 ? '红·检查有效' : '未红·检查无效'}`);
if (r2.fail.length) console.log('   ' + r2.fail.slice(0, 2).join('\n   '));

// --- NC-3 onepage 判级反写（机械↔语义）
let nc3 = ONEP.replace('（INV-001／002／003｜机械）', '（INV-001／002／003｜语义）');
const r3 = onepageCheck(nc3, GOOD);
console.log(`\nNC-3 onepage 判级反写：改动生效=${nc3 !== ONEP} → 判级不符=${r3.mismatch}（要求 ≥1）⇒ ${r3.mismatch >= 1 ? '红·检查有效' : '未红·检查无效'}`);

// --- NC-4 onepage 引用不存在的 id
let nc4 = ONEP.replace('（INV-086｜机械）', '（INV-186｜机械）');
const r4 = onepageCheck(nc4, GOOD);
console.log(`\nNC-4 onepage 引用不存在 id：改动生效=${nc4 !== ONEP} → 总表缺失=${r4.missing}（要求 ≥1）⇒ ${r4.missing >= 1 ? '红·检查有效' : '未红·检查无效'}`);

// --- NC-5a 行数超顶（在行尾再塞 20 行 ⇒ 140 行 > cap 120；cap 判据是「物理行数」）
const nc5a = GOOD.replace(/\n$/, '') + '\n' + Array.from({ length: 20 }, (_, i) => `<!-- 合成填充行 ${i + 1} -->`).join('\n') + '\n';
const lf5a = (nc5a.match(/\n/g) || []).length;
console.log(`\nNC-5a 行数超顶：LF 行数=${lf5a} cap=120 → ${capCheck(lf5a, 120)}（要求 FAIL）⇒ ${capCheck(lf5a, 120) === 'FAIL' ? '红·检查有效' : '未红·检查无效'}`);
// --- NC-5b 行数刚好到顶（120 行）⇒ 必须绿（证 cap 不是恒红）
const nc5b = GOOD;
const lf5b = (nc5b.match(/\n/g) || []).length;
console.log(`NC-5b 行数刚好到顶：LF 行数=${lf5b} cap=120 → ${capCheck(lf5b, 120)}（要求 PASS）⇒ ${capCheck(lf5b, 120) === 'PASS' ? '绿·对照有效' : '误红'}`);
// --- NC-5c 多塞 10 条 INV 行（92→102，仍 120 行内 ⇒ 该步应保持 PASS，说明「条数」与「行数」是两个口径）
const nc5c = GOOD.replace(/\n$/, '') + '\n' + Array.from({ length: 10 }, (_, i) => `| INV-1${String(i).padStart(2, '0')} | 合成 | 理论总纲 L1「安全」 | 机械 | x |`).join('\n') + '\n';
const rows5c = countInv(nc5c), lf5c = (nc5c.match(/\n/g) || []).length;
console.log(`NC-5c 仅增条数不增行数：INV 行=${rows5c}（≠92） LF 行=${lf5c} cap=120 → ${capCheck(lf5c, 120)}（口径提示：行封顶不拦条数）`);

// --- NC-6 判列被改成第四态（破坏 52/39/1 自洽）
let nc6 = GOOD.replace('| INV-001 | 安全判定不是角色状态的函数 |', '| INV-001 | 安全判定不是角色状态的函数 |');
nc6 = nc6.replace(/(\| INV-092 \|[^\n]*?\| )机械( \|)/, '$1待议$2');
const g6 = gradeCounts(nc6);
const selfConsistent = g6.机械 === 52 && g6.语义 === 39 && g6.待定 === 1 && g6.其它 === 0;
console.log(`\nNC-6 判列出现第四态：改动生效=${nc6 !== GOOD} → 判列=${JSON.stringify(g6)} 自洽=${selfConsistent}（要求 false）⇒ ${!selfConsistent ? '红·检查有效' : '未红·检查无效'}`);

// --- NC-7 凭据注入（扫到必须红）
const SEC = [/\bsk-[A-Za-z0-9_\-]{16,}/, /\bAKIA[0-9A-Z]{16}\b/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /(password|口令|密码)\s*[:=＝]\s*\S{6,}/i];
const scanHits = (t) => SEC.reduce((n, re) => n + ((t.match(new RegExp(re.source, re.flags)) || []).length), 0);
const nc7 = GOOD + '\napi_key: sk-LIVE0123456789ABCDEFGH\n';
console.log(`\nNC-7 凭据注入：改动生效=${nc7 !== GOOD} → 命中=${scanHits(nc7)}（要求 ≥1）⇒ ${scanHits(nc7) >= 1 ? '红·检查有效' : '未红·检查无效'}`);
console.log(`     对照·产物原文命中=${scanHits(GOOD)}（要求 0）`);
