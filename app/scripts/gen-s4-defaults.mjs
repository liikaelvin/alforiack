#!/usr/bin/env node
/** app/scripts/gen-s4-defaults.mjs —— S4 默认值表（`app/data/s4-defaults.json`）的**规范化重建器**
 *
 * 口径：`team/spec-band-mapping.md`（Lead 裁定）§1／§2。值只来自「档位 × 区间 × BAND_FRACTION」，不手填、不取中点；
 * `OWNER-n`（待所有者）与 `forced`（强制必选）显式挂起、不填值。
 *
 * ## 数据源（2026-10-20「删八类」单之后）
 * 旧源 `preset-library.json` 的**八类块**（各类的 `bands`／`sliderDefaults`）**已整块删除**（所有者口径：性格＝数值，不是分类）。
 * 本表此后**自身即据表**：类顺序、每类 29 槽的档位字串、滑块 forced 槽位都取自 `app/data/s4-defaults.json` 的
 * `rows[].band`／`hung[]`；`paramId` 仍取自 `preset-library.json v2.paramFace`（该块未删）。
 * 重建时**值不抄表**：一律用 `dist/core/compile/band-map.js:resolveBand` 由「档位字串 × 区间」重算 ⇒ `--check` 比对
 * 盘上字节与该重算结果，`status` 也由 `resolveBand` 判定（不信任表里的 `status`）。
 * 用法：`node 本件` 写盘／`node 本件 --check` 只比对 */
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolveBand } from '../dist/core/compile/band-map.js'
import { PARAM_RANGE_BANDS, PARAM_RANGE_GAPS } from '../dist/core/compile/param-ranges.js'
const LIB = new URL('../data/preset-library.json', import.meta.url)
const OUT = new URL('../data/s4-defaults.json', import.meta.url)
const RULE = 'team/spec-band-mapping.md §1：值 = clamp(round(low + f×(high−low), 6), low, high)，f 见 BAND_FRACTION'
const ROW_FORMULA = 'value = clamp(round(low + fraction×(high−low), 6), low, high)'
const SOURCE_BANDS = 'app/data/s4-defaults.json → rows[].band（本表自身即据表；原「八类」块已于删八类单整块删除，未搬别处）'
const v2 = JSON.parse(readFileSync(LIB, 'utf8')).v2
const bandByIndex = new Map(PARAM_RANGE_BANDS.map((b) => [b.index, b]))
const gapByIndex = new Map(PARAM_RANGE_GAPS.map((g) => [g.index, g]))
const idByIndex = new Map(v2.paramFace.map((row) => [row[0], row[1]]))

/** 据表取「类 → 29 槽档位字串」（按 index 1–29 排好）与「类 → 滑块 forced 槽位序号」。 */
function readBandsTable() {
  const table = JSON.parse(readFileSync(OUT, 'utf8'))
  if (!Array.isArray(table.rows)) throw new Error(`${OUT.pathname}：rows 不是数组 ⇒ 本件没有档位来源（不代拟）`)
  const classIds = [...new Set(table.rows.map((row) => row.classId))]
  const bandsOf = new Map()
  for (const classId of classIds) {
    const rows = table.rows.filter((row) => row.classId === classId).sort((a, b) => a.index - b.index)
    bandsOf.set(classId, rows.map((row) => row.band))
  }
  const sliderKsOf = new Map(classIds.map((classId) => [classId, []]))
  for (const entry of Array.isArray(table.hung) ? table.hung : []) {
    const matched = /^sliderDefaults\[(\d+)\]$/u.exec(String(entry.slot))
    if (entry.kind === 'forced' && matched !== null && sliderKsOf.has(entry.classId)) sliderKsOf.get(entry.classId).push(Number(matched[1]))
  }
  for (const [classId, ks] of sliderKsOf) ks.sort((a, b) => a - b)
  return { classIds, bandsOf, sliderKsOf }
}

export function build() {
  const { classIds, bandsOf, sliderKsOf } = readBandsTable()
  const rows = []
  const hung = []
  for (const classId of classIds) {
    const bands = bandsOf.get(classId)
    bands.forEach((band, i) => {
      const index = i + 1
      const range = bandByIndex.get(index)
      const gap = gapByIndex.get(index)
      const res = range ? resolveBand(band, { low: range.low, high: range.high }) : resolveBand(band, { low: 0, high: 0 })
      const base = { classId, index, paramId: idByIndex.get(index), band }
      if (res.kind === 'value') {
        rows.push({ ...base, status: 'value', value: res.value, fraction: res.fraction, low: range.low, high: range.high, formula: ROW_FORMULA,
          basis: { bandRule: RULE, fractionFrom: `BAND_FRACTION['${band}'] = ${res.fraction}`, rangeRef: range.basisRef,
            basisKind: range.basisKind, rangeSrc: `app/src/core/compile/param-ranges.ts 第 ${range.index} 项`, rangeId: range.id } })
        return
      }
      const owner = res.kind === 'owner'
      rows.push({ ...base, status: owner ? 'owner-pending' : 'forced-pending', value: null, fraction: null, low: null, high: null,
        basis: owner
          ? { bandRule: RULE, hung: '待所有者：不许代填', gapRef: gap ? gap.trigger : '（该 index 不在区间桶亦不在缺口桶）', pendingRef: 'app/data/preset-library.json v2.pendingForOwner O-10' }
          : { bandRule: RULE, hung: '强制必选：预设不给值', pendingRef: 'app/data/preset-library.json v2._meta.ownerCode' } })
      hung.push({ kind: owner ? 'owner' : 'forced', classId, slot: `bands[${i}]`, index, paramId: base.paramId, band, value: null })
    })
    for (const k of sliderKsOf.get(classId)) {
      hung.push({ kind: 'forced', classId, slot: `sliderDefaults[${k}]`,
        index: null, paramId: 'S11（env_nature）／S12（env_civ）', band: 'forced', value: null })
    }
  }
  const n = (status) => rows.filter((r) => r.status === status).length
  return {
    _meta: {
      schema: 's4-defaults/1', title: 'S4 每类 29 项默认值表（8 类 × 29 槽 = 232 槽；OWNER/forced 挂起不填）',
      generator: 'app/scripts/gen-s4-defaults.mjs', checker: 'app/selfcheck/check-s4-defaults.mjs',
      sources: {
        bands: SOURCE_BANDS,
        ranges: 'app/src/core/compile/param-ranges.ts（PARAM_RANGE_BANDS 26／PARAM_RANGE_GAPS 3），经 app/dist/core/compile/param-ranges.js',
        bandMap: 'app/src/core/compile/band-map.ts（BAND_FRACTION／resolveBand），经 app/dist/core/compile/band-map.js',
      },
      counts: { classes: classIds.length, slotsPerClass: 29, slots: rows.length, withValue: n('value'),
        hungOwnerSlots: n('owner-pending'), hungForcedSlots: n('forced-pending'), hungEntries: hung.length },
      deterministic: '无时间戳、无随机、无读盘顺序依赖：同输入必得同字节',
      notDone: [
        'S9 的合成档「H/H」「L/L」（每类 1 处）本表不换算：它指向已取值的 bands[5]／bands[6]，不新增槽位',
        'forced 槽位（滑块 S11／S12）不填值：世界两维为枚举、强制必选',
        'OWNER-1／OWNER-2／OWNER-3 不填值：对应 #20／#21／#29 无区间（区间桶/缺口桶双查，见 basis.gapRef）',
      ],
    },
    rows,
    hung,
  }
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url
if (isMain) {
  const text = JSON.stringify(build(), null, 2) + '\n'
  if (process.argv.includes('--check')) {
    const same = readFileSync(OUT, 'utf8') === text
    console.log(`[gen-s4-defaults] --check ${same ? 'IDENTICAL' : 'DIFFERS'}（${text.length} B）`)
    process.exit(same ? 0 : 1)
  }
  writeFileSync(OUT, text)
  const c = JSON.parse(text)._meta.counts
  console.log(`[gen-s4-defaults] 写盘 app/data/s4-defaults.json ${text.length} B；槽 ${c.slots}；有值 ${c.withValue}；挂起 ${c.hungEntries}`)
}
