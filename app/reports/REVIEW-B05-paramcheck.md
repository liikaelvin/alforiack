# REVIEW-B05-paramcheck —— check-param-ranges 改判据（31→43 行 / 结构自洽）

## 一 · 表的新 schema（读数：`_tmp/b05/schema.md`）

43 行。**每行必有 11 键**：`index`／`group`／`id`／`name`／`dimension`／`range`／`rangeStatus`／`source`／`idAuthority`／`kind`／`hasNumberedCell`。
可选：`rangeUndeterminedWhy`(5，B-05 补)、`status:"废止"+abolishedWhy`(7)、`semantics`(5)、`deprecated`+`deprecatedWhy`(3)、`values`(2)、`kindNote`(2)、`ruleSource/Shape/Note`(1,#20)、`deprecatedNote`(1)。

| `rangeStatus` | 行数 | 行号 | 必须有 | 必须没有 |
|---|---|---|---|---|
| `documented` | 26 | 1–19、32–38 | `range=[lo,hi]`，`lo ≤ hi` | `values` |
| `band_only` | 12 | 22–28、39–43 | `range=[lo,hi]`，**`lo < hi`** | `values` |
| `undetermined` | 5 | 20、21、29、30、31 | `range===null` ＋ `rangeUndeterminedWhy` 非空 | 任何数值区间 |

枚举是 `undetermined` 的特例（#30／#31：`kind='enum'`＋`values[]`、`range=null`）⇒ ⑦「不得有值」只针对 `range`，⑧ 管 `values`。
**B-05 补了 11 行**：#32–#37 补 `rangeStatus/source/idAuthority/kind/hasNumberedCell`（原先缺这五键 ⇒ `compile-inputs.ts:104` 的 `needString(item,'rangeStatus')` 会在它们上抛）；5 条 undetermined 补 `rangeUndeterminedWhy`。既有值一字未改；另规范 #30／#31 收尾缩进。

## 二 · 新判据（九条，逐行求值，不用桶计数）

① 行数＝43（`EXPECTED_TOTAL`，注释写明"改行数必须同时改这里并记沿革"）｜② `index` 整数、1 起、连续、不重复｜③ 10 个必填字段齐、`id` 非空且唯一｜④ `rangeStatus` 三值合法且与 `range` 形状自洽｜⑤ `documented ⇒` 区间在且 `lo ≤ hi`｜⑥ `band_only ⇒` 区间在且 `lo < hi`｜⑦ `undetermined ⇒` 无区间且**必须有原因**｜⑧ 枚举 ⇒ `values[]`（≥2、无重复、无空串）＋`range=null`/undetermined；非枚举行不得有 `values`｜⑨ 区间形态 ≥2 种（防"全 [0,1] 糊过去"）＋`number-cell ⇒ hasNumberedCell=true`。
**删掉的**：`band=26`／`gap=3`／`enum=2` 三桶计数、"26 项齐备"期望集、"三桶合计＝31"、依赖 `PARAM_RANGE_DERIVED`(18)/`PENDING`(5) 的 ⑨（编译层条数，非表结构）。**保留并加严**：`low ≤ high`、"undetermined 不得有区间"。

## 三 · 三份读数（原文）

| 读数 | 文件 | 关键原文 |
|---|---|---|
| ①改后 | `_tmp/b05/after.md` | 九条 **9/9 PASS**；`NEG CONTROL PASS`；exit 0；分布 `{"documented":26,"undetermined":5,"band_only":12}` |
| ①改前 | 同上 §改前 | `前置不满足：读到的 band=25／gap=3／enum=2／合计=30（期望 26／3／2／31）⇒ 本轮判定无效`，exit 2 |
| ②负控制 | `_tmp/b05/neg.md` | A 删一行 ⇒ `FAIL ① 行数=42`＋`FAIL ② 首个缺号=[20]`，exit 2｜B `low>high` ⇒ `FAIL ④ low>high=["1:[1,-1]"]`＋`FAIL ⑤ 不合法=[1]`，exit 1｜C 塞值 ⇒ `FAIL ⑦ 有值（泄漏）=[21];缺原因=[21]`，exit 1 |

负控制**真跑**：造坏三份副本（`_tmp/b05/neg-*.json`，`make-neg.mjs` 生成），用 `B05_PARAMS=<副本>` 跑**同一个脚本**；副本不入 `app/data/**`。

## 四 · 门禁（同轮实跑）

- `tsc -p app/tsconfig.build.json` ⇒ `TSC_EXIT=0`
- `node app/scripts/check-layers.mjs --root .` ⇒ `LAYERS violations: 0`／`LAYERS PASS`／`LAYERS_EXIT=0`
- `node app/scripts/gate.mjs --all --root .` ⇒ **`GATE PASS`**／`GATE_EXIT=0`；七步全 0：S1 check-deps／S2 tsc-build／S3 ROUTES 37/37／S3b SNAPSHOT 2/2／S4 SMOKE S4+S4b+S4c+S4d 全 PASS／S5 model-routes／S6 LAYERS 0 违规（原文 `_tmp/b05/gate.txt`）
- `node app/selfcheck/check-all.mjs --filter param-ranges` ⇒ `{"total":45,"passed":1,"failed":0,"exit":0}`

## 五 · 一句话

**43 ＝ 基线 `87349b6` 的 31 行 ＋ H238 七条（#32–#38）＋ H259 五条（#39–#43）**（`git show 87349b6:app/data/parameters.json` 实测 31 行；#17 由 `emo_anticipation` 改名 `emo_relief`）。**31 作废，是因为旧判据把"桶的条数"（26／3／2／31）当成事实来钉**——表长一行、整件就报"本轮判定无效"；现在钉的是"表自己的结构该长什么样"，行数只钉一个 43 且写明怎么改。

## 六 · 判断错处（如实登记）
- 我先按"只改脚本、不碰数据"做，发现 #32–#37 缺 `rangeStatus` 时判据必红——**这不是判据的错**，是表与读取器（`compile-inputs.ts:104`）本来就不自洽。只剩两条路：放宽判据（＝取消检查，不许）或补表；我选了补表并在 `_b05_note` 里逐项写明补了什么、为什么。这一笔**动了 `app/data/parameters.json`**，若复核认为数据件不该由本单动，请打回、我改成只报不改。
- 判据 ⑨ 的"区间形态 ≥2 种"是我加的防糊弄条（非简报逐字要求），认为超出范围可删。
