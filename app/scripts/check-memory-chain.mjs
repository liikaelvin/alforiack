#!/usr/bin/env node
/**
 * app/scripts/check-memory-chain.mjs —— **记忆块哈希链校验（gate S9）**
 *
 * 〔memory-v2 覆盖版〕**判的是 v8 块形状**（`docs/memory-v2.md` §1／§2／§3-R1／R16）：
 * ```
 * Block：id, level(时段/天/周/月/年), seg, entries[], prevHash, hash, mergedFrom[]
 * Entry：ref, at, text, tokens, level        ← 块里只有这些；挂桩/情绪/标记/次数/链引用都在索引
 * ```
 * 旧 v7 形状（`seg/types/entries[{ref,peg,score,tokens}]`）**作废**：不认、不迁移（`docs/plan-memory-v2-override.md` §二）。
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 创世：第一块 `prevHash` ＝ 64 个 `0`；单块链校验通过；`id` ＝ `blk:` ＋ hash 前 16 位；
 * - T2 接链：第二块 `prevHash` ＝ 第一块 `hash`；两块链校验通过、链尾 hash 对得上；
 * - T3 确定性：同一块体追加两次 ⇒ 同一个 hash；**换键插入顺序** ⇒ 仍是同一个 hash
 *      （规范化序列化真的生效，不是靠 JSON.stringify 的偶然顺序）；
 * - T4 **篡改条目必红**：改一条条目的 `text`、不改 hash ⇒ 校验红且点名「内容被改过」；
 * - T5 **改层级必红**：把 `level` 从 `时段` 改成 `天`、不改 hash ⇒ 校验红；
 * - T6 **追加不可改**：同一 `seg` 同一层级再追加一块 ⇒ 抛；`seg` 倒退追加 ⇒ 抛；
 * - T7 形状不兜底：空 `ref`／`at` 非数／空 `text`／`tokens` 有空串／`seg` 形状错／`level` 非法 ⇒ 六种都抛；
 *      `mergedFrom` 指向链上不存在的块 ⇒ 抛（合并只能引用既有块）；
 * - T8 块头行：`YYYY-MM-DD 时段 ｜ 时段 · N 条`（粗块为 `YYYY-MM-DD ｜ 天 · N 条`）；
 * - T9 **真库**：`app/runtime/topic-store.json` 若带 `blocks[]` ⇒ 必须校验通过；没有块 ⇒ 如实报读数
 *      （新档案还没落块时不算红，但**不假装通过**：读数里写明「库里没有块」）；
 * - T10 负控制（证明本件能红）：① 只看块数的假校验对篡改块判绿 ⇒ 与真实现结论相反；
 *      ② 重算过 hash 的篡改块（把 hash 一起改）⇒ 仍必须红（prevHash 链断在下一块）；
 *      ③ 交换两块顺序 ⇒ 必红；④ 空链合法（新档案）；
 *      ⑤ **旧 v7 形状块 ⇒ 必红**（旧数据作废：不认 `types/peg/score` 那一代）。
 *
 * 用法：`node app/scripts/check-memory-chain.mjs`（cwd 任意；证据落 `_tmp/memory-chain/`）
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
const OUT = path.join(ROOT, '_tmp', 'memory-chain');
fs.mkdirSync(OUT, { recursive: true });

const chainMod = await import(dist('core/memory/blockchain.js'));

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
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const fileOf = (p) => path.join(ROOT, p);
const throwsOf = (fn) => {
  try {
    fn();
    return 'no-throw';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

// v8 块体：条目只有 ref/at/text/tokens(/level)。
const entryOf = (ref, at, text, tokens) => ({ ref, at, text, tokens });
const draftOf = (seg, entries, extra = {}) => ({ seg, entries, ...extra });

const DRAFTS = [
  draftOf('2026-11-27#晚上', [entryOf('raw#2026-11-27#晚上#1', 1_764_000_000, '用户[说]：今晚风大', ['风', '晚上'])]),
  draftOf('2026-11-28#清晨', [
    entryOf('raw#2026-11-28#清晨#1', 1_764_030_000, '用户[说]：窗边有光', ['窗边']),
    entryOf('raw#2026-11-28#清晨#2', 1_764_030_600, '她[说]：我看见了', ['看见']),
  ]),
  draftOf('2026-11-29#睡前', []),
];

// ── T1 创世 ────────────────────────────────────────────────────────────────
const one = chainMod.appendBlock([], DRAFTS[0]);
check('T1 创世：第一块 prevHash ＝ 64 个 0', one.block.prevHash === chainMod.GENESIS_PREV_HASH,
  { prevHash: one.block.prevHash, genesis: chainMod.GENESIS_PREV_HASH });
check('T1 单块链校验通过', chainMod.verifyChain(one.chain).ok === true, chainMod.verifyChain(one.chain).red);
check('T1 id ＝ blk: ＋ hash 前 16 位', one.block.id === `blk:${one.block.hash.slice(0, 16)}`, { id: one.block.id, hash: one.block.hash });
check('T1 块层级缺省＝时段（R1「时段收尾 ⇒ 新区块（level=时段）」）', one.block.level === '时段', one.block.level);
check('T1 非合并块 mergedFrom 是空数组（R16）', Array.isArray(one.block.mergedFrom) && one.block.mergedFrom.length === 0, one.block.mergedFrom);
check('T1 块里**没有** peg／score／emotion 那几格（可变数据在索引）',
  one.block.entries.every((entry) => !('peg' in entry) && !('score' in entry) && !('emotion' in entry)),
  Object.keys(one.block.entries[0] ?? {}));

// ── T2 接链 ────────────────────────────────────────────────────────────────
const two = chainMod.appendBlock(one.chain, DRAFTS[1]);
check('T2 第二块 prevHash ＝ 第一块 hash', two.block.prevHash === one.block.hash,
  { prevHash: two.block.prevHash, first: one.block.hash });
const chain2 = two.chain;
const read2 = chainMod.verifyChain(chain2);
check('T2 两块链校验通过且链尾 hash 对得上', read2.ok === true && read2.headHash === two.block.hash, read2);

// ── T3 确定性 ──────────────────────────────────────────────────────────────
{
  const again = chainMod.appendBlock(one.chain, DRAFTS[1]);
  check('T3 同一块体追加两次 ⇒ 同一个 hash', again.block.hash === two.block.hash, { a: again.block.hash, b: two.block.hash });
  // 换键插入顺序：entries 里字段顺序打乱、顶层字段顺序打乱
  const shuffled = {
    entries: [
      { tokens: ['窗边'], text: '用户[说]：窗边有光', at: 1_764_030_000, ref: 'raw#2026-11-28#清晨#1' },
      { text: '她[说]：我看见了', ref: 'raw#2026-11-28#清晨#2', tokens: ['看见'], at: 1_764_030_600 },
    ],
    seg: '2026-11-28#清晨',
  };
  const shuffledChain = chainMod.appendBlock(one.chain, shuffled);
  check('T3 换键插入顺序 ⇒ 仍是同一个 hash（规范化序列化生效）', shuffledChain.block.hash === two.block.hash,
    { shuffled: shuffledChain.block.hash, ordered: two.block.hash });
}

// ── T4 篡改条目必红 ────────────────────────────────────────────────────────
{
  const tampered = chain2.map((block, index) => (index !== 1 ? block : {
    ...block,
    entries: [{ ...block.entries[0], text: '用户[说]：窗边有光（被改过）' }, block.entries[1]],
  }));
  const read = chainMod.verifyChain(tampered);
  check('T4 改一条条目的 text、不改 hash ⇒ 校验红且点名「内容被改过」',
    read.ok === false && read.red.some((line) => line.includes('内容被改过')), read.red);
}

// ── T5 改层级必红 ──────────────────────────────────────────────────────────
{
  const tampered = chain2.map((block, index) => (index !== 0 ? block : { ...block, level: '天' }));
  const read = chainMod.verifyChain(tampered);
  check('T5 把 level 改成「天」、不改 hash ⇒ 校验红', read.ok === false && read.red.length >= 1, read.red);
}

// ── T6 追加不可改 ──────────────────────────────────────────────────────────
{
  const sameSeg = throwsOf(() => chainMod.appendBlock(chain2, draftOf('2026-11-28#清晨', [])));
  check('T6 同一 seg 同一层级再追加一块 ⇒ 抛', sameSeg.includes('同一时段同一层级不许再追加一块'), sameSeg);
  const backward = throwsOf(() => chainMod.appendBlock(chain2, draftOf('2026-11-01#上午', [])));
  check('T6 seg 倒退追加 ⇒ 抛', backward.includes('必须严格大于'), backward);
}

// ── T7 形状不兜底 ──────────────────────────────────────────────────────────
{
  const bad = [
    ['空 ref', draftOf('2026-12-01#上午', [entryOf('', 1_764_100_000, '用户[说]：x', [])]), '缺 ref'],
    ['at 非数', draftOf('2026-12-01#上午', [entryOf('raw#x#1', Number.NaN, '用户[说]：x', [])]), 'at 须为有限数'],
    ['空 text', draftOf('2026-12-01#上午', [entryOf('raw#x#1', 1_764_100_000, '', [])]), 'text 须为非空串'],
    ['tokens 有空串', draftOf('2026-12-01#上午', [entryOf('raw#x#1', 1_764_100_000, '用户[说]：x', [''])], ), 'tokens 里有空串'],
    ['seg 形状错', draftOf('11月29日', []), 'seg 须为'],
    ['level 非法', draftOf('2026-12-01#上午', [], { level: '季度' }), 'level 须是'],
  ];
  for (const [name, draft, want] of bad) {
    const got = throwsOf(() => chainMod.appendBlock([], draft));
    check(`T7 ${name} ⇒ 抛（不兜底）`, got.includes(want), got);
  }
  const orphan = throwsOf(() => chainMod.appendBlock(one.chain, draftOf('2026-12-02#上午', [], { mergedFrom: ['blk:deadbeefdeadbeef'] })));
  check('T7 mergedFrom 指向链上不存在的块 ⇒ 抛（合并只能引用既有块）', orphan.includes('mergedFrom 指向链上不存在的块'), orphan);
}

// ── T8 块头行 ──────────────────────────────────────────────────────────────
{
  const line1 = chainMod.blockHeaderLineOf({ seg: '2026-11-28#清晨', level: '时段', entries: DRAFTS[1].entries });
  check('T8 时段块 ⇒ `YYYY-MM-DD 时段 ｜ 时段 · N 条`', line1 === '2026-11-28 清晨 ｜ 时段 · 2 条', line1);
  const coarse = chainMod.buildChainOf([...DRAFTS, draftOf('2026-11-30', [], { level: '天' })]);
  const dayBlock = coarse.at(-1);
  const line2 = chainMod.blockHeaderLineOf(dayBlock);
  check('T8 粗块 ⇒ `YYYY-MM-DD ｜ 天 · N 条`（层级进块头）', line2 === '2026-11-30 ｜ 天 · 0 条', line2);
}

// ── T9 真库 ────────────────────────────────────────────────────────────────
{
  const storeFile = fileOf('app/runtime/topic-store.json');
  const exists = fs.existsSync(storeFile);
  const raw = exists ? readJson(storeFile) : null;
  const blocks = raw !== null && Array.isArray(raw.blocks) ? raw.blocks : null;
  if (blocks === null) {
    const note = exists ? '库里没有 blocks[]（新档案还没落块；本步只报读数，不判红）' : '没有话题库文件（新档案）';
    console.log(`READ T9 真库：${note}`);
    check('T9 真库：无块 ⇒ 如实报读数（不假装通过、也不判红）', true, note);
  } else {
    const read = chainMod.verifyChain(blocks);
    check(`T9 真库：${String(blocks.length)} 块校验通过`, read.ok === true, read.red);
  }
  fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
    storeFile: path.relative(ROOT, storeFile),
    exists,
    blocks: blocks === null ? null : blocks.length,
    verified: blocks === null ? null : chainMod.verifyChain(blocks).ok,
  }, null, 2)}\n`, 'utf8');
}

// ── T10 负控制（证明本件能红）──────────────────────────────────────────────
{
  const tampered = chain2.map((block, index) => (index !== 1 ? block : {
    ...block,
    entries: [{ ...block.entries[0], text: '用户[说]：被改过的一句' }, block.entries[1]],
  }));
  // ① 假校验：只看块数不看内容
  const fakeVerify = (chain) => ({ ok: chain.length === 2 });
  check('T10① 负控制：只看块数的假校验对篡改块判绿 ⇒ 与真实现结论相反',
    fakeVerify(tampered).ok === true && chainMod.verifyChain(tampered).ok === false);

  // ② 重算过 hash 的篡改块：把 hash 一起改 ⇒ 与后一块的 prevHash 对不上 ⇒ 仍红
  //    必须用**三块链**改**中间**那块，才有"后一块"可比；两块链改尾块是自洽的（不是漏洞）
  const chain3 = chainMod.buildChainOf(DRAFTS);
  const rehashed = chain3.map((block, index) => {
    if (index !== 1) return block;
    const body = {
      level: block.level,
      seg: block.seg,
      entries: [{ ...block.entries[0], text: '用户[说]：改了正文' }, block.entries[1]],
      mergedFrom: block.mergedFrom,
      prevHash: block.prevHash,
    };
    return { ...block, ...body, hash: chainMod.memoryBlockHashOf(body), id: chainMod.blockIdOfHash(chainMod.memoryBlockHashOf(body)) };
  });
  const readRehashed = chainMod.verifyChain(rehashed);
  check('T10② 连 hash 一起改的篡改块 ⇒ 仍必须红（链断在与后一块）',
    readRehashed.ok === false && readRehashed.red.some((line) => line.includes('断链') || line.includes('hash=')), readRehashed.red);

  // ③ 交换两块顺序
  const swapped = [chain3[1], chain3[0], chain3[2]];
  const readSwapped = chainMod.verifyChain(swapped);
  check('T10③ 交换两块顺序 ⇒ 必红', readSwapped.ok === false, readSwapped.red);

  // ④ 空链合法（新档案）
  check('T10④ 空链：ok 且链尾＝创世值', chainMod.verifyChain([]).ok === true && chainMod.verifyChain([]).headHash === chainMod.GENESIS_PREV_HASH);

  // ⑤ 旧 v7 形状（没有 id/level/mergedFrom、条目带 peg/score）⇒ 必红：旧数据作废、不认
  const legacy = [
    {
      seg: '2026-11-27#晚上',
      types: ['memory.tidy'],
      entries: [{ ref: 'raw#2026-11-27#晚上#1', peg: 'F01-P1', score: 0.62, tokens: ['会', '晚'] }],
      prevHash: chainMod.GENESIS_PREV_HASH,
      hash: chainMod.memoryBlockHashOf({ prevHash: chainMod.GENESIS_PREV_HASH, level: '时段', seg: '2026-11-27#晚上', entries: [], mergedFrom: [] }),
    },
  ];
  const readLegacy = chainMod.verifyChain(legacy);
  check('T10⑤ 旧 v7 形状块 ⇒ 必红（旧数据作废：不认 types/peg/score 那一代）',
    readLegacy.ok === false && readLegacy.red.some((line) => line.includes('形状不合法')), readLegacy.red);
}

// ── 证据 ───────────────────────────────────────────────────────────────────
{
  const report = {
    drafts: DRAFTS,
    hashes: chainMod.buildChainOf(DRAFTS).map((block) => ({ id: block.id, level: block.level, seg: block.seg, prevHash: block.prevHash, hash: block.hash })),
    verification: chainMod.verifyChain(chainMod.buildChainOf(DRAFTS)),
  };
  fs.writeFileSync(path.join(OUT, 'chain.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`记忆链校验：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-chain/chain.json｜_tmp/memory-chain/readings.json');
process.exitCode = fail === 0 ? 0 : 1;
