#!/usr/bin/env node
/**
 * app/selfcheck/check-batch-init.mjs —— **成批：init 模块「部分实现」13 条**（单进程；只读）
 *
 * 清单即脚本（`team/spec-datum-discipline.md` §11）：本件枚举＋断言＋负控制**合一份**，
 * 枚举口径＝源片 `app/reports/design-code-init-list.md` 对账表里三态「部分」的全部行
 * （条数与主表 `design-code-pending-master.md` IL 行 `P 13` 对齐；枚举读数见 `_tmp/batch-init/enum.mjs`）。
 *
 * 被测＝`app/src/core/init/**` 源件（**直接读源** `.ts`，用项目自带 `typescript` 去型别；不读 `dist`）
 *      ＋ 只读数据件 `app/data/parameters.json`、`术语表.md`、`初始化清单.md`、`app/src/core/compile/scope.ts`。
 * 每条＝① 资产锚（该条原句在资产里**恰 1 命中**）② 落点断言（源件守卫／数据件对账）③ 负控制（坏样本**必须真抛**）。
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足／负控制未响（判据作废）。
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const app = join(here, '..');
const root = join(app, '..');
const ts = createRequire(import.meta.url)('typescript');

const WANT = (n) => (n.startsWith('compile/') ? `core/${n}.ts` : `core/init/${n}.ts`);
const readSource = (rel) => {
  try {
    return readFileSync(join(app, 'src', rel), 'utf8');
  } catch (err) {
    console.error(`[check-batch-init] 前置不满足：读不到 ${rel}（${err.message}）`);
    process.exit(2);
  }
};
const readText = (rel) => {
  try {
    return readFileSync(join(root, rel), 'utf8');
  } catch (err) {
    console.error(`[check-batch-init] 前置不满足：读不到 ${rel}（${err.message}）`);
    process.exit(2);
  }
};
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const transpile = (code) =>
  ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;

/** 载入一个源件；`deps` 把同目录依赖的相对说明符换成已就绪的 data URL（data: 无解析基址）。 */
async function loadModule(name, deps = {}) {
  let code = readSource(WANT(name));
  const js = transpile(code);
  let out = js;
  for (const [spec, url] of Object.entries(deps)) {
    if (!js.includes(`'${spec}'`)) {
      console.error(`[check-batch-init] 前置不满足：${name}.ts 里找不到依赖说明符 ${spec}`);
      process.exit(2);
    }
    out = out.split(`'${spec}'`).join(JSON.stringify(url));
  }
  return import(toUrl(out));
}

const fails = [];
const ncMissed = [];
const notes = [];
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (err) {
    return err.message || String(err);
  }
};

// ── 载入 ──────────────────────────────────────────────────────────────
const paramCount = await loadModule('initial-param-count');
const depCountUrl = toUrl(transpile(readSource(WANT('initial-param-count'))));
const reco = await loadModule('param-rows-reconcile', { './initial-param-count.js': depCountUrl });
const mods = {};
for (const n of [
  'init-flow-steps',
  'world-preset-products',
  'start-time-anchor',
  'memory-libraries-initial',
  'initial-memory-marks',
  'first-recall-route',
  'baseline-snapshot',
  'param-id-registry-state',
  'glossary-single-registry',
]) {
  mods[n] = await loadModule(n);
}
const scope = await loadModule('compile/scope');

const asset = readText('初始化清单.md');
const glossary = readText('术语表.md');
let paramsJson;
try {
  paramsJson = JSON.parse(readText('app/data/parameters.json'));
} catch (err) {
  console.error(`[check-batch-init] 前置不满足：parameters.json 解析失败（${err.message}）`);
  process.exit(2);
}
const rows = paramsJson.parameters;
const worldIds = paramsJson._counts?.enumParams ?? [];
const RULE_IDS = scope.RULE_PARAM_IDS;

// ── 工具 ──────────────────────────────────────────────────────────────
const hits = (hay, needle) => hay.split(needle).length - 1;
const anchor = (id, needle) => {
  const n = hits(asset, needle);
  notes.push(`${id} 资产锚「${needle}」命中 ${n}`);
  if (n !== 1) fails.push(`${id}：资产锚须恰 1 命中，实得 ${n}（内容锚不许放宽）`);
};
/** 一条判据：ok() 正跑；bad() 是坏样本，**必须真抛**，否则判据作废。 */
const judge = (id, ok, bad) => {
  try {
    ok();
  } catch (err) {
    fails.push(`${id} 正跑抛错：${err.message}`);
  }
  const caught = throws(bad);
  if (caught === null) ncMissed.push(`${id}：负控制未响（坏样本被静默接受）`);
  else notes.push(`${id} 负控制已红：${caught}`);
};
const clone = (o) => JSON.parse(JSON.stringify(o));

// ── 13 条（顺序即枚举序号；源件行号见枚举读数）────────────────────────
// 1 · §二 29 项基础值（L35）
anchor('P1', '| **一 · 她** | 29 项基础值');
judge(
  'P1',
  () => {
    reco.assertSixGroupCounts(rows);
    reco.assertRowTotals(rows, RULE_IDS, worldIds);
  },
  () => reco.assertRowTotals(rows.slice(0, -1), RULE_IDS, worldIds),
);

// 2 · §3.2 区域配置／景观配置／天气集合（L82–L84）
anchor('P2', '| **区域配置** | 一个');
const goodPreset = () => ({
  区域配置: {
    住所: { name: '住处', has: '一张床' },
    过渡空间: { name: '巷口', has: '一盏路灯' },
  },
  景观配置: ['一条河'],
  天气集合: ['晴'],
});
judge(
  'P2',
  () => mods['world-preset-products'].assertPresetProducts(goodPreset()),
  () => {
    const bad = goodPreset();
    delete bad.天气集合;
    mods['world-preset-products'].assertPresetProducts(bad);
  },
);

// 3 · §3.2 起始日期与时刻 ⇒ k₀／h₀（L80）
anchor('P3', '| **起始日期与时刻** | 决定 `k₀` 与 `h₀`');
const STA = mods['start-time-anchor'];
judge(
  'P3',
  () => {
    STA.assertStartTimeInput({ 起始日期: '第 1 天', 时刻: '08:00' });
    if (STA.START_TIME_DERIVES.join('／') !== 'k₀／h₀') throw new Error(`派生目标须是 k₀／h₀，实得 ${STA.START_TIME_DERIVES.join('／')}`);
  },
  () => STA.assertStartTimeInput({ 起始日期: '第 1 天' }),
);

// 4 · §3.3 四类记忆库初值（L95）
anchor('P4', '| **四类记忆库的初值** | 用户选 + 档案展开(见 §四)');
const MLB = mods['memory-libraries-initial'];
judge(
  'P4',
  () => {
    for (const r of MLB.MEMORY_LIBRARY_INITIAL_ROWS) MLB.assertLibraryInitialSource(r.library, r.source);
    if (MLB.MEMORY_LIBRARY_INITIAL_ROWS.length !== 4) throw new Error(`四类记忆库须 4 行，实得 ${MLB.MEMORY_LIBRARY_INITIAL_ROWS.length}`);
  },
  () => MLB.assertLibraryInitialSource(MLB.MEMORY_LIBRARY_INITIAL_ROWS[0].library, '随便'),
);

// 5 · §3.3 日记库为空（L98）
anchor('P5', '| **日记库** | **空** —— 她没有昨天');
judge(
  'P5',
  () => MLB.assertDiaryLibraryEmptyAtInit([]),
  () => MLB.assertDiaryLibraryEmptyAtInit([{ id: 'd1' }]),
);

// 6 · §5.2 初始记忆不带情绪指纹（L218）
anchor('P6', '**初始记忆不带的** | **情绪指纹**');
const IMM = mods['initial-memory-marks'];
judge(
  'P6',
  () => {
    const m = IMM.assertInitialMemoryMarks({ 初始激活值: IMM.INITIAL_MEMORY_CARRIES });
    if (IMM.INITIAL_MEMORY_NOT_CARRIES !== '情绪指纹') throw new Error(`不带项须是「情绪指纹」，实得「${IMM.INITIAL_MEMORY_NOT_CARRIES}」`);
    if (m === null || typeof m !== 'object') throw new Error('断言须回交记忆标记对象');
  },
  () => IMM.assertInitialMemoryMarks({ 初始激活值: IMM.INITIAL_MEMORY_CARRIES, 情绪指纹: '喜' }),
);

// 7 · §5.2 「第一次想起」＝日记的重读（L222–L223）
anchor('P7', '"重读"与"第一次想起"是同一条路');
const FRR = mods['first-recall-route'];
judge(
  'P7',
  () => {
    FRR.assertFirstRecallRoute(FRR.FIRST_RECALL_ROUTE);
    FRR.assertRereadSteps(FRR.REREAD_STEPS, FRR.REREAD_EXIT);
  },
  () => FRR.assertFirstRecallRoute('新建'),
);

// 8 · §3.4／§5.4 落基线（L131、L266–L271）
anchor('P8', '**缓存的当前值 = 基线值。**');
const BS = mods['baseline-snapshot'];
judge(
  'P8',
  () => {
    if (BS.BASELINE_TARGETS.length !== 4) throw new Error(`落基线须恰 4 行，实得 ${BS.BASELINE_TARGETS.length}`);
    if (BS.BASELINE_SNAPSHOT_CALLERS.length !== 2) throw new Error(`调用者须恰 2 名，实得 ${BS.BASELINE_SNAPSHOT_CALLERS.length}`);
    for (const t of BS.BASELINE_TARGETS) BS.assertBaselineSnapshot({ caller: '初始化', current: t.current, written: t.landsOn });
  },
  () => BS.assertBaselineSnapshot({ caller: '初始化', current: BS.BASELINE_TARGETS[0].current, written: '随便写一个' }),
);

// 9 · §四 七步（L163–L171）
anchor('P9', '| **三 · 她的世界** | **选项 + 种子**');
const IFS = mods['init-flow-steps'];
judge(
  'P9',
  () => {
    IFS.assertInitFlowSteps(IFS.INIT_FLOW_STEPS);
    if (IFS.INIT_FLOW_STEPS.length !== 7) throw new Error(`§四 须 7 步，实得 ${IFS.INIT_FLOW_STEPS.length}`);
  },
  () => IFS.assertInitFlowSteps(IFS.INIT_FLOW_STEPS.slice(0, 6)),
);

// 10 · §5.5.2 同名常量 INITIAL_PARAM_COUNT 现为 31（L299 写 29）
anchor('P10', '`INITIAL_PARAM_COUNT` = **29**');
const counts = {
  codeTotal: scope.INITIAL_PARAM_COUNT,
  codeDerivedFromArchive: scope.DERIVED_FROM_ARCHIVE_COUNT,
  production: scope.PRODUCTION_COUNT,
  framework: scope.FRAMEWORK_CONSTANT_COUNT,
  worldIds,
};
judge(
  'P10',
  () => reco.assertParamCountNameClash(counts),
  () => reco.assertParamCountNameClash({ ...counts, codeTotal: counts.codeTotal - 1 }),
);

// 11 · §5.5.2 六组分组计数 6+3+10+4+5+1＝29（L303）
anchor('P11', '**分组计数**(六组 = 29)');
judge(
  'P11',
  () => {
    const got = reco.assertSixGroupCounts(rows);
    const sum = paramCount.INITIAL_PARAM_GROUPS.reduce((a, g) => a + g.count, 0);
    if (sum !== paramCount.ASSET_INITIAL_PARAM_COUNT) throw new Error(`六组之和须 ${paramCount.ASSET_INITIAL_PARAM_COUNT}，实得 ${sum}`);
    notes.push(`P11 组名别名：${Object.entries(reco.ASSET_GROUP_ALIAS).map(([k, v]) => `${k}→${v}`).join('／')}；数据件实得 ${JSON.stringify(got)}`);
  },
  () => {
    const bad = clone(rows);
    bad[19].group = '漂移分维'; // 数据件 #20 写作「动力学」，改成资产名 ⇒ 别名映射被绕过，应红
    reco.assertSixGroupCounts(bad);
  },
);

// 12 · §5.5.3 第 2 列「填了 16 行，剩 13 行 (待补登)」（L338、L346）
anchor('P12', '剩 13 行是 `(待补登)`');
const REG = mods['param-id-registry-state'];
judge(
  'P12',
  () => {
    REG.assertIdRegistryTotals(REG.ID_REGISTRY_FILLED_GROUPS, REG.ID_REGISTRY_PENDING_GROUPS);
    REG.assertIdRegistryGroups(REG.ID_REGISTRY_FILLED_GROUPS, REG.ID_REGISTRY_PENDING_GROUPS);
  },
  () => REG.assertIdRegistryTotals(REG.ID_REGISTRY_FILLED_GROUPS, [...REG.ID_REGISTRY_PENDING_GROUPS, { name: '多一组', count: 1 }]),
);

// 13 · §5.5.3 标识符必须能追到 `术语表.md` 一行（L340–L341）
anchor('P13', '标识符必须**能追到 `术语表.md` 的一行**');
judge(
  'P13',
  () => {
    reco.assertUndocumentedAuthorities(rows);
    const t = reco.assertIdTraceability(rows, glossary);
    notes.push(`P13 可追 ${t.traceable} 项／追不到 ${t.untraceable.length} 项（${t.untraceable.join('、')}）`);
  },
  () => reco.assertIdTraceability(rows, `${glossary}\n| 补一行 | \`addr_threshold_anx\` |`),
);

// ── 读数 ──────────────────────────────────────────────────────────────
console.log('[check-batch-init] 读数：');
for (const l of notes) console.log(`  · ${l}`);
console.log(`[check-batch-init] 13 条：断言失败 ${fails.length} 条；负控制未响 ${ncMissed.length} 条`);
for (const f of fails) console.log(`  FAIL ${f}`);
for (const m of ncMissed) console.log(`  NC   ${m}`);
if (ncMissed.length > 0) {
  console.log('[check-batch-init] 判据作废（负控制未响 ⇒ 该条断言无效）');
  process.exit(2);
}
console.log(`[check-batch-init] ${fails.length === 0 ? 'PASS' : 'FAIL'}｜13／13 条逐条锚＋断言＋负控制`);
process.exitCode = fails.length === 0 ? 0 : 1;
