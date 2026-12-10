#!/usr/bin/env node
// ctx-probe.mjs · 只读上下文探针（上下文保护措施 ②）
// 用途：让成员在不把文件内容读进上下文的前提下，知道「这文件多大、多少行、指纹、章节在哪一行」。
// 纪律：本工具**只读**，永不打印文件正文；输出行数固定很少。
//
// 用法：
//   node ctx-probe.mjs <文件路径> [更多文件...]     # 清单一行的体积/行数/指纹
//   node ctx-probe.mjs --heads <文件路径>           # 章节标题 + 行号（不打印正文）
//   node ctx-probe.mjs --slice <文件路径> <起行> <止行>  # 只打印该行段的**行数**，不打印内容
//   node ctx-probe.mjs --last <文件路径> <N>        # 打印末 N 行的行号与行首 60 字（用于取"末号"）
//   node ctx-probe.mjs --big                        # 内建「不可整份读」清单体检（阈值 32768 token 粗估）
//
// 阈值口径：1 token ≈ 2.0 字节（保守高估）。整份读超阈值 ⇒ 标 OVER。
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

const TOK_PER_BYTE = 0.5; // 1 token ≈ 2 字节
const BUDGET = 32768;
// 单次 read 的体积档位（判读口径，团队构造 · 文档未载）：
//   OK      ≤ 8192 B ≈ 4k token   —— 可以整份读
//   WARN    8192–24576 B          —— 只读需要的行段
//   SEG     24576–65536 B         —— 必须先 heads/检索定位，再按段读
//   BAN     > 65536 B             —— 禁止整份读
function verdict(bytes) {
  if (bytes <= 8192) return 'OK（可整份读）';
  if (bytes <= 24576) return 'WARN（只读需要的行段）';
  if (bytes <= 65536) return 'SEG（先定位再按段读）';
  return 'BAN（禁止整份读）';
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('usage: node ctx-probe.mjs [--heads|--slice|--last|--big] <path> [...]');
  process.exit(2);
}

function info(p) {
  const st = statSync(p);
  const buf = readFileSync(p);
  const hash = createHash('sha256').update(buf).digest('hex').slice(0, 16);
  const text = buf.toString('utf8');
  const lines = text === '' ? 0 : text.split(/\r?\n/).length;
  const tok = Math.round(buf.length * TOK_PER_BYTE);
  return { p, bytes: st.size, lines, hash, tok, pct: Math.round((tok / BUDGET) * 100), verdict: verdict(st.size) };
}

const mode = args[0].startsWith('--') ? args[0] : 'list';

if (mode === '--slice') {
  const p = args[1];
  const from = Number(args[2]);
  const to = Number(args[3]);
  const lines = readFileSync(p, 'utf8').split(/\r?\n/);
  console.log(`${p} 总行=${lines.length}；请求行段=${from}..${to}；该段行数=${Math.max(0, Math.min(to, lines.length) - from + 1)}`);
  process.exit(0);
}

if (mode === '--last') {
  const p = args[1];
  const N = Number(args[2] ?? 5);
  const lines = readFileSync(p, 'utf8').split(/\r?\n/);
  const start = Math.max(0, lines.length - N);
  for (let i = start; i < lines.length; i++) console.log(`${i + 1}\t${lines[i].slice(0, 60)}`);
  process.exit(0);
}

const rest = mode === 'list' ? args : args.slice(1);

if (mode === '--big') {
  const list = [
    'team/theory-ledger.md', 'team/write-log.md', 'team/asset-index.md', 'team/INDEX.md',
    'team/asset-manifest.md', 'team/session-defects.md', 'team/tools/README.md',
    'team/HANDOVER.md', 'team/impl-readiness-init.md',
  ];
  console.log('文件 | 字节 | 行 | token粗估 | 占32K | 判读');
  for (const f of list) {
    try {
      const r = info(f);
      console.log(`${f} | ${r.bytes} | ${r.lines} | ${r.tok} | ${r.pct}% | ${r.verdict}`);
    } catch {
      console.log(`${f} | - | - | - | - | not found`);
    }
  }
  process.exit(0);
}

for (const p of rest) {
  if (mode === '--heads') {
    const text = readFileSync(p, 'utf8');
    let n = 0, hits = 0;
    for (const line of text.split(/\r?\n/)) {
      n++;
      if (/^#{1,6}\s/.test(line)) { hits++; if (hits <= 60) console.log(`${n}\t${line.slice(0, 90)}`); }
    }
    console.error(`[ctx-probe] ${p} 标题数=${hits}（最多打印 60 条）`);
  } else {
    const r = info(p);
    console.log(`${r.p} | 字节=${r.bytes} | 行=${r.lines} | sha256_16=${r.hash} | token粗估=${r.tok} | 占32K=${r.pct}%`);
  }
}
