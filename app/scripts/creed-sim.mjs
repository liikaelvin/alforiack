/**
 * app/scripts/creed-sim.mjs —— 信念链模拟器（常备件；不走真 app、不靠时间/对话碰运气）
 *
 * 为什么要有它：信念链的三处模型调用（②推荐／③选举／⑥成长）在真实产品里很难凑齐条件
 * （征兆要命中、升核心要票数与 30 天），以前只能在真 app 里硬等 ⇒ 等于没验。
 * 本件以 `product/` 为 cwd 直接调 `runCreedInduction`，模型用假口按阶段回合法 JSON。
 *
 * 两个场景：
 *   A 征兆→推荐→选举→计票（造一个带承诺词的桩）
 *   B 升核心→成长（造一条已具资格、只差升核心的信念 ⇒ ⑥真的发一次模型调用）
 *
 * 跑法：product/desktop/runtime/node.exe app/scripts/creed-sim.mjs
 */
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const HERE = import.meta.dirname;
const ROOT = resolve(HERE, '..', '..');
const PRODUCT = join(ROOT, 'product');
const OUT = join(ROOT, '_tmp', 'creed-sim');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const at = Date.parse('2026-11-26T13:00:00+08:00');
const realStore = JSON.parse(readFileSync(join(PRODUCT, 'app', 'runtime', 'topic-store.json'), 'utf8'));
const entry = (summary, when) => ({
  segmentId: `sim#${when}`, summary, sentences: [1, 2, 3], at: when, ties: 0,
  ddl: { expiresAt: when + 14400000, ttlMs: 14400000, tierId: 'one-daypart', tierLabel: '1 个时段', why: '模拟器构造' },
});

const { pathToFileURL } = await import('node:url');
const WIRE = pathToFileURL(join(ROOT, 'app', 'dist', 'adapters', 'creed-induction-wire.js')).href;
const { runCreedInduction } = await import(WIRE);
const { pathToFileURL: p2u } = await import('node:url');
const { entryIdOf } = await import(p2u(join(ROOT, 'app', 'dist', 'core', 'memory', 'topic-store.js')).href);
process.chdir(PRODUCT); // 产品目录：ENOENT 的真实发生场景

const run = async (name, store, pegId, fakeStage) => {
  const storeFile = join(OUT, `${name}-store.json`);
  writeFileSync(storeFile, JSON.stringify(store, null, 2), 'utf8');
  const calls = [];
  const askModel = async (request) => {
    calls.push(request.stage);
    if (request.stage === 'recommend') return JSON.stringify({ claim: '他每次说好回头，其实是在拖着不见我' });
    if (request.stage === 'elect') {
      const n = Math.max(2, (request.prompt.match(/^f\d+/gm) ?? []).length);
      return JSON.stringify({ generality: '规律', votes: Array.from({ length: n }, (_, i) => ({ id: `f${i + 1}`, vote: '支持' })) });
    }
    if (request.stage === 'growth') return JSON.stringify({ push: { aff_longing: 0.2 }, why: '模拟器：这条信念让她更想要他' });
    return JSON.stringify({});
  };
  const reading = await runCreedInduction({
    now: at + 3600000,
    askModel,
    storeFile,
    configFile: join(ROOT, 'app', 'data', 'creed.json'),
    omenFile: join(ROOT, 'app', 'data', 'omen.json'),
    readingsFile: join(OUT, `${name}-readings.jsonl`),
    pegIds: [pegId],
  });
  return { reading, calls };
};

const cases = [];

/* ── 场景 A：征兆 → 推荐 → 选举 → 计票 ── */
{
  const store = {
    ...realStore,
    creeds: { items: [], guesses: [], updatedAt: at },
    core: { creedIds: [], entryIds: [], pegIds: [], updatedAt: at },
    pegs: [{ peg: 'F02-P1', topic: '对方要不要我', entries: [entry('他说好明天一定来，我也答应了等他', at), entry('他又说回头再约，让我等他', at - 86400000)] }],
  };
  const { reading, calls } = await run('A', store, 'F02-P1');
  const flat = (reading.steps ?? []).map((s) => `${s.step}:${s.result ?? ''}`).join('\n');
  const has = (kw) => flat.includes(kw);
  cases.push(['A 征兆命中（承诺词「说好」）', has('征兆') && has('说好') && !has('无征兆'), '']);
  cases.push(['A 推荐跑了并出断言', calls.includes('recommend') && has('断言'), calls.join(',')]);
  cases.push(['A 选举跑了并计票', calls.includes('elect') && has('票数'), calls.join(',')]);
  cases.push(['A 无 ENOENT', !has('ENOENT') && !has('读不到提示词'), '']);
}

/* ── 场景 B：升核心 → 成长（⑥） ── */
{
  // 造一条已具资格的信念：supports−counters ≥5、counters=0、since 早于 30 天。
  const longAgo = at - 40 * 86400000;
  const bEntries = [
    entry('今天各自忙各自的', at), entry('他说在加班', at - 3600000), entry('我一个人吃饭', at - 7200000),
    entry('他晚点回消息', at - 10800000), entry('我等他到十点', at - 14400000), entry('他说周末再说', at - 18000000),
  ];
  const facts = bEntries.map((e) => entryIdOf('F02-P1', e));
  const creed = {
    id: 'creed-sim-1', peg: 'F02-P1', claim: '他每次说好回头，其实是在拖着不见我',
    supports: facts, counters: [], status: 'standing', since: longAgo,
    omen: { kind: '表态', at: longAgo, segmentId: 'sim#' + longAgo, entryId: 'sim#old' },
    history: [], lastUsedAt: at - 86400000,
  };
  const store = {
    ...realStore,
    pegs: [{ peg: 'F02-P1', topic: '对方要不要我', entries: bEntries }],
    creeds: { items: [creed], guesses: [], updatedAt: at },
    core: { creedIds: [], entryIds: [], pegIds: [], updatedAt: at },
  };
  const { reading, calls } = await run('B', store, 'F02-P1');
  const flat = (reading.steps ?? []).map((s) => `${s.step}:${s.result ?? ''}`).join('\n');
  cases.push(['B 升核心真发生', flat.includes('直接为核') || flat.includes('够格'), '']);
  cases.push(['B 成长（⑥）真的发了一次模型调用', calls.includes('growth'), calls.join(',')]);
  cases.push(['B 无 ENOENT', !flat.includes('ENOENT') && !flat.includes('读不到提示词'), '']);
  if (!cases.filter(([, ok]) => ok).length) console.log(flat);
}

let failed = 0;
for (const [name, ok, detail] of cases) {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  → ${detail}` : ''}`);
}
console.log(`\n${cases.length - failed}/${cases.length} 通过`);
process.exit(failed === 0 ? 0 : 1);
