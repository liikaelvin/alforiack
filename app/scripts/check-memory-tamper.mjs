#!/usr/bin/env node
/**
 * _tmp/check-tamper.mjs —— 时段名不在档位表 ⇒ **必须崩**（不许静默跳过、不许记 gap）
 *
 * 所有者 2026-12-05：「这种情况不该出现，也不可能出现：都是代码定死了，咋可能出现不在表里面的
 * 时段名？只有造档案才会出现这种情况，那肯定是有人篡改记忆了，崩掉！」
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const RUN = join(ROOT, '_tmp/tamper-archive');
const RT = join(RUN, 'app/runtime');
const distOf = (rel) => pathToFileURL(join(ROOT, 'app/dist', rel)).href;

rmSync(RUN, { recursive: true, force: true });
mkdirSync(RT, { recursive: true });

const chainMod = await import(distOf('core/memory/blockchain.js'));
const uiApi = await import(distOf('adapters/ui-api.js'));

const day = (d, hh) => Math.floor(new Date(2026, 11, d, hh, 0, 0).getTime() / 1000);

function storeWith(segs) {
  let chain = [];
  for (const seg of segs) {
    const prevHash = chain.length === 0 ? chainMod.GENESIS_PREV_HASH : chain[chain.length - 1].hash;
    const entries = [chainMod.memoryBlockEntryOf({ ref: `raw#${seg}#1`, at: day(5, 9), text: '用户：你好。', tokens: ['你好'], level: '时段' })];
    const body = { level: '时段', seg, entries, mergedFrom: [], prevHash };
    const hash = chainMod.memoryBlockHashOf(body);
    chain.push({ ...body, id: chainMod.blockIdOfHash(hash), hash });
  }
  return { kind: 'topic-store', version: 'topic-store/v8', chain };
}

/* 用真库当模板，只换 blocks/rawRecords */
const base = JSON.parse(readFileSync(join(ROOT, 'product/app/runtime/topic-store.json'), 'utf8'));

const writeStore = (segs) => {
  const { chain } = storeWith(segs);
  writeFileSync(join(RT, 'topic-store.json'), `${JSON.stringify({ ...base, blocks: chain, rawRecords: [] }, null, 2)}\n`, 'utf8');
};
writeFileSync(join(RT, 'chat-log.json'), `${JSON.stringify({ schema: 'chat-log/v1', lines: [{ at: day(5, 9), who: 'user', text: '你好。' }] }, null, 2)}\n`, 'utf8');

process.chdir(RUN);

/* 1. 合法段名：正常渲染 */
writeStore(['2026-12-05#上午']);
const ok = uiApi.buildPromptLogBlock({ nowSeconds: day(5, 10), turn: 3 });
console.log(`合法段名 ⇒ ${ok === null ? 'null（不该）' : '渲染成功'}`);
if (ok === null || !ok.includes('12月5日·上午 ｜ 聊天')) { console.error('FAIL：合法段名没有渲染出块头'); process.exit(1); }

/* 2. 表外段名（哈希链是好的，只是段名被改）：必须抛 */
writeStore(['2026-12-05#天还没亮']);
let threw = false;
try {
  uiApi.buildPromptLogBlock({ nowSeconds: day(5, 10), turn: 3, log: (m) => console.error(`（不该出现在 log 里的兜底：${m}）`) });
} catch (error) {
  threw = true;
  console.log(`表外段名 ⇒ 崩了：${error instanceof Error ? error.message.slice(0, 120) : String(error)}`);
}
if (!threw) { console.error('FAIL：表外段名没有崩（被吞了）'); process.exit(1); }

console.log('\nTAMPER CHECK PASS');
