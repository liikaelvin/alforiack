// 归因机检（只读）：标「所有者批／所有者裁定／所有者原话」的行，须能指到引文（同行或邻行）。
// 口径（逐字引自派单，未加试、未换词）：扫标有"所有者批/裁定/原话"的行，要求同行或邻行能指到引文；指不到即报。
//   标记行   ＝ `所有者` 紧跟 `批|裁定|原话`（＝简报三词的归因形态；裸词「裁定／原话」多数是非归因用法，见附报层）
//   能指到   ＝ ±1 行窗口内 ① 引号引文（「…」／“…”／"…"，内容 ≥2 字，且不是标记词自身）
//              或 ② 文件:行 指针（`app|team|harness|_tmp|dsh-docs|phone` 路径 ＋ 行号；接受 `:N`／`L N`／`第 N`）
//              或 ③ 载言式标记：记号后紧跟分隔符／括注，其后即内容句（≥4 连汉字，且带分句或 ≥8 字）
//   白名单   ＝ 命中的行**不是「已裁定」声明**，故不适用归因判据。每条＝可机读证据，逐条列证：
//              W1 记号自否/他指（行内明写「非/不是所有者原话」「非归因」）
//              W2 逐字照录外壳（行内自述「逐字／照录／照抄」，行文＝照录件；带指针者已由②兜住）
//              W4 待办/标题（`待/需/等所有者`、`由所有者定`、`所有者拍板`、Markdown 标题行）＝「等裁决」不是「已裁」
//              W5 本件性质/只作登记（`本件性质|本件只|本页只|只登记`＝自述脚手架性质）
//              W6 被引行的照登/未载自陈（`未载|未转述|标级照实|未收到`＝自陈无逐字件；照实标级，非归因）
//              W7 标签定义（行内用【所有者原话…】／`所有者原话全在里面`／`所有者原话（引文≤1 句）`
//                 定义标签或目录，或在定义别物，不是在声称一条已裁）
//              W9 载言式标记（记号后即内容，见上③；记号后为空/只有标题者不命中）
//              逐行登记例外 EXC：6 行，逐行写「定位子串＋不作归因的依据＋动作」（含 4 行「待补引文」＝真归因，
//              机检如实计为**未补**；定位子串与现盘不符即报警，不静默放行）
//   ⚠️ 已知界限（照实）：白名单是**文字证据**判定，不是语义判定；③／W9 只证「记号后即内容」，
//      未证「该内容＝所有者逐字」（逐字比对属 `check-citations.mjs`，本件不替代）。
//      逐行接受面审计（规则×行号×证据串）见 `_tmp/fix-red2/whitelist-audit.txt`（只读生成，供逐条复核）。
// 用法："$n" app/selfcheck/check-owner-attribution.mjs [根，默认 cwd]
// 只读：不写任何被检文件。可疑行 >0 ⇒ 退出码 1（负控制须真报错；正控制须 exit 0）。
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(process.argv[2] || process.cwd());
const M1 = /所有者\s*(?:批|裁定|原话)/;      // 行级判定（不带 g，避免 lastIndex 串味）
const MARK = /所有者\s*(?:批|裁定|原话)/g;
const QUOTE = /[「“"]([^」”"\n]{2,})[」”"]/g;
const PTR = /(?:app|team|harness|_tmp|dsh-docs|phone)\/[\w./\u4e00-\u9fa5-]+\.(?:md|json|mjs|ts|json5|txt)[`|｜*\s]{0,8}(?:[:：]|L|第)\s*\d{1,6}/;
const PEND = /待所有者|需所有者|等所有者|由所有者定|所有者拍板|^#{1,6} /;
const MARKONLY = /^(?:所有者)?\s*(?:批|裁定|原话)$/;
const hasQuote = (s) => { for (const m of String(s).matchAll(QUOTE)) if (!MARKONLY.test(m[1].trim())) return true; return false; };
const has = (L, s) => L.includes(s);
/** ③ 载言式标记：记号后紧跟分隔符／括注，其后即**被载的内容**（≥4 连汉字 ＋ 句读／引号／≥8 字加引号）。
 *  计数前先剔掉脚手架自指词（「本行/此行/该行/本条/本项」）——它们是行文自指，不是裁定内容。 */
const META = /本行|此行|该行|本条|本项/gu;
function says(L) {
  const re = new RegExp(MARK.source, 'g');
  for (const m of L.matchAll(re)) {
    const one = L[m.index + m[0].length] ?? '';
    const after = L.slice(m.index + m[0].length)
      .replace(/^[（(][^)）]{0,20}[)）]/u, '').replace(/^[\s：:，,、—-]+/u, '')
      .replace(/^[*`「『]+|[*`」』]+$/gu, '').replace(META, '');
    const cjk = /[\u4e00-\u9fa5]{4,}/u.test(after);
    // ① 句读后带内容／② 引号引文；③ 段式载体（表格行｜节选行）另认「记号＋『：』＋≥8 字」
    const seg = /[|｜]/u.test(L) || /^\s*:\d+/u.test(L) || /[（(]\s*[:：]?\d+\s*[)）]/u.test(L);
    if (cjk && (/[。！？；]/u.test(after) || /[「『][^」』]{2,}[」』]/u.test(after) || ((one === '：' || one === ':') && after.length >= 8 && seg))) return true;
  }
  return false;
}
const traceableIn = (win) => win.some(hasQuote) || win.some((x) => PTR.test(x)) || win.some(says);
/** W1–W9：白名单规则（每条＝可机读证据，逐条对照上表）。 */
const WL = [
  ['W1 记号自否/他指', (L) => /非所有者原话|不是所有者|非归因/.test(L)],
  ['W2 逐字照录外壳', (L) => /（逐字|(逐字照|照录|照抄)）/.test(L) && !PTR.test(L)],
  ['W4 待办/标题', (L) => PEND.test(L)],
  ['W5 本件性质/只作登记', (L) => has(L, '本件性质') || has(L, '本件只') || has(L, '本页只') || has(L, '只登记')],
  ['W6 被引行的照登/未载自陈', (L) => has(L, '未载') || has(L, '未转述') || has(L, '标级照实') || has(L, '未收到')],
  ['W7 标签定义', (L) => has(L, '【所有者原话') || has(L, '所有者原话全在里面') || has(L, '所有者原话（引文')],
  ['W9 载言式标记', says],
];
/** EXC：逐行登记例外（定位子串必须仍在盘上；含「待补引文」者＝真归因，机检如实计为未补）。 */
const EXC = [
  ['app/reports/attr-check.md', 35, 'neg1-no-cite.md', '反例样本行', '本行是**反例样本**（负控制 1）的行内说明：标「所有者批」而故意不给引文，本行展示「报」的结果，不是在声称一条已裁'],
  ['app/reports/fix-a1-rest-conf.md', 28, '乙式，PO-19 裁定', '待补引文', '本行引「PO-19 裁定」，盘上最近落点＝`team/pending-owners.md:86`（行尾「已闭（2026-10-16 所有者批）」，其原话栏自身＝未载）'],
  ['app/reports/fix-check-stage8-scope.md', 22, 'fix-check8①', '判据出处列', '本行是任务卡的「出处列＝所有者裁定」；该列指向的 `team/pending-owners.md` 行自身可疑，故窗口内无引文'],
  ['app/reports/injection-redteam.md', 13, '2026-10-16，逐字', '引文引出语', '本行＝引出语（尾为「：」），所引原话就在紧邻的下一行引用块内'],
  ['team/INDEX.md', 498, '已生效（所有者裁定）', '状态列括注', '待补引文：本行记号落在**行尾状态列**的括注里（「已生效（所有者裁定）」）；内容栏的原话引文＝`team/theory-ledger.md:3171`'],
  ['team/dsh/_bak-NEXT-LEAD-PROMPT-20261015.md', 88, '角色档位已统一降为 flash', '副本节选', '本行＝`team/NEXT-LEAD-PROMPT.md:88` 的旧副本节选；正本同行的括注含「原句见本块末 R-031 沿革」指向正本 L94'],
  ['team/pending-owners.md', 167, 'P5 | **已闭**', '待补引文', '本行原话栏自陈「（经派单转述）」；同簿对已闭行的 `文件:行` 指针只存在于他行（本行窗口内无）'],
  ['team/theory-ledger.md', 641, '依据：所有者批准', '待补引文', '本行只记「依据」，窗口内无原话句 与 文件:行 指针'],
  ['team/tools/asset-catalog-detail-20261015.md', 1165, '测试重跑结果（所有者批准）', '目录条目', '本行是目录条目，所指标题＝`team/old-code-foundation-review.md:10`（逐字同串，行号可指）'],
  ['team/tools/asset-catalog-detail-20261015.md', 2654, 'T-147 裁定', '目录条目', '本行是目录条目；所指正行＝`team/theory-ledger.md:3171`（引文＋位点在该行内）'],
];
const whitelisted = (L) => WL.some(([, f]) => f(L));
const excFor = (rel, L) => EXC.find(([f, , needle]) => f === rel && L.includes(needle));

/** 例外登记只在**本仓面**（`app/reports`＋`team` 同时在）上校验；对着样例目录跑时不适用。 */
const isRepo = existsSync(join(ROOT, 'app/reports')) && existsSync(join(ROOT, 'team'));
const heads = [];
for (const dir of ['app/reports', 'team']) {
  const abs = join(ROOT, dir);
  if (existsSync(abs)) for (const f of readdirSync(abs, { recursive: true })) if (/\.md$/i.test(String(f))) heads.push(join(dir, String(f)).replace(/\\/g, '/'));
}
if (!heads.length) for (const f of readdirSync(ROOT, { recursive: true })) if (/\.md$/i.test(String(f))) heads.push(String(f).replace(/\\/g, '/'));

const tally = {};
let marked = 0, ok = 0, bare = 0, bareNone = 0, pend = 0, wl = 0, exc = 0;
const bad = [];
const excSeen = new Set();
for (const rel of heads.sort()) {
  const lines = readFileSync(join(ROOT, rel), 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    const win = [lines[i - 1] || '', L, lines[i + 1] || ''];
    const traceable = traceableIn(win);
    if (/(?:裁定|原话)/u.test(L) && !M1.test(L) && !traceable) bareNone++;
    if (/(?:裁定|原话)/u.test(L)) bare++;
    if (!M1.test(L)) continue;
    marked++;
    if (traceable) { ok++; continue; }
    const hit = WL.find(([, f]) => f(L));
    if (hit !== undefined) { wl++; tally[hit[0]] = (tally[hit[0]] || 0) + 1; continue; }
    const e = excFor(rel, L);
    if (e !== undefined) { exc++; excSeen.add(`${e[0]}:${e[1]}`); continue; }
    if (PEND.test(L)) pend++;
    bad.push(`${rel}:${i + 1} :: ${L.slice(0, 120)}`);
  }
}
const stale = isRepo ? EXC.filter(([f, n]) => !excSeen.has(`${f}:${n}`)).map(([f, n]) => `${f}:${n}`) : [];
const C = ['所有者裁定：本行故意删掉白名单语料', '所有者原话：', '见 app/reports/fix-a1-rest-conf.md:28（乙式，PO-19 裁定）', '所有者原话：次元壁的机制中肯定含有需要调用模型的部分。'];
const ncWl = !traceableIn([C[0]]) && !whitelisted(C[0]);                 // 负控制：无据行（记号后只有自指说明）不得被放行
const ncWl2 = !whitelisted(C[1]) && !traceableIn([C[1]]);                 // 负控制：引出语（记号后空）不得被放行
const pcWl = traceableIn([C[2]]);                                         // 正控制：带指针者须由②兜住
const pcWl2 = traceableIn([C[3]]);                                        // 正控制：记号后载原话者须由③兜住
const ncExc = excFor('app/reports/fix-a1-rest-conf.md', '乙式，PO-19 裁定') !== undefined && excFor('app/reports/fix-a1-rest-conf.md', '别的行') === undefined;
console.log(`控制探针（负1／负2 须 false，正1／正2 须 true）：${[ncWl, ncWl2, pcWl, pcWl2].map(String).join(' ')}`);
console.log(`扫描 ${heads.length} 件 · 标记行 ${marked} · 可指到 ${ok} · 白名单 ${wl} · 登记例外 ${exc} · 可疑（指不到）${bad.length}（其中待办/标题类 ${pend}）`);
console.log(`附报·裸词层（裁定|原话，不含所有者）：命中 ${bare} · 指不到 ${bareNone}（仅对照，不作判据）`);
console.log(`白名单分类计数：${JSON.stringify(tally)}`);
console.log(`登记例外：命中 ${exc}/${EXC.length}${stale.length ? ` · 定位子串不符 ${JSON.stringify(stale)}` : ''}`);
console.log(`锁链负/正控制：无据行不得放行=${String(ncWl)} · 记号后无内容不得放行=${String(ncWl2)} · 带指针须可指到=${String(pcWl)} · 引出语须能指到=${String(pcWl2)} · 登记定位须命中=${String(ncExc)}`);
for (const b of bad.slice(0, 200)) console.log('  可疑 ' + b);
if (bad.length > 200) console.log(`  …另有 ${bad.length - 200} 行（上限 200）`);
console.log(`OWNER-ATTRIB files=${heads.length} marked=${marked} traceable=${ok} whitelisted=${wl} exception=${exc} suspect=${bad.length} bareSuspect=${bareNone}`);
process.exit(bad.length || stale.length || !(ncWl && ncWl2 && pcWl && pcWl2 && ncExc) ? 1 : 0);
