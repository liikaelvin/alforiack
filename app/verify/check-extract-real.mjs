#!/usr/bin/env node
/**
 * check-extract-real.mjs —— `task-59` 独立核仪器（verifier 自建；**不引用** `check-extract-nonempty.mjs`）
 *
 * 冻结判据（Lead 动手前冻结，E1–E8；不得改判据、不得加试，I-001）：
 * - E1 留档真实存在且非样例：`extraction.real-local-*.json` ＋ `.raw.txt`；与样例**不同**；**样例未被覆盖**；
 * - E2 三判据：入口代码可复现／留档带 `producedBy`·`producedAt` 且与文件名时间戳一致／与样例明确区分（含护栏）；
 * - E3 产出非空且结构合法：`entries` 非空、**逐条**字段齐备；**独立重算** SHA-256（R-015）；
 * - E4 原始应答在场：`.raw.txt` 非空，且与 `.json` 产出**可对上**（口径：逐条字段比对，不要求逐字相等）；
 * - E5 服务无残留：由 pwsh 四命令独立确认（命令与输出见报告，**不引 dev-core §7**）；
 * - E6 凭据粒度：`kind`／`model`／`revision`／权重 SHA／`credential=null` 与 `E:\local-ai\PROVENANCE.md` 对齐（只读该文件）；
 * - E7 负控制有效：**由实跑被检检查器**观察（见报告，本脚本不重复）；
 * - E8 不越界：**不得**据一次运行声称「抽取稳定」——本脚本机械扫该声明是否存在，并**自己也不作此声称**。
 *
 * 单进程零 spawn（R-005）；只读 ＋ 自算 SHA-256（R-015）。
 * **实跑 vs 推读（DF-010）**：本脚本全部判定均为对文件文本/结构的**实跑机械判定**；凡属**语义解释**的（如"护栏是否真的拦住"）另在报告中以**实跑 CLI**验证，不以推读代替。
 *
 * 用法：node check-extract-real.mjs [--record=..] [--raw=..] [--sample=..] [--provenance=..]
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
const P_REC = opt('record', `${WS}/app/data/extraction.real-local-20261012T213624.json`);
const P_RAW = opt('raw', `${WS}/app/data/extraction.real-local-20261012T213624.raw.txt`);
const P_SAM = opt('sample', `${WS}/app/data/extraction.sample-recorded.json`);
const P_PRO = opt('provenance', 'E:/local-ai/PROVENANCE.md');
// 我方**既往登记**的样例指纹（task-17 B 记录，2026-10-12 19:0x）——用于「样例未被覆盖」的反向核对
const SAMPLE_SHA_AT_1910 = 'a33b2fb6c43229f14e1be667ba9f1307dec97cd5b0dc0781ae68c7c9cf58ce8b';

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

for (const [k, p] of [['record', P_REC], ['raw', P_RAW], ['sample', P_SAM]]) {
  if (!existsSync(p)) push(`输入(${k})`, '无效', `不存在：${p}`);
}
if (out.length) { out.forEach((r) => console.log(`${r.mark}  ${r.id}  ${r.detail}`)); process.exit(3); }

const recRaw = readFileSync(P_REC, 'utf8');
const rawRaw = readFileSync(P_RAW, 'utf8');
const samRaw = readFileSync(P_SAM, 'utf8');
const recSha = sha(Buffer.from(recRaw));
const rawSha = sha(Buffer.from(rawRaw));
const samSha = sha(Buffer.from(samRaw));
console.log(`[指纹] 留档=${recSha}（${String(Buffer.byteLength(recRaw))} B）`);
console.log(`[指纹] 原始应答=${rawSha}（${String(Buffer.byteLength(rawRaw))} B）`);
console.log(`[指纹] 样例=${samSha}`);
let rec; let nested = null;
try { rec = JSON.parse(recRaw); } catch (e) { push('E3 结构', '无效', `留档非合法 JSON：${String(e.message)}`); }
try { nested = JSON.parse(rawRaw); } catch { nested = null; }
if (out.length) { out.forEach((r) => console.log(`${r.mark}  ${r.id}  ${r.detail}`)); process.exit(3); }

// ── E1 非样例 + 样例未被覆盖 ──
push('E1a 留档与样例不同', recSha !== samSha ? 'PASS' : 'FAIL', `留档≠样例指纹（${recSha.slice(0, 8)} vs ${samSha.slice(0, 8)}）`);
push('E1b 样例未被覆盖（与我方 19:0x 登记的反向核对）', samSha === SAMPLE_SHA_AT_1910 ? 'PASS' : 'FAIL',
  `样例现指纹=${samSha.slice(0, 16)}…；我方 task-17 登记值=${SAMPLE_SHA_AT_1910.slice(0, 16)}… ⇒ ${samSha === SAMPLE_SHA_AT_1910 ? '同值' : '**已变 ⇒ 可能被覆盖**'}`);
const realNames = [P_REC, P_RAW].every((p) => !/sample/iu.test(p));
push('E1c 文件名不含 sample', realNames ? 'PASS' : 'FAIL', `${P_REC.split(/[\\/]/).pop()} / ${P_RAW.split(/[\\/]/).pop()}`);

// ── E2 三判据 ──
const by = typeof rec.producedBy === 'string' && rec.producedBy !== '' ? rec.producedBy : '';
push('E2a 入口可复现（producedBy 指向存在文件）', by !== '' && existsSync(`${WS}/${by}`) ? 'PASS' : 'FAIL', `producedBy=${by || '（空）'}；exists=${String(by !== '' && existsSync(`${WS}/${by}`))}`);
const at = typeof rec.producedAt === 'string' ? rec.producedAt : '';
const atMs = Date.parse(at);
const tsInName = (P_REC.match(/(\d{8}T\d{6})/) ?? [])[1] ?? '';
const local = Number.isFinite(atMs) ? new Date(atMs + 8 * 3600 * 1000).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, '') : '';
push('E2b producedAt 与文件名时间戳一致（口径：UTC→+08:00 后比对到秒）', tsInName !== '' && local.startsWith(tsInName) ? 'PASS' : 'FAIL',
  `producedAt=${at} ⇒ +08:00＝${local}；文件名=${tsInName}`);
const kindOk = ['external-local-endpoint', 'teammate-as-model'].includes(String(rec?.extractor?.kind));
push('E2c 与样例区分（kind 属白名单 ＋ 文件名非 sample）', kindOk && realNames ? 'PASS' : 'FAIL', `kind=${String(rec?.extractor?.kind)}`);
// E2d 护栏＝**实跑 CLI**（点向含 sample 的路径，应在写盘前 exit 2）——见报告；此处只报「未在本脚本内做」

// ── E3 非空 + 字段齐备 ──
const entries = Array.isArray(rec.entries) ? rec.entries : [];
const REQ = ['evidence_id', 'kind', 'parameter', 'quote', 'direction', 'strength', 'confidence', 'rationale', 'dual_use'];
const bad = [];
entries.forEach((e, i) => {
  const miss = REQ.filter((k) => e?.[k] === undefined || e?.[k] === null || e?.[k] === '');
  if (typeof e?.source?.block !== 'string' || e.source.block === '') miss.push('source.block');
  if (miss.length) bad.push(`#${String(i + 1)}缺[${miss.join(',')}]`);
});
push('E3a entries 非空且逐条字段齐备', entries.length > 0 && bad.length === 0 ? 'PASS' : 'FAIL',
  `entries=${String(entries.length)}；support=${String(entries.filter((e) => e?.kind === 'support').length)}；缺字段条=${String(bad.length)}${bad.length ? `（${bad.join('；')}）` : ''}`);
push('E3b 独立重算留档 SHA-256（R-015）', recSha.length === 64 ? 'PASS' : 'FAIL', recSha);

// ── E4 原始应答在场 + 可对上 ──
push('E4a 原始应答非空', rawRaw.length > 0 ? 'PASS' : 'FAIL', `${String(Buffer.byteLength(rawRaw))} B`);
if (nested === null) {
  push('E4b 原始应答与产出可对上', '无法判定', '原始应答不是可解析 JSON ⇒ 无法做逐条字段比对');
} else {
  const ne = Array.isArray(nested.entries) ? nested.entries : [];
  const F = ['evidence_id', 'parameter', 'quote', 'direction', 'strength', 'confidence', 'rationale'];
  const diffs = [];
  const n = Math.min(ne.length, entries.length);
  for (let i = 0; i < n; i += 1) for (const f of F) {
    if (String(ne[i]?.[f] ?? '') !== String(entries[i]?.[f] ?? '')) diffs.push(`#${String(i + 1)}.${f}`);
  }
  push('E4b 原始应答与产出可对上', ne.length === entries.length && diffs.length === 0 ? 'PASS' : 'FAIL',
    `口径＝逐条比对 ${F.join('/')}（**不要求逐字整串相等**，容忍字段顺序与 `+'`dual_use`'+` 补默认）；原始 entries=${String(ne.length)}，留档 entries=${String(entries.length)}；差异点=${String(diffs.length)}${diffs.length ? `（${diffs.slice(0, 6).join(',')}）` : ''}`);
}

// ── E6 凭据与 PROVENANCE ──
if (!existsSync(P_PRO)) {
  push('E6 凭据对齐', '无法判定', `PROVENANCE 不可读：${P_PRO}`);
} else {
  const pro = readFileSync(P_PRO, 'utf8');
  const proRev = (pro.match(/`(8911e8a4[0-9a-f]{32})`/) ?? [])[1] ?? '';
  const proSha = (pro.match(/(2E998D7E181C8756C5FFC55231B9EE1CDC9D3ACEC4245D6E27D32BD8E738C474)/i) ?? [])[1] ?? '';
  const e = rec.extractor ?? {};
  const revOk = String(e.revision) === proRev && proRev !== '';
  const shaOk = String(e.weightsSha256).toUpperCase() === proSha.toUpperCase() && proSha !== '';
  const modelOk = String(e.model).includes('Qwen2.5-7B-Instruct') && String(e.model).includes('Q5_K_M');
  push('E6a revision 与 PROVENANCE 一致', revOk ? 'PASS' : 'FAIL', `留档=${String(e.revision)}；PROVENANCE=${proRev || '（未取到）'}`);
  push('E6b 权重 SHA-256 与 PROVENANCE 一致（忽略大小写）', shaOk ? 'PASS' : 'FAIL', `留档=${String(e.weightsSha256)}；PROVENANCE=${proSha || '（未取到）'}`);
  push('E6c model 与 PROVENANCE 家族/量化一致', modelOk ? 'PASS' : 'FAIL', `model=${String(e.model)}；PROVENANCE 家族=Qwen2.5-7B-Instruct／量化=Q5_K_M`);
  const proAssertsCred = /no\s*api\s*key|无需凭据|不需要凭据/iu.test(pro);
  push('E6d `credential=null` 是否与 PROVENANCE 对得上', proAssertsCred ? 'PASS' : '无法判定',
    `留档 credential=${String(e.credential)}；PROVENANCE 是否对凭据作断言=${String(proAssertsCred)} ⇒ **该项不可核**（PROVENANCE 只覆盖"文件层完整性"，其 §5 自述未启动 llama-server；端点/凭据/服务行为**不在其覆盖内**）；**局限**：故本项记「无法判定」，**不得写成通过**`);
}

// ── E8 不越界声称 ──
const STABLE = /抽取稳定|稳定(性)?(已|通过|成立)|stable/i;
const claimInRec = STABLE.test(recRaw) ? '命中' : '无';
push('E8 不得据一次运行声称「抽取稳定」', claimInRec === '无' ? 'PASS' : 'FAIL',
  `机械扫留档文本（模式：抽取稳定/稳定性已·通过·成立/stable）⇒ ${claimInRec}；口径：G-010 未载 ⇒ 稳定性不判（本仪器亦不判）`);

// ── 汇总 ──
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无法判定=${String(undet)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
