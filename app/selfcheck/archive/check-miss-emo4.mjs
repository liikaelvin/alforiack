#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-emo4.mjs —— **未见211·情绪/感情（第五组）**的机检
 * （`task-miss-emo4`；单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * ## 它验的是「实现在不在」（不是「代码绿不绿」）
 * - **E1｜依恋两变量的「升／降」条件清单**（`定义层.md` L299／L301–L305／L308／L310–L314／
 *   L361／L363–L366／L369／L371–L378：**升＝满足任一、降＝全部满足**）；
 * - **E2｜「通用好感度」禁令 ＋ 两条不可互替的判据**（`定义层.md` L428／L430／L432–L433／
 *   L435–L436／L438：「输入必须按类型分流,而不是笼统加分」）；
 * - **E3｜输入类型分流表 9 行 ＋「可多属／可零属」**（`定义层.md` L548／L550／L552–L560／L562）。
 *
 * ## 引用逐行核（E1／E2／E3 都读资产原文）
 * 每条引用＝`文件:行号` ＋ 该行**必须**含的原样串；行号指向空行或串不在 ⇒ 直接 FAIL。
 *
 * ## 负控制（必须真报错）
 * N1 升／降组少一组 ⇒ 抛；N2 升组量词改成 `all` ⇒ 抛；N3 条目序号不从 1 连续 ⇒ 抛；
 * N4 条数与给定期望不符 ⇒ 抛；N5 `requirement` 改成另一句 ⇒ 抛；N6 两条判据指向同一变量 ⇒ 抛；
 * N7 输入面出现被禁的开关字段 ⇒ 抛；N8 分流表删一行（＝8 行）⇒ 抛；N9 影响的箭头与目标不同向 ⇒ 抛；
 * N10 分流表缺一个方向 ⇒ 抛；N11 查表外的输入类型 ⇒ 抛。
 *
 * 运行顺序（必须先构建 dist，或用 `MISS_EMO4_DIST` 指向已编好的产物根）：
 *   1) `<node> app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 *   2) `<node> app/selfcheck/check-miss-emo4.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（未构建 dist）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../../dist/', import.meta.url);
/** 产物根可用环境变量改指（`MISS_EMO4_DIST`）；默认仍是 `app/dist/`。 */
const DIST_DIR = process.env.MISS_EMO4_DIST === undefined || process.env.MISS_EMO4_DIST === ''
  ? DIST
  : new URL(`file:///${process.env.MISS_EMO4_DIST.replace(/\\/g, '/').replace(/^\/+/, '')}/`);
/** 资产正文在**工作区根**（＝`app/selfcheck/` 的上两级）。 */
const ASSETS = fileURLToPath(new URL('../../../', import.meta.url));

let rise;
let ban;
let routing;
try {
  rise = await import(new URL('core/numeric/attachment-rise-rules.js', DIST_DIR).href);
  ban = await import(new URL('core/numeric/favorability-ban.js', DIST_DIR).href);
  routing = await import(new URL('core/numeric/input-routing.js', DIST_DIR).href);
} catch (error) {
  console.error(
    `[check-miss-emo4] 前置不满足：无法加载 ${fileURLToPath(DIST_DIR)}（先跑 tsc -p app/tsconfig.build.json）— ${String(error?.message ?? error)}`,
  );
  process.exit(2);
}

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (run) => {
  try {
    run();
    return false;
  } catch (error) {
    return error instanceof Error;
  }
};

/** 读资产一行（1-based，越界 ⇒ 空串）。 */
const line = (file, n) => readFileSync(`${ASSETS}/${file}`, 'utf8').split(/\r?\n/)[n - 1] ?? '';
/** 引用一位点：该行非空且含原样串。 */
const cited = (file, n, text) => line(file, n).includes(text);
/** 一行里同时含两段原样串。 */
const cited2 = (file, n, a, b) => line(file, n).includes(a) && line(file, n).includes(b);

// ── E1 · 依恋两变量的「升／降」条件清单 ────────────────────────────────────────
check('E1a0 导出面存在（错误类／校验器）',
  typeof rise.AttachmentRiseRuleError === 'function' && typeof rise.assertAttachmentRiseGroups === 'function',
  'AttachmentRiseRuleError + assertAttachmentRiseGroups');
{
  const g = (id, direction) => ({
    coordinateId: id, direction, quantifier: direction === 'rise' ? 'any' : 'all',
    quantifierLine: 'L299', sourceLines: ['L301'],
    items: [{ index: 1, itemId: 'x', qty: 'q', sourceLine: 'L301', label: 'L' }],
  });
  const groups = [g('aff_attach_anx', 'rise'), g('aff_attach_anx', 'fall'), g('aff_attach_avo', 'rise'), g('aff_attach_avo', 'fall')];
  check('E1a 四组结构自检通过', rise.assertAttachmentRiseGroups(groups) === 4, '四组 → 4 条');
  check('E1a1 四组逐组对数（anx 3＋3；avo 3＋4）',
    rise.assertAttachmentRiseGroups([
      { ...groups[0], items: [1, 2, 3].map((i) => ({ index: i, itemId: `a${i}`, qty: 'q', sourceLine: 'L301', label: 'L' })) },
      { ...groups[1], items: [1, 2, 3].map((i) => ({ index: i, itemId: `b${i}`, qty: 'q', sourceLine: 'L310', label: 'L' })), sourceLines: ['L310'] },
      { ...groups[2], items: [1, 2, 3].map((i) => ({ index: i, itemId: `c${i}`, qty: 'q', sourceLine: 'L363', label: 'L' })), sourceLines: ['L363'] },
      { ...groups[3], items: [1, 2, 3, 4].map((i) => ({ index: i, itemId: `d${i}`, qty: 'q', sourceLine: 'L371', label: 'L' })), sourceLines: ['L371'] },
    ], { anx: { rise: 3, fall: 3 }, avo: { rise: 3, fall: 4 } }) === 13, '3+3+3+4=13');
  check('E1b 升／降量词成对（升 any／降 all）',
    JSON.stringify(rise.assertRiseFallAsymmetry(groups)) === JSON.stringify({ riseAny: 2, fallAll: 2 }),
    'riseAny 2 / fallAll 2');
}
check('E1c 引用在位 · anx 升（L299／L301／L303／L305）',
  cited('定义层.md', 299, '**升**(满足任一)') && cited('定义层.md', 301, '关系信号模糊或矛盾')
  && cited('定义层.md', 303, '参照物出现') && cited('定义层.md', 305, '个人自信受挫'),
  'L299/L301/L303/L305');
check('E1d 引用在位 · anx 降（L308「全部」＋L310／L312／L314）',
  cited2('定义层.md', 308, '**降**', '全部') && cited('定义层.md', 310, '关系信号的明确性与稳定性')
  && cited('定义层.md', 312, '个人价值被直接确认') && cited('定义层.md', 314, '持续一段时间'),
  'L308/L310/L312/L314');
check('E1e 引用在位 · avo 升（L361／L363／L365／L366）',
  cited('定义层.md', 361, '**升**(满足任一)') && cited('定义层.md', 363, '亲密请求被拒绝或惩罚')
  && cited('定义层.md', 365, '脆弱暴露后被用于攻击') && cited('定义层.md', 366, '被迫依赖但结果不确定'),
  'L361/L363/L365/L366');
check('E1f 引用在位 · avo 降四条（L369「全部」＋L371／L373／L376／L378）',
  cited2('定义层.md', 369, '**降**', '全部') && cited('定义层.md', 371, '正向关系事件反复出现')
  && cited('定义层.md', 373, '信任被建立') && cited('定义层.md', 376, '正向依赖体验')
  && cited('定义层.md', 378, '无法抑制'),
  'L369/L371/L373/L376/L378');

// ── E2 · 「通用好感度」禁令 ＋ 两条不可互替的判据 ──────────────────────────────
check('E2a0 导出面存在（禁令面／判据表／校验器）',
  typeof ban.FAVORABILITY_BAN === 'object' && Array.isArray(ban.AFFECTION_LOWER_NEEDS)
  && typeof ban.assertNoFavorabilitySwitch === 'function',
  'FAVORABILITY_BAN + AFFECTION_LOWER_NEEDS + assertNoFavorabilitySwitch');
check('E2a 禁令面自检通过（被禁词 ∈ 资产原样名）',
  ban.assertFavorabilityBan() === ban.FAVORABILITY_BAN.bannedFieldNames.length
  && ban.FAVORABILITY_BAN.bannedForm.includes('好感度 +1'),
  `被禁词 ${String(ban.FAVORABILITY_BAN.bannedFieldNames.length)} 个`);
check('E2b 两条判据指向两个不同变量（anx／avo）',
  ban.assertLowerNeedsPair() === 2
  && ban.AFFECTION_LOWER_NEEDS.map((n) => n.targetId).join(',') === 'aff_attach_anx,aff_attach_avo',
  'anx,avo');
check('E2c 「不能互相替代」判据通过',
  ban.assertNeedsNotInterchangeable() === 2 && ban.assertNeedsNotInterchangeable(ban.AFFECTION_LOWER_NEEDS) === 2,
  '两条互斥');
check('E2d 执行面：干净输入面不抛（返回条数）',
  ban.assertNoFavorabilitySwitch(['信号清晰度', '脆弱时刻被接住']) === 2,
  '返回 2');
check('E2e 引用在位 · 禁令（L428／L430／L432／L433）',
  cited('定义层.md', 428, '后果一:不能有"通用好感度"')
  && cited('定义层.md', 430, '不能当作一个通用的"好感度 +1"开关')
  && cited('定义层.md', 432, '做一个单一好感度,任何正向互动都加一点')
  && cited('定义层.md', 433, '在机制上就是错的'),
  'L428/L430/L432/L433');
check('E2f 引用在位 · 两条判据与「不可互替」（L435／L436／L438）',
  cited('定义层.md', 435, '明确的、指向她存在价值的确认')
  && cited('定义层.md', 436, '在脆弱时刻反复被安全地接住')
  && cited('定义层.md', 438, '两者不能互相替代'),
  'L435/L436/L438');

// ── E3 · 输入类型分流表 9 行 ＋「可多属／可零属」 ─────────────────────────────
check('E3a0 导出面存在（表／读法／校验器）',
  Array.isArray(routing.INPUT_ROUTING_ROWS) && typeof routing.assertInputRoutingTable === 'function'
  && routing.INPUT_ROUTING_COLUMNS.length === 2,
  '表 + 校验器 + 两列表头');
check('E3a 表自检通过（恰九行）', routing.assertInputRoutingTable() === 9, '9 行');
check('E3b 覆盖自检：两变量各有升有降',
  JSON.stringify(routing.assertRoutingCoverage()) === JSON.stringify({ anx: 4, avo: 5 }),
  'anx 4 行 / avo 5 行');
check('E3c 每行的「影响」格与目标＋方向同向（逐行）',
  routing.INPUT_ROUTING_ROWS.every((row) => row.effect.endsWith(row.targetId === 'aff_attach_anx' ? '焦虑' : '回避')),
  '9/9 同向');
check('E3d 查表：在表内返回目标、表外真抛',
  routing.primaryTargets('信任的建立').join(',') === 'aff_attach_avo'
  && throws(() => routing.primaryTargets('一顿好饭')),
  'in-table ok / out-of-table throws');
check('E3e 「可多属／可零属」口径（L562 原样）',
  routing.INPUT_ROUTING_READING.multiClassAllowed === true && routing.INPUT_ROUTING_READING.zeroClassAllowed === true
  && routing.INPUT_ROUTING_READING.note === '同一件事可能同时属于多类,也可能一类都不属于。',
  'multiClass=true / zeroClass=true');
check('E3f 引用在位 · 表头与九行（L548／L550／L552／L556／L557／L560）',
  cited('定义层.md', 548, '每条输入都要先判断它属于哪一类')
  && cited('定义层.md', 550, '| 输入类型 | 影响 |')
  && cited('定义层.md', 552, '↓ 焦虑') && cited('定义层.md', 556, '在脆弱时刻被安全接住')
  && cited('定义层.md', 557, '↑ 焦虑') && cited('定义层.md', 560, '脆弱暴露后被用于攻击'),
  'L548/L550/L552/L556/L557/L560');
check('E3g 引用在位 · 「可多属／可零属」那一句（L562）',
  cited('定义层.md', 562, '同一件事可能同时属于多类,也可能一类都不属于'),
  'L562');

// ── 负控制（必须真报错） ─────────────────────────────────────────────────────
const okGroup = (id, direction, items) => ({
  coordinateId: id, direction, quantifier: direction === 'rise' ? 'any' : 'all',
  quantifierLine: 'L299', sourceLines: items.map((it) => it.sourceLine), items,
});
const item = (index, id, sourceLine = 'L301') => ({ index, itemId: id, qty: 'q', sourceLine, label: 'L' });
const base = () => [
  okGroup('aff_attach_anx', 'rise', [item(1, 'a1'), item(2, 'a2'), item(3, 'a3')]),
  okGroup('aff_attach_anx', 'fall', [item(1, 'b1', 'L310')]),
  okGroup('aff_attach_avo', 'rise', [item(1, 'c1', 'L363')]),
  okGroup('aff_attach_avo', 'fall', [item(1, 'd1', 'L371')]),
];
check('N1 升／降组少一组 ⇒ 抛', throws(() => rise.assertAttachmentRiseGroups(base().slice(0, 3))), '3 组');
check('N2 升组量词改成 all ⇒ 抛',
  throws(() => rise.assertAttachmentRiseGroups(base().map((g) => (g.direction === 'rise' ? { ...g, quantifier: 'all' } : g)))),
  '量词错');
check('N3 条目序号不从 1 连续 ⇒ 抛',
  throws(() => rise.assertAttachmentRiseGroups(base().map((g, i) => (i === 0 ? { ...g, items: [item(1, 'a1'), item(3, 'a2'), item(4, 'a3')] } : g)))),
  '序号 1,3,4');
check('N4 条数与给定期望不符 ⇒ 抛',
  throws(() => rise.assertAttachmentRiseGroups(base(), { anx: { rise: 5, fall: 1 }, avo: { rise: 1, fall: 1 } })),
  '期望 5≠3');
check('N5 requirement 改成另一句 ⇒ 抛',
  throws(() => ban.assertFavorabilityBan({ ...ban.FAVORABILITY_BAN, requirement: '随便写点什么' })),
  'requirement 不符');
check('N6 两条判据指向同一变量 ⇒ 抛',
  throws(() => ban.assertLowerNeedsPair(ban.AFFECTION_LOWER_NEEDS.map((n) => ({ ...n, targetId: 'aff_attach_anx' })))),
  'anx/anx');
check('N7 输入面出现被禁的开关字段 ⇒ 抛',
  throws(() => ban.assertNoFavorabilitySwitch(['好感度', '信号清晰度'])),
  '含「好感度」');
check('N8 分流表删一行（8 行）⇒ 抛',
  throws(() => routing.assertInputRoutingTable(routing.INPUT_ROUTING_ROWS.slice(0, 8))),
  '8 行');
check('N9 影响的箭头与目标不同向 ⇒ 抛',
  throws(() => routing.assertInputRoutingTable(routing.INPUT_ROUTING_ROWS.map((row, i) => (i === 0 ? { ...row, effect: '↑ 焦虑' } : row)))),
  '首行被翻转');
check('N10 分流表缺一个方向 ⇒ 抛',
  throws(() => routing.assertRoutingCoverage(routing.INPUT_ROUTING_ROWS.filter((row) => row.direction !== 'up'))),
  '缺 up');
check('N11 查表外的输入类型 ⇒ 抛',
  throws(() => routing.primaryTargets('表外的输入类型')), '不推定');

// ── 汇总 ─────────────────────────────────────────────────────────────────────
const failed = results.filter((result) => !result.ok);
if (failed.length > 0) {
  console.error(`[check-miss-emo4] ${String(results.length - failed.length)}/${String(results.length)} passed`);
  for (const result of failed) {
    console.error(`  ✗ ${result.name} —— ${String(result.detail)}`);
  }
  process.exit(1);
}
console.log(`[check-miss-emo4] ${String(results.length)}/${String(results.length)} passed`);
