#!/usr/bin/env node
/**
 * app/verify/accept-time-contract.mjs
 * verifier 自写的**单进程**独立验收脚本（R-005：单进程、不 spawn、不用测试运行器）。
 * **不采用实现者提供的任何脚本**：假时钟、衰减函数、断言结构全部由本脚本自写。
 *
 * 对**编译产物**（`app/dist/`）执行 —— 那才是真正运行的形态（Lead 裁定）。
 *
 * 复现的事（spec §3.1 的 a/b/c/d；Lead 裁定 L-7：按机制解释，不按数值解释）：
 *  a 时刻可注入：时刻由本脚本给，不读真实时钟
 *  b Δt 可算：拨 9 天 ⇒ Δt = 9 天的秒数（777600），且方向可辨（to − from）
 *  c 时间输入是 Δt：同一份状态 + 同一 Δt，重复求值逐位一致
 *  d 零真实定时器：Δt 置零 ⇒ 结果不变
 * 另附：Δt 可取回（B7 行为面）、Δt 由两时刻相减得出（B2 行为面）
 *
 * 退出码：0 = 全部通过；1 = 有断言失败；2 = 前置条件不满足（未构建）。
 */

import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);

const DIST_TIME = join(APP, 'dist', 'core', 'time.js');
if (!existsSync(DIST_TIME)) {
  console.error(`[accept] 前置条件不满足：${DIST_TIME} 不存在，请先构建`);
  process.exit(2);
}
const { DeltaT } = require(DIST_TIME);

const SECONDS_PER_DAY = 86400;
const DAYS = 9;
const HALF_LIFE_DAYS = 7; // 本脚本自选的占位参数（不是真实遗忘常数）
const ACTIVATION = 0.9;

/** 假时钟：只装两个整数秒，`now()` 不读任何真实时钟。 */
function makeFakeClock(startEpochSeconds) {
  let cursor = startEpochSeconds;
  return {
    now: () => ({ __kind: 'timestamp', epochSeconds: cursor }),
    /** 拨动刻度盘（不等待任何真实时间）。 */
    setTo: (epochSeconds) => { cursor = epochSeconds; },
  };
}

/** 本脚本自带的占位衰减函数：时间输入**只有** Δt。 */
const decay = (activation, elapsed) =>
  activation * Math.pow(0.5, elapsed.seconds / SECONDS_PER_DAY / HALF_LIFE_DAYS);

const rows = [];
const check = (id, ok, detail) => rows.push({ id, ok: Boolean(ok), detail });

// ---- a + b：注入假时钟 → 拨 9 天 → 由 Δt 算出衰减量 ----
const clock = makeFakeClock(1_600_000_000);
const t0 = clock.now();
clock.setTo(clock.now().epochSeconds + DAYS * SECONDS_PER_DAY);
const t1 = clock.now();

const elapsed = DeltaT.between(t0, t1);
check('a 时刻可注入（假时钟给出 t0/t1）', t0.epochSeconds === 1_600_000_000 && t1.epochSeconds === t0.epochSeconds + DAYS * SECONDS_PER_DAY,
  `t0=${t0.epochSeconds} t1=${t1.epochSeconds}`);
check('b Δt = 9 天 = 777600 秒', elapsed.seconds === DAYS * SECONDS_PER_DAY, `Δt.seconds=${elapsed.seconds}`);
check('b 方向为 to − from（反向为负）', DeltaT.between(t1, t0).seconds === -(DAYS * SECONDS_PER_DAY),
  `反向 Δt=${DeltaT.between(t1, t0).seconds}`);

const decayed = decay(ACTIVATION, elapsed);
check('机制 拨 9 天当场得衰减量（0 < 结果 < 初始）', decayed > 0 && decayed < ACTIVATION,
  `衰减后=${decayed.toFixed(6)}（初始 ${ACTIVATION}，半衰期 ${HALF_LIFE_DAYS} 天，Δt=${DAYS} 天）`);

// ---- c：时间输入是 Δt，不是轮数；重复求值逐位一致 ----
const again = decay(ACTIVATION, DeltaT.between(t0, t1));
check('c 同一 Δt 重复求值逐位一致', again === decayed, `${again} === ${decayed}`);

// ---- d：Δt 置零 ⇒ 结果不变（零真实定时器、零轮次计数）----
const zero = DeltaT.between(t1, t1);
check('d Δt=0 ⇒ 结果不变', decay(ACTIVATION, zero) === ACTIVATION, `Δt=0 时=${decay(ACTIVATION, zero)}`);

// ---- B7 行为面：Δt 可取回 ----
check('B7 Δt 可取回（seconds 为有限数）', Number.isFinite(elapsed.seconds), `elapsed.seconds=${elapsed.seconds}`);

// ---- B2 行为面：Δt 只能由两时刻相减得出（构造入口唯一性，运行期观察）----
check('B2 产生入口是静态方法 between', typeof DeltaT.between === 'function', `typeof DeltaT.between=${typeof DeltaT.between}`);
// 运行期如实记录：TS 的 private 在编译后被擦除，故运行期仍可 new —— 这属类型层约束，非本项判定口。
let runtimeNewWorks = false;
try { void new DeltaT(5); runtimeNewWorks = true; } catch { runtimeNewWorks = false; }
console.log(`[accept] 备注（不作判定）：运行期 new DeltaT(5) ${runtimeNewWorks ? '可执行' : '被拒绝'} —— TS private 编译后擦除，B2 是类型层约束，行为层无法证明。`);

for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  —  ${r.detail}`);
const failed = rows.filter((r) => !r.ok).length;
console.log(`[accept] ${rows.length - failed}/${rows.length} 通过 · 衰减量=${decayed.toFixed(6)}`);
process.exitCode = failed === 0 ? 0 : 1;
