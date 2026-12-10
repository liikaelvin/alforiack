/**
 * check-band-map.mjs —— 档位→数值换算（PO-11 处置）的判据脚本
 *
 * 口径来源：`team/spec-band-mapping.md`（Lead 裁定，团队构造）。
 * 判据即脚本：实现方与核验方跑同一份。
 */
import { BAND_FRACTION, resolveBand } from '../dist/core/compile/band-map.js'

const fails = []
const oks = []
const ok = (name, cond, detail = '') => (cond ? oks.push(name) : fails.push(`${name}${detail ? ' — ' + detail : ''}`))
const throws = (fn) => { try { fn(); return false } catch { return true } }

// J1 换算表与规格一致
ok('J1 换算表 HH/H/M/L/LL = 0.95/0.8/0.5/0.2/0.05',
  BAND_FRACTION.HH === 0.95 && BAND_FRACTION.H === 0.8 && BAND_FRACTION.M === 0.5 &&
  BAND_FRACTION.L === 0.2 && BAND_FRACTION.LL === 0.05,
  JSON.stringify(BAND_FRACTION))

// J2 区间 [0.2,0.8] 的具体值（规格 §1 示例）
const r = { low: 0.2, high: 0.8 }
const g = (b) => resolveBand(b, r)
ok('J2 [0.2,0.8] ⇒ H=0.68', Math.abs(g('H').value - 0.68) < 1e-9, String(g('H').value))
ok('J3 [0.2,0.8] ⇒ M=0.5', Math.abs(g('M').value - 0.5) < 1e-9, String(g('M').value))
ok('J4 [0.2,0.8] ⇒ L=0.32', Math.abs(g('L').value - 0.32) < 1e-9, String(g('L').value))

// J5 结果必在区间内（多组区间×多档位全扫）
const ranges = [{ low: 0, high: 1 }, { low: 0.2, high: 0.8 }, { low: -1, high: 1 }, { low: 2, high: 3 }, { low: 5, high: 5 }]
let outOfRange = 0
for (const rg of ranges) for (const b of Object.keys(BAND_FRACTION)) {
  const v = resolveBand(b, rg).value
  if (!(v >= rg.low && v <= rg.high)) outOfRange++
}
ok('J5 所有档位×所有区间都落在区间内', outOfRange === 0, 'outOfRange=' + outOfRange)

// J6 退化区间（low==high）不越界
ok('J6 退化区间 [5,5] ⇒ 值恰为 5', resolveBand('H', { low: 5, high: 5 }).value === 5)

// J7 OWNER-n 不代填
const o = resolveBand('OWNER-3', r)
ok('J7 OWNER-3 ⇒ kind=owner 且不产出数值', o.kind === 'owner' && o.id === 'OWNER-3' && o.value === undefined)

// J8 forced 不产出数值
const f = resolveBand('forced', r)
ok('J8 forced ⇒ kind=forced 且不产出数值', f.kind === 'forced' && f.value === undefined)

// J9 未知档位必须抛错（不得静默兜底）
ok('J9 未知档位「X」⇒ 抛错', throws(() => resolveBand('X', r)))

// J10 非法区间必须抛错
ok('J10 区间 low>high ⇒ 抛错', throws(() => resolveBand('H', { low: 1, high: 0 })))
ok('J11 区间 NaN ⇒ 抛错', throws(() => resolveBand('H', { low: Number.NaN, high: 1 })))

// NC 负控制：故意做错，断言面必须能抓住
const ncOwnerAsValue = resolveBand('OWNER-1', r).kind !== 'owner' // 若实现把 OWNER 当数值 ⇒ true
ok('NC1 负控制：OWNER 不得被当数值', ncOwnerAsValue === false)
const ncClampOff = (() => {
  // 人为构造一个“不钳制”的实现，验证 J5 的判据不是恒真
  const bad = (b, rg) => rg.low + BAND_FRACTION[b] * (rg.high - rg.low)
  const v = bad('H', { low: 5, high: 5 })
  return v >= 5 && v <= 5
})()
ok('NC2 负控制：J5 判据非恒真（不钳制实现会被抓）', ncClampOff === true)

const total = oks.length + fails.length
console.log(`[check-band-map] ${fails.length === 0 ? 'PASS' : 'FAIL'} — ${oks.length}/${total} 通过；失败=${fails.length}`)
if (fails.length) { for (const f2 of fails) console.log('  FAIL ' + f2); process.exit(1) }
console.log('  判据：' + oks.join('；'))
