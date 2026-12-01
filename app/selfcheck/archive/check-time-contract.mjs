#!/usr/bin/env node
/**
 * app/selfcheck/check-time-contract.mjs —— **单进程自检**(团队规则 R-005)
 *
 * 硬约束:
 * - **单进程直接执行** —— 不用测试运行器(`--test`),**不 spawn 子进程**(本环境禁止管道式子进程)。
 *   本文件只用 `node:url` 一个内置模块,自己就是一个 `node` 进程。
 * - **零真实定时器、零轮次计数** —— 全文没有 `setTimeout` / `setInterval` / `Date.now` / `performance.now`;
 *   时间全部来自**可注入的假时钟**。
 *
 * 它测什么(spec §3.1 的 a/b/c/d 四条,Lead 裁定 L-7:按**机制**解释,不按**数值**解释):
 * - a 时刻可注入:假时钟,时刻由本脚本给;
 * - b `Δt` 可算:拨 9 天 ⇒ `Δt` 等于 9 天的秒数;
 * - c 时间输入是 `Δt`:求值只吃 `Δt`,同一输入重复求值逐位一致;
 * - d 零真实定时器:`Δt` 置零则结果不变。
 *
 * 衰减函数是**本脚本自带的**(L-7),**不是**真实遗忘公式(那属阶段 3 / 5)。
 *
 * 运行顺序(必须先构建,才能取到真实的 `DeltaT`):
 *   1) <node> <tsc.js> -p app/tsconfig.build.json
 *   2) <node> app/selfcheck/check-time-contract.mjs
 * 退出码:0 = 全部通过;1 = 有断言不通过;2 = 前置条件不满足(未构建)。
 */

import { fileURLToPath } from 'node:url';

const DIST_CORE_TIME = new URL('../dist/core/time.js', import.meta.url);

let DeltaT;
try {
  // 动态 import:dist 是 ESM 还是 CJS 都能吃(单进程,不 spawn)。
  const mod = await import(DIST_CORE_TIME.href);
  DeltaT = mod.DeltaT;
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 ${fileURLToPath(DIST_CORE_TIME)}`);
  console.error(`[selfcheck] 原因:${error && error.message ? error.message : String(error)}`);
  console.error('[selfcheck] 请先构建:tsc -p app/tsconfig.build.json');
  process.exit(2);
}
if (typeof DeltaT !== 'function' || typeof DeltaT.between !== 'function') {
  console.error('[selfcheck] 前置条件不满足:dist 里的 DeltaT 形状不对(不是带 between 的类)');
  process.exit(2);
}

const SECONDS_PER_DAY = 86400;
const HALF_LIFE_DAYS = 5;
const DAYS_ELAPSED = 9;

/**
 * **假时钟**:时刻由测试注入,**不读真实时钟**(spec §3.1 a)。
 * 形状与 `ports/clock.ts` 的 `ClockSource` 一致(运行期鸭子类型)。
 */
function fakeClock(epochSeconds) {
  let at = { __kind: 'timestamp', epochSeconds };
  return {
    /** 相当于 `ClockSource.now()`。 */
    now: () => at,
    /** 把假时钟**拨**若干个 24 小时(不等待任何真实时间)。 */
    advanceDays: (days) => {
      at = { __kind: 'timestamp', epochSeconds: at.epochSeconds + days * SECONDS_PER_DAY };
    },
  };
}

/** **本脚本自带的**衰减函数(L-7):半衰期 `HALF_LIFE_DAYS` 天,时间输入只有 `Δt`。 */
function decay(activation, elapsed) {
  const days = elapsed.seconds / SECONDS_PER_DAY;
  return activation * Math.pow(0.5, days / HALF_LIFE_DAYS);
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}

const INITIAL = 0.8;
const clock = fakeClock(1_700_000_000);

const t0 = clock.now();
clock.advanceDays(DAYS_ELAPSED);
const t1 = clock.now();

// b) Δt 由两个时刻相减得出,与真实流逝无关。
const elapsed = DeltaT.between(t0, t1);
check(
  'b · 拨 9 天 ⇒ Δt = 9 天的秒数',
  elapsed.seconds === DAYS_ELAPSED * SECONDS_PER_DAY,
  `Δt = ${elapsed.seconds} 秒`,
);

// B7) Δt 取得回来。
check('B7 · Δt 可单独取出查看', Number.isFinite(elapsed.seconds), `elapsed.seconds = ${elapsed.seconds}`);

// c) 时间输入是 Δt:同一份状态 + 同一 Δt,重复求值结果相同。
const once = decay(INITIAL, elapsed);
const twice = decay(INITIAL, elapsed);
check('c · 同一输入重复求值逐位一致', once === twice, `两次都 = ${once}`);

// d) Δt 置零则结果不变(零真实定时器:没有任何"等一会儿"的作用)。
const zero = DeltaT.between(t1, t1);
const atZero = decay(INITIAL, zero);
check('d · Δt 置零 ⇒ 结果不变', atZero === INITIAL, `Δt=0 时 = ${atZero},初始 = ${INITIAL}`);

// 9 天确实衰减了,但没归零(量级自洽,不是公式验收)。
check(
  '机制 · 拨 9 天当场得衰减量(0 < 结果 < 初始)',
  once < INITIAL && once > 0,
  `衰减后 = ${once.toFixed(6)}`,
);

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(
  `[selfcheck] ${results.length - failed}/${results.length} 通过 · ` +
    `衰减量 = ${once.toFixed(6)}(初始 ${INITIAL},Δt = ${DAYS_ELAPSED} 天,半衰期 ${HALF_LIFE_DAYS} 天)`,
);
process.exitCode = failed === 0 ? 0 : 1;
