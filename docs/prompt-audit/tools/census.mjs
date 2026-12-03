#!/usr/bin/env node
/**
 * census.mjs —— 只读盘点一个运行目录里的提示词数据源。
 *
 * 用法：./product/desktop/runtime/node.exe docs/prompt-audit/tools/census.mjs <runtimeDir>
 *
 * 输出：每个文件的存在/大小/JSON 可解析性；各数据源的关键形状（不做改写、不写盘）。
 * 目的：给 REPORT/CHECK 提供可复现读数，而不是“看着像”。
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: census.mjs <runtimeDir>');
  process.exit(2);
}

const FILES = [
  'snapshot.json',
  'topic-store.json',
  'beliefs.json',
  'cognition.json',
  'cognition-lexicon.json',
  'expectation-chains.json',
  'chat-log.json',
  'memory.json',
  'memory-index.json',
  'memory-library.json',
];

function load(name) {
  const p = join(dir, name);
  if (!existsSync(p)) return { name, state: 'missing' };
  const size = statSync(p).size;
  const raw = readFileSync(p, 'utf8');
  try {
    return { name, state: 'ok', size, bytes: raw.length, json: JSON.parse(raw) };
  } catch (e) {
    return { name, state: 'bad-json', size, error: String(e && e.message) };
  }
}

const out = {};
for (const f of FILES) out[f] = load(f);

const J = (f) => (out[f].state === 'ok' ? out[f].json : null);

function section(title) {
  console.log(`\n## ${title}`);
}

section('files');
for (const f of FILES) {
  const r = out[f];
  console.log(`${f}\t${r.state}\t${r.size ?? '-'}`);
}

const snap = J('snapshot.json');
if (snap) {
  section('snapshot.character keys');
  const ch = snap.character ?? {};
  console.log('character keys:', Object.keys(ch).sort().join(','));
  console.log('archive keys:', Object.keys(ch.archive ?? {}).sort().join(','));
  console.log('emotion:', JSON.stringify(ch.emotion ?? null));
  console.log('affection:', JSON.stringify(ch.affection ?? null));
  console.log('derived:', JSON.stringify(ch.derived ?? null));
  console.log('expression:', JSON.stringify(ch.expression ?? null));
  console.log('world keys:', Object.keys(snap.world ?? {}).sort().join(','));
  console.log('world:', JSON.stringify(snap.world ?? null));
  console.log('top-level keys:', Object.keys(snap).sort().join(','));
}

const ts = J('topic-store.json');
if (ts) {
  section('topic-store');
  console.log('version:', ts.version);
  console.log('top keys:', Object.keys(ts).sort().join(','));
  const blocks = Array.isArray(ts.blocks) ? ts.blocks : [];
  console.log('blocks:', blocks.length);
  for (const b of blocks) {
    const entries = Array.isArray(b.entries) ? b.entries : [];
    const first = entries[0]?.text ?? '';
    console.log(
      JSON.stringify({
        id: b.id,
        level: b.level,
        seg: b.seg,
        entries: entries.length,
        mergedFrom: b.mergedFrom ?? null,
        first: first.length > 60 ? `${first.slice(0, 60)}…` : first,
      }),
    );
  }
}

const bel = J('beliefs.json');
if (bel) {
  section('beliefs');
  const arr = Array.isArray(bel.beliefs) ? bel.beliefs : [];
  console.log('total:', arr.length, 'current:', arr.filter((b) => b.replacedBy === null).length);
  for (const b of arr) console.log(JSON.stringify(b));
}

const cog = J('cognition.json');
if (cog) {
  section('cognition');
  const slots = cog.slots ?? {};
  for (const k of Object.keys(slots)) {
    const arr = Array.isArray(slots[k]) ? slots[k] : [];
    console.log(`slots.${k}: ${arr.length}`);
    for (const it of arr) console.log('  ', JSON.stringify(it));
  }
  console.log('top keys:', Object.keys(cog).sort().join(','));
}

const lex = J('cognition-lexicon.json');
if (lex) {
  section('cognition-lexicon');
  console.log('top keys:', Object.keys(lex).sort().join(','));
  for (const k of Object.keys(lex)) {
    const v = lex[k];
    console.log(`${k}: ${Array.isArray(v) ? `array(${v.length})` : typeof v}`);
  }
}

const ech = J('expectation-chains.json');
if (ech) {
  section('expectation-chains');
  const chains = Array.isArray(ech.chains) ? ech.chains : [];
  console.log('chains:', chains.length);
  for (const c of chains) {
    console.log(JSON.stringify({ topic: c.topic, status: c.status, points: (c.points ?? []).length }));
    for (const p of c.points ?? []) console.log('   point:', JSON.stringify(p));
  }
}

const chat = J('chat-log.json');
if (chat) {
  section('chat-log');
  const lines = Array.isArray(chat.lines) ? chat.lines : [];
  console.log('lines:', lines.length);
  if (lines.length) {
    console.log('first:', JSON.stringify(lines[0]));
    console.log('last:', JSON.stringify(lines[lines.length - 1]));
  }
  console.log('top keys:', Object.keys(chat).sort().join(','));
}

for (const f of ['memory.json', 'memory-index.json', 'memory-library.json']) {
  const m = J(f);
  if (!m) continue;
  section(f);
  const keys = Object.keys(m).sort();
  console.log('keys:', keys.join(','));
  for (const k of keys) {
    const v = m[k];
    console.log(`${k}: ${Array.isArray(v) ? `array(${v.length})` : typeof v}`);
  }
}

console.log('\n## done');
