#!/usr/bin/env node
/**
 * app/scripts/h318-growth-demote-check.mjs —— **H318 成长＋降级自检**（A1–A10；负控制 A3）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - A1  数据件：`app/data/creed.json:params.growth|demote` 逐键 value ＋ source|gap；维集与
 *       `app/data/parameters.json` 的「感情基础值」六行逐字相同；`prompts/creed-growth.v1.md` 存在、
 *       零否定祈使／零示范断言、六个维名齐、写清 ±0.3；
 * - A2  真跑读数（`_tmp/h318/replay.json`）：提示词指纹与当前文件一致、push 的键落在六维、|push|≤0.3、
 *       why 非空、应用前后底账差逐维 ⇒ `_tmp/h318/growth.md`；
 * - A3  〔H319 改〕重算幂等：同 base ＋ 同核心集连算两次结果逐字相同（旧的「二次应用报错」判据已删）；
 * - A4  `validateGrowthPush`：超上限／`emo_` 键／缺 why 各自被抓；全为零合法（空 push）；
 * - A5  `demoteCore` 三条边界：lastUsedAt＝now−30d ⇒ 降／now−29d ⇒ 不降／core 引用不存在的 id ⇒ 抛；
 *       降级后信念仍 standing（不删、不作废）；`touchCreed` 倒填时刻 ⇒ 抛；
 * - A6  调度：`closeDaypartAndPersist` 链尾的顺序（读盘→整理→落盘→promote→demote→再落盘）与行号；
 *       有变动 ⇒ 第二次写盘（`maintenance.write !== null`）；无变动 ⇒ 只写一次（`write === null`）；
 *       用一条构造时间轴演示「升级 → 30 天后降级」⇒ `_tmp/h318/schedule.md`；
 * - A7  睡眠结算链不接整理（`sleep-settle*.ts`／`due-settlement.ts` 里没有 `closeDaypartAndPersist`／
 *       `tidyDaypartSegments`／`tidyDaypartPersistingStore`）；
 * - A8  `_tmp/h318/cost.json`：成长评价一次调用的花费 ＋ 频率说明（只在升核心时发生）；
 * - A9  报告 `app/reports/h318-growth-demote.md` ≤60 行、五节齐；
 * - A10 既有自检与改前一致（h311／h313／h317 各自 exit 0，读数行照原样）；
 * - A11 负控制（证明上面几条断言会红）：假的「永远不降」⇒ A5① 红；假的「查无此条当作已掉」⇒ A5③ 红；
 *       假的「拿上次结果再累加」⇒ A3 的幂等判据红。
 *
 * 用法：`node app/scripts/h318-growth-demote-check.mjs`（cwd 任意；证据落 `_tmp/h318/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`、`node _tmp/h318/run.mjs`（真跑读数）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'h318');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'app', 'reports'), { recursive: true });

const growthMod = await import(dist('core/memory/creed-growth.js'));
const demoteMod = await import(dist('core/memory/creed-demote.js'));
const cfgMod = await import(dist('adapters/creed-config.js'));
const storeMod = await import(dist('core/memory/creed-store.js'));
const topicStore = await import(dist('core/memory/topic-store.js'));
const fileMod = await import(dist('adapters/topic-store-file.js'));
const agentMod = await import(dist('core/memory/topic-agent.js'));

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
const iso = (ms) => new Date(ms).toISOString();
const sha256 = (body) => createHash('sha256').update(body).digest('hex');
const DAY = 86400000;

// ── A1 数据件与提示词 ─────────────────────────────────────────────────────────
const config = cfgMod.loadCreedConfig();
const creedRaw = readJson('app/data/creed.json');
const paramsRaw = readJson('app/data/parameters.json');
const prompt = cfgMod.loadCreedPrompt('growth', config);
{
  const holes = [];
  for (const section of ['growth', 'demote']) {
    for (const [key, value] of Object.entries(creedRaw.params[section] ?? {})) {
      if (value?.value === undefined) holes.push(`${section}.${key}`);
      if (value?.source === undefined && value?.gap === undefined) holes.push(`${section}.${key}(出处)`);
    }
  }
  check('A1 creed.json params.growth／demote 逐键有 value ＋ source|gap', holes.length === 0, holes);

  const affRows = paramsRaw.parameters.filter((row) => row.group === '感情基础值');
  const affIds = affRows.map((row) => row.id);
  check('A1 成长评价的维集＝parameters.json「感情基础值」六行（逐字同序）',
    JSON.stringify(config.growth.dims) === JSON.stringify(affIds), { dims: config.growth.dims, affIds });
  check('A1 派单举例的 aff_distance／aff_dependence 在参数件里没有登记（按实际清单，报告写明）',
    !affIds.includes('aff_distance') && !affIds.includes('aff_dependence')
    && config.growth.dims.includes('aff_longing') && config.growth.dims.includes('aff_attach_avo'), affIds);
  check('A1 提示词文件存在且非空，六个维名齐',
    prompt.chars > 200 && config.growth.dims.every((dim) => prompt.body.includes(dim)), { chars: prompt.chars });
  const negatives = ['不要', '不许', '不能', '禁止', '勿', '避免'].filter((word) => prompt.body.includes(word));
  if (/别(?!的)/u.test(prompt.body)) negatives.push('别');
  check('A1 提示词零否定祈使（不要／不许／不能／禁止／勿／别／避免；「别的说法」是名词，不算否定）', negatives.length === 0, negatives);
  const sampleClaims = ['我和他之间', '他越早想好', '"claim"', 'push":'].filter((needle) => prompt.body.includes(needle));
  check('A1 提示词零例子（没有示范断言、没有示范 JSON）', sampleClaims.length === 0 && !prompt.body.includes('{'), sampleClaims);
  check('A1 提示词写清 ±0.3 的单次上限（与参数件 pushMaxAbs 同口径）',
    /0\.3/u.test(prompt.body) && config.growth.pushMaxAbs === 0.3, config.growth.pushMaxAbs);
  check('A1 降级判据＝30 天（idleMs＝30×86400×1000）', config.demote.idleMs === 30 * 86400 * 1000, config.demote.idleMs);
}

// ── A2 真跑读数 ⇒ _tmp/h318/growth.md ───────────────────────────────────────
const replayFile = path.join(OUT, 'replay.json');
const replay = fs.existsSync(replayFile) ? readJson(replayFile) : null;
const growthCreed = {
  id: replay?.creed?.id ?? 'creed:F02-P1#1',
  claim: replay?.creed?.claim ?? '（缺 replay.json：先跑 node _tmp/h318/run.mjs）',
  status: 'standing',
  affectionPush: replay?.applied?.affectionPush,
  growthWhy: replay?.applied?.growthWhy,
};
{
  check('A2 真跑读数存在（_tmp/h318/replay.json）', replay !== null);
  if (replay !== null) {
    const promptNow = sha256(prompt.body);
    // 〔H319〕正文已增补「该桩的历史」一段（H318 那次是 782 字的旧正文）⇒ 留档指纹与当前文件不同是预期，
    // 这里判的是「留档是 H318 那次真跑的」＋「当前正文确实是 H319 那一版」（H319 自己的真跑指纹归 h319 自检 B7）。
    check('A2 留档指纹＝H318 那次真跑（旧正文 782 字）；H319 增补后与当前文件不同是预期',
      /^[0-9a-f]{64}$/u.test(replay.prompt.sha256) && replay.prompt.chars === 782
      && prompt.body.includes('这条桩过去有过别的说法') && replay.prompt.sha256 !== promptNow,
      { replay: replay.prompt, now: { sha: promptNow, chars: prompt.chars } });
    const push = replay.evaluation.push;
    const badDims = Object.keys(push).filter((dim) => !config.growth.dims.includes(dim));
    check('A2 push 的键落在感情六维（逐条对参数件）', badDims.length === 0, badDims);
    const badScale = Object.entries(push).filter(([, value]) => !(Math.abs(value) <= config.growth.pushMaxAbs));
    check('A2 push 每维 |值| ≤ 0.3', badScale.length === 0, badScale);
    check('A2 why 是非空一句话', typeof replay.evaluation.why === 'string' && replay.evaluation.why.trim() !== '');
    check('A2 应用前后底账的差＝逐维 push（底账里有的维）',
      Object.entries(replay.applied.applied).every(([dim, delta]) => Math.abs(delta - (push[dim] ?? 0)) < 1e-9)
      && Object.keys(replay.applied.applied).length === Object.keys(push).filter((dim) => replay.affectionBaseBefore[dim] !== undefined).length,
      { applied: replay.applied.applied, push });
    check('A2 底账里没有的维记进 unapplied（不按 0 顶）',
      replay.applied.unapplied.every((item) => replay.affectionBaseBefore[item.dim] === undefined || item.why.includes('区间')),
      replay.applied.unapplied);

    const num = (value) => (value === undefined ? '' : String(Number(value.toFixed(6))));
    const dimRows = config.growth.dims.map((dim) => {
      const before = replay.affectionBaseBefore[dim];
      const after = replay.applied.base[dim];
      const value = push[dim] ?? 0;
      const applied = replay.applied.applied[dim];
      const note = replay.applied.unapplied.find((item) => item.dim === dim);
      const beforeText = before === undefined ? '（无基座）' : num(before);
      const afterText = after === undefined ? '（无基座）' : num(after);
      const deltaText = value === 0 ? '0（这一维不推动）' : (applied === undefined ? '0（未应用）' : num(applied));
      return `| \`${dim}\` | ${value === 0 ? '0' : num(value)} | ${beforeText} | ${afterText} | ${deltaText} | ${note === undefined ? '—' : note.why} |`;
    });
    write('growth.md', [
      '# H318 成长评价：一次真实实例（H317 立住的那条 creed）',
      '',
      `> 真跑：\`deepseek-flash\`（temperature 0、reasoning_effort low），提示词 \`${replay.prompt.path}\`（sha256 ${replay.prompt.sha256.slice(0, 12)}…，${String(replay.prompt.chars)} 字）。`,
      `> 本跑 ${String(replay.calls.length)} 次调用，花费 $${replay.total.usd.toFixed(6)}（¥${replay.total.cny.toFixed(6)}），耗时 ${String(replay.elapsedMs)} ms。读数＝\`_tmp/h318/replay.json\``,
      '> 生成：`node app/scripts/h318-growth-demote-check.mjs`（A2／A3，从 replay 重建本件）。',
      '',
      '## 一、输入',
      '',
      `- **断言**：${replay.creed.claim}（\`${replay.creed.id}\`，桩 \`${replay.creed.peg}\`）`,
      `- **该桩的问句**：${replay.pegQuestion}`,
      `- **支撑事实（${String(replay.facts.length)} 条）**：`,
      ...replay.facts.map((fact, index) => `  ${String(index + 1)}. \`${fact.entryId}\`｜${fact.summary}`),
      '',
      '## 二、模型给的六维推动（逐维）',
      '',
      '| 维 | push | 应用前底账 | 应用后底账 | 实际位移 | 说明 |',
      '|---|---|---|---|---|---|',
      ...dimRows,
      '',
      `- **why**：${replay.evaluation.why}`,
      `- **attempts**：${String(replay.evaluation.attempts)}（模型原文：\`${replay.evaluation.raw[0].replace(/\n/gu, ' ').slice(0, 160)}\`）`,
      `- **all-zero 口径**：六维全为零是合法答案（这条信念不改变关系）；本跑有 ${String(Object.keys(replay.evaluation.push).length)} 维非零。`,
      '',
      '## 三、落库（H318 时写的是 growthAppliedAt；H319 起这两格只留档，底色靠重算）',
      '',
      `- \`creed.affectionPush\`＝\`${JSON.stringify(replay.applied.affectionPush)}\``,
      `- \`creed.growthWhy\`＝${replay.applied.growthWhy}`,
      '- 〔H319〕纯函数：`recomputeAffection(base, core, creeds)`（`app/src/core/memory/creed-growth.ts`）⇒ 现算底色；没有「已应用」这个状态。',
      '',
      '## 四、负控制：重算幂等（连算两次结果相同）',
      '',
      `- 连算两次（base ＋ 核心集 \`${growthCreed.id}\`）逐字相同：${String(JSON.stringify(growthMod.recomputeAffection(replay.affectionBaseBefore, { creedIds: [growthCreed.id] }, [growthCreed], { maxPushAbs: config.growth.pushMaxAbs })) === JSON.stringify(growthMod.recomputeAffection(replay.affectionBaseBefore, { creedIds: [growthCreed.id] }, [growthCreed], { maxPushAbs: config.growth.pushMaxAbs })))}`,
      '- 结论：重算天然幂等，没有「已应用」标记，也没有可退回的状态（旧的二次应用报错判据在 H319 已被幂等断言取代）。',
      '',
      '## 五、为什么是这几个维',
      '',
      '- 派单 ① 点名的 `aff_distance`／`aff_dependence` 在 `app/data/parameters.json` 里**没有登记**（该件「感情基础值」只有 index 1–6 六行），',
      '  所以维度清单按参数件的实际登记来：`aff_intimacy`／`aff_commitment`／`aff_trust`／`aff_longing`／`aff_attach_anx`／`aff_attach_avo`。',
      '- 这条断言说的是「他会怎么对待要不要我」⇒ 直接压的是贴近（亲密）、往后算（承诺）、信对方说与做是一回事（信任），',
      '  抬的是怕被丢下（依恋焦虑）；`aff_longing` 与 `aff_attach_avo` 这一次是 0（模型判定这两维不动）。',
      `- \`aff_longing\` 在本产品的感情底账里**无基座**（\`preset-gen:affectionBaseOf\` 的 missing 段登记了它）⇒ 就算模型给了推动量也推不动，读数里逐条写明。`,
      '',
    ].join('\n'));
  }
}

// ── A3 〔H319〕重算幂等：连算两次结果相同（旧的「二次应用报错」已删）──────────────────
{
  const base = { aff_trust: 0.2 };
  const core = { creedIds: ['creed:X#1'] };
  const creeds = [{ id: 'creed:X#1', status: 'standing', affectionPush: { aff_trust: 0.1 } }];
  const first = growthMod.recomputeAffection(base, core, creeds);
  const second = growthMod.recomputeAffection(base, core, creeds);
  check('A3 重算幂等：同 input 连算两次结果逐字相同（没有「已应用」标记）',
    JSON.stringify(first) === JSON.stringify(second), { first, second });
  check('A3 重算口径：基座 0.2 ＋ 核心信念 push 0.1 ＝ 0.3',
    Math.abs(first.affection.aff_trust - 0.3) < 1e-12 && first.contributions.length === 1, first);
}

// ── A4 validateGrowthPush 的四条 ────────────────────────────────────────────
{
  const dims = config.growth.dims;
  const over = growthMod.validateGrowthPush({ aff_trust: 0.31 }, '一句话', { dims, pushMaxAbs: 0.3 });
  check('A4 超上限（0.31 > 0.3）⇒ 不合格（报错，不截断）', !over.ok && over.errors.some((x) => x.includes('超单次上限')), over.errors);
  const emo = growthMod.validateGrowthPush({ emo_fear: 0.1 }, '一句话', { dims, pushMaxAbs: 0.3 });
  check('A4 情绪维（emo_fear）⇒ 不合格（成长只动长期底色）', !emo.ok && emo.errors.some((x) => x.includes('情绪十维')), emo.errors);
  const zero = growthMod.validateGrowthPush({ aff_trust: 0, aff_longing: 0 }, '这句话不改变关系', { dims, pushMaxAbs: 0.3 });
  check('A4 全为零 ⇒ 合法（push 为空对象）', zero.ok && Object.keys(zero.push).length === 0, zero);
  const noWhy = growthMod.validateGrowthPush({ aff_trust: 0.1 }, '', { dims, pushMaxAbs: 0.3 });
  check('A4 缺 why ⇒ 不合格', !noWhy.ok && noWhy.errors.some((x) => x.includes('why')), noWhy.errors);
}

// ── A5 demoteCore 三条边界 ──────────────────────────────────────────────────
const demoteReadings = {};
{
  const now = Date.parse('2026-12-01T00:00:00.000Z');
  const creedOf = (id, lastUsedAt) => Object.freeze({
    id, peg: 'F02-P1', claim: '我和他之间，他越早想好要不要我，越不敢说。',
    supports: Object.freeze(['A#1#1,2']), counters: Object.freeze([]), status: 'standing',
    since: now - 90 * DAY, omen: Object.freeze({ kind: '表态', at: now - 90 * DAY, segmentId: 'A#1' }),
    history: Object.freeze([]), ...(lastUsedAt === undefined ? {} : { lastUsedAt }),
  });
  const pool = (items) => Object.freeze({ items: Object.freeze(items), guesses: Object.freeze([]), updatedAt: now - 90 * DAY });
  const core = (creedIds, entryIds = ['A#1#1,2']) => Object.freeze({ creedIds: Object.freeze(creedIds), entryIds: Object.freeze(entryIds), pegIds: Object.freeze([]), updatedAt: now - 90 * DAY });

  // ① lastUsedAt = now − 30d（正好）⇒ 降
  const exactly = demoteMod.demoteCore({ core: core(['creed:A#1']), creeds: pool([creedOf('creed:A#1', now - 30 * DAY)]), now, idleMs: 30 * DAY });
  demoteReadings.exactly = exactly;
  check('A5 ① lastUsedAt＝now−30 天（正好）⇒ 降（core.creedIds 空、demoted 1 条）',
    exactly.core.creedIds.length === 0 && exactly.demoted.length === 1, exactly.demoted);
  const demotedCreed = exactly.creeds.items.find((item) => item.id === 'creed:A#1');
  check('A5 ① 降级后信念仍 standing（不删、不作废），记 demotedAt／demotedWhy',
    demotedCreed.status === 'standing' && demotedCreed.demotedAt === now
    && typeof demotedCreed.demotedWhy === 'string' && demotedCreed.demotedWhy.includes('30 天'), demotedCreed);
  check('A5 ① 只撑这条信念的条目同时退出核心集', exactly.core.entryIds.length === 0, exactly.core.entryIds);

  // ② now − 29d ⇒ 不降
  const near = demoteMod.demoteCore({ core: core(['creed:A#1']), creeds: pool([creedOf('creed:A#1', now - 29 * DAY)]), now, idleMs: 30 * DAY });
  demoteReadings.near = near;
  check('A5 ② lastUsedAt＝now−29 天 ⇒ 不降（核心集原样、demoted 空）',
    near.core.creedIds.length === 1 && near.demoted.length === 0 && near.creeds.items[0].lastUsedAt === now - 29 * DAY, near.demoted);

  // ③ core.creedIds 里有不存在的 id ⇒ 报错
  const missing = thrownOf(() => demoteMod.demoteCore({ core: core(['creed:Z#9']), creeds: pool([creedOf('creed:A#1', now)]), now, idleMs: 30 * DAY }));
  demoteReadings.missing = missing;
  check('A5 ③ core.creedIds 里有不存在的 id ⇒ 报错（点名那个 id）',
    missing !== null && missing.includes('不存在') && missing.includes('creed:Z#9'), missing);

  // 补：lastUsedAt 缺省回落到 since
  const fallback = demoteMod.demoteCore({ core: core(['creed:A#1']), creeds: pool([creedOf('creed:A#1')]), now, idleMs: 30 * DAY });
  check('A5 补：lastUsedAt 缺省回落到 since（立住那一刻用过一次）⇒ 90 天没用 ⇒ 降',
    fallback.demoted.length === 1 && fallback.demoted[0].lastUsedAt === now - 90 * DAY, fallback.demoted);

  // 补：touchCreed 倒填 ⇒ 抛
  const backwards = thrownOf(() => demoteMod.touchCreed(pool([creedOf('creed:A#1', now)]), { creedId: 'creed:A#1', now: now - DAY, kind: '检索命中' }));
  check('A5 补：touchCreed 倒填时刻 ⇒ 抛（用到只往后记）', backwards !== null && backwards.includes('不倒填'), backwards);

  write('demote.md', [
    '# H318 下降：核心也会掉（三条边界）',
    '',
    '> 生成：`node app/scripts/h318-growth-demote-check.mjs`（A5）。被测＝`app/src/core/memory/creed-demote.ts:demoteCore`（纯函数）。',
    `> 判据：\`creed.lastUsedAt + 30 天 ≤ now\`（\`idleMs = 30 × 86400 × 1000 = ${String(30 * DAY)}\`）；\`lastUsedAt\` 从没记过 ⇒ 回落到 \`since\`。`,
    `> 基准 now＝${iso(now)}；creed \`creed:A#1\`（standing，since＝now−90 天，supports 一条）在 core.creedIds 里。`,
    '',
    '| # | 边界 | 输入 | 读数 | 判定 |',
    '|---|---|---|---|---|',
    `| ① | lastUsedAt＝now−30 天（**正好**） | lastUsedAt=${iso(now - 30 * DAY)} | demoted=${JSON.stringify(demoteReadings.exactly.demoted.map((item) => item.creedId))}；core.creedIds=${JSON.stringify(demoteReadings.exactly.core.creedIds)}；entryIds=${JSON.stringify(demoteReadings.exactly.core.entryIds)} | **降**（等号算达线） |`,
    `| ② | now−29 天 | lastUsedAt=${iso(now - 29 * DAY)} | demoted=${JSON.stringify(demoteReadings.near.demoted)}；core.creedIds=${JSON.stringify(demoteReadings.near.core.creedIds)} | **不降**（核心集原样） |`,
    `| ③ | core.creedIds 里有不存在的 id | core.creedIds＝["creed:Z#9"]（信念池里只有 \`creed:A#1\`） | 报错原文 | **报错** |`,
    '',
    '③ 的报错原文：',
    '',
    '```text',
    String(demoteReadings.missing),
    '```',
    '',
    '## 降级之后信念本体怎么样（不删、不作废）',
    '',
    `- \`status\`：${demoteReadings.exactly.creeds.items[0].status}（仍 standing）`,
    `- \`supports\`：${JSON.stringify(demoteReadings.exactly.creeds.items[0].supports)}（一条不动）`,
    `- \`demotedAt\`：${String(demoteReadings.exactly.creeds.items[0].demotedAt)}（${iso(demoteReadings.exactly.creeds.items[0].demotedAt)}）`,
    `- \`demotedWhy\`：${demoteReadings.exactly.creeds.items[0].demotedWhy}`,
    '- `core.entryIds`：只撑这条信念的条目同时退出核心集（撑住别的核心信念的留下；挂不进任何核心信念的旧条目留下）。',
    '',
    '## 补的两条（同一把尺的两端）',
    '',
    `- \`lastUsedAt\` 缺省回落到 \`since\`：${iso(now - 90 * DAY)} ＋ 30 天 ≤ now ⇒ 降（demoted ${String(fallback.demoted.length)} 条，\`lastUsedAt=${iso(fallback.demoted[0].lastUsedAt)}\`）。`,
    `- \`touchCreed\` 倒填时刻（把「用到」记成过去）⇒ 抛：\`${backwards}\``,
    '',
    '## 「被用到」的三种（同一个字段 `creed.lastUsedAt`）',
    '',
    '```text',
    '① 被检索命中并带进对话   kind＝检索命中',
    '② 被其他信念／事实引用   kind＝被引用',
    '③ 被模型主动问起         kind＝主动问起',
    '```',
    '- 三个口子都走 `touchCreed`（纯函数，唯一写 `lastUsedAt` 的地方）；时间只往后走。',
    '- **未接线（如实登记）**：本单只给口子与降级判据，检索命中／引用／主动问起这三个**产品调用点**还没有接——',
    '  与 H316／H317 把信念归纳停在「纯函数＋注入」同一档；接线是下一单的事。',
    '',
  ].join('\n'));
}

// ── A6 调度：顺序、行号、两次写盘的条件、升级→30 天后降级 ───────────────────
const scheduleReadings = {};
{
  const source = text('app/src/adapters/topic-store-file.ts');
  const lineOf = (needle) => {
    const index = source.split('\n').findIndex((line) => line.includes(needle));
    return index === -1 ? null : index + 1;
  };
  const marks = {
    read: lineOf('const loaded = request.store === undefined'),
    tidy: lineOf('const result = await tidyDaypartSegments('),
    write: lineOf('const write = writeTopicStore(file, store);'),
    // 〔R61b〕升核心改面内选举：promoteCore 多带「桩→面表 ＋ 当前核心集」；demote 读换核之后的池。
    promote: lineOf('const promote = promoteCore(creeds, input.promoteParams, input.now, faceTable, coreBefore.creedIds);'),
    demote: lineOf('const demote = demoteCore({ core: coreBefore, creeds: promote.pool, now: input.now, idleMs: input.demoteParams.idleMs });'),
    rewrite: lineOf('const write = writeTopicStore(input.file, nextStore);'),
    chain: lineOf('const maintenance = maintainCore({'),
  };
  scheduleReadings.marks = marks;
  check('A6 链尾顺序：读盘 → 整理 → 落盘 → promote → demote → 若变动再落盘（行号递增）',
    Object.values(marks).every((line) => typeof line === 'number')
    && marks.read < marks.tidy && marks.tidy < marks.write && marks.write < marks.chain
    && marks.promote < marks.demote && marks.demote < marks.rewrite, marks);

  const pegIds = new Set(agentMod.loadTidyPegTable().pegs.map((peg) => peg.id));
  const now = Date.parse('2026-11-01T00:00:00.000Z');
  const entrySpecs = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]];
  const entryIds = entrySpecs.map((sentences) => topicStore.entryIdOf('F02-P1', { segmentId: 'A#1', sentences }));
  const makeStore = (creedsItems, coreValue) => Object.freeze({
    pegs: Object.freeze([Object.freeze({
      peg: 'F02-P1', topic: '对方要不要我',
      entries: Object.freeze(entrySpecs.map((sentences) => Object.freeze({
        segmentId: 'A#1', summary: `条目 ${sentences.join(',')}`, sentences: Object.freeze([...sentences]), at: now - 40 * DAY, ties: 1,
      }))),
    })]),
    unpegged: Object.freeze({ items: Object.freeze([]), expireAt: 0 }),
    tooGenericPool: Object.freeze({ items: Object.freeze([]) }),
    creeds: Object.freeze({ items: Object.freeze(creedsItems), guesses: Object.freeze([]), updatedAt: now - 40 * DAY }),
    core: Object.freeze(coreValue),
  });
  const eligibleCreed = Object.freeze({
    id: 'creed:F02-P1#1', peg: 'F02-P1', claim: '我和他之间，他越早想好要不要我，越不敢说。',
    supports: Object.freeze([...entryIds]), counters: Object.freeze([]), status: 'standing',
    since: now - 40 * DAY, omen: Object.freeze({ kind: '表态', at: now - 40 * DAY, segmentId: 'A#1' }), history: Object.freeze([]),
  });
  const emptyCoreValue = Object.freeze({ creedIds: Object.freeze([]), entryIds: Object.freeze(entryIds), pegIds: Object.freeze(['F02-P1']), updatedAt: now - 40 * DAY });

  const fileA = path.join(OUT, 'store-a.json').replace(/\\/gu, '/');
  fileMod.writeTopicStore(fileA, makeStore([eligibleCreed], emptyCoreValue));
  const atT0 = fileMod.readTopicStore(fileA);
  const t0 = { store: atT0.store, file: fileA, now, promoteParams: config.promote, demoteParams: config.demote, pegIds };
  const promoted = fileMod.maintainCore(t0);
  scheduleReadings.promoted = promoted;
  const promotedDisk = readJson(fileA);
  check('A6 升核心：够格的那条进 core.creedIds，并**再落盘一次**（maintenance.write 有读数）',
    promoted.changed === true && promoted.promoted.length === 1 && promoted.write !== null && promoted.write.verified === true
    && JSON.stringify(promotedDisk.core.creedIds) === JSON.stringify(['creed:F02-P1#1']), { promoted, core: promotedDisk.core });
  check('A6 升核心那一刻记 lastUsedAt＝now（30 天计时从升格起算）',
    promotedDisk.creeds.items.find((item) => item.id === 'creed:F02-P1#1').lastUsedAt === now,
    promotedDisk.creeds.items[0]);
  check('A6 落盘后回读与写进去的磁盘形状逐字相同', promoted.readBackEquals === true);

  const atT1 = fileMod.readTopicStore(fileA);
  const idle = fileMod.maintainCore({ store: atT1.store, file: fileA, now: now + DAY, promoteParams: config.promote, demoteParams: config.demote, pegIds });
  scheduleReadings.idle = idle;
  check('A6 无变动（隔一天，没升没降）⇒ 只写一次盘（maintenance.write === null、changed === false）',
    idle.changed === false && idle.write === null && idle.demoted.length === 0 && idle.promoted.length === 0, idle);

  const atT2 = fileMod.readTopicStore(fileA);
  const dropped = fileMod.maintainCore({ store: atT2.store, file: fileA, now: now + 30 * DAY, promoteParams: config.promote, demoteParams: config.demote, pegIds });
  scheduleReadings.dropped = dropped;
  const droppedDisk = readJson(fileA);
  check('A6 时间轴：升级 ⇒ 30 天后正好 ⇒ 掉出核心集（core.creedIds 空、demoted 1 条、再落盘）',
    dropped.demoted.length === 1 && droppedDisk.core.creedIds.length === 0 && dropped.write !== null, { dropped, core: droppedDisk.core });
  const droppedCreed = droppedDisk.creeds.items.find((item) => item.id === 'creed:F02-P1#1');
  check('A6 掉核心不按删信念处理：status 仍 standing、记 demotedAt／demotedWhy，supports 一条不动',
    droppedCreed.status === 'standing' && droppedCreed.demotedAt === now + 30 * DAY
    && droppedCreed.supports.length === entryIds.length, droppedCreed);

  // ── A6b 全链：closeDaypartAndPersist 真的跑两次写盘（用 H309 录音回放，不新调模型）────────
  const RECORDS = [1, 2, 3].map((run) => readJson(`_tmp/h309/run-${String(run)}.json`));
  const SOURCE = RECORDS[0];
  const sentences = SOURCE.sentences.map((sentence) => ({ speaker: sentence.speaker, text: sentence.text }));
  const pegs = agentMod.loadTidyPegTable();
  const tidyPrompt = agentMod.loadTidyPromptBody();
  const dict = await import(dist('core/subconscious/token-dictionary.js'));
  const posOf = dict.posByForm(dict.loadTokenDictionary('app/data/token-dictionary.json'));
  const dpMod = await import(dist('core/subconscious/daypart.js'));
  const replayAsker = () => {
    const state = new Map();
    return (request) => {
      const current = state.get(request.segmentId) ?? { run: 0 };
      if (request.attempt === 1) current.run += 1;
      state.set(request.segmentId, current);
      return RECORDS[Math.min(Math.max(current.run, 1), RECORDS.length) - 1].rawReply;
    };
  };
  // 时间轴与 H313 同一段（UTC+8：11:50 上午段最后一轮 ⇒ 12:06 中午段收尾 ⇒ 跨段＋空闲 16 分＋3 轮）。
  const chainNow = Date.UTC(2026, 6, 12, 12 - 8, 6);
  const chainFile = path.join(OUT, 'store-chain.json');
  const staleCreed = Object.freeze({
    id: 'creed:F01-P1#1', peg: 'F01-P1', claim: '我会借他的话给等待设期限。',
    supports: Object.freeze([]), counters: Object.freeze([]), status: 'standing',
    since: chainNow - 200 * DAY, lastUsedAt: chainNow - 31 * DAY,
    omen: Object.freeze({ kind: '表态', at: chainNow - 200 * DAY, segmentId: 'A#1' }), history: Object.freeze([]),
  });
  const chainEligible = Object.freeze({
    ...eligibleCreed,
    id: 'creed:F02-P1#2',
    since: chainNow - 40 * DAY,
    omen: Object.freeze({ kind: '表态', at: chainNow - 40 * DAY, segmentId: 'A#1' }),
  });
  const seededStore = Object.freeze({
    pegs: Object.freeze([Object.freeze({
      peg: 'F02-P1', topic: '对方要不要我',
      entries: Object.freeze(entrySpecs.map((specs) => Object.freeze({
        segmentId: 'A#1', summary: `条目 ${specs.join(',')}`, sentences: Object.freeze([...specs]), at: chainNow - 40 * DAY, ties: 1,
      }))),
    })]),
    unpegged: Object.freeze({ items: Object.freeze([]), expireAt: 0 }),
    tooGenericPool: Object.freeze({ items: Object.freeze([]) }),
    creeds: Object.freeze({ items: Object.freeze([chainEligible, staleCreed]), guesses: Object.freeze([]), updatedAt: chainNow - 200 * DAY }),
    core: Object.freeze({ creedIds: Object.freeze(['creed:F01-P1#1']), entryIds: Object.freeze([]), pegIds: Object.freeze([]), updatedAt: chainNow - 200 * DAY }),
  });
  fileMod.writeTopicStore(chainFile.replace(/\\/gu, '/'), seededStore);
  const key = (ms) => dpMod.daypartKeyOf(Math.floor(ms / 1000));
  const chainReading = await fileMod.closeDaypartAndPersist({
    dayKey: key(chainNow - 16 * 60 * 1000).dayKey,
    daypart: key(chainNow - 16 * 60 * 1000).daypart,
    now: chainNow,
    lastTurnAt: chainNow - 16 * 60 * 1000,
    daypartTurns: 3,
    events: [{ eventId: SOURCE.segmentId, daypartKey: key(chainNow - 16 * 60 * 1000).key, sentences }],
    askModel: replayAsker(),
    posOf,
    promptBody: tidyPrompt.body,
    pegs,
    storeFile: chainFile.replace(/\\/gu, '/'),
    creedConfig: config,
    minTurns: 3,
    idleMs: 15 * 60 * 1000,
  });
  scheduleReadings.chain = chainReading;
  const chainDisk = fs.existsSync(chainFile) ? readJson(chainFile) : null;
  check('A6b 全链：整理落盘一次 ＋ 核心维护后**再落盘一次**（maintenance.write 有读数、回读一致）',
    chainReading.tidied === true && chainReading.write?.verified === true
    && chainReading.maintenance?.changed === true && chainReading.maintenance?.write?.verified === true
    && chainReading.maintenance?.readBackEquals === true,
    { tidied: chainReading.tidied, changed: chainReading.maintenance?.changed, write: chainReading.maintenance?.write });
  check('A6b 全链：盘上核心集＝升上去的那条（旧的 31 天没用的那条已掉）',
    chainDisk !== null && JSON.stringify(chainDisk.core.creedIds) === JSON.stringify(['creed:F02-P1#2']),
    chainDisk?.core);
  check('A6b 全链：掉的那条仍 standing 且带 demotedAt（不删信念）',
    chainDisk !== null && chainDisk.creeds.items.find((item) => item.id === 'creed:F01-P1#1')?.status === 'standing'
    && chainDisk.creeds.items.find((item) => item.id === 'creed:F01-P1#1')?.demotedAt === chainNow,
    chainDisk === null ? null : chainDisk.creeds.items.map((item) => ({ id: item.id, status: item.status, demotedAt: item.demotedAt })));

  scheduleReadings.chainDisk = chainDisk;
  write('schedule.md', [
    '# H318 调度：接在哪、顺序、两次写盘的条件',
    '',
    '> 生成：`node app/scripts/h318-growth-demote-check.mjs`（A6；行号与读数都是当次实读 `app/src/adapters/topic-store-file.ts`）。',
    '',
    '## 一、接在哪（既有落点 `closeDaypartAndPersist` 链尾）',
    '',
    `| 步骤 | 代码位置 | 行号 |`,
    '|---|---|---|',
    `| ① 读盘 | \`readTopicStore\`（\`tidyDaypartPersistingStore\` 内） | ${String(marks.read)} |`,
    `| ② 整理 | \`tidyDaypartSegments\` | ${String(marks.tidy)} |`,
    `| ③ 落盘一次 | \`writeTopicStore(file, store)\` | ${String(marks.write)} |`,
    `| ④ 链尾核心维护（调 \`maintainCore\`） | \`closeDaypartAndPersist\` | ${String(marks.chain)} |`,
    `| ⑤ promoteCore | \`maintainCore\` | ${String(marks.promote)} |`,
    `| ⑥ demoteCore | \`maintainCore\` | ${String(marks.demote)} |`,
    `| ⑦ 有升／降 ⇒ 再落盘一次 | \`writeTopicStore(input.file, nextStore)\` | ${String(marks.rewrite)} |`,
    '',
    '顺序：**读盘 → 整理 → 落盘 → promote → demote → 若变动再落盘**（一次整理最多两次写盘）。',
    'promote 与 demote 都是纯函数（`core/memory/creed-store.ts`／`core/memory/creed-demote.ts`），读的是第③步回读到的内存库，',
    '**无新模型调用**（派单 ③「读内存库，无新调用」）。',
    '',
    '## 二、两次写盘的条件',
    '',
    '- 第③步：整理成功就写一次（既有行为，H311）。',
    '- 第⑦步：`maintenance.changed === true`（有信念新升进核心集，或有信念掉出核心集）才再写一次；',
    '  `changed === false` ⇒ **不写**（A6 读数：隔一天没升没降 ⇒ `maintenance.write === null`）。',
    '- 升格遇核心集容量已满（条目 > 上限 5）⇒ 整条推迟（`skipped` 写原因），不截断、不挑几条、不打断整理链。',
    '- 整理链返回值不带 `core`／`creeds`（H311／H314 登记的缺口）⇒ 落盘前由 `carryCoreAndCreeds` 把读到的两段原样接回，',
    '  否则「整理一次＝把核心集写成空」，链尾永远看到空核心集。',
    '',
    '## 三、构造时间轴：升级 → 30 天后降级',
    '',
    `演示库：桩 \`F02-P1\` ＋ 5 条条目（\`${entryIds.join('、')}\`）＋ 一条够格的 creed（since＝T−40 天）＋ 空核心集。`,
    '',
    '| 时刻 | 动作 | 读数 |',
    '|---|---|---|',
    `| T＝${iso(now)} | maintainCore（promote） | promoted＝${JSON.stringify(promoted.promoted)}；core.creedIds＝${JSON.stringify(promotedDisk.core.creedIds)}；lastUsedAt＝${iso(promotedDisk.creeds.items[0].lastUsedAt)}；第二次写盘 verified=${String(promoted.write?.verified)} |`,
    `| T＋1 天＝${iso(now + DAY)} | maintainCore | changed=${String(idle.changed)}；promoted／demoted 空；第二次写盘＝${String(idle.write)} |`,
    `| T＋30 天＝${iso(now + 30 * DAY)} | maintainCore（demote） | demoted＝${JSON.stringify(dropped.demoted.map((item) => item.creedId))}；core.creedIds＝${JSON.stringify(droppedDisk.core.creedIds)}；status＝${droppedCreed.status}；demotedAt＝${iso(droppedCreed.demotedAt)} |`,
    '',
    `- 降级判据读数：\`lastUsedAt＋30×86400×1000 = ${String(now + 30 * DAY)} ≤ now = ${String(now + 30 * DAY)}\` ⇒ 正好达线也降（边界包含等号）。`,
    '- 信念本体没被删：`status` 仍 `standing`、`supports` 五条一条不动、`core.creedIds` 里去掉它。',
    '',
    '### 全链实跑（`closeDaypartAndPersist`，H309 录音回放，不新调模型）',
    '',
    `- 演示库：桩 \`F02-P1\`（5 条条目）＋ 一条够格 creed \`${chainEligible.id}\`（since＝收尾时刻−40 天）＋ 核心集里一条 31 天没用的 \`${staleCreed.id}\`；storeFile＝\`_tmp/h318/store-chain.json\`。`,
    `- 判定：tidy=${String(scheduleReadings.chain.reading.tidy)}；整理落盘：verified=${String(scheduleReadings.chain.write?.verified)}、entries=${String(scheduleReadings.chain.write?.entries)}。`,
    `- 链尾：changed=${String(scheduleReadings.chain.maintenance?.changed)}、promoted=${JSON.stringify(scheduleReadings.chain.maintenance?.promoted ?? [])}、demoted=${JSON.stringify((scheduleReadings.chain.maintenance?.demoted ?? []).map((item) => item.creedId))}。`,
    `- 第二次写盘：verified=${String(scheduleReadings.chain.maintenance?.write?.verified)}、回读一致=${String(scheduleReadings.chain.maintenance?.readBackEquals)}。`,
    `- 盘上核心集：\`${JSON.stringify(scheduleReadings.chainDisk?.core?.creedIds ?? null)}\`（＝升上去的那条；31 天没用的那条已掉，信念仍 standing）。`,
    '',
    '## 四、不接睡眠结算（这条约束的原文）',
    '',
    '派单 ③：「不接睡眠结算（h277 T9 钉死睡眠链内不许整理调用；报告里写明这句约束）」⇒',
    '本单**没有**把整理／核心维护接进 `sleep-settle*.ts`／`due-settlement.ts`；A7 逐文件 grep 复查。',
    '',
  ].join('\n'));
}

// ── A7 睡眠结算链不接整理 ───────────────────────────────────────────────────
{
  const sleepFiles = fs.readdirSync('app/src/core/subconscious').filter((name) => name.startsWith('sleep-settle'));
  const targets = [...sleepFiles.map((name) => `app/src/core/subconscious/${name}`), 'app/src/core/modules/due-settlement.ts'];
  const hits = [];
  for (const file of targets) {
    const body = fs.readFileSync(file, 'utf8');
    for (const needle of ['closeDaypartAndPersist', 'tidyDaypartSegments', 'tidyDaypartPersistingStore', 'maintainCore']) {
      if (body.includes(needle)) hits.push(`${file}｜${needle}`);
    }
  }
  check('A7 睡眠结算链里没有整理／核心维护调用（h277·T9 的约束照旧）', hits.length === 0, hits);
}

// ── A8 cost.json ────────────────────────────────────────────────────────────
{
  if (replay !== null) {
    const call = replay.calls[0];
    write('cost.json', `${JSON.stringify({
      schema: 'h318-growth-cost/1',
      what: '成长评价一次调用的花费（升核心那一刻发生一次；不是每次都发生）',
      model: replay.model,
      price: { inputMissPerM: 0.28, inputHitPerM: 0.028, outputPerM: 0.42, fxUsdCny: 7.1, unit: 'USD / 1M tokens' },
      priceSource: 'app/data/creed.json:cost.price（与 H288–H305 同源：DeepSeek 官方挂牌价折算读数，不是账单）',
      thisRun: {
        promptVersion: call.promptVersion,
        promptChars: call.promptChars,
        attempts: replay.evaluation.attempts,
        tokens: { inputMiss: call.usage.miss, inputHit: call.usage.hit, output: call.usage.out, reasoning: call.usage.reasoning },
        usd: call.usage.usd,
        cny: call.usage.cny,
        elapsedMs: call.ms,
      },
      frequency: {
        when: 'creed 升为核心的那一刻，一次（读数只留档；底色由 recomputeAffection 现算，没有「已应用」标记）',
        howOften: '升核心的门槛是 supports−counters ≥ 5 且 counters = 0 且持住 ≥ 30 天（≤5 条核心）⇒ 一个月量级的低频事件，不是每轮对话',
        perDay: '0（一天里通常一次都没有）；调度链尾 promote/demote 是纯函数，不产生调用',
      },
      replay: '_tmp/h318/replay.json',
    }, null, 2)}\n`);
    check('A8 cost.json 落盘且带单次花费＋频率说明',
      fs.existsSync(path.join(OUT, 'cost.json')) && readJson(path.join(OUT, 'cost.json')).thisRun.usd > 0);
  } else {
    check('A8 cost.json 落盘（缺 replay 时无法计算）', false, 'MISSING replay');
    write('cost.json', `${JSON.stringify({ status: 'MISSING replay.json' }, null, 2)}\n`);
  }
}

// ── A9 报告 ─────────────────────────────────────────────────────────────────
{
  const reportFile = 'app/reports/h318-growth-demote.md';
  const exists = fs.existsSync(reportFile);
  const lines = exists ? text(reportFile).split('\n').filter((line) => line.trim() !== '') : [];
  const report = exists ? text(reportFile) : '';
  check('A9 报告 app/reports/h318-growth-demote.md 存在且 ≤60 行', exists && lines.length <= 60, lines.length);
  const sections = ['成长评价', '底账', '下降', '调度', '结论'];
  const missing = sections.filter((section) => !report.includes(section));
  check('A9 报告五节齐（成长评价／底账差／下降三边界／调度／一句话结论）', missing.length === 0, missing);
}

// ── A10 既有自检与改前一致 ──────────────────────────────────────────────────
{
  const scripts = ['h311-topic-store-check.mjs', 'h313-e2e-chain.mjs', 'h317-generality-check.mjs'];
  const readings = [];
  for (const script of scripts) {
    const run = spawnSync(process.execPath, [`app/scripts/${script}`], { encoding: 'utf8' });
    const tail = String(run.stdout ?? '').trim().split('\n').filter((line) => line.includes('PASS') && line.includes('/')).slice(-1);
    readings.push({ script, code: run.status, line: tail.at(-1) ?? '' });
  }
  check('A10 既有自检与改前一致（h311 44/44、h313 29/29、h317 30/30〔R61b 起多一条按面判据〕，各自 exit 0）',
    readings.every((item) => item.code === 0), readings);
  check('A10 读数行照原样（44／29／30 全 PASS）',
    readings.every((item, index) => item.line.includes(['44/44', '29/29', '30/30'][index])), readings);
}

// ── A11 负控制（证明上面几条断言会红）────────────────────────────────────────
{
  const now = Date.parse('2026-12-01T00:00:00.000Z');
  const creed = Object.freeze({
    id: 'creed:A#1', peg: 'F02-P1', claim: '一句话', supports: Object.freeze([]), counters: Object.freeze([]),
    status: 'standing', since: now - 90 * DAY, lastUsedAt: now - 30 * DAY,
    omen: Object.freeze({ kind: '表态', at: now - 90 * DAY, segmentId: 'A#1' }), history: Object.freeze([]),
  });
  const pool = Object.freeze({ items: Object.freeze([creed]), guesses: Object.freeze([]), updatedAt: now });
  const core = Object.freeze({ creedIds: Object.freeze(['creed:A#1']), entryIds: Object.freeze([]), pegIds: Object.freeze([]), updatedAt: 0 });
  // ① 假的「永远不降」⇒ A5① 的两条断言都该红
  const fakeNever = { core, creeds: pool, demoted: [] };
  check('A11 负控制①：把判据换成「永远不降」⇒ A5① 的判据红（core 空、demoted 1 条这两条都不成立）',
    !(fakeNever.core.creedIds.length === 0 && fakeNever.demoted.length === 1), fakeNever);
  // ② 假的「查无此条当作已经掉了」⇒ A5③ 该红（真实现抛，假实现不抛）
  const fakeSkip = () => ({ core, creeds: pool, demoted: [] });
  const fakeMessage = thrownOf(() => fakeSkip());
  check('A11 负控制②：把「查无此条」洗成「已经掉了」⇒ A5③ 的报错判据红（拿不到报错原文）',
    !(fakeMessage !== null && fakeMessage.includes('creed:Z#9')), fakeMessage);
  // ③ 〔H319〕假的「拿上次结果再累加」⇒ A3 的幂等判据红
  const fakeAccumulate = (base, push) => ({ ...base, ...Object.fromEntries(Object.entries(push).map(([dim, value]) => [dim, (base[dim] ?? 0) + value])) });
  const accFirst = fakeAccumulate({ aff_trust: 0.2 }, { aff_trust: 0.1 });
  const accSecond = fakeAccumulate(accFirst, { aff_trust: 0.1 });
  check('A11 负控制③：把重算换成「拿上次结果再累加」⇒ A3 的幂等判据红（两次结果不同）',
    JSON.stringify(accFirst) !== JSON.stringify(accSecond), { accFirst, accSecond });
}

const total = pass + fail;
console.log('');
console.log(`H318 成长与降级自检：${String(pass)}/${String(total)} PASS`);
console.log('证据：_tmp/h318/growth.md｜demote.md｜schedule.md｜cost.json｜replay.json');
process.exit(fail === 0 ? 0 : 1);
