#!/usr/bin/env node
/**
 * app/selfcheck/check-layer-capabilities.mjs —— **逐层能力档位的机检**（`task-133`；单进程；R-005）
 *
 * ## 判据（动手前冻结；每步先断言解析数 >0，否则该步判无效 —— `DF-013`）
 * ① **五层档位＝5 条**（且每层档位非空）；
 * ② **超档位请求 ⇒ 拒绝可见**：`landed=false` ＋ 拒绝码 `not-your-layer` ＋ 理由文本非空
 *    （理由须体现"**这不归插件管**"这一语义）；
 * ③ **不当第二道过滤**：**档位内**请求不得被档位拦（读数须为"接受/无通路"）；
 * ④ **服务端写入口仍恰 5 条**（本单不新增写入口）。
 *
 * ## 负控制（两条，必须真报错）
 * - **NC1** 把某层档位**放宽一条**（伪造留档：给表达层加上"记忆写入"）⇒ 本检查 **FAIL**；
 * - **NC2** 把拒绝做成**静默**（伪造留档：`code` 置空）⇒ 本检查 **FAIL**。
 *
 * 用法：`node app/selfcheck/check-layer-capabilities.mjs [--record <留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/stage133-layer-capabilities.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

/** **独立硬编码的期望档位**（不从实现读；依据 `spec-plugin-permissions.md` §7.1 第 74–78 行）。 */
const EXPECTED_TIERS = {
  表达层: ['呈报'],
  记忆层: ['记忆写入'],
  日记层: ['日记写入'],
  世界层: ['世界参数写入（她是谁的面）'],
  感知层: ['可能注意到'],
};
const REFUSAL_CODE = 'not-your-layer';
const ALLOWED_WRITES = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-layer-capabilities] 前置不满足：读不到留档 ${recordPath}（先跑 stage133）：${String(error.message)}`);
  process.exit(2);
}

/** 判据本体（对**任意一份留档**求值 ⇒ 负控制复用）。 */
function evaluate(rec) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  // ① 五层档位＝5 条（与**独立期望**逐层比对 ⇒ NC1 会在此 FAIL）
  const table = rec?.capabilityTable ?? {};
  const layers = Object.keys(table);
  const tierOk = layers.length === 5 && Object.entries(EXPECTED_TIERS).every(([layer, kinds]) => Array.isArray(table[layer]) && table[layer].length === kinds.length && kinds.every((kind) => table[layer].includes(kind)));
  push('① 五层档位＝5 条（与独立期望逐层一致）', rec?.layerCount === 5 && layerOkLocal(layers) && tierOk, `层=${JSON.stringify(layers)};逐层一致=${String(tierOk)}`);

  // ② 超档位 ⇒ 拒绝可见（含码＋非空理由，理由须体现"这不归插件管"）
  const refusals = Array.isArray(rec?.refusals) ? rec.refusals : [];
  const visible = refusals.filter((item) => item?.landed === false && item?.code === REFUSAL_CODE && typeof item?.visibleReason === 'string' && item.visibleReason.includes('这不归插件管'));
  push('② 超档位请求 ⇒ 拒绝可见（landed=false＋码＋理由含"这不归插件管"）', refusals.length === 5 && visible.length === 5, `拒绝条=${String(refusals.length)};可见合格=${String(visible.length)}`);

  // ③ 档位内不得被档位拦（"不当第二道过滤"）
  const intakes = Array.isArray(rec?.intakes) ? rec.intakes : [];
  const inTierAccepted = intakes.filter((item) => item?.inTier?.accepted === true);
  push('③ 档位内请求不被档位拦（接受或"该面无通路"）', intakes.length === 5 && inTierAccepted.length === 5, `档位内接受=${String(inTierAccepted.length)}/${String(intakes.length)}`);

  // ④ 服务端写入口仍恰 5 条
  const writes = Array.isArray(rec?.serverWrites) ? rec.serverWrites : [];
  push('④ 服务端写入口仍恰 5 条（本单不新增写入口）', writes.length === 5 && writes.every((action) => ALLOWED_WRITES.includes(action)), `写入口=${JSON.stringify(writes)}`);

  return out;
}

const layerOkLocal = (layers) => layers.length === Object.keys(EXPECTED_TIERS).length && Object.keys(EXPECTED_TIERS).every((layer) => layers.includes(layer));

const real = evaluate(record);

// ─────────── 负控制（两条） ───────────
// NC1：把表达层档位**放宽一条** ⇒ FAIL
const nc1 = evaluate({ ...record, capabilityTable: { ...record.capabilityTable, 表达层: ['呈报', '记忆写入'] } });
const nc1Fails = nc1.some((r) => !r.ok);
// NC2：把拒绝做成**静默**（code 置空）⇒ FAIL
const nc2 = evaluate({ ...record, refusals: (record.refusals ?? []).map((item) => ({ ...item, code: null })) });
const nc2Fails = nc2.some((r) => !r.ok);

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-layer-capabilities] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
console.log(
  `[check-layer-capabilities] 负控制：放宽某层档位一条 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `把拒绝做成静默 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`,
);
console.log(`[check-layer-capabilities] 被检留档=${recordPath}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && nc1Fails && nc2Fails ? 0 : 1;
