#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem14.mjs —— 记忆侧「未见」第十四组三条结构实现机检（`miss-mem14`；单进程 · 零 spawn · 只读）
 * A「L304–313︱艾宾浩斯曲线形状句＋四点保留率」／B「L161–169︱理论来源三行（第三行是补充）」／
 * C「L454–468︱编码时的三个输入（不是同义词）」。只读三个新源件的**源码文本**，**不** import 任何模块。
 * 判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'ebbinghaus-retention.ts'), 'utf8');
  B = readFileSync(join(MEM, 'memory-theory-sources.ts'), 'utf8');
  C = readFileSync(join(MEM, 'encoding-three-inputs.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem14] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
const CURVE = [[304, '## 5.2 艾宾浩斯遗忘曲线'], [306, '遗忘率**起初最快,后逐渐减慢**'], [310, '20 分钟'], [311, '44.2%'], [312, '33.7%'], [313, '| 1 周 | 25% |']];
const SRC = [[161, '## 2.1 理论来源'], [165, 'Tulving (1972)'], [166, 'Anderson (1980)'], [167, '非陈述性'], [169, '第三行是**补充**']];
const ENC = [[456, '它们不是同义词'], [460, '这条痕迹**带多少电荷**'], [461, '这件事**对关系有多重**'], [462, '她**此刻在意什么**'], [468, '而不是一台录音机']];
const has = (src, names) => names.every((name) => src.includes(name));
const curveOk = (src) => has(src, ['RETENTION_SHAPE', 'RETENTION_POINTS', 'requireRetentionPoint', 'throw new Error'])
  && CURVE.every(([, text]) => near(src, text)) && (src.match(/at: '/gu) ?? []).length === 4
  && /RETENTION_SHAPE = '遗忘率起初最快,后逐渐减慢,到最后保持水平不再降低'/u.test(src)
  && /row === undefined/u.test(src) && /squash\(spec\.shape\) !== squash\(RETENTION_SHAPE\)/u.test(src);
const theoryOk = (src) => has(src, ['THEORY_SOURCES', 'THEORY_SOURCE_SUPPLEMENT', 'requireTheorySources', 'throw new Error'])
  && SRC.every(([, text]) => near(src, text)) && (src.match(/source: '/gu) ?? []).length === 3
  && /THEORY_SOURCE_SUPPLEMENT = '第三行是补充。两者都可引,建议并列'/u.test(src)
  && /spec\.sources\.length !== THEORY_SOURCES\.length/u.test(src) && /row\.source !== name/u.test(src);
const encOk = (src) => has(src, ['ENCODING_INPUTS', 'ENCODING_INPUTS_NOT_SYNONYMS', 'ENCODING_INPUTS_TOGETHER', 'requireEncodingInput', 'throw new Error'])
  && ENC.every(([, text]) => near(src, text)) && (src.match(/input: '/gu) ?? []).length === 3
  && /ENCODING_INPUTS_NOT_SYNONYMS = '写入一条记忆时,系统手上有三个不同的数,它们不是同义词'/u.test(src)
  && /row === undefined/u.test(src) && /spec\.aliasOf !== undefined/u.test(src);
// A · §5.2 曲线（L304–L313）
check(curveOk(A), 'A1 形状句／四点保留率＝L304·L306·L310–L313 原样；有「表外时间点」与「形状句改写」两道判据', `点=${String((A.match(/at: '/gu) ?? []).length)}`);
check(!curveOk(A.replaceAll('起初最快', '起初最慢')), 'A2/负控制 桩 A1n（把「起初最快」反写成「起初最慢」）在同一条判据下不过', '桩形状反转 ⇒ 拒收');
// B · §2.1 来源（L161–L169）
check(theoryOk(B), 'B1 三行来源＝L161·L165–L167 原样＋L169「第三行是补充」；有「条数不符」与「逐位字面不符」两道判据', `行=${String((B.match(/source: '/gu) ?? []).length)}`);
check(!theoryOk(B.replaceAll("THEORY_SOURCE_SUPPLEMENT = '第三行是补充。两者都可引,建议并列'", "THEORY_SOURCE_SUPPLEMENT = '三行都是主来源。无需并列'")), 'B2/负控制 桩 B1n（把「第三行是补充」反写成「三行都是主来源」）在同一条判据下不过', '桩权重反转 ⇒ 拒收');
// C · §8.2 编码三输入（L454–L468）
check(encOk(C), 'C1 三行输入／「不是同义词」／「不是一台录音机」＝L456·L460–L462·L468 原样；有「第四输入」与「别名」两道判据', `行=${String((C.match(/input: '/gu) ?? []).length)}`);
check(!encOk(C.replaceAll('它们不是同义词', '它们是同义词')), 'C2/负控制 桩 C1n（把「它们不是同义词」反写成「它们是同义词」）在同一条判据下不过', '桩并项反转 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...CURVE, ...SRC, ...ENC];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L304·L306·L310–L313·L161·L165–L167·L169·L456·L460–L462·L468 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem14] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
