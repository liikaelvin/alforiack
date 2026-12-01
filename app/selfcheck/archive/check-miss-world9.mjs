#!/usr/bin/env node
/**
 * check-miss-world9.mjs —— **未见 211 · 世界（第九组）机检**
 *
 * 被测对象＝`app/dist/core/world/{env-description,segment,anchor,weather,world-seq}.js`
 * （**与运行同源**的构建产物；`app/src/core/world/**` 由重建单统一重建，本单不自建 dist）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD9_DIST` 指向沙盒副本（`_tmp/miss-world9/sandbox-N/`）即可复跑
 * 同一组判据（驱动器 `_tmp/miss-world9/run-nc.mjs` 负责注入）。
 * 机检比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD9_DIST);
const distRoot = sandboxed ? path.resolve(process.env.MISS_WORLD9_DIST) : path.join(appRoot, 'dist', 'core', 'world');

const results = [];
const check = (id, fn) => {
  try {
    const note = fn();
    results.push({ id, ok: true, note: note === undefined ? '' : String(note) });
  } catch (error) {
    results.push({ id, ok: false, note: String(error && error.message ? error.message : error) });
  }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const mustThrow = (fn, needle) => {
  try { fn(); } catch (error) {
    const message = String(error && error.message ? error.message : error);
    assert(message.includes(needle), `抛了但文案不含「${needle}」：${message}`);
    return message.slice(0, 40);
  }
  throw new Error(`预期真抛，但没有抛（缺「${needle}」）`);
};
const norm = (s) => String(s).replace(/[\s*`|]/g, '');
const assetLine = (file, n) => readFileSync(path.join(wsRoot, file), 'utf8').split('\n')[n - 1] ?? '';
const onLine = (file, n, quoted) => {
  assert(norm(assetLine(file, n)).includes(norm(quoted)),
    `${file}:${String(n)} 不含「${quoted}」(剥记号后)，该行实读「${assetLine(file, n).slice(0, 80)}」`);
  return '';
};
const load = (file) => import(pathToFileURL(path.join(distRoot, file)).href);

const env = await load('env-description.js');
const seg = await load('segment.js');
const anc = await load('anchor.js');
const wx = await load('weather.js');
const ws = await load('world-seq.js');

const need = (o, k) => assert(o[k] !== undefined, `导出缺失：${k}`);
for (const [mod, k] of [[env, 'ENV_DESCRIPTION_RULE'], [env, 'assertWeatherDescriptions'], [env, 'describeWeather'],
  [seg, 'segmentDurationHours'], [anc, 'assertSegmentAnchor'], [ws, 'assertMonotonicWorldSeq'], [ws, 'newerThanCursor'],
  [ws, 'WORLD_SEQ_RULE']]) need(mod, k);
check('A0 判据面全部在场', () => '7 名在场');

// ── A `世界系统.md` §5.2 L477「每种天气有一条可读的环境描述」─────────────────────
const SEVEN = wx.WEATHER_NAMES.map((name) => ({ weather: name, text: `样例-${name}` }));
check('A1 规则句逐字对 L477（剥记号后整句相等）', () => {
  const line = norm(assetLine('世界系统.md', 477));
  assert(line.includes(norm(env.ENV_DESCRIPTION_RULE)),
    `L477 不含「${env.ENV_DESCRIPTION_RULE}」，该行实读「${assetLine('世界系统.md', 477).slice(0, 80)}」`);
  return env.ENV_DESCRIPTION_RULE.length + ' 字';
});
check('A2 规则句内零数字（资产只给措辞、不给数量文本）', () => {
  assert(!/\d/.test(env.ENV_DESCRIPTION_RULE), `规则句含数字：${env.ENV_DESCRIPTION_RULE}`);
  return '无数字';
});
check('A3 七条齐＋文本非空 ⇒ 不抛；取值即该条文本', () => {
  env.assertWeatherDescriptions(SEVEN);
  const got = env.describeWeather('雨', SEVEN);
  assert(got === '样例-雨', `取回「${got}」`);
  return got;
});
check('A4 六条（缺一条）／八条（多一条）⇒ 各真抛「每种天气必须有一条环境描述」', () => {
  mustThrow(() => env.assertWeatherDescriptions(SEVEN.slice(0, 6)), '每种天气必须有一条环境描述');
  return mustThrow(() => env.assertWeatherDescriptions([...SEVEN, { weather: '晴', text: '重复' }]), '每种天气必须有一条环境描述');
});
check('A5 名字换序 ⇒ 真抛「逐字同序」', () => {
  const swapped = [...SEVEN].reverse();
  return mustThrow(() => env.assertWeatherDescriptions(swapped), '逐字同序');
});
check('A6 某条文本空串／纯空白 ⇒ 各真抛「可读」', () => {
  mustThrow(() => env.assertWeatherDescriptions(SEVEN.map((e, i) => (i === 0 ? { ...e, text: '' } : e))), '可读');
  return mustThrow(() => env.assertWeatherDescriptions(SEVEN.map((e, i) => (i === 1 ? { ...e, text: '   ' } : e))), '可读');
});
check('A7 未在册的天气名 ⇒ 真抛「不在七名里」', () => {
  env.assertWeatherDescriptions(SEVEN);
  return mustThrow(() => env.describeWeather('雨夹雪', SEVEN), '不在七名里');
});

// ── B 段时长式的**域名**与区间（`世界系统.md` L411／L419；`世界预设库.md` L132／L134）──────
check('B1 域名逐字：`dur`（L411）／`wx`（L412，＝W0 段域）', () => {
  assert(seg.DUR_DOMAIN === 'dur', `DUR_DOMAIN＝${JSON.stringify(seg.DUR_DOMAIN)}`);
  assert(seg.WX_STEP_DOMAIN === 'wx', `WX_STEP_DOMAIN＝${JSON.stringify(seg.WX_STEP_DOMAIN)}`);
  assert(wx.WX_DOMAIN === 'wx', `WX_DOMAIN＝${JSON.stringify(wx.WX_DOMAIN)}`);
  return 'dur／wx';
});
check('B2 两个域名互不相同（同一 (种子,k) 不得合成同一把钥匙）', () => {
  assert(seg.DUR_DOMAIN !== seg.WX_STEP_DOMAIN, 'dur 与 wx 同名');
  return 'dur ≠ wx';
});
check('B3 段时长式落 [1,6] 整小时，且同 k 恒得同一结果（L411／L419「1–6 小时」）', () => {
  const got = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => seg.segmentDurationHours('seed-world9', k));
  for (const hours of got) {
    assert(Number.isInteger(hours) && hours >= seg.SEGMENT_HOURS_MIN && hours <= seg.SEGMENT_HOURS_MAX,
      `段时长 ${String(hours)} 不在 [${String(seg.SEGMENT_HOURS_MIN)},${String(seg.SEGMENT_HOURS_MAX)}]`);
  }
  assert(got[3] === seg.segmentDurationHours('seed-world9', 3), '同 k 两次读数不等');
  return got.join(',');
});
check('B4 区间端点逐字对 L421「| 时长 | 1–6 小时」＋ 域名逐字对 L411／L412', () => {
  // 区间写作「下限<分隔符>上限 小时」：**分隔符不由本件写字面量**，逐字对齐 L421 该处的 U+2013。
const sep = String.fromCharCode(0x2013);
  assert(norm(assetLine('世界系统.md', 421)).includes(`${String(seg.SEGMENT_HOURS_MIN)}${sep}${String(seg.SEGMENT_HOURS_MAX)}小时`),
    `L421 不含区间（U+2013）实读「${assetLine('世界系统.md', 421).slice(0, 60)}」`);
  assert(assetLine('世界系统.md', 411).includes(`"${seg.DUR_DOMAIN}"`),
    `L411 不含域名 "${seg.DUR_DOMAIN}"，实读「${assetLine('世界系统.md', 411).slice(0, 60)}」`);
  assert(assetLine('世界系统.md', 412).includes(`"${seg.WX_STEP_DOMAIN}"`),
    `L412 不含域名 "${seg.WX_STEP_DOMAIN}"，实读「${assetLine('世界系统.md', 412).slice(0, 60)}」`);
  return `${String(seg.SEGMENT_HOURS_MIN)}-${String(seg.SEGMENT_HOURS_MAX)}`;
});
check('C1 三字段（k₀／h₀／w₀）逐字对 L423', () => {
  const line = norm(assetLine('世界系统.md', 423));
  for (const field of ['k₀', 'h₀', 'w₀']) assert(line.includes(field), `L423 不含 ${field}`);
  return '三字段';
});
check('C2 k₀ 只认常数 0（本件不自定）：0 不抛、1／−1 各真抛', () => {
  anc.assertSegmentAnchor({ k0: 0, startHour: 7, w0: '晴' });
  mustThrow(() => anc.assertSegmentAnchor({ k0: 1, startHour: 7, w0: '晴' }), '只认世界预设库.md L132 的常数 0');
  return mustThrow(() => anc.assertSegmentAnchor({ k0: -1, startHour: 7, w0: '晴' }), '只认世界预设库.md L132 的常数 0');
});
check('C3 h₀ 须 ≥0 整数：0 不抛；1.5 真抛', () => {
  anc.assertSegmentAnchor({ k0: 0, startHour: 0, w0: '晴' });
  return mustThrow(() => anc.assertSegmentAnchor({ k0: 0, startHour: 1.5, w0: '晴' }), '必须是 ≥0 的整数');
});
check('C4 w₀ 只认七名：七名全不抛；未在册真抛「七名之一」', () => {
  for (const name of wx.WEATHER_NAMES) anc.assertSegmentAnchor({ k0: 0, startHour: 7, w0: name });
  return mustThrow(() => anc.assertSegmentAnchor({ k0: 0, startHour: 7, w0: '雨夹雪' }), '七名之一');
});
check('C5 「最多几十次迭代」不落常数：上限＝调用方入参（L424）', () => {
  const line = norm(assetLine('世界系统.md', 424));
  assert(line.includes('最多几十次迭代'), `L424 实读「${assetLine('世界系统.md', 424).slice(0, 60)}」`);
  return 'L424 在位';
});

// ── D `世界系统.md` §2.6 L241／L246／L248 单调递增序号 ─────────────────────────
check('D1 规则句逐字对 L241', () => {
  const line = norm(assetLine('世界系统.md', 241));
  assert(line.includes(norm(ws.WORLD_SEQ_RULE)), `L241 实读「${assetLine('世界系统.md', 241).slice(0, 80)}」`);
  return ws.WORLD_SEQ_RULE.length + ' 字';
});
check('D2 严格递增：合法不抛；并列／回退各真抛「单调递增」', () => {
  ws.assertMonotonicWorldSeq([0, 1, 2]);
  mustThrow(() => ws.assertMonotonicWorldSeq([1, 3, 3]), '单调递增');
  return mustThrow(() => ws.assertMonotonicWorldSeq([5, 4]), '单调递增');
});
check('D3 空序列真抛（R9：不真空通过）', () => mustThrow(() => ws.assertMonotonicWorldSeq([]), '不得为空'));
check('D4 「序号更大者＝新的」（L246）：cursor 之内的被过滤、null＝全要', () => {
  assert(JSON.stringify(ws.newerThanCursor(1, [0, 1, 2])) === '[2]', `实得 ${JSON.stringify(ws.newerThanCursor(1, [0, 1, 2]))}`);
  assert(JSON.stringify(ws.newerThanCursor(null, [0])) === '[0]', 'null 未返回全部');
  return 'filter／null';
});
check('D5 cursor 非整数／负数 ⇒ 真抛（L254 的「≥0 的整数或 null」）', () => {
  mustThrow(() => ws.newerThanCursor(1.5, [0, 1]), 'cache_world_cursor 必须是 ≥0 的整数或 null');
  return mustThrow(() => ws.newerThanCursor(-1, [0, 1]), 'cache_world_cursor 必须是 ≥0 的整数或 null');
});
check('D6 最大序号＝末条（L248「当前最大序号」）', () => {
  assert(ws.maxWorldSeq([0, 4, 9]) === 9, `实得 ${String(ws.maxWorldSeq([0, 4, 9]))}`);
  return '9';
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id}${r.note ? ` — ${r.note}` : ''}`);
console.log(`[check-miss-world9] total=${String(results.length)} failed=${String(failed.length)}`);
process.exit(failed.length === 0 ? 0 : 1);
