#!/usr/bin/env node
/**
 * app/scripts/gen-param-table.mjs —— 由参数登记表**生成**《参数总表》（A1；不手维护第二份）
 *
 * 输入：`app/data/param-registry.json`（单一事实源）
 * 输出：`team/param-table.md`（**自动生成**，禁止手改；要改先改数据件/生成器）
 *
 * 纪律（RULES §0.1）：视图不得手写数字 —— 本文件里每个条数、区间、出处都从登记表读；
 * 本脚本不含任何数值常量（除 Markdown 排版的宽度/条数上限）。
 *
 * 用法（cwd 任意）：
 *   $n app/scripts/gen-param-table.mjs
 *   $n app/scripts/gen-param-table.mjs --out=team/param-table.md
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const REGISTRY = path.join(ROOT, 'app/data/param-registry.json');
const outArg = process.argv.find((a) => a.startsWith('--out='));
const OUT = outArg === undefined ? path.join(ROOT, 'team/param-table.md') : path.resolve(ROOT, outArg.slice('--out='.length));

const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
const sha16 = (file) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 16);
const sha16of = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);

const esc = (v) => String(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const cell = (v) => (v === null || v === undefined || v === '' ? '—' : esc(v));
const rangeOf = (r) => (r === null ? 'null（见未载区间）' : `[${r[0]}, ${r[1]}]`);
const atOf = (at) => {
  if (at === undefined || at === null) return '—';
  if (at.jsonPath !== undefined) return `${at.file}#${at.jsonPath}`;
  return `${at.file}:${at.line}（锚：\`${at.anchor}\`）`;
};
const producerOf = (pr) => {
  if (pr === undefined || pr === null) return '—';
  if (typeof pr.fn === 'string') return `\`${pr.fn}\` @ ${atOf(pr.at)}`;
  const ref = typeof pr.ref === 'object' && pr.ref !== null ? atOf(pr.ref) : pr.ref;
  return `外部输入（${pr.external}）：${ref}`;
};
const sourceOf = (s) => (s === undefined ? '—' : `${s.kind}：${s.ref}${s.quote === undefined ? '' : `｜原句「${s.quote}」`}`);
const consumersOf = (list) => (Array.isArray(list) ? list.map((c) => `\`${c}\``).join('、') : '—');

const entries = registry.entries;
const byClass = (cls) => entries.filter((e) => e.class === cls);
const SNAPSHOT = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/runtime/snapshot.json'), 'utf8'));
const snapshotPaths = (value, prefix = '', out = []) => {
  if (Array.isArray(value)) { out.push(prefix); return out; }
  if (value !== null && typeof value === 'object') { for (const [k, v] of Object.entries(value)) snapshotPaths(v, prefix === '' ? k : `${prefix}.${k}`, out); return out; }
  out.push(prefix);
  return out;
};
const SNAPSHOT_FIELDS = snapshotPaths(SNAPSHOT);
const byId = new Map(entries.map((e) => [e.id, e]));
const missing = SNAPSHOT_FIELDS.filter((p) => !byId.has(p));
const L = [];
const counts = registry.counts ?? {};
L.push('# 参数总表（自动生成）');
L.push('');
L.push(`> **本文件由 \`app/scripts/gen-param-table.mjs\` 从 \`app/data/param-registry.json\` 生成，禁止手改。**`);
L.push(`> 要改内容：改数据件/代码常量 → 重跑 \`_tmp/a1/gen-registry.mjs\`（首版生成器）→ 重跑本脚本。`);
L.push(`> 判据：\`app/scripts/check-registry.mjs\`（四条＋结构＋54 条派生对账；负控制 \`--neg-control\`）。`);
L.push('');
L.push(`| 项 | 值 |`);
L.push(`|---|---|`);
L.push(`| 登记表版本 | \`${registry.schema}\` / \`${registry.version}\` |`);
L.push(`| 登记表指纹 sha256[0:16] | \`${sha16of(fs.readFileSync(REGISTRY))}\` |`);
L.push(`| 生成器 | \`${registry.generatedBy}\` |`);
L.push(`| 总条数 | ${counts.total} |`);
for (const cls of ['framework', 'persona', 'derived', 'state', 'learned']) L.push(`| class=\`${cls}\` | ${counts[cls] ?? 0} |`);
L.push(`| 断面字段（断面文件里的叶子路径） | ${SNAPSHOT_FIELDS.length}（未登记 ${missing.length}） |`);
L.push(`| 每条字段（顺序） | ${registry.fieldOrder.map((f) => `\`${f}\``).join(' / ')} |`);
L.push('');
L.push(`口径：\`id\` 与断面路径一致（块级前缀防重名）；\`range\` 是**该量自身的取值范围**，\`null\` 表示文档/数据件未载（逐条见 §6）；`);
L.push(`\`producer\` 给「函数名 @ 文件:行（内容锚）」——**内容锚为准**，行号由生成器按锚实时算出（RULES §2）。`);
L.push('');
L.push('## 1 · 断面字段一览（输入／状态／派生混排，按断面顺序）');
L.push('');
L.push('| 字段 | class | range | producer | droppable |');
L.push('|---|---|---|---|---|');
for (const p of SNAPSHOT_FIELDS) {
  const e = byId.get(p);
  L.push(e === undefined
    ? `| \`${p}\` | **未登记** | — | — | — |`
    : `| \`${e.id}\` | ${e.class} | ${rangeOf(e.range)} | ${producerOf(e.producer)} | ${e.droppable ? '是' : '否'} |`);
}
L.push('');
L.push('## 2 · 派生（`class=derived`）逐条');
L.push('');
L.push('「可丢后重算」＝删掉该键后能用输入＋数据件逐字复算（d6 §8 口径）。');
L.push('');
L.push('| 派生 | range | 谁算（文件:行） | 输入 | 消费者 | 可丢后重算 |');
L.push('|---|---|---|---|---|---|');
for (const e of byClass('derived')) L.push(`| \`${e.id}\` | ${rangeOf(e.range)} | ${producerOf(e.producer)} | ${(e.producer.inputs ?? []).map((i) => `\`${i}\``).join('＋')} | ${consumersOf(e.consumers)} | ${e.droppable ? '是' : '**否**（见 §8）'} |`);
L.push('');
L.push('## 3 · 框架常数与数据件参数（`class=framework`）');
L.push('');
L.push('| 参数 | range | 出处 | producer（外部输入/常量） | 消费者 |');
L.push('|---|---|---|---|---|');
for (const e of byClass('framework')) L.push(`| \`${e.id}\` | ${rangeOf(e.range)} | ${sourceOf(e.source)} | ${producerOf(e.producer)} | ${consumersOf(e.consumers)} |`);
L.push('');
L.push('## 4 · 人格输入（`class=persona`）');
L.push('');
L.push('| 参数 | range | 出处 | 谁给（外部输入） | 消费者 |');
L.push('|---|---|---|---|---|');
for (const e of byClass('persona')) L.push(`| \`${e.id}\` | ${rangeOf(e.range)} | ${sourceOf(e.source)} | ${producerOf(e.producer)} | ${consumersOf(e.consumers)} |`);
L.push('');
L.push('## 5 · 运行时状态与成长学到（`class=state` / `class=learned`）');
L.push('');
L.push('| 参数 | class | range | 出处 | producer | 消费者 |');
L.push('|---|---|---|---|---|---|');
for (const e of [...byClass('state'), ...byClass('learned')]) L.push(`| \`${e.id}\` | ${e.class} | ${rangeOf(e.range)} | ${sourceOf(e.source)} | ${producerOf(e.producer)} | ${consumersOf(e.consumers)} |`);
L.push('');
L.push('## 6 · 未载区间（`range=null`）逐条——这些**不许**被当阈值/门槛');
L.push('');
L.push('| 参数 | 为什么没有区间 |');
L.push('|---|---|');
for (const [id, why] of Object.entries(registry.rangeGaps ?? {})) L.push(`| \`${id}\` | ${cell(why)} |`);
L.push('');
L.push('## 7 · 阈值位点（rule 3 的判据面）');
L.push('');
L.push('登记在案的「拿某参数当分界」的位置；表里点名的参数必须有已载 `range`（否则判据红）。');
L.push('');
L.push('| 参数 | 位点（内容锚） | 用途 |');
L.push('|---|---|---|');
for (const s of registry.thresholdSites ?? []) L.push(`| \`${s.param}\` | ${atOf(s.site)} | ${cell(s.role)} |`);
L.push('');
L.push('## 8 · `droppable=false` 的派生例外');
L.push('');
for (const [id, why] of Object.entries(registry.droppableExceptions ?? {})) L.push(`- \`${id}\`：${why}`);
L.push('');
L.push('## 9 · 未决（本表不自裁）');
L.push('');
for (const issue of registry.openIssues ?? []) L.push(`- ${issue}`);
L.push('');
L.push('## 10 · 生成时读到的源件指纹（sha256[0:16]）');
L.push('');
L.push('| 源件 | 指纹 |');
L.push('|---|---|');
for (const [file, fp] of Object.entries(registry.sourceFingerprints ?? {})) L.push(`| \`${file}\` | \`${fp}\` |`);
L.push('');

fs.writeFileSync(OUT, `${L.join('\n')}\n`, 'utf8');
console.log(`[gen-param-table] wrote ${path.relative(ROOT, OUT).replace(/\\/g, '/')}：${entries.length} 条（${Object.entries(counts).filter(([k]) => k !== 'total').map(([k, v]) => `${k}=${v}`).join('／')}）`);
