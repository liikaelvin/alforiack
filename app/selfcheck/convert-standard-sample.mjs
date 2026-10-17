#!/usr/bin/env node
/**
 * app/selfcheck/convert-standard-sample.mjs —— 把**标准样本**转成编译输入格式(task-46 第三件)
 *
 * 输入:`team/samples/archive-d1-standardized.md`(**团队构造物**,不是既有档案/资产);
 * 输出:`app/data/archive-d1-standardized.converted.json`(编译输入格式 ＋ provenance)。
 *
 * ## 纪律
 * - 样本里的 `""` 与 `<…>` 占位**一律视为"空"**：**不填任何默认值、不发明内容**;
 * - provenance 明确写「**团队构造物**」与「**取值不是既有档案的取值**」;
 * - **R9**:先断言**解析出的字段条数 > 0 且等于预期**(12),否则直接失败 ——
 *   防「解析出 0 条、后续检查真空通过」(L-57)。
 *
 * 运行:`<node> app/selfcheck/convert-standard-sample.mjs`
 * 退出码:0 成功 · 1 断言失败 · 2 读文件失败。
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SAMPLE = fileURLToPath(new URL('../../team/samples/archive-d1-standardized.md', import.meta.url));
const OUT = fileURLToPath(new URL('../data/archive-d1-standardized.converted.json', import.meta.url));

/** 预期解析出的**键**条数(样本 §三 的 yaml 块;R9 的"等于预期"口径)。 */
const EXPECTED_KEYS = 12;

let text;
try {
  text = readFileSync(SAMPLE, 'utf8');
} catch (error) {
  console.error(`[convert] 读不到样本:${SAMPLE}(${error.message})`);
  process.exit(2);
}
const sourceSha256 = createHash('sha256').update(text, 'utf8').digest('hex');

// ---- 取 §三 的 yaml 块 -------------------------------------------------------------
const yamlMatch = /```yaml\r?\n([\s\S]*?)```/.exec(text);
if (yamlMatch === null) {
  console.error('[convert] 样本里找不到 ```yaml 块');
  process.exit(1);
}
const yamlLines = yamlMatch[1]
  .split(/\r?\n/)
  .map((line) => line.replace(/#.*$/, '').trim())
  .filter((line) => line !== '');

const fields = new Map();
for (const line of yamlLines) {
  const match = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(line);
  if (match !== null) {
    fields.set(match[1], match[2].trim());
  }
}

// ---- R9:先断言条数 ----------------------------------------------------------------
console.log(`[convert] 解析出字段 ${fields.size} 条(预期 ${EXPECTED_KEYS})`);
if (fields.size === 0) {
  console.error('[convert] 解析出 0 条 —— 拒绝继续(R9)');
  process.exit(1);
}
if (fields.size !== EXPECTED_KEYS) {
  console.error(`[convert] 条数 ${fields.size} ≠ 预期 ${EXPECTED_KEYS} —— 停止(R9)`);
  process.exit(1);
}

/** 空 / 占位(`""`、`<…>`)都当**空**,不发明内容。 */
function substance(raw) {
  if (raw === undefined) return { value: '', kind: 'missing' };
  const trimmed = raw.replace(/^["']|["']$/g, '').trim();
  if (trimmed === '') return { value: '', kind: 'empty' };
  if (trimmed.startsWith('<')) return { value: '', kind: 'placeholder' };
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return { value: trimmed, kind: 'structured' };
  return { value: trimmed, kind: 'text' };
}

const provenanceFields = {};
const blocks = {};
for (const key of ['identity', 'user', 'trait', 'drive', 'safe_rules', 'self_concept_seed', 'notice_whitelist', 'address_terms', 'baseline_seed']) {
  const raw = fields.get(key);
  const { value, kind } = substance(raw);
  provenanceFields[key] = { raw: raw ?? '(缺)', kind };
  if (value === '') {
    continue;
  }
  if (value.startsWith('{')) {
    // 半结构化:形如 {default: "", direct: "", defensive: ""} —— 逐槽取值,**空槽不填**。
    const slots = [...value.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(?:"([^"]*)"|'([^']*)'|([^,}]+))/g)].map((match) => ({
      name: match[1],
      value: (match[2] ?? match[3] ?? match[4] ?? '').trim(),
    }));
    provenanceFields[key] = { raw, kind: 'structured', slots };
    const filled = slots.map((slot) => slot.value).filter((entry) => entry !== '' && !entry.startsWith('<'));
    if (filled.length > 0) {
      blocks[key] = slots.map((slot) => slot.value);
    }
    continue;
  }
  blocks[key] = value;
}

// ---- 团队填充的块:把「[团队构造物 · 测试输入]」标记**抽进 provenance 并去掉** ----------
// 来源:所有者澄清 + Lead 裁定(档案是数据、不进软件;测试样本这两块由团队填充)。
// 源样本里已带该标记(本次由团队写入源文件),转换器只负责**分离标记与取值**并留痕。
const TEST_INPUT_MARKER = '[团队构造物 · 测试输入]';
const testInput = { kind: '团队构造物 · 测试输入', blocks: [], marker: TEST_INPUT_MARKER, note: '**不是产品初始值**;仅供编译链端到端跑通' };
for (const key of ['trait', 'notice_whitelist']) {
  const value = blocks[key];
  if (typeof value !== 'string' || !value.startsWith(TEST_INPUT_MARKER)) {
    continue;
  }
  const stripped = value.slice(TEST_INPUT_MARKER.length).trim();
  // 半结构化的白名单:按逗号拆成词表(源样本里是一行逗号列表)。
  blocks[key] = key === 'notice_whitelist' ? stripped.split(/[,，]/).map((entry) => entry.trim()).filter((entry) => entry !== '') : stripped;
  provenanceFields[key] = { ...(provenanceFields[key] ?? {}), kind: '团队构造物 · 测试输入', markerStripped: true };
  testInput.blocks.push(key);
}
console.log(`[convert] 团队测试输入块 ${testInput.blocks.length} 个 —— ${testInput.blocks.join(', ') || '(无)'}`);

const output = {
  _note: '本文件由 app/selfcheck/convert-standard-sample.mjs 从 team/samples/archive-d1-standardized.md 转换而来;无来源的空壳保持为空。',
  provenance: {
    kind: '团队构造物(不是既有档案、不是资产)',
    source: 'team/samples/archive-d1-standardized.md',
    sourceSha256,
    converter: 'app/selfcheck/convert-standard-sample.mjs (task-46)',
    notFromAsset: '本文件的取值**不是**既有档案的取值;空壳与占位一律未填任何默认值',
    testInput,
    parsedFieldCount: fields.size,
    expectedFieldCount: EXPECTED_KEYS,
    fieldKinds: provenanceFields,
  },
  blocks,
};

writeFileSync(OUT, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log(`[convert] 已写出 ${OUT}`);
console.log(`[convert] 源 SHA-256 = ${sourceSha256}`);
console.log(`[convert] 非空区块 ${Object.keys(blocks).length} 个 —— ${Object.keys(blocks).join(', ') || '(无)'}`);

// ---- 顺带生成**与 trait 逐字一致**的抽取留档(A 类 quote 从 trait 切片,保证逐字) -------
const traitText = typeof blocks['trait'] === 'string' ? blocks['trait'] : '';
const sentences = traitText
  .split(/[；;]/)
  .map((sentence) => sentence.trim())
  .map((sentence) => (sentence.endsWith('。') ? sentence.slice(0, -1) : sentence))
  .filter((sentence) => sentence !== '');
console.log(`[convert] trait 切成 ${sentences.length} 句(预期 ≥ 4)`);
if (sentences.length < 4) {
  console.error('[convert] trait 句数不足 4 —— 无法生成抽取留档(R9:条数断言失败)');
  process.exit(1);
}
const A_PLAN = [
  { parameter: 'aff_intimacy', direction: 'low', strength: '中', confidence: '中' },
  { parameter: 'aff_commitment', direction: 'high', strength: '中', confidence: '中' },
  { parameter: 'aff_attach_avo', direction: 'high', strength: '高', confidence: '中' },
  { parameter: 'aff_attach_anx', direction: 'high', strength: '低', confidence: '中' },
];
const registryPath = fileURLToPath(new URL('../data/parameters.json', import.meta.url));
const allParameters = JSON.parse(readFileSync(registryPath, 'utf8')).parameters.map((spec) => spec.id);
const covered = new Set(A_PLAN.map((plan) => plan.parameter));
const entries = [
  ...A_PLAN.map((plan, index) => ({
    evidence_id: `std-${String(index + 1).padStart(3, '0')}`,
    kind: 'support',
    parameter: plan.parameter,
    source: { block: 'trait', paragraph: 1 },
    quote: sentences[index],
    direction: plan.direction,
    strength: plan.strength,
    confidence: plan.confidence,
    rationale: '由 app/selfcheck/convert-standard-sample.mjs 从 trait 逐字切片生成(团队测试输入)。',
    dual_use: false,
  })),
  ...allParameters
    .filter((parameter) => !covered.has(parameter))
    .map((parameter, index) => ({
      evidence_id: `std-b-${String(index + 1).padStart(2, '0')}`,
      kind: 'no_evidence',
      parameter,
      abstain_reason: 'unsupported',
    })),
];
const EXTRACTION_OUT = fileURLToPath(new URL('../data/extraction.standard-sample.json', import.meta.url));
writeFileSync(
  EXTRACTION_OUT,
  `${JSON.stringify(
    {
      _note: '**团队构造物 · 测试输入**(不是模型产出,也不是资产取值)。A 类 quote 由转换器从 `archive-d1-standardized.converted.json` 的 trait **逐字切片**得到(保证 T3 的逐字命中);其余项走 B 类。',
      extractor: { model: null, revision: null, temperature: null, note: '样例记录:人工/脚本构造,非模型产出 ⇒ S-1/S-3 未定(不伪造)。' },
      entries,
    },
    null,
    2,
  )}\n`,
  'utf8',
);
console.log(`[convert] 已写出 ${EXTRACTION_OUT}(A 类 ${A_PLAN.length} 条 ＋ B 类 ${entries.length - A_PLAN.length} 条)`);
process.exitCode = 0;
