#!/usr/bin/env node
/**
 * app/scripts/check-memory-chain.mjs —— **记忆块哈希链校验（gate S9）**
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 创世：第一块 `prevHash` ＝ 64 个 `0`；单块链校验通过；
 * - T2 接链：第二块 `prevHash` ＝ 第一块 `hash`；两块链校验通过、链尾 hash 对得上；
 * - T3 确定性：同一块体追加两次 ⇒ 同一个 hash；**换键插入顺序** ⇒ 仍是同一个 hash
 *      （规范化序列化真的生效，不是靠 JSON.stringify 的偶然顺序）；
 * - T4 **篡改必红**：改一条条目的 `score`、不改 hash ⇒ 校验红且点名「内容被改过」；
 * - T5 **改类型必红**：往 `types` 里塞一个工具标识、不改 hash ⇒ 校验红；
 * - T6 **追加不可改**：同一 `seg` 再追加一块 ⇒ 抛；`seg` 倒退追加 ⇒ 抛；
 * - T7 形状不兜底：空 `ref`／空 `peg`／`score` 越界／空 `types` 元素 ⇒ 四种都抛；
 * - T8 块头行（§三 口径）：有类型 ⇒ `YYYY-MM-DD 时段 ｜ a · b`；一轮没调工具 ⇒ 写「（无工具）」；
 * - T9 **真库**：`app/runtime/topic-store.json` 若带 `blocks[]` ⇒ 必须校验通过；没有块 ⇒ 如实报读数
 *      （v2 尚未落块时不算红，但也**不假装通过**：读数里写明「库里没有块」）；
 * - T10 负控制（证明本件能红）：① 只看条数不看内容的假校验，对篡改块判绿 ⇒ 与真实现结论相反；
 *      ② 重算过 hash 的篡改块（把 hash 一起改）⇒ 仍必须红（prevHash 链断在下一块）；
 *      ③ 交换两块顺序 ⇒ 必红。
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

const draftOf = (seg, types, entries) => ({ seg, types, entries });
const entryOf = (ref, peg, score, tokens) => ({ ref, peg, score, tokens });

const DRAFTS = [
  draftOf('2026-11-27#晚上', ['memory.tidy'], [entryOf('raw#2026-11-27#晚上#1', 'F01-P1', 0.62, ['会', '晚'])]),
  draftOf('2026-11-28#清晨', ['memory', 'worker.dispatch'], [
    entryOf('raw#2026-11-28#清晨#3', 'F01-P1', 0.55, ['窗边']),
    entryOf('raw#2026-11-28#清晨#7', 'F02-P3', 0.31, ['迟到']),
  ]),
  draftOf('2026-11-29#睡前', [], []),
];

// ── T1 创世 ────────────────────────────────────────────────────────────────
const one = chainMod.appendBlock([], DRAFTS[0]);
check('T1 创世：第一块 prevHash ＝ 64 个 0', one.block.prevHash === chainMod.GENESIS_PREV_HASH,
  { prevHash: one.block.prevHash, genesis: chainMod.GENESIS_PREV_HASH });
check('T1 单块链校验通过', chainMod.verifyChain(one.chain).ok === true, chainMod.verifyChain(one.chain).red);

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
    entries: [{ tokens: ['窗边'], score: 0.55, peg: 'F01-P1', ref: 'raw#2026-11-28#清晨#3' },
      { peg: 'F02-P3', ref: 'raw#2026-11-28#清晨#7', tokens: ['迟到'], score: 0.31 }],
    types: ['memory', 'worker.dispatch'],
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
    entries: [{ ...block.entries[0], score: 0.99 }, block.entries[1]],
  }));
  const read = chainMod.verifyChain(tampered);
  check('T4 改一条条目的 score、不改 hash ⇒ 校验红且点名「内容被改过」',
    read.ok === false && read.red.some((line) => line.includes('内容被改过')), read.red);
}

// ── T5 改类型必红 ──────────────────────────────────────────────────────────
{
  const tampered = chain2.map((block, index) => (index !== 0 ? block : { ...block, types: [...block.types, 'handoff'] }));
  const read = chainMod.verifyChain(tampered);
  check('T5 往 types 里塞一个工具标识、不改 hash ⇒ 校验红', read.ok === false && read.red.length >= 1, read.red);
}

// ── T6 追加不可改 ──────────────────────────────────────────────────────────
{
  let sameSeg = '';
  try {
    chainMod.appendBlock(chain2, draftOf('2026-11-28#清晨', [], []));
    sameSeg = 'no-throw';
  } catch (error) {
    sameSeg = error instanceof Error ? error.message : String(error);
  }
  check('T6 同一 seg 再追加一块 ⇒ 抛', sameSeg.includes('同一时段不许再追加一块'), sameSeg);
  let backward = '';
  try {
    chainMod.appendBlock(chain2, draftOf('2026-11-01#上午', [], []));
    backward = 'no-throw';
  } catch (error) {
    backward = error instanceof Error ? error.message : String(error);
  }
  check('T6 seg 倒退追加 ⇒ 抛', backward.includes('必须严格大于链尾'), backward);
}

// ── T7 形状不兜底 ──────────────────────────────────────────────────────────
{
  const bad = [
    ['空 ref', draftOf('2026-12-01#上午', [], [entryOf('', 'F01-P1', 0.5, [])]), '缺 ref'],
    ['空 peg', draftOf('2026-12-01#上午', [], [entryOf('raw#x#1', '', 0.5, [])]), '缺 peg'],
    ['score 越界', draftOf('2026-12-01#上午', [], [entryOf('raw#x#1', 'F01-P1', 1.5, [])]), '须在 0..1'],
    ['types 有空串', draftOf('2026-12-01#上午', [''], []), 'types 里有空串'],
    ['seg 形状错', draftOf('11月29日', [], []), 'seg 须为'],
  ];
  for (const [name, draft, want] of bad) {
    let got = '';
    try {
      chainMod.appendBlock([], draft);
      got = 'no-throw';
    } catch (error) {
      got = error instanceof Error ? error.message : String(error);
    }
    check(`T7 ${name} ⇒ 抛（不兜底）`, got.includes(want), got);
  }
}

// ── T8 块头行（§三 口径）──────────────────────────────────────────────────
{
  const line1 = chainMod.blockHeaderLineOf(DRAFTS[1]);
  check('T8 有类型 ⇒ `YYYY-MM-DD 时段 ｜ a · b`', line1 === '2026-11-28 清晨 ｜ memory · worker.dispatch', line1);
  const line2 = chainMod.blockHeaderLineOf(DRAFTS[2]);
  check('T8 一轮没调工具 ⇒ 写「（无工具）」（照抄 §二 表里那行字面）',
    line2 === '2026-11-29 睡前 ｜ （无工具）', line2);
}

// ── T9 真库 ────────────────────────────────────────────────────────────────
{
  const storeFile = fileOf('app/runtime/topic-store.json');
  const exists = fs.existsSync(storeFile);
  const raw = exists ? readJson(storeFile) : null;
  const blocks = raw !== null && Array.isArray(raw.blocks) ? raw.blocks : null;
  if (blocks === null) {
    const note = exists ? '库里没有 blocks[]（v2 尚未落块；本步只报读数，不判红）' : '没有话题库文件（新档案）';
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
    entries: [{ ...block.entries[0], score: 0.99 }, block.entries[1]],
  }));
  // ① 假校验：只看条数不看内容
  const fakeVerify = (chain) => ({ ok: chain.length === 2 });
  check('T10① 负控制：只看条数的假校验对篡改块判绿 ⇒ 与真实现结论相反',
    fakeVerify(tampered).ok === true && chainMod.verifyChain(tampered).ok === false);

  // ② 重算过 hash 的篡改块：把 hash 一起改 ⇒ 与后一块的 prevHash 对不上 ⇒ 仍红
  //    必须用**三块链**改**中间**那块，才有"后一块"可比；两块链改尾块是自洽的（不是漏洞）
  const chain3 = chainMod.buildChainOf(DRAFTS);
  const rehashed = chain3.map((block, index) => {
    if (index !== 1) return block;
    const body = {
      seg: block.seg,
      types: [...block.types, 'handoff'],
      entries: block.entries,
      prevHash: block.prevHash,
    };
    return { ...block, ...body, hash: chainMod.memoryBlockHashOf(body) };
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
}

// ── 证据 ───────────────────────────────────────────────────────────────────
{
  const report = {
    drafts: DRAFTS,
    hashes: chainMod.buildChainOf(DRAFTS).map((block) => ({ seg: block.seg, prevHash: block.prevHash, hash: block.hash })),
    verification: chainMod.verifyChain(chainMod.buildChainOf(DRAFTS)),
  };
  fs.writeFileSync(path.join(OUT, 'chain.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`记忆链校验：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-chain/chain.json｜_tmp/memory-chain/readings.json');
process.exitCode = fail === 0 ? 0 : 1;
