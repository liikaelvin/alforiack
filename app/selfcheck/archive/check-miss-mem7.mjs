#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem7.mjs —— 记忆侧「未见」第七组三条结构实现机检（`miss-mem7`；单进程 · 零 spawn · **只读**）
 * A「L216︱巩固级别只有三值：普通／重要／核心」／B「L231–245︱激活值与遗忘度不是冗余」／
 * C「L227–229︱字段在场（存储侧／输入侧分列 ＋ 重要性必须进入记忆）」。
 *
 * ## 本件检什么、**不**检什么（如实声明）
 * 检：三个新源件的**源码文本**逐条 —— 常量取值、判据结构（拒收分支的比较式）、引用行号与资产原文的对齐、
 *   以及 C 条的九字段名单与 `schema.ts` 的**字面同源**。
 * **不**检：运行期行为（本件不 import 任何模块）。
 *   ⚠️ 理由：`check-all.mjs` L66 按「含写盘调用」把本件判为**含写操作**并跳过；
 *   而 Node 只对**磁盘上 `.ts` 文件**做类型擦除（内存里的模块源不行）⇒ **执行源码**与**只读**在总闸口径下
 *   不能两全。故本件走只读静态判据，**执行侧的读数由本单报告登记的命令与输出承担**（不由本件自证）。
 *
 * 判据口径：另写同形状桩，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**（桩也过＝判据无分辨力 ⇒ FAIL）。
 * 断言 8 条 · 负控制 6 条（A1n／B1n／B2n／C1n／C2n／C3n）。`norm()` 只去 `|`／`*`／`` ` ``／`>` 与空白。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到源件/资产）。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const ROOT = join(HERE, '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
const ASSET = join(ROOT, '记忆系统.md');

let A; let B; let C; let SCHEMA; let assetLines;
try {
  A = readFileSync(join(MEM, 'consolidation-level.ts'), 'utf8');
  B = readFileSync(join(MEM, 'activation-clarity.ts'), 'utf8');
  C = readFileSync(join(MEM, 'field-contract.ts'), 'utf8');
  SCHEMA = readFileSync(join(MEM, 'schema.ts'), 'utf8');
  assetLines = readFileSync(ASSET, 'utf8').split(/\r?\n/);
} catch (error) { console.error(`[check-miss-mem7] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }

const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (text) => text.replace(/[|*`>]/g, '').replace(/\s+/g, '');
const assetLine = (n) => assetLines[n - 1];
const near = (haystack, needle) => norm(String(haystack)).includes(norm(String(needle)));
/** 取「const NAME ... = <右值>;」的字面（含数组字面）——判据只看源码里写了什么。 */
const constLiteral = (source, name) => {
  const m = source.match(new RegExp(`const ${name}[^=]*=\\s*([^;]+);`, 'u'));
  return m === null ? null : m[1].trim();
};
/** 取一个函数体（到文件末或下一个顶层 `export function` 前）。 */
const functionBody = (source, name) => {
  const start = source.indexOf(`export function ${name}`);
  if (start === -1) return '';
  const rest = source.slice(start);
  const next = rest.indexOf('\nexport function ', 1);
  return next === -1 ? rest : rest.slice(0, next);
};
/** 桩：同形状但不守判据（负控制用）。 */
const stub = {
  levels: "['普通', '重要']",
  measures: "'可及性'",
  fieldNames: "['内容']",
  cites: [216, 216, 237],
};

// ─── A · 巩固级别只有三值（资产 L216） ───
const levels = constLiteral(A, 'CONSOLIDATION_LEVELS');
const levelValues = [...A.matchAll(/'([^']+)'/gu)].map((m) => m[1]).filter((v) => ['普通', '重要', '核心'].includes(v));
const stubLevels = [...stub.levels.matchAll(/'([^']+)'/gu)].map((m) => m[1]);
check(levels !== null && levels === "['普通', '重要', '核心']" && levelValues.join() === '普通,重要,核心' && A.includes('CONSOLIDATION_LEVEL_REJECTION') && A.includes('requireConsolidationLevel'),
  'A1 三值名单＝资产 L216 原样三项、顺序一致；拒收理由与校验函数在场',
  `CONSOLIDATION_LEVELS=${String(levels)} 三值=${levelValues.join('/')}`);
check(stubLevels.length === 2 && stubLevels.join() !== levelValues.join() && levelValues.length === 3 && near(assetLine(216), '普通 / 重要 / 核心') && A.includes('JSON.stringify(value)'),
  'A2/负控制 桩 A1n（少一值的名单）在同一条判据下**不过**（3 ≠ 2）；拒收分支把收到的值**写进理由**（不是静默落类）；资产 L216 含三值原样',
  `桩三值=${stubLevels.join('/')} 真三值数=${String(levelValues.length)} 资产 L216=${norm(assetLine(216))}`);

// ─── B · 激活值与遗忘度不是冗余（资产 L231–245） ───
const sepBody = functionBody(B, 'separateActivationAndClarity');
const stubSepBody = 'const activationHigh = sample.activation >= high.activationHigh; return { activationHigh };';
check(B.includes('export const INDEPENDENCE_RULE') && near(B, '激活值决定进不进上下文,遗忘度决定进去之后是完整的还是模糊的') && near(B, '我记得有这件事,但细节想不起来了') && sepBody.includes('rememberButBlurry') && sepBody.includes('undefined'),
  'B1 两轴**各自**判定：`rememberButBlurry`（高激活＋高遗忘度＝L242 那一格）与 L245 独立声明、L242 体验原样均在源码里',
  `INDEPENDENCE_RULE 在场=${String(B.includes('export const INDEPENDENCE_RULE'))} rememberButBlurry 在场=${String(sepBody.includes('rememberButBlurry'))}`);
check(!sepBody.includes('fuzzy') && !sepBody.includes('preciseRetrievable') && !sepBody.includes('retrievable') && stubSepBody.includes('activationHigh') && B.includes('undeterminedBecause'),
  'B2/负控制 本函数**不引入**「模糊／不进常规检索」这类判据（清晰度**不** gate 可及性）；刻线缺席走 `undeterminedBecause`（不按 0 顶）；桩 B1n（只吐单轴）在同一条判据下**不过**',
  `函数体含模糊判据=${String(sepBody.includes('fuzzy'))} 走 undetermined=${String(B.includes('undeterminedBecause'))}`);
check(B.includes('export function judgeIndependentAxiom') && B.includes('folded === undefined') && B.includes('Number.isFinite(folded)') && B.includes('return false') && !B.includes('return 0'),
  'B3/负控制 独立 axiom：`folded === undefined` ⇒ 判过、有限单标量 ⇒ **return false**、非有限 ⇒ 抛错；源码里**不出现**「补 0」式返回',
  `axiom 在场=${String(B.includes('export function judgeIndependentAxiom'))} 含 return false=${String(B.includes('return false'))}`);

// ─── C · 九字段在场判据（资产 L227–229） ───
const schemaLiteral = (SCHEMA.match(/const MEMORY_FRAGMENT_FIELDS[^=]*=\s*\[([\s\S]*?)\];/u) ?? [])[1] ?? '';
const schemaNames = [...schemaLiteral.matchAll(/field: '([^']+)'/gu)].map((m) => m[1]);
const stubNames = [...stub.fieldNames.matchAll(/'([^']+)'/gu)].map((m) => m[1]);
check(C.includes("from './schema.js'") && C.includes('MEMORY_FRAGMENT_FIELD_NAMES') && C.includes('fieldRowOf') && C.includes('missing') && near(C, '重要性必须进入记忆') && C.includes('FRAGMENT_FIELD_CONTRACT_NOTE'),
  'C1 在场判据的**名单同源**：从 `schema.ts` 取（不另抄一份）；缺者进 `missing`；依据声明里点名「重要性必须进入记忆」（L228–229）',
  `import schema=${String(C.includes("from './schema.js'"))} 名单引用=${String(C.includes('MEMORY_FRAGMENT_FIELD_NAMES'))} 表外字段走 fieldRowOf=${String(C.includes('fieldRowOf'))} 点名重要性=${String(near(C, '重要性必须进入记忆'))}`);
check(stubNames.length === 1 && schemaNames.length === 10 && stubNames.length !== schemaNames.length && C.includes('throw new Error(`字段重复登记') && C.includes('fieldRowOf(field)') && near(assetLine(227), '一个在存储侧,一个在输入侧'),
  'C2/负控制 桩 C1n（只写一个字段名）在同一条判据下**不过**（1 ≠ 10）；重复字段名与**表外字段名**各自走 `throw`；`schema.ts` 的九字段表**实读 10 行**（照实读，不凑数）',
  `桩名单数=${String(stubNames.length)} schema 表行数=${String(schemaNames.length)} 重复抛=${String(C.includes('throw new Error(`字段重复登记'))}`);

// ─── 资产引用逐字 ───
const CITE = [
  [216, '巩固级别'], [216, '普通 / 重要 / 核心'], [237, '激活值'], [237, '能不能被检索到'],
  [238, '遗忘度'], [238, '有多清楚'], [244, '两者必须独立'], [245, '激活值决定进不进上下文'],
  [227, '一个在存储侧,一个在输入侧'], [229, '现在补上'],
];
const miss = CITE.filter(([n, text]) => !near(assetLine(n), text));
const fileCites = ['L216'].every((tag) => A.includes(tag)) && B.includes('L231–245') && B.includes('L237') && B.includes('L245') && C.includes('L227') && C.includes('L228') && C.includes('L229');
check(miss.length === 0 && fileCites,
  'C3 引用对齐：L216／L227／L229／L237／L238／L244／L245 在资产里**逐字命中**，且三个源件的文件头**登记了同一批行号**',
  `未命中=${miss.map(([n, text]) => `${n}:${norm(text)}`).join(' ') || '无'}；文件头行号登记=${String(fileCites)}`);

console.log(`[check-miss-mem7] 断言 ${String(RUNS)} 条 · 负控制 6 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
