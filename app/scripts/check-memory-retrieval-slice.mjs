#!/usr/bin/env node
/**
 * app/scripts/check-memory-retrieval-slice.mjs —— **检索切片兼容 `event` 形（memory-v2·R8）**
 *
 * 规格：`docs/memory-v2.md` §11.2「`adapters/memory-store.ts:readMemoryEntriesForRetrieval`（只认 text）
 * → 兼容 `event` 形，并按块开窗」。
 *
 * 为什么这条不是理论：2026-12-01 量真库 `product/app/runtime/memory.json` —— **128 条里 82 条没有 `text` 字段**，
 * 正文在 `event` 里（字符串，例：`傍晚他回到家，说今天有点累。`），还自带 `tokens`。
 * 改前这一支只认 `text` ⇒ 那 82 条全被丢掉（**64% 的记忆对检索不可见**）；改后进切片 **46 → 128 条**。
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 只有 `text` 的旧条目照旧进切片（行为不变）；
 * - T2 只有 `event` 的条目**现在进切片**：`text`＝`event` 原文（不拼 quote、不补句子），`tokens` 用库里的；
 * - T3 `text` 与 `event` 都没有 ⇒ 跳过并点名「text（也没有 event）」；
 * - T4 `event` 不是字符串（对象／数组／数字）⇒ 不认（不猜正文）；
 * - T5 `sourceNote` 写明「其中 N 条按 event 形读入」；
 * - T6 **真库读数**：`product/app/runtime/memory.json` 在 ⇒ 断言进切片条数＝库内条数、且 event 形 ≥ 1；
 *      不在 ⇒ 明示 SKIP（不把「没有真库」当通过，也不当红）；
 * - T7 负控制（证明本件能红）：只认 `text` 的旧实现，对同一份样例只得到 1 条 ⇒ 与真实现（2 条）相反。
 *
 * 用法：`node app/scripts/check-memory-retrieval-slice.mjs`（cwd 任意；证据落 `_tmp/memory-slice/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'memory-slice');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const store = await import(dist('adapters/memory-store.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};

const writeLib = (name, entries) => {
  const file = path.join(OUT, name);
  fs.writeFileSync(file, `${JSON.stringify({ schema: 'memory-library/v1', entries }, null, 2)}\n`, 'utf8');
  return file;
};

/* ── 夹具：四种形状各一条 ───────────────────────────────────────────────── */

const libFile = writeLib('memory.json', [
  // ① 旧形状：只有 text
  { id: 'mem-seed-1', text: '说话短，习惯先听', useCount: 0, mem_weight: 0.57 },
  // ② 真库的主形状：只有 event（还自带 tokens）
  {
    id: 'recall-1795604161-0',
    at: 1795604161,
    event: '傍晚他回到家，说今天有点累。',
    quote: '我回来了。今天有点累。',
    tokens: ['今天', '我', '回', '来', '累'],
    weight: 0.335,
    arousal: 0.07,
    activation: 1.83,
    recallCount: 1,
    firstAt: 1795604161,
    lastAt: 1795669398,
    tier: 'long',
  },
  // ③ 两样都没有
  { id: 'broken-1', at: 1795600000 },
  // ④ event 不是字符串
  { id: 'broken-2', event: { what: '对象形状' }, at: 1795600000 },
  // ⑤ tokens 是空数组（真库里有 8 条，改前＝哑巴记忆）
  { id: 'empty-tokens-1', at: 1795605000, event: '窗边她一直没说话。', tokens: [] },
]);

const reading = store.readMemoryEntriesForRetrieval(libFile);

// ── T1 旧形状不变 ─────────────────────────────────────────────────────────
{
  const seed = reading.entries.find((entry) => entry.id === 'mem-seed-1');
  check('T1 只有 text 的旧条目照旧进切片', seed !== undefined && seed.text === '说话短，习惯先听', seed);
}

// ── T2 event 形进切片 ────────────────────────────────────────────────────
{
  const event = reading.entries.find((entry) => entry.id === 'recall-1795604161-0');
  check('T2 只有 event 的条目现在进切片', event !== undefined, reading.entries.map((entry) => entry.id));
  check('T2 text＝event 原文（不拼 quote、不补句子）', event?.text === '傍晚他回到家，说今天有点累。', event?.text);
  check('T2 tokens 用库里的那一份', Array.isArray(event?.tokens) && event.tokens.join(',') === '今天,我,回,来,累', event?.tokens);
  check('T2 其余读数照搬（at／lastAt／activation／arousal／weight／recallCount／tier）',
    event?.at === 1795604161 && event?.lastAt === 1795669398 && event?.activation === 1.83
      && event?.arousal === 0.07 && event?.weight === 0.335 && event?.recallCount === 1 && event?.tier === 'long',
    event);
}

// ── T3 两样都没有 ⇒ 跳过并点名 ───────────────────────────────────────────
{
  check('T3 两样都没有 ⇒ 不进切片', !reading.entries.some((entry) => entry.id === 'broken-1'), reading.entries.map((entry) => entry.id));
  check('T3 缺口点名「text（也没有 event）」', reading.gaps.some((gap) => gap.includes('broken-1') || gap.includes('text（也没有 event）')), reading.gaps);
}

// ── T4 event 不是字符串 ⇒ 不认 ───────────────────────────────────────────
{
  check('T4 event 是对象 ⇒ 不认（不猜正文）', !reading.entries.some((entry) => entry.id === 'broken-2'), reading.entries.map((entry) => entry.id));
}

// ── T5 sourceNote 写明 event 形条数 ──────────────────────────────────────
{
  check('T5 sourceNote 里写明「2 条按 event 形读入」', reading.sourceNote.includes('2 条按 event 形读入'), reading.sourceNote);
}

// ── T8 空 tokens 数组 ⇒ 现抽（真库 8 条的哑巴记忆）─────────────────────────
{
  const entry = reading.entries.find((row) => row.id === 'empty-tokens-1');
  check('T8 空 tokens 数组的条目仍进切片', entry !== undefined, reading.entries.map((row) => row.id));
  check('T8 空 tokens ⇒ 现抽（不是空数组 ⇒ 关键词能打中）',
    Array.isArray(entry?.tokens) && entry.tokens.length > 0, entry?.tokens);
  check('T8 sourceNote 写明「tokens 缺或为空 ⇒ 现抽」', reading.sourceNote.includes('tokens 缺或为空'), reading.sourceNote);
}

// ── T6 真库读数 ──────────────────────────────────────────────────────────
{
  const real = 'product/app/runtime/memory.json';
  if (!fs.existsSync(real)) {
    console.log(`SKIP T6 没有真库 ${real}（不把「没有真库」当通过，也不当红）`);
  } else {
    const raw = JSON.parse(fs.readFileSync(real, 'utf8'));
    const total = Array.isArray(raw.entries) ? raw.entries.length : 0;
    const realReading = store.readMemoryEntriesForRetrieval(real);
    const eventShaped = realReading.entries.length - (raw.entries ?? []).filter((row) => typeof row.text === 'string' && row.text.trim() !== '').length;
    check(`T6 真库 ${String(total)} 条全部进切片（改前只进 ${String(total === 128 ? 46 : total - eventShaped)} 条）`,
      realReading.entries.length === total, { total, sliced: realReading.entries.length });
    if (eventShaped === 0) {
      // 2026-12-02：live 档案旧数据已按所有者要求清掉，真库只剩出生种子（无 event 形）。
      // event 形本身由上面的夹具 T2/T8 覆盖；这里不再把「旧数据必须还在」当门禁。
      console.log('SKIP T6 真库没有 event 形条目（旧数据已清；event 形由夹具 T2/T8 覆盖）');
    } else {
      check('T6 真库里确有 event 形条目被读入（≥1）', eventShaped >= 1, { eventShaped });
    }
    console.log(`  · 真库读数：entries=${String(total)}，进切片=${String(realReading.entries.length)}，其中 event 形≈${String(eventShaped)}`);
    fs.writeFileSync(path.join(OUT, 'real-readings.json'), `${JSON.stringify({
      file: real, total, sliced: realReading.entries.length, eventShaped, note: realReading.sourceNote,
    }, null, 2)}\n`, 'utf8');
  }
}

// ── T7 负控制：只认 text 的旧实现 ────────────────────────────────────────
{
  const raw = JSON.parse(fs.readFileSync(libFile, 'utf8'));
  const legacy = raw.entries.filter((row) => typeof row.text === 'string' && row.text.trim() !== '');
  check('T7 负控制：只认 text 的旧实现只得到 1 条（真实现 3 条）⇒ 两条结论相反',
    legacy.length === 1 && reading.entries.length === 3, { legacy: legacy.length, real: reading.entries.length });
}

console.log('');
console.log(`检索切片自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-slice/real-readings.json');
process.exitCode = fail === 0 ? 0 : 1;
