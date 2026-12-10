#!/usr/bin/env node
/** check-s4-defaults.mjs —— S4 默认值表（`app/data/s4-defaults.json`）判据：①232 槽齐 ②全在区间内 ③依据链完整 ④OWNER/forced 未偷填 ⑤值随档位自洽（盘上字节＝按档位重算的规范化结果）。
 * 自带仪表：换算表照 `team/spec-band-mapping.md` §1 硬编码、区间取 `preset-library.json v2.paramFace`（不复用生成器的区间来源）⇒ ③ 同时校验 dist 未漂。
 *
 * ## 数据源（2026-10-20「删八类」单之后）
 * 类名单**硬编码**在本件（`C1`–`C8`，与 `core/init/s4-defaults.ts:S4_CLASS_IDS` 同口径）——原锚（`preset-library.json` 八类块的 `id`）已随
 * 八类整块删除。**后果如实记**：档位字串自此**无外部锚**，本件只能保证「每行的值/档位自洽」（③ 由 `r.band` 复算 `value`／
 * `fraction`；⑤ 由 `resolveBand` 按 `r.band` 重算整表并与盘上字节逐字对读），不能证明档位本身未被改动。 */
import { readFileSync } from 'node:fs'
import { build } from '../scripts/gen-s4-defaults.mjs'
const FILE = new URL('../data/s4-defaults.json', import.meta.url)
const v2 = JSON.parse(readFileSync(new URL('../data/preset-library.json', import.meta.url), 'utf8')).v2
const SPEC_F = { LL: 0.05, L: 0.2, M: 0.5, H: 0.8, HH: 0.95 }
const FACE = new Map(v2.paramFace.map((r) => [r[0], { id: r[1], low: r[2], high: r[3] }]))
const NO_RANGE = [20, 21, 29], CLASS_IDS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8']
const IDX_29 = Array.from({ length: 29 }, (_, i) => i + 1).join(',')
const value = (f, low, high) => Math.round(Math.min(high, Math.max(low, low + f * (high - low))) * 1e6) / 1e6
export function verify(doc) {
  const fails = []
  const bad = (id, msg) => fails.push({ id, msg })
  const rows = Array.isArray(doc.rows) ? doc.rows : []
  const hung = Array.isArray(doc.hung) ? doc.hung : []
  const vals = rows.filter((r) => r.status === 'value')
  const held = rows.filter((r) => r.status !== 'value')
  if (rows.length !== 232) bad('①', `rows ${rows.length} ≠ 232`)
  const cs = [...new Set(rows.map((r) => r.classId))].sort()
  if (cs.join(',') !== CLASS_IDS.join(',')) bad('①', `类集合 ${cs.join(',')} ≠ ${CLASS_IDS.join(',')}`)
  for (const id of CLASS_IDS) {
    const idx = rows.filter((r) => r.classId === id).map((r) => r.index).sort((a, b) => a - b).join(',')
    if (idx !== IDX_29) bad('①', `${id} 的 index 面不是 1–29（${idx.split(',').length} 项）`)
  }
  for (const r of vals) {
    const f = FACE.get(r.index)
    if (!f) { bad('②', `${r.classId}#${r.index} 不在 paramFace`); continue }
    if (r.paramId !== f.id) bad('②', `${r.classId}#${r.index} paramId「${r.paramId}」≠ paramFace「${f.id}」`)
    if (r.low !== f.low || r.high !== f.high) bad('②', `${r.classId}#${r.index} 区间 [${r.low},${r.high}] ≠ [${f.low},${f.high}]`)
    if (!(typeof r.value === 'number' && r.value >= r.low && r.value <= r.high)) bad('②', `${r.classId}#${r.index} 值 ${r.value} 不在 [${r.low},${r.high}]`)
  }
  for (const r of vals) {
    const b = r.basis ?? {}
    for (const k of ['bandRule', 'fractionFrom', 'rangeRef', 'basisKind']) if (typeof b[k] !== 'string' || !b[k]) bad('③', `${r.classId}#${r.index} basis.${k} 缺`)
    if (!r.formula) bad('③', `${r.classId}#${r.index} formula 缺`)
    const f = SPEC_F[r.band]
    if (f === undefined) { bad('③', `${r.classId}#${r.index} 档位「${r.band}」不在换算表`); continue }
    if (r.fraction !== f) bad('③', `${r.classId}#${r.index} fraction ${r.fraction} ≠ 换算表 ${f}`)
    if (r.value !== value(f, r.low, r.high)) bad('③', `${r.classId}#${r.index} 值 ${r.value} ≠ 重算 ${value(f, r.low, r.high)}（[${r.low},${r.high}]×${f}）`)
  }
  for (const r of held) {
    if (r.value !== null || r.fraction !== null || r.low !== null || r.high !== null) bad('④', `${r.classId}#${r.index} 挂起格被填`)
    if (!NO_RANGE.includes(r.index) && r.band !== 'forced') bad('④', `${r.classId}#${r.index} 非无区间项却「${r.status}」`)
  }
  for (const i of NO_RANGE) {
    if (vals.some((r) => r.index === i)) bad('④', `#${i} 无区间却被填了值（${FACE.get(i).id}）`)
    if (held.filter((r) => r.index === i).length !== 8) bad('④', `#${i} 挂起格 ≠ 8`)
  }
  const own = hung.filter((h) => h.kind === 'owner').length, frc = hung.filter((h) => h.kind === 'forced').length
  if (own !== 24 || frc !== 16) bad('④', `挂起清单 owner ${own}／forced ${frc} ≠ 24／16`)
  for (const h of hung) if (h.value !== null || !h.band || !h.classId || !h.slot) bad('④', `挂起条目被填或字段缺：${h.slot}`)
  const a = JSON.stringify(build(), null, 2) + '\n'
  const b2 = JSON.stringify(build(), null, 2) + '\n'
  if (a !== b2) bad('⑤', '两次生成不一致')
  let onDisk = ''
  try { onDisk = readFileSync(FILE, 'utf8') } catch (e) { bad('⑤', '读产物失败：' + e.message) }
  if (onDisk !== a) bad('⑤', `盘上产物 ${onDisk.length} B ≠ 重生成 ${a.length} B`)
  return fails
}
const clone = (o) => JSON.parse(JSON.stringify(o))
const doc = JSON.parse(readFileSync(FILE, 'utf8'))
const real = verify(doc)
const iV = doc.rows.findIndex((r) => r.status === 'value'), iO = doc.rows.findIndex((r) => r.status === 'owner-pending')
const NC = [
  ['NC1 越界（high+1）⇒ ②', (d) => { d.rows[iV].value = d.rows[iV].high + 1 }, '②'],
  ['NC2 偷填 OWNER 格 ⇒ ④', (d) => { d.rows[iO].value = 0.5 }, '④'],
  ['NC3 删一槽 ⇒ ①', (d) => { d.rows.pop() }, '①'],
  ['NC4 区间内但≠公式（+1e-4）⇒ ③', (d) => { d.rows[iV].value = Math.round((d.rows[iV].value + 1e-4) * 1e6) / 1e6 }, '③'],
  ['NC5 挂起清单被填 0 ⇒ ④', (d) => { d.hung[0].value = 0 }, '④'],
]
const ncBad = NC.filter(([, mutate, id]) => { const d = clone(doc); mutate(d); return !verify(d).some((x) => x.id === id) })
const passes = real.length === 0 && ncBad.length === 0
const vCount = doc.rows.filter((r) => r.status === 'value').length
console.log(`[check-s4-defaults] ${passes ? 'PASS' : 'FAIL'} — 断言 5 条（失败 ${real.length}）＋负控制 ${NC.length - ncBad.length}/${NC.length} 真报错`)
console.log(`  读数：槽 ${doc.rows.length}（有值 ${vCount}／挂起 ${doc.rows.length - vCount}）；挂起清单 ${doc.hung.length}（owner 24＋forced 16）；产物 ${readFileSync(FILE, 'utf8').length} B`)
for (const f of real.slice(0, 10)) console.log(`  FAIL ${f.id} ${f.msg}`)
for (const [name] of ncBad) console.log(`  FAIL ${name}（负控制未真报错）`)
if (!passes) process.exit(1)
