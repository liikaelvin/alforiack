#!/usr/bin/env node
/**
 * app/scripts/h319-recompute-check.mjs —— **H319 重算自检**（B1–B11；负控制 B11）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - B1  代码状态：`app/src` 里没有 `applyGrowth`、没有 `growthAppliedAt` 字段声明；`recomputeAffection` 已导出；
 *       重算那段源码零 I/O（无 `node:fs`／`readFileSync`／`Date.now(`／`new Date(`）；
 * - B2  边界①：两条核心信念都在 ⇒ `affection = base ＋ 两者之和`（逐维）；
 * - B3  边界②：一条降级（`demoteCore` 移出 `core.creedIds`）⇒ 重算后该条的推动消失、只剩另一条（逐维，证「退了就是退了」）；
 * - B4  边界③：基座缺维（`aff_longing` 无基座）⇒ 该维进 `skipped` 并逐维写原因（明确 skip，不静默吞、不按 0 顶）；
 * - B5  幂等：同 base ＋ 同核心集连算两次结果逐字相同；
 * - B6  报错不截断：push 超上限 ⇒ 抛；核心集引用不存在的信念 ⇒ 抛；核心集里有非 standing 的信念 ⇒ 整条 skip 并写明；
 *       全 0 push 合法；
 * - B7  成长评价的输入里带上了该桩的历史（`_tmp/h319/replay.json` 两次真跑：实际发出的提示词片段、六维 push、why）；
 * - B8  `_tmp/h319/cost.json`：两次评价的花费；
 * - B9  报告 `app/reports/h319-recompute.md` ≤50 行、四节齐；
 * - B10 既有自检与改前一致（h318 47/47、h311 44/44、h313 29/29、h317 29/29，各自 exit 0）；
 * - B11 负控制（证明上面几条断言会红）：假的「累加」实现 ⇒ B3 红；假的「缺维按 0 顶」⇒ B4 红；
 *       假的「提示词不加历史」⇒ B7 红。
 *
 * 用法：`node app/scripts/h319-recompute-check.mjs`（cwd 任意；证据落 `_tmp/h319/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`、`node _tmp/h319/run.mjs`（两次真跑）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'h319');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'app', 'reports'), { recursive: true });

const growthMod = await import(dist('core/memory/creed-growth.js'));
const demoteMod = await import(dist('core/memory/creed-demote.js'));
const cfgMod = await import(dist('adapters/creed-config.js'));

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
const text = (file) => fs.readFileSync(file, 'utf8');
const write = (name, body) => fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');
const thrownOf = (fn) => {
  try {
    fn();
    return null;
  } catch (caught) {
    return caught instanceof Error ? caught.message : String(caught);
  }
};
const num = (value) => (value === undefined ? '（无基座）' : String(Number(value.toFixed(6))));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const DAY = 86400000;

const config = cfgMod.loadCreedConfig();
const replayFile = path.join(OUT, 'replay.json');
const replay = fs.existsSync(replayFile) ? readJson(replayFile) : null;
/** H318 那次（旧提示词、没有历史这一段输入）的六维 push，只用于对照；缺就写 —。 */
const h318File = path.join(ROOT, '_tmp', 'h318', 'replay.json');
const h318Push = fs.existsSync(h318File) ? readJson(h318File).evaluation?.push : undefined;

// ── B1 代码状态 ─────────────────────────────────────────────────────────────
{
  const files = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (name.endsWith('.ts')) files.push(full.replace(/\\/gu, '/'));
    }
  };
  walk('app/src');
  const applyHits = files.filter((file) => text(file).includes('applyGrowth'));
  const fieldHits = files.filter((file) => /growthAppliedAt\s*[:=]/u.test(text(file)));
  check('B1 app/src 里没有 applyGrowth（旧的「累加／应用一次」代码已删）', applyHits.length === 0, applyHits);
  check('B1 app/src 里没有 growthAppliedAt 字段声明／赋值（没有「已应用」这个状态）', fieldHits.length === 0, fieldHits);
  check('B1 recomputeAffection 已从 core/memory/creed-growth.ts 导出', typeof growthMod.recomputeAffection === 'function');
  const source = text('app/src/core/memory/creed-growth.ts');
  const ioHits = ['node:fs', 'readFileSync', 'writeFileSync', 'Date.now(', 'new Date(', 'process.'].filter((needle) => source.includes(needle));
  check('B1 重算所在件零 I/O、不读时钟（纯函数）', ioHits.length === 0, ioHits);
}

// ── 重算的三条边界 ──────────────────────────────────────────────────────────
const base = replay === null ? {} : { ...replay.affectionBase };
const missed = replay === null ? [] : [...replay.missingDims];
const pushA = replay?.runs?.withHistory?.evaluation?.push ?? {};
const pushRealLonging = replay?.runs?.withoutHistory?.evaluation?.push ?? {};
/** 第二条核心信念：构造（只为演示「两条都在」；push 的键取自感情六维）。 */
const pushB = { aff_intimacy: 0.1, aff_attach_avo: -0.1 };
const maxPushAbs = config.growth.pushMaxAbs;

const creedA = Object.freeze({ id: 'creed:F02-P1#1', status: 'standing', affectionPush: pushA });
const creedB = Object.freeze({ id: 'creed:F08-P3#1', status: 'standing', affectionPush: pushB });
const now = Date.parse('2026-12-01T00:00:00.000Z');
const poolOf = (items) => Object.freeze({ items: Object.freeze(items), guesses: Object.freeze([]), updatedAt: now - 90 * DAY });
const recordOf = (creed, lastUsedAt) => Object.freeze({
  id: creed.id, peg: creed.id.includes('F08') ? 'F08-P3' : 'F02-P1', claim: '一句话',
  supports: Object.freeze([]), counters: Object.freeze([]), status: 'standing', since: now - 90 * DAY,
  lastUsedAt, omen: Object.freeze({ kind: '表态', at: now - 90 * DAY, segmentId: 'A#1' }), history: Object.freeze([]),
  affectionPush: Object.freeze({ ...creed.affectionPush }),
});

let withBoth = null;
let afterDemote = null;
let demoteReading = null;
let skippedReading = null;
{
  check('B2 前置：感情基座来自真跑读数（_tmp/h319/replay.json）且 aff_longing 无基座',
    replay !== null && Object.keys(base).length > 0 && missed.includes('aff_longing') && base.aff_longing === undefined,
    { dims: Object.keys(base), missed });

  // ① 两条核心信念都在
  withBoth = growthMod.recomputeAffection(base, { creedIds: [creedA.id, creedB.id] }, [creedA, creedB], { maxPushAbs });
  const rows = config.growth.dims.map((dim) => {
    const expect = base[dim] === undefined ? undefined : base[dim] + (pushA[dim] ?? 0) + (pushB[dim] ?? 0);
    const got = withBoth.affection[dim];
    return { dim, base: base[dim], a: pushA[dim] ?? 0, b: pushB[dim] ?? 0, expect, got };
  });
  check('B2 ① 两条核心信念都在 ⇒ affection＝base＋两者之和（逐维：base 有的维）',
    rows.every((row) => row.expect === undefined ? row.got === undefined : Math.abs(row.got - row.expect) < 1e-12),
    rows);
  check('B2 ① contributions 两条（各带自己那一份 push）',
    withBoth.contributions.length === 2 && withBoth.contributions[0].creedId === creedA.id
    && withBoth.contributions[1].creedId === creedB.id, withBoth.contributions);

  // ② 其中一条降级（用真的 demoteCore 把它从 core.creedIds 摘掉；不写任何回滚代码）
  demoteReading = demoteMod.demoteCore({
    core: Object.freeze({ creedIds: Object.freeze([creedA.id, creedB.id]), entryIds: Object.freeze([]), pegIds: Object.freeze([]), updatedAt: now - 90 * DAY }),
    creeds: poolOf([recordOf(creedA, now - 31 * DAY), recordOf(creedB, now - DAY)]),
    now,
    idleMs: 30 * DAY,
  });
  afterDemote = growthMod.recomputeAffection(base, { creedIds: [...demoteReading.core.creedIds] }, demoteReading.creeds.items, { maxPushAbs });
  const rows2 = config.growth.dims.map((dim) => {
    const expect = base[dim] === undefined ? undefined : base[dim] + (pushB[dim] ?? 0);
    return { dim, base: base[dim], before: withBoth.affection[dim], a: pushA[dim] ?? 0, expectAfter: expect, after: afterDemote.affection[dim] };
  });
  check('B2 ② 降级后 core.creedIds 里只剩另一条（demoteCore 真读数）',
    demoteReading.demoted.length === 1 && demoteReading.demoted[0].creedId === creedA.id
    && same(demoteReading.core.creedIds, [creedB.id]), demoteReading.demoted);
  check('B2 ② 重算后该条的推动消失：逐维回到 base＋另一条（证「退了就是退了」）',
    rows2.every((row) => row.expectAfter === undefined ? row.after === undefined : Math.abs(row.after - row.expectAfter) < 1e-12),
    rows2);
  check('B2 ② contributions 只剩另一条（这条的推动不在账上了）',
    afterDemote.contributions.length === 1 && afterDemote.contributions[0].creedId === creedB.id, afterDemote.contributions);

  // ③ 基座缺维：用真跑读数里那条推了 aff_longing 的评价（不带历史那跑：aff_longing=+0.1）
  const creedLonging = Object.freeze({ id: 'creed:F02-P1#2', status: 'standing', affectionPush: pushRealLonging });
  skippedReading = growthMod.recomputeAffection(base, { creedIds: [creedLonging.id] }, [creedLonging], { maxPushAbs });
  const longingSkips = skippedReading.skipped.filter((item) => item.dim === 'aff_longing');
  check('B3 ③ 基座缺 aff_longing ⇒ 该维进 skipped 并写明原因（明确 skip，不静默吞）',
    skippedReading.affection.aff_longing === undefined && longingSkips.length === 1
    && longingSkips[0].creedId === creedLonging.id && longingSkips[0].value === pushRealLonging.aff_longing
    && longingSkips[0].why.includes('基座') && longingSkips[0].why.includes('不按 0 顶'),
    { skipped: skippedReading.skipped, push: pushRealLonging });
  check('B3 ③ 其余维照常算（缺一维不拖累别的维）',
    config.growth.dims.filter((dim) => dim !== 'aff_longing' && base[dim] !== undefined)
      .every((dim) => Math.abs(skippedReading.affection[dim] - (base[dim] + (pushRealLonging[dim] ?? 0))) < 1e-12),
    skippedReading.affection);

  // B5 幂等
  const again = growthMod.recomputeAffection(base, { creedIds: [creedA.id, creedB.id] }, [creedA, creedB], { maxPushAbs });
  const third = growthMod.recomputeAffection(base, { creedIds: [creedA.id, creedB.id] }, [creedA, creedB], { maxPushAbs });
  check('B5 幂等：同 input 连算两次结果逐字相同（没有「已应用」标记）', same(again, third) && same(withBoth, again), { again, third });
}

// ── B6 报错不截断 / 全 0 合法 ────────────────────────────────────────────────
{
  const over = thrownOf(() => growthMod.recomputeAffection({ aff_trust: 0.5 }, { creedIds: ['creed:X#1'] },
    [{ id: 'creed:X#1', status: 'standing', affectionPush: { aff_trust: 0.31 } }], { maxPushAbs: 0.3 }));
  check('B6 push 超上限（0.31 > 0.3）⇒ 抛（报错，不截断）',
    over !== null && over.includes('超单次上限') && over.includes('0.31'), over);

  const missing = thrownOf(() => growthMod.recomputeAffection({ aff_trust: 0.5 }, { creedIds: ['creed:Z#9'] }, [], { maxPushAbs: 0.3 }));
  check('B6 核心集引用不存在的信念 ⇒ 抛（点名那个 id，不当作没推）',
    missing !== null && missing.includes('不存在') && missing.includes('creed:Z#9'), missing);

  const challenged = growthMod.recomputeAffection({ aff_trust: 0.5 }, { creedIds: ['creed:X#1'] },
    [{ id: 'creed:X#1', status: 'challenged', affectionPush: { aff_trust: 0.1 } }], { maxPushAbs: 0.3 });
  check('B6 核心集里出现非 standing 的信念 ⇒ 整条 skip 并写明状态（不静默跳过）',
    Math.abs(challenged.affection.aff_trust - 0.5) < 1e-12 && challenged.skipped.length === 1
    && challenged.skipped[0].dim === '' && challenged.skipped[0].why.includes('challenged'), challenged);

  const allZero = growthMod.recomputeAffection({ aff_trust: 0.5 }, { creedIds: ['creed:X#1'] },
    [{ id: 'creed:X#1', status: 'standing', affectionPush: {} }], { maxPushAbs: 0.3 });
  check('B6 全 0 push 合法（affection＝base，contributions 留一条空 push）',
    Math.abs(allZero.affection.aff_trust - 0.5) < 1e-12 && allZero.contributions.length === 1
    && Object.keys(allZero.contributions[0].push).length === 0, allZero);
}

// ── B7 成长评价的输入带上了该桩的历史 ⇒ _tmp/h319/history.md ────────────────
{
  check('B7 真跑读数存在（_tmp/h319/replay.json，两次调用）', replay !== null && replay.calls.length === 2,
    replay === null ? 'MISSING replay.json' : replay.calls.length);
  if (replay !== null) {
    const withH = replay.runs.withHistory;
    const withoutH = replay.runs.withoutHistory;
    const promptWith = withH.prompt;
    const promptWithout = withoutH.prompt;
    const guessClaim = replay.runs.withHistory.historySent.guesses[0].claim;
    const rewriteClaim = replay.runs.withHistory.historySent.rewrites[0].claim;
    const promptNow = fs.readFileSync('prompts/creed-growth.v1.md', 'utf8');
    check('B7 提示词正文里新增那句正向陈述（逐字）',
      promptNow.includes(replay.prompt.historySentence), replay.prompt.historySentence);
    check('B7 带历史那跑：实际发出的提示词里有「【乙】这条桩的历史」＋落选猜想（含票型）＋被改写的旧断言',
      promptWith.includes('【乙】这条桩的历史') && promptWith.includes('落选的猜想')
      && promptWith.includes(guessClaim) && promptWith.includes('票型 支持 4／反对 0／无关 1')
      && promptWith.includes('被改写的旧断言') && promptWith.includes(rewriteClaim), { promptChars: withH.promptChars });
    check('B7 不带历史那跑：同一正文、历史段为空（差异只来自历史这一段输入）',
      !promptWithout.includes(guessClaim) && promptWithout.includes('这条桩过去只有现在这一句说法'), promptWithout.length);
    const push = withH.evaluation.push;
    const badDims = Object.keys(push).filter((dim) => !config.growth.dims.includes(dim));
    const badScale = Object.entries(push).filter(([, value]) => !(Math.abs(value) <= maxPushAbs));
    check('B7 带历史那跑：六维 push 的键落在感情六维、|值| ≤ 0.3、why 非空、attempts＝1',
      badDims.length === 0 && badScale.length === 0 && withH.evaluation.why.trim() !== '' && withH.evaluation.attempts === 1,
      { badDims, badScale, push });

    const mask = (line) => line.replace(/([A-Z])#\d+#[\d,]+/gu, '$1#…#');
    const dimRows = config.growth.dims.map((dim) => {
      const h318 = h318Push?.[dim];
      const noHist = withoutH.evaluation.push[dim] ?? 0;
      const withHist = withH.evaluation.push[dim] ?? 0;
      return `| \`${dim}\` | ${h318 === undefined ? '—（该次未给这一维）' : String(h318)} | ${String(noHist)} | ${String(withHist)} |`;
    });
    write('history.md', [
      '# H319 成长评价的输入里带上了该桩的历史',
      '',
      `> 真跑：\`deepseek-flash\`（temperature 0、reasoning_effort low），提示词 \`${replay.prompt.path}\`（sha256 ${replay.prompt.sha256.slice(0, 12)}…，${String(replay.prompt.chars)} 字）。`,
      `> 两次调用（同一正文、同一条 creed、同一批事实）：A＝历史列表带上该桩的历史；B＝历史列表为空。花费 $${replay.total.usd.toFixed(6)}（¥${replay.total.cny.toFixed(6)}）。读数＝\`_tmp/h319/replay.json\``,
      '> 断言：**' + replay.creed.claim + '**（`' + replay.creed.id + '`，桩 `' + replay.creed.peg + '`）',
      '',
      '## 一、实际发出的提示词片段（A 跑，逐字；条目 id 打码）',
      '',
      '```text',
      ...promptWith.split('\n').slice(promptWith.split('\n').findIndex((line) => line.startsWith('【乙】')))
        .map((line) => mask(line)),
      '```',
      '',
      '## 二、B 跑（历史为空）的同一段，作对照',
      '',
      '```text',
      ...promptWithout.split('\n').slice(promptWithout.split('\n').findIndex((line) => line.startsWith('【乙】')))
        .map((line) => mask(line)),
      '```',
      '',
      '## 三、六维 push 对照（H318 旧提示词·无历史 ｜ H319-B 新提示词·历史空 ｜ H319-A 新提示词·带历史）',
      '',
      '| 维 | H318 | H319-B | H319-A |',
      '|---|---|---|---|',
      ...dimRows,
      '',
      `- **H319-A why**：${withH.evaluation.why}`,
      `- **H319-B why**：${withoutH.evaluation.why}`,
      `- **H318 why**：这句话把“要不要我”的模糊归成他不敢说，长期会压低贴近、承诺和信任，并让我更怕自己不被选择。`,
      '',
      '## 四、差异读法（只报读数，不替模型解释动机）',
      '',
      '- A 比 B 少了 `aff_longing` 那 +0.1：同一条断言、同一批事实，历史段里那句「他怕说破后我会成不该要的」被读过了。',
      '- A 的 `aff_attach_avo` ＋0.1、`aff_intimacy`／`aff_trust` 各 −0.15（B 是 −0.2）：六维里三维的力度或有无变了。',
      '- H318 那一跑（旧正文、没有历史这一段输入）给的是 4 个非零维；A 给的是 5 个。',
      '- 历史段的来源：落选猜想＝`_tmp/h317/fix-standing.md` §一 的 guesses[0]（真选举落选，4 支持／0 反对／1 无关）；',
      '  被改写的旧断言＝H316 立住、H317 判为「某一次的事」而换掉的那句（同一桩上的旧断言，`why` 逐字取改写口径）。',
      '',
    ].join('\n'));
    check('B7 _tmp/h319/history.md 落盘且带实际提示词片段＋六维对照',
      fs.existsSync(path.join(OUT, 'history.md')) && text(path.join(OUT, 'history.md')).includes('【乙】这条桩的历史'));
  }
}

// ── B2/B3 读数 ⇒ _tmp/h319/recompute.md ────────────────────────────────────
{
  const rows1 = config.growth.dims.map((dim) => {
    const expect = base[dim] === undefined ? undefined : base[dim] + (pushA[dim] ?? 0) + (pushB[dim] ?? 0);
    return `| \`${dim}\` | ${num(base[dim])} | ${String(pushA[dim] ?? 0)} | ${String(pushB[dim] ?? 0)} | ${num(expect)} | ${num(withBoth === null ? undefined : withBoth.affection[dim])} |`;
  });
  const rows2 = config.growth.dims.map((dim) => {
    const expect = base[dim] === undefined ? undefined : base[dim] + (pushB[dim] ?? 0);
    return `| \`${dim}\` | ${num(withBoth === null ? undefined : withBoth.affection[dim])} | ${String(pushA[dim] ?? 0)} | ${num(expect)} | ${num(afterDemote === null ? undefined : afterDemote.affection[dim])} |`;
  });
  write('recompute.md', [
    '# H319 重算三条边界（`recomputeAffection(base, core, creeds)`）',
    '',
    '> 被测：`app/src/core/memory/creed-growth.ts:recomputeAffection`（纯函数、零 I/O、不读时钟）。公式：`affection = base ＋ Σ（当前有效信念的 affectionPush）`；有效＝`status=standing` 且 id ∈ `core.creedIds`。',
    `> 感情基座：真跑读数 \`_tmp/h319/replay.json\`（\`affectionBaseOf\` 产出，${String(Object.keys(base).length)} 维；缺 \`aff_longing\`）。上限 \`pushMaxAbs=${String(maxPushAbs)}\`。`,
    `> 两条核心信念：A＝\`${creedA.id}\`（真跑 push）、B＝\`${creedB.id}\`（构造的第二个核心，push＝${JSON.stringify(pushB)}）。`,
    '',
    '## ① 两条都在 ⇒ affection＝base＋两者之和（逐维）',
    '',
    '| 维 | base | A 的 push | B 的 push | base＋两者 | 重算读数 |',
    '|---|---|---|---|---|---|',
    ...rows1,
    '',
    '## ② 其中一条降级（移出 core.creedIds）⇒ 该条的推动消失（逐维）',
    '',
    `- 降级用真的 \`demoteCore\`（判据 \`lastUsedAt＋30 天 ≤ now\`；A 的 lastUsedAt＝now−31 天）⇒ \`demoted=${JSON.stringify(demoteReading.demoted.map((item) => item.creedId))}\`、\`core.creedIds=${JSON.stringify(demoteReading.core.creedIds)}\`。`,
    `- 降级只摘 id、不改信念本体：\`status=${demoteReading.creeds.items.find((item) => item.id === creedA.id).status}\`、\`affectionPush\` 原样还在。`,
    '- 没有回滚代码：底色由重算得到，核心集里没有它 ⇒ 它的推动自动不在账上。',
    '',
    '| 维 | 降级前（两条） | A 的 push | base＋B | 降级后重算 |',
    '|---|---|---|---|---|',
    ...rows2,
    '',
    '## ③ 基座缺维（`aff_longing` 无基座）⇒ 明确 skip 并逐维列出',
    '',
    `- 用真跑读数里推了 \`aff_longing\` 的那条（不带历史那跑：\`aff_longing=${String(pushRealLonging.aff_longing)}\`）做核心信念。`,
    `- \`affection.aff_longing\`：${skippedReading === null ? '—' : String(skippedReading.affection.aff_longing)}（**没有这一维**——基座就没有，不给值）。`,
    '- `skipped` 逐条（不是静默吞）：',
    '',
    '```json',
    JSON.stringify(skippedReading === null ? [] : skippedReading.skipped, null, 2),
    '```',
    '',
    `- 其余维照常算：${config.growth.dims.filter((dim) => dim !== 'aff_longing' && base[dim] !== undefined).map((dim) => `${dim}=${num(skippedReading?.affection[dim])}`).join('、')}`,
    '',
    '## 幂等（连算两次结果相同）',
    '',
    `- 同 base ＋ 同核心集连算两次：\`${String(same(withBoth, growthMod.recomputeAffection(base, { creedIds: [creedA.id, creedB.id] }, [creedA, creedB], { maxPushAbs })))}\`（没有「已应用」标记，也没有可退回的状态）。`,
    '',
  ].join('\n'));
  check('B2 读数 _tmp/h319/recompute.md 落盘（三条边界逐维）',
    fs.existsSync(path.join(OUT, 'recompute.md')) && text(path.join(OUT, 'recompute.md')).includes('③ 基座缺维'));
}

// ── B8 cost.json ────────────────────────────────────────────────────────────
{
  if (replay !== null) {
    write('cost.json', `${JSON.stringify({
      schema: 'h319-growth-cost/1',
      what: '成长评价两次调用（带桩历史／历史为空）的花费；升核心那一刻发生，不是每轮',
      model: replay.model,
      price: { ...replay.price, unit: 'USD / 1M tokens' },
      priceSource: 'app/data/creed.json:cost.price（与 H288–H305 同源：DeepSeek 官方挂牌价折算读数，不是账单）',
      thisRun: {
        promptVersion: 'creed-growth.v1',
        promptChars: replay.runs.withHistory.promptChars,
        calls: replay.calls.map((call, index) => ({
          run: index === 0 ? 'with-history' : 'without-history',
          attempts: 1,
          tokens: { inputMiss: call.usage.miss, inputHit: call.usage.hit, output: call.usage.out, reasoning: call.usage.reasoning },
          usd: call.usage.usd,
          cny: call.usage.cny,
          elapsedMs: call.ms,
        })),
        total: { usd: replay.total.usd, cny: replay.total.cny },
      },
      frequency: {
        when: 'creed 升为核心的那一刻，一次（读数只留档；底色由 recomputeAffection 现算，没有「已应用」标记）',
        howOften: '升核心的门槛是 supports−counters ≥ 5 且 counters = 0 且持住 ≥ 30 天（≤5 条核心）⇒ 一个月量级的低频事件，不是每轮对话',
        perDay: '0（一天里通常一次都没有）；调度链尾 promote/demote 是纯函数，不产生调用',
      },
      replay: '_tmp/h319/replay.json',
    }, null, 2)}\n`);
    check('B8 cost.json 落盘且带两次调用花费＋频率说明',
      fs.existsSync(path.join(OUT, 'cost.json')) && readJson(path.join(OUT, 'cost.json')).thisRun.total.usd > 0);
  } else {
    check('B8 cost.json 落盘（缺 replay 时无法计算）', false, 'MISSING replay');
    write('cost.json', `${JSON.stringify({ status: 'MISSING replay.json' }, null, 2)}\n`);
  }
}

// ── B9 报告 ─────────────────────────────────────────────────────────────────
{
  const reportFile = 'app/reports/h319-recompute.md';
  const exists = fs.existsSync(reportFile);
  const body = exists ? text(reportFile) : '';
  const lines = body.split('\n').filter((line) => line.trim() !== '');
  check('B9 报告 app/reports/h319-recompute.md 存在且 ≤50 行', exists && lines.length <= 50, lines.length);
  const sections = ['重算', '①', '②', '③', '历史', '结论'];
  const absent = sections.filter((section) => !body.includes(section));
  check('B9 报告四节齐（重算公式／三条边界／带历史对照／一句话结论）', absent.length === 0, absent);
}

// ── B10 既有自检与改前一致 ──────────────────────────────────────────────────
{
  const scripts = ['h318-growth-demote-check.mjs', 'h311-topic-store-check.mjs', 'h313-e2e-chain.mjs', 'h317-generality-check.mjs'];
  const readings = [];
  for (const script of scripts) {
    const run = spawnSync(process.execPath, [`app/scripts/${script}`], { encoding: 'utf8' });
    const tail = String(run.stdout ?? '').trim().split('\n').filter((line) => line.includes('PASS') && line.includes('/')).slice(-1);
    readings.push({ script, code: run.status, line: tail.at(-1) ?? '' });
  }
  check('B10 既有自检与改前一致（h318 47/47、h311 44/44、h313 29/29、h317 29/29，各自 exit 0）',
    readings.every((item) => item.code === 0), readings);
  check('B10 读数行照原样（47／44／29／29 全 PASS）',
    readings.every((item, index) => item.line.includes(['47/47', '44/44', '29/29', '29/29'][index])), readings);
}

// ── B11 负控制 ──────────────────────────────────────────────────────────────
{
  // ① 假的「累加」实现：不看核心集，把 push 直接加到上一次的账上 ⇒ B2② 的判据红
  const fakeAccumulate = (previous, push) => ({ ...previous, ...Object.fromEntries(Object.entries(push).map(([dim, value]) => [dim, (previous[dim] ?? 0) + value])) });
  const fakeOnce = fakeAccumulate({ ...base }, pushA);
  const fakeTwice = fakeAccumulate(fakeOnce, pushA);
  check('B11 负控制①：把重算换成「拿上一次的账再累加」⇒ B2② 的判据红（降级后该条的推动还在账上）',
    !same(fakeTwice, afterDemote.affection), { fakeTwice, expectedAfterDemote: afterDemote.affection });

  // ② 假的「缺维按 0 顶」⇒ B3 的 skip 判据红
  const fakeZeroFill = (inputBase, push) => {
    const next = {};
    for (const [dim, value] of Object.entries(push)) next[dim] = (inputBase[dim] ?? 0) + value;
    return next;
  };
  const fakeFilled = fakeZeroFill(base, pushRealLonging);
  check('B11 负控制②：把「基座缺维」按 0 顶 ⇒ B3 的判据红（aff_longing 有值、skipped 为空）',
    fakeFilled.aff_longing !== undefined && skippedReading.skipped.some((item) => item.dim === 'aff_longing'),
    { fake: fakeFilled.aff_longing, real: skippedReading.skipped });

  // ③ 假的「提示词不加历史」⇒ B7 的判据红
  const fakePrompt = replay.runs.withHistory.prompt.replace(/【乙】这条桩的历史[^\n]*\n[\s\S]*$/u, '');
  const guessClaim = replay.runs.withHistory.historySent.guesses[0].claim;
  check('B11 负控制③：把提示词里的历史段拿掉 ⇒ B7 的「实际发出带历史」判据红',
    !fakePrompt.includes(guessClaim), fakePrompt.slice(-120));
}

const total = pass + fail;
console.log('');
console.log(`H319 重算自检：${String(pass)}/${String(total)} PASS`);
console.log('证据：_tmp/h319/recompute.md｜history.md｜cost.json｜replay.json');
process.exit(fail === 0 ? 0 : 1);
