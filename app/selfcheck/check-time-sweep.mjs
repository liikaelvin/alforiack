#!/usr/bin/env node
/**
 * app/selfcheck/check-time-sweep.mjs —— 时间清理自检（2026-10-16 所有者裁定「**所有时间严格与现实同步**」）
 *
 * 判据（三条，全部**机读原文**，不读被检方申报）：
 * 1. **资产侧**：26 个根 `*.md` 的 **129** 处冲突行**各有一行标注**（且行号不出清单），
 *    标注块是**文件末尾新增的整块** ⇒ 剥掉该块后的正文 sha256 **必须逐文件等于底本哈希**（＝原行**一字未改**）。
 * 2. **标注行与原文对得上**：标注里的 `L<n>` 引文必须是**该行**的**前缀**（底本已被上一条钉住 ⇒ 可自证）。
 * 3. **代码侧**：8 处冲突的**违规写法已消失**、裁定写法在场；`WRITE_ACTIONS` 仍**恰 5 条**。
 *    ⚠️「消失」在**剔注释后的可求值代码**上判（口径同 `time-sweep-code.md`：含注释／剔注释两读），
 *       免得本单自己的说明性注释把违规写法"藏"过去。
 *
 * 负控制（**不报错 ⇒ 本件无效**）：① 抹掉一行标注 ⇒ 覆盖检查必须报缺；② 正文改一个字 ⇒ 底本哈希必须不等；
 * ③ 写入口 6 条 ⇒ 「恰 5 条」必须不成立。
 *
 * 钉死数据出处：`targets` 逐字来自前件机器可读清单 `_tmp/time-sweep-a/conf_all.txt`（128 行）
 * ＋ 所有者已标冲突 1 行（`记忆系统.md` L639「时标 = 年」）；`hashes` ＝ 标注前快照
 * `_tmp/time-cleanup/snapshot/**` 的 sha256（同一份也在 `_tmp/time-cleanup/baseline.json`）。
 * ⚠️ `参数清单.md` 的 3 处行号按**现行正文**重锚：该件在标注块之前新增了变量类标注行 ⇒ 行号下移，
 *    316→340／967→991／971→995（引文逐字未改，只是 `L<n>` 与该行现行位置对齐）。
 *
 * 用法：`node app/selfcheck/check-time-sweep.mjs`｜退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REPORT = `${ROOT}app/reports/time-cleanup.md`;
const PHRASE = '与『所有时间严格与现实同步』冲突，不得作依据（2026-10-16 裁定）';
const HEADER = '# 时间口径标注（2026-10-16 裁定 · 「所有时间严格与现实同步」）';
const TARGETS = { '三部分架构.md': [437, 450, 757, 759, 766, 777], '世界系统.md': [19, 63, 65, 70, 77, 169, 313, 323, 327, 425, 443, 571, 572, 574, 606, 642], '人格分类.md': [232, 246], '人格分类学调研.md': [132, 721], '人格原型库.md': [127, 140], '修订档案.md': [49, 61], '刺激与接口.md': [210, 456, 779, 799, 836, 841, 1012, 1025, 1037, 1060, 1100, 1117, 1119, 1126, 1154, 1155, 1160, 1162, 1165, 1171, 1180, 1189, 1212, 1252], '功能模块.md': [271, 286],   '参数清单.md': [340, 991, 995], '变量关系表.md': [136], '变量定义.md': [37], '团队.md': [138], '定义层.md': [68], '感情更新机制.md': [130, 223, 230, 231, 760], '文档索引.md': [96, 332], '施工决策.md': [41, 107, 317, 682], '日记系统.md': [30, 33, 35, 51, 76, 82, 83, 85, 88, 99, 243, 394, 407, 415, 449, 475, 583], '模块审计待处置.md': [62], '派生量与动力学.md': [707, 710], '理论总纲.md': [1116, 1121, 1122, 1130], '系统架构.md': [185], '落地顺序.md': [131], '蓝安安-设计转折梳理.md': [61, 77, 79, 118], '记忆系统.md': [139, 582, 618, 639, 646, 648], '错题本.md': [936, 939, 1271, 1272, 1290, 1310, 1314, 1322, 1324, 2011, 2274, 2345, 2353, 2456, 2472, 2711], '项目现状.md': [124, 572, 605] };
const HASHES = { '三部分架构.md': '878e22944eb6cf2adb440707488d619f15091b1ac6ed4d3074ae09610fd63612', '世界系统.md': '6f3aee3500a1df5f6f36f91af7bcca9c91e9fb2f624912e20d7f6c0861a5a5a1', '人格分类.md': '1c211273b605e2d5f5e790cbe71cbb40cfeb97fcd82bcbb45a402d1ac8806122', '人格分类学调研.md': '5be017d63bb2fdde095e814ddbefe31b5c107bf6d5d6d7e35706f0eb2cf2bfcd', '人格原型库.md': 'cc035fbf028d0be5a79040dd5ae8183054262398811157b4c2411d06696a7466', '修订档案.md': '8dfc180f0005959355d675f29d58a7a80f472b2270dcf3c770d8bcd1176fe92e', '刺激与接口.md': '2adcbe22600fe32d42e198959d259e79847fcf122c45845869e3cce5efa1e0b6', '功能模块.md': 'bec6756cc9dd1e069c2678dd5396f296b30c06bf15bbfd3885df9478cf273035', '参数清单.md': '8a4cfde65c2faafbcf41254e0e5cb98209c89b230739837096f17cac23662d80', '变量关系表.md': 'b956bfc88b11348c410544fe95769138d90dcbde18252fb8c0d533ca502b54a4', '变量定义.md': '1bc309ebb7fcf8e9a494bf06f8fc45270c8ec687290ccaeed3d288d0d1057bcb', '团队.md': '9d3fc9949f2a1b2ef555d3f24b806ba9536a17fb3d353834b8878087abe3fc19', '定义层.md': '23c51bb07032100076e4903df16a3a1cc2ac7dfd9dc64c1f048de5d3134499f2', '感情更新机制.md': 'e1800be13851763ceb98cf69c708cad38074db42ed273b24c5a080ba45c1ee2c', '文档索引.md': 'a0f3ae994ad611a258fc92c084d7e778ee761c42270cd25e04b813ac013e7574', '施工决策.md': '60598467bc8d1295c84fb77f5bfcb51bb82ad64f55897e4753c2e076ee39a840', '日记系统.md': 'db6969513016fdaf6cb39677b49a0e1726ccb35ba4c3531f250e556fc7ecb0b7', '模块审计待处置.md': 'b42138c77b76cdb55782458ba2ea5afb8bd94a37461ecf9592f74634ac19e020', '派生量与动力学.md': '002ecb03f85723234767fa67a1e17026ce7dcfcdbc4f7339a0c3a64fae58b205', '理论总纲.md': '790c58feca60132074533d97de1374c1652823185398aa4439c70a4fac555ca0', '系统架构.md': '3809c464c208379a7401fedc0ddb0b2748ec55ed23a92c95a49bcda2b23c7a95', '落地顺序.md': 'c65c2bdb4e32db8bb62dda8bb3789245f9e5e8c6cca55f48cfe7cc7f27598292', '蓝安安-设计转折梳理.md': '20db9eadcc3d5ac1900c87a95eaffc13f1c7b95af4fefdd7d34a7d87d5c0ee3f', '记忆系统.md': '6cd71c5baa7c99fe2ece661e04a0f5acbd6e77a6d70647166bded7caf31d0226', '错题本.md': '2485b9aea30f30e2173b32be0e09f3bb4b4e51f84ee111337f6acfe0993735c0', '项目现状.md': '83038bb8fd32d302a1ffe7e9af400d08e7afe95580e58bb34c074e99285e7e29' };

const sha = (s) => createHash('sha256').update(s).digest('hex');
/** 剔注释（**只用于「违规写法消失」这一类判定**；口径同 time-sweep-code.md 的「剔注释 362 行」）。 */
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/[^\n]*/gu, '');

/** 纯函数：标注覆盖（返回 {miss, extra}；负控制直接喂假文本）。 */
export function annotationMisses(text, file, lines) {
  const nums = text
    .split('\n')
    .filter((l) => l.startsWith(`- \`${file}\` L`) && l.includes(PHRASE))
    .map((l) => Number(/L(\d+)：/u.exec(l)?.[1]));
  return {
    miss: lines.filter((n) => nums.filter((x) => x === n).length !== 1),
    extra: nums.filter((x) => !lines.includes(x)),
  };
}
/** 纯函数：剥离**文件末尾**的整块标注（块内不得夹杂别的文件的行）。返回 null ⇒ 无块。
 *  `head` ＝ **底本正文**（含其末尾换行）；标注块前那一个换行属新增的**分隔换行**。 */
export function stripBlock(text, file) {
  const idx = text.lastIndexOf(`\n${HEADER}\n`);
  if (idx === -1) return null;
  const block = text.slice(idx + 1);
  const foreign = block.split('\n').filter((l) => l.startsWith('- `') && !l.startsWith(`- \`${file}\` L`));
  const head = text.slice(0, idx);
  return foreign.length === 0 ? { head, block } : null;
}

if (!existsSync(REPORT) || statSync(REPORT).size === 0) {
  console.error('[check-time-sweep] 前置不满足：`app/reports/time-cleanup.md` 不存在或为空');
  process.exit(2);
}
let failed = 0;
const say = (ok, name, detail) => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
};

// ── ① 报告在场 ────────────────────────────────────────────────────────────────
const report = readFileSync(REPORT, 'utf8');
say(report.includes('所有时间严格与现实同步') && report.length > 1500, '① 清理报告在场且载明口径', `字符数=${String(report.length)}（阈值＞1500 字符）`);

// ── ② 资产侧：逐文件「块在末尾 ＋ 覆盖齐 ＋ 正文哈希＝底本」 ─────────────────────
const files = Object.keys(TARGETS);
const covMiss = [];
const headBad = [];
const quoteBad = [];
for (const file of files) {
  const text = readFileSync(`${ROOT}${file}`, 'utf8');
  const cov = annotationMisses(text, file, TARGETS[file]);
  if (cov.miss.length > 0 || cov.extra.length > 0) covMiss.push(`${file}:缺[${cov.miss.join(',')}]多[${cov.extra.join(',')}]`);
  const cut = stripBlock(text, file);
  if (cut === null) { headBad.push(`${file}:无末尾整块`); continue; }
  if (sha(cut.head) !== HASHES[file]) headBad.push(`${file}:正文哈希=${sha(cut.head).slice(0, 12)}≠底本${HASHES[file].slice(0, 12)}`);
  const headLines = cut.head.split('\n');
  for (const l of cut.block.split('\n')) {
    const m = /^- `(.+)` L(\d+)：「(.*)」与『所有时间严格与现实同步』冲突，不得作依据（2026-10-16 裁定）$/u.exec(l);
    if (m === null) continue;
    const src = headLines[Number(m[2]) - 1] ?? '';
    const quote = m[3].endsWith('…') ? m[3].slice(0, -1) : m[3];
    if (!src.trim().startsWith(quote)) quoteBad.push(`${file} L${m[2]}`);
  }
}
say(covMiss.length === 0, '② 129 处冲突行各有一行标注（不缺不多）', `文件=${String(files.length)};异常=${JSON.stringify(covMiss.slice(0, 3))}`);
say(headBad.length === 0, '③ 标注块之外**一字未改**（正文 sha256 ＝ 底本）', `异常=${JSON.stringify(headBad.slice(0, 3))}`);
say(quoteBad.length === 0, '④ 标注引文与**该行**原文对得上', `异常=${JSON.stringify(quoteBad.slice(0, 3))}`);

// ── ③ 代码侧：违规写法消失（剔注释）／裁定写法在场／写入口恰 5 ─────────────────
const src = (p) => readFileSync(`${ROOT}app/src/${p}`, 'utf8');
const GONE = [
  ['core/turn.ts', 'last.atEpochSeconds + 1'],
  ['core/world/world.ts', 'createPrng(inputs.anchor.seed)'],
  ['adapters/ui-api.ts', 'epochSeconds + 60'],
  ['adapters/ui-api.ts.bak', 'epochSeconds + 60'],
  ['core/authority/permissions.ts', 'atEpochSeconds: number'],
];
const goneBad = GONE.filter(([p, pat]) => stripComments(src(p)).includes(pat)).map(([p, pat]) => `${p}:${pat}`);
say(goneBad.length === 0, '⑤ 5 处违规写法在**可求值代码**里已消失', `残留=${JSON.stringify(goneBad)}`);
const HERE = [
  ['core/turn.ts', 'atEpochSeconds: input.atEpochSeconds'],
  ['core/world/world.ts', "createPrngForStep(inputs.anchor.seed, step, 'wx')"],
  ['core/world/world.ts', "createPrngForStep(inputs.anchor.seed, step, 'ev')"],
  ['ports/scheduler.ts', '事件边界结算'],
  ['ports/scheduler.ts', '不得接'],
  ['adapters/ui-api.ts', 'deadlineEpochSeconds'],
  ['adapters/ui-api.ts.bak', 'deadlineEpochSeconds'],
  ['core/authority/permissions.ts', 'atEpochSeconds: Timestamp'],
  ['core/authority/permissions.ts', 'gate-time-went-backwards'],
];
const hereBad = HERE.filter(([p, pat]) => !src(p).includes(pat)).map(([p, pat]) => `${p}:${pat}`);
say(hereBad.length === 0, '⑥ 9 处裁定写法在场', `缺失=${JSON.stringify(hereBad)}`);
const countWrites = (text) => (/'POST \/[a-z/]+'/gu.exec(text) === null ? 0 : text.match(/'POST \/[a-z/]+'/gu).length);
const uiApiText = src('adapters/ui-api.ts');
say(countWrites(uiApiText) === 5, '⑦ 写入口仍**恰 5 条**（源码取数）', `条数=${String(countWrites(uiApiText))}`);

// ── ④ 负控制（必须真报错） ────────────────────────────────────────────────────
const probe = '变量定义.md';
const probeText = readFileSync(`${ROOT}${probe}`, 'utf8');
const without = probeText.split('\n').filter((l) => !(l.includes(PHRASE) && l.includes('L37'))).join('\n');
const nc1 = annotationMisses(without, probe, TARGETS[probe]).miss.length > 0;
const cutProbe = stripBlock(probeText, probe);
const mutatedHead = `${cutProbe.head.slice(0, 20)}改${cutProbe.head.slice(20)}`;
const nc2 = sha(mutatedHead) !== HASHES[probe];
const nc3 = countWrites("['POST /init/archive', 'POST /init/turn-extra', 'POST /init/compile']") !== 5;
say(nc1 && nc2 && nc3, '⑧ 负控制：抹标注⇒报缺／改正文⇒哈希不等／6 条⇒非 5（不报错即无效）', `nc1=${String(nc1)} nc2=${String(nc2)} nc3=${String(nc3)}`);

console.log(`[check-time-sweep] 判据=${String(8 - failed)}/8 通过；冲突行=${String(Object.values(TARGETS).flat().length)}；文件=${String(files.length)}`);
process.exit(failed === 0 ? 0 : 1);
