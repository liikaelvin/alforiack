#!/usr/bin/env node
/**
 * check-layer-capabilities.mjs —— `task-135` 独立复核仪器（verifier 自建；**不引** `check-layer-capabilities.mjs`）
 * 冻结判据：①五层档位＝5 且与**独立硬编码**期望逐层一致 ②超档位 ⇒ **可见拒绝**（code not-your-layer、理由含「这不归插件管」）
 *   且**与次元壁拒绝语义分开** ③档位内请求不被拦 ④服务端写入口仍恰 5 ⑤两条负控制真报错
 *   ⑥三态＋每步断解析数>0（DF-013）＋推读/实跑分开（DF-010）
 * 单进程；不 spawn。
 * 用法：node check-layer-capabilities.mjs [--mode=real|nc-relax|nc-silent] [--override-table=..] [--record=..]
 * 退出码：0 全过 · 1 有 FAIL · 3 有步骤无效
 */
import { readFileSync, existsSync } from 'node:fs';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const eq = argv.find((a) => a.startsWith(`--${k}=`));
  if (eq !== undefined) return eq.slice(k.length + 3);
  const i = argv.indexOf(`--${k}`);
  const v = i === -1 ? undefined : argv[i + 1];
  return v === undefined || v.startsWith('--') ? d : v;
};
const mode = opt('mode', 'real');
const P_REC = opt('record', `${WS}/app/data/stage133-layer-capabilities.json`);
const P_SRC = opt('src', `${WS}/app/src/core/plugin/layer-capabilities.ts`);
const P_TABLE = opt('override-table', undefined);

// ── 独立硬编码期望（**不从实现 import**；来源＝spec-plugin-permissions §7.1 的档位格）──
const EXPECT = {
  表达层: ['呈报'],
  记忆层: ['记忆写入'],
  日记层: ['日记写入'],
  世界层: ['世界参数写入（她是谁的面）'],
  感知层: ['可能注意到'],
};
const EXPECT_COUNT = 5;
const EXPECT_CODE = 'not-your-layer';
const REFUSAL_PHRASE = '这不归插件管';

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const B = (v) => (v ? 'PASS' : 'FAIL');

const lc = await import(`file:///${WS}/app/dist/core/plugin/layer-capabilities.js`);
const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);

// ── ① 五层档位＝5 且逐层一致（实现侧 vs 我的硬编码期望） ──
const actual = lc.LAYER_CAPABILITIES ?? {};
const actKeys = Object.keys(actual);
const srcText = existsSync(P_SRC) ? readFileSync(P_SRC, 'utf8') : '';
const srcLayers = [...srcText.matchAll(/^\s{2}(表达层|记忆层|日记层|世界层|感知层):/gm)].map((m) => m[1]);
let override = null;
if (P_TABLE !== undefined && mode === 'nc-relax') override = JSON.parse(readFileSync(P_TABLE, 'utf8'));
const effective = override !== null ? override : actual;
const rows = Object.keys(EXPECT).map((k) => ({ k, exp: EXPECT[k], got: effective[k] ?? null, same: JSON.stringify(EXPECT[k]) === JSON.stringify(effective[k] ?? null) }));
const countOk = lc.LAYER_CAPABILITY_COUNT === EXPECT_COUNT && actKeys.length === EXPECT_COUNT;
const allSame = rows.length === 5 && rows.every((r) => r.same);
push('① 五层档位＝5 且逐层与硬编码期望一致', countOk && allSame && srcLayers.length === 5 ? 'PASS' : 'FAIL',
  `解析数：实现表键=${String(actKeys.length)}／源码层名=${String(srcLayers.length)}／LAYER_CAPABILITY_COUNT=${String(lc.LAYER_CAPABILITY_COUNT)}（期望 ${String(EXPECT_COUNT)}）｜逐层：${rows.map((r) => `${r.k}${r.same ? '✓' : '✗'}`).join(' ')}${override !== null ? '（NC：注入放宽表）' : ''}`);

// ── ② 超档位 ⇒ 可见拒绝（code ＋ 理由句）＋ 与次元壁语义分开 ──
const codeOk = lc.NOT_YOUR_LAYER_CODE === EXPECT_CODE;
let rec = null;
try { rec = JSON.parse(readFileSync(P_REC, 'utf8')); } catch (e) { /* */ }
let refusals = [];
if (rec === null) push('② 输入', '无效', `留档缺失/不可解析：${P_REC}`);
else {
  refusals = Array.isArray(rec.refusals) ? rec.refusals : [];
  if (mode === 'nc-silent') refusals = refusals.map((r) => ({ ...r, code: '', visibleReason: '' }));  // 负控制：静默拒绝
  const bad = refusals.filter((r) => r.code !== EXPECT_CODE || !String(r.visibleReason ?? '').includes(REFUSAL_PHRASE) || r.landed !== false);
  // 次元壁语义分开：壁的拒绝文案不含「这不归插件管」，且其 code 不同
  const wall = await import(`file:///${WS}/app/dist/core/protection/dimension-wall.js`);
  const wallProbe = wall.crossDimensionWall({ category: '跨次元', payload: 'x' });
  const wallSeparate = wallProbe.code !== EXPECT_CODE && !String(wallProbe.reason ?? '').includes(REFUSAL_PHRASE);
  push('② 超档位 ⇒ 可见拒绝（且与次元壁分开）', codeOk && refusals.length > 0 && bad.length === 0 && wallSeparate ? 'PASS' : 'FAIL',
    `拒绝码常量=${JSON.stringify(lc.NOT_YOUR_LAYER_CODE)}（期望 ${EXPECT_CODE}）｜留档 refusals（解析数=${String(refusals.length)}）不合规=${JSON.stringify(bad.map((r) => `${r.layer}:${r.code}`))}｜次元壁拒绝码=${JSON.stringify(wallProbe.code)}、其理由含「${REFUSAL_PHRASE}」=${String(String(wallProbe.reason ?? '').includes(REFUSAL_PHRASE))}（须 false＝语义分开）${mode === 'nc-silent' ? '（NC：注入静默拒绝）' : ''}`);

  // ── ③ 档位内请求不被拦（逐层逐条实算 ＋ 留档 intakes 落地） ──
  const pairs = Object.entries(EXPECT).flatMap(([layer, kinds]) => kinds.map((k) => ({ layer, k, ok: lc.capabilityOf(layer, k) === true })));
  const intakes = Array.isArray(rec.intakes) ? rec.intakes : [];
  const inTierLanded = intakes.filter((i) => i.allowed === true).every((i) => i.landed !== false);
  push('③ 档位内请求不被拦', pairs.length === 5 && pairs.every((p) => p.ok) && intakes.length > 0 && inTierLanded ? 'PASS' : 'FAIL',
    `逐层实算（解析数=${String(pairs.length)}）：${pairs.map((p) => `${p.layer}/${p.k}=${p.ok ? '通' : '**拦**'}`).join(' ')}｜留档 intakes（解析数=${String(intakes.length)}）在档位内者全部落地=${String(inTierLanded)}`);
}

// ── ④ 服务端写入口仍恰 5 ──
const W = [...ui.WRITE_ACTIONS];
const EXPECT_W = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
push('④ 服务端写入口仍恰 5 条、其它 0', W.length === 5 && EXPECT_W.every((w) => W.includes(w)) ? 'PASS' : 'FAIL', `解析数=${String(W.length)}｜[${W.join(', ')}]`);

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
