/**
 * check-c-batch9 —— C 类第九批检件(修正三条 · 不动数值)
 *
 * 三条(与本批报告 `app/reports/impl-c-batch9.md` 一一对应):
 *   条目 1 `core/plugin/shell-template.ts`  —— `功能模块.md` §8.4 L279–L288 十行空壳的声明判据
 *   条目 2 `core/init/sentinel-block.ts`    —— `初始化清单.md` L284–L295 定界符哨兵(L294/L295 取最后一对)
 *   条目 3 `core/observable-dependency.ts`  —— `变量关系表.md` L290–L294 观测量八个 +「依赖输出文本」
 *
 * 每条判据先对**真模块**求值(期望 `true`),再用**同一判据**对**错形状桩**求值(期望 `false`);
 * 桩不报 `false` ⇒ 该行判 FAIL。单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录。
 */
import { SHELL_FIELDS, assertShellDeclaration, missingShellFields, shellViolations } from '../dist/core/plugin/shell-template.js';
import { blockFacts, findSentinelPairs, selectLastPair } from '../dist/core/init/sentinel-block.js';
import {
  OBSERVABLE_HOW_VALUES,
  OBSERVABLE_SPECS,
  assertObservableDependencies,
  observableViolations,
  specById,
} from '../dist/core/observable-dependency.js';

const results = [];
let failed = 0;

function check(id, name, fn) {
  let ok = false;
  let detail = '';
  try {
    const r = fn();
    ok = r === true;
    detail = ok ? '' : `⇒ ${JSON.stringify(r)}`;
  } catch (e) {
    detail = `⇒ THROW ${e && e.message ? e.message : String(e)}`;
  }
  results.push(`${ok ? 'PASS' : 'FAIL'} ${id} ${name} ${detail}`.trim());
  if (!ok) failed += 1;
}

/** 用同一判据量两遍:真件须 true,错形状桩须 false(桩报 true ⇒ 判据没牙齿)。 */
function both(fn, real, stub) {
  return fn(real) === true && fn(stub) === false;
}

// ── 条目 1:十行空壳 ──────────────────────────────────────────────────────────
const TEN = ['id', 'name', 'version', 'host_capability', 'reads', 'writes', 'supplies', 'mount_points', 'unmount_policy', 'failure_mode'];
const goodDecl = {
  fields: {
    id: 'weather', name: '天气', version: '0.1', host_capability: 'core',
    reads: ['emo_'], writes: ['plugin_weather'], supplies: 'fact',
    mount_points: ['on_tick'], unmount_policy: 'keep', failure_mode: '核心仍能跑',
  },
  forbiddenWrites: ['emo_pos_mass', 'aff_trust'],
};
const badDecl = {
  fields: { ...goodDecl.fields, host_capability: 'native', supplies: 'judgement', failure_mode: '' },
  forbiddenWrites: ['plugin_weather'],
};

/** 错形状桩:一行都没填 ⇒ 缺行数＝10。 */
const stubDecl = { fields: {}, forbiddenWrites: ['plugin_weather'] };

const saneDecl = {
  fields: { ...goodDecl.fields, host_capability: 'native' },
  forbiddenWrites: ['plugin_weather'],
};

function shellHasTeeth(d) {
  const missing = missingShellFields(d.fields);
  const bad = shellViolations(d);
  const threw = (() => {
    try {
      assertShellDeclaration(d);
      return false;
    } catch {
      return true;
    }
  })();
  return missing.length === 0 && bad.length === 0 && threw === false;
}

check('P1', '十行空壳:字段名与行序＝§8.4 L279–L288;合法声明零缺行零违例、断言器不抛', () =>
  both(shellHasTeeth, goodDecl, stubDecl) && SHELL_FIELDS.map((f) => f.field).join(',') === TEN.join(','));
check('P1b', '负控制:枚举外取值 + writes 核心状态量 + failure_mode 空 ⇒ 三类齐出且断言器真抛', () =>
  both(shellHasTeeth, goodDecl, saneDecl) &&
  (() => {
    const kinds = shellViolations(badDecl).map((b) => b.kind);
    const threw = (() => {
      try {
        assertShellDeclaration(badDecl);
        return false;
      } catch {
        return true;
      }
    })();
    return ['out-of-enum', 'core-state-write', 'failure-mode-empty'].every((k) => kinds.includes(k)) && threw === true;
  })());

// ── 条目 2:哨兵块(取最后一对)────────────────────────────────────────────────
const BEGIN = '<!-- BEGIN: INIT_PARAMS (29 rows, TSV, #-comments) -->';
const END = '<!-- END: INIT_PARAMS -->';
const realLines = [BEGIN, 'a\t1\tx', END, '散文里提到哨兵写法:', BEGIN, END, BEGIN, '# 注释', 'p1\t0.1\tq', 'p2\t0.2\tq', END];
const stubLines = [BEGIN, 'a\t1\tx', END];

function sentinelHasTeeth(o) {
  const pairs = findSentinelPairs(o.lines, BEGIN, END);
  const last = selectLastPair(pairs);
  const f = blockFacts(o.lines, BEGIN, END, 3);
  return (
    pairs.length === o.pairCount &&
    (last === null ? o.pairCount === 0 : last.beginLine === o.expectBegin) &&
    f.dataRowCount === o.expectRows &&
    f.duplicates.length === 0
  );
}

check('P2', '哨兵:L294「出现两次」⇒ 扫出 3 对;L295「取最后一对」⇒ 选中第 6(0 起)行那对;块内跳 `#` 行后数据 2 行', () =>
  both(sentinelHasTeeth, { lines: realLines, pairCount: 3, expectBegin: 6, expectRows: 2 }, { lines: realLines, pairCount: 1, expectBegin: 6, expectRows: 2 }) &&
  sentinelHasTeeth({ lines: realLines, pairCount: 3, expectBegin: 6, expectRows: 2 }) === true);
check('P2b', '负控制:桩只有一对 ⇒ 判据须读 false;空行表 ⇒ `chosen=null` 且 0 行(不推定)', () =>
  both(sentinelHasTeeth, { lines: realLines, pairCount: 3, expectBegin: 6, expectRows: 2 }, { lines: stubLines, pairCount: 3, expectBegin: 6, expectRows: 2 }) &&
  sentinelHasTeeth({ lines: stubLines, pairCount: 3, expectBegin: 5, expectRows: 2 }) === false &&
  blockFacts(realLines, BEGIN, END, 3).chosen.beginLine === 6 &&
  blockFacts(stubLines, BEGIN, END, 3).chosen.beginLine === 0 &&
  selectLastPair([]) === null &&
  blockFacts(['x'], BEGIN, END, 3).chosen === null &&
  blockFacts(['x'], BEGIN, END, 3).dataRowCount === 0);

// ── 条目 3:观测量八个 + 依赖输出文本 ─────────────────────────────────────────
const goodDeps = [
  { id: 'obs_probe_rate', readsOutputs: ['输出正文'], producedBy: ['输出正文', '会话记录'] },
  { id: 'obs_negative_duration', readsOutputs: ['输出正文'], producedBy: ['输出正文'] },
];
const badDeps = [
  { id: 'obs_probe_rate', readsOutputs: ['输出正文'], producedBy: [] },
  { id: 'obs_made_up', readsOutputs: ['输出正文'], producedBy: ['输出正文'] },
];

function observableHasTeeth(deps) {
  const bad = observableViolations(deps);
  const threw = (() => {
    try {
      assertObservableDependencies(deps);
      return false;
    } catch {
      return true;
    }
  })();
  return bad.length === 0 && threw === false;
}

check('P3', '登记八个量:八行全在册(含 `obs_retreat_recovery`)、判定方式取值＝「可计数/二分可判/可计时」;合法依赖零违例', () =>
  both(observableHasTeeth, goodDeps, badDeps) &&
  OBSERVABLE_SPECS.length === 8 &&
  OBSERVABLE_SPECS.every((s) => s.id.startsWith('obs_') && OBSERVABLE_HOW_VALUES.includes(s.how)) &&
  specById('obs_retreat_recovery') !== null &&
  specById('obs_not_in_table') === null);
check('P3b', '负控制:依赖悬空(读的文本没有产出方) + 不在册 id ⇒ 两类齐出且断言器真抛', () =>
  both(observableHasTeeth, goodDeps, [{ id: 'obs_probe_rate', readsOutputs: [], producedBy: [] }]) &&
  (() => {
    const kinds = observableViolations(badDeps).map((b) => b.kind);
    const threw = (() => {
      try {
        assertObservableDependencies(badDeps);
        return false;
      } catch {
        return true;
      }
    })();
    return kinds.includes('dependency-on-input-text') && kinds.includes('not-registered') && threw === true;
  })());

for (const line of results) console.log(`[check-c-batch9] ${line}`);
console.log(`[check-c-batch9] ${results.length - failed}/${results.length} 通过`);
process.exit(failed === 0 ? 0 : 1);
