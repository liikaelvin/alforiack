#!/usr/bin/env node
/**
 * app/selfcheck/check-mobile-client.mjs —— **手机端客户端 v0 的机检**（`task-117`；单进程；R-005）
 *
 * ## 四条判据（动手前冻结）
 * ① **全链路各步 200**（配对→建档→编译→雷达→确认→对话→呈现→清单）且驱动 `exit 0`；
 * ② **客户端只用 5 条写入口、其它 0**（`clientActions.writes ⊆ allowedWrites` 且 `otherWrites=0`）；
 * ③ **呈现视图不含任何写动作**（`presentView.writes=[]` 且键值里无写动作字样）；
 * ④ **负控制两条必须真报错**：
 *    - **NC1**：客户端**多一条写入口** ⇒ 本检查**必须 FAIL**；
 *    - **NC2**：**去掉 token** ⇒ 未鉴权 **401**（读数须为 401；若被伪造成 200 ⇒ 本检查**必须 FAIL**）。
 *    **不报错则检查判无效**。
 *
 * ## 用法
 * `node app/selfcheck/check-mobile-client.mjs [--record <留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/mobile-client-smoke.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

const ALLOWED_WRITES = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-mobile-client] 前置不满足：读不到留档 ${recordPath}（先跑 mobile-client-smoke）：${String(error.message)}`);
  process.exit(2);
}

/** 判据本体（对**任意一份留档**求值 ⇒ 负控制复用）。 */
// ⑤（task-151）：**新增的两条都是 GET** —— 从**已编译模块**读声明（不是从留档推；`app/dist` 由 `tsc` 产出）
const moduleDeclarations = await (async () => {
  try {
    const module = await import(new URL('../dist/clients/mobile/client.js', import.meta.url).href);
    return { reads: module.MOBILE_CLIENT_READS ?? null, writes: module.MOBILE_CLIENT_WRITES ?? null };
  } catch (error) {
    console.error(`[check-mobile-client] 前置不满足：读不到已编译客户端模块（先跑 tsc）：${String(error.message)}`);
    process.exit(2);
  }
})();

function evaluate(rec) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  // ① 全链路 200
  const steps = Array.isArray(rec?.steps) ? rec.steps : [];
  const expected = ['pair', 'initArchive', 'initCompile', 'initRadar', 'initConfirm', 'turn', 'presentSelf', 'plugins'];
  const allOk = steps.length === expected.length && expected.every((name, index) => steps[index]?.step === name && steps[index]?.status === 200);
  push('① 全链路各步 200（配对→建档→编译→雷达→确认→对话→呈现→清单）', rec?.allOk === true && allOk, `steps=${JSON.stringify(steps)}`);

  // ② 客户端只用 5 条写入口
  const clientActions = rec?.clientActions ?? {};
  const writes = Array.isArray(clientActions.writes) ? clientActions.writes : ['<缺>'];
  const otherWrites = Array.isArray(clientActions.otherWrites) ? clientActions.otherWrites : ['<缺>'];
  const withinAllowed = writes.every((action) => ALLOWED_WRITES.includes(action));
  push('② 客户端只用 5 条写入口、其它 0', writes.length > 0 && withinAllowed && otherWrites.length === 0, `writes=${JSON.stringify(writes)};其它=${JSON.stringify(otherWrites)}`);

  // ③ 呈现视图不含任何写动作
  const view = rec?.presentView ?? {};
  const viewWrites = Array.isArray(view.writes) ? view.writes : ['<缺>'];
  const viewText = JSON.stringify({ keys: view.keys });
  push('③ 呈现视图不含任何写动作（writes=0 且键值无写动作字样）', viewWrites.length === 0 && !/POST \/|\bwrite\b|mutate/iu.test(viewText), `writes=${JSON.stringify(viewWrites)}`);

  // ④ 负控制两条的"读数"必须在位（真报错由下面的 NC 求值证明）
  const nc = rec?.negativeControls ?? {};
  const noTokenStatus = nc?.noToken?.status;
  push('④ 负控制读数在位（去 token = 401；多写入口有声明）', noTokenStatus === 401 && Array.isArray(nc?.extraWriteEntry?.declared) && nc.extraWriteEntry.declared.length === ALLOWED_WRITES.length + 1, `noToken=${String(noTokenStatus)};extra=${JSON.stringify(nc?.extraWriteEntry?.declared ?? null)}`);

  // ⑤（task-151）**新增的两条都是 GET**：直接读**已编译模块**的声明（不从留档推）
  const expectedNew = ['GET /self/diary', 'GET /init/irreversible-notice'];
  const reads = Array.isArray(moduleDeclarations?.reads) ? moduleDeclarations.reads : [];
  const writesDeclared = Array.isArray(moduleDeclarations?.writes) ? moduleDeclarations.writes : [];
  const newAreGet = expectedNew.every((endpoint) => reads.includes(endpoint)) && reads.filter((entry) => String(entry).startsWith('POST ')).length === 0;
  push('⑤ 新增两条都是 GET（`GET /self/diary`／`GET /init/irreversible-notice`）且写集合仍恰 5', newAreGet && writesDeclared.length === ALLOWED_WRITES.length, `读=${JSON.stringify(reads)};写=${JSON.stringify(writesDeclared)}`);

  return out;
}

const real = evaluate(record);

// ─────────── ⑥（task-c2-mobile）隧道域名判据**同源**：客户端 ↔ 服务端拼出的手机页 ───────────
// 手机页是**服务端拼出来的经典脚本**（不能 import client.ts）⇒ 隧道后缀在这两处各写一份。
// 本判据**直接读两份源**比对：任一处漂（改了一处忘了另一处）⇒ FAIL。**不靠人眼**。
const TUNNEL_SUFFIX_RE = /trycloudflare\\?\.com/u;
const tunnelDrift = (() => {
  const read = (relative) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
  const clientText = read('../src/clients/mobile/client.ts');
  const pageText = read('../src/adapters/ui-api-mobile.ts');
  /** 客户端那份：`TUNNEL_HOST_SUFFIXES` 数组里的**第一个字面量**（数组本体就在这一行，直接取行内字面量）。 */
  const suffixLine = /export const TUNNEL_HOST_SUFFIXES[^\n]*/u.exec(clientText)?.[0] ?? '';
  const clientLiteral = /'([^']+)'/u.exec(suffixLine)?.[1] ?? null;
  /** 手机页那份：脚本里写的是**正则**（`\\.trycloudflare\\.com$`），取出来把反斜杠剥掉再比。 */
  const pageRegexLiteral = /([\\]*\.trycloudflare[\\]*\.com)/u.exec(pageText)?.[1] ?? null;
  const pageLiteral = pageRegexLiteral === null ? null : pageRegexLiteral.replace(/\\/gu, '');
  const both = TUNNEL_SUFFIX_RE.test(clientText) && TUNNEL_SUFFIX_RE.test(pageText);
  return {
    ok: both && clientLiteral !== null && pageLiteral !== null && clientLiteral === pageLiteral,
    detail: `client.ts 后缀=${JSON.stringify(clientLiteral)};手机页后缀=${JSON.stringify(pageLiteral)}`,
  };
})();
console.log(`${tunnelDrift.ok ? 'PASS' : 'FAIL'}  ⑥ 隧道域名判据同源（clients/mobile/client.ts ↔ 手机页脚本）  —  ${tunnelDrift.detail}`);

// ─────────── 负控制（两条，必须真报错） ───────────
// NC1：客户端多一条写入口 ⇒ 本检查必须 FAIL
const nc1 = evaluate({ ...record, clientActions: { ...record.clientActions, writes: [...(record.clientActions?.writes ?? []), 'POST /admin/write'], otherWrites: ['POST /admin/write'] } });
const nc1Fails = nc1.some((r) => !r.ok);
// NC2：把"去掉 token"的读数伪造成 200 ⇒ 本检查必须 FAIL
const nc2 = evaluate({ ...record, negativeControls: { ...record.negativeControls, noToken: { ...(record.negativeControls?.noToken ?? {}), status: 200 } } });
const nc2Fails = nc2.some((r) => !r.ok);

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-mobile-client] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
console.log(
  `[check-mobile-client] 负控制：客户端多一条写入口 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `去 token 读数被伪造成 200 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`,
);
console.log(`[check-mobile-client] 被检留档=${recordPath}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && nc1Fails && nc2Fails && tunnelDrift.ok ? 0 : 1;
