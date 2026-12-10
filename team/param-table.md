# 参数总表（自动生成）

> **本文件由 `app/scripts/gen-param-table.mjs` 从 `app/data/param-registry.json` 生成，禁止手改。**
> 要改内容：改数据件/代码常量 → 重跑 `_tmp/a1/gen-registry.mjs`（首版生成器）→ 重跑本脚本。
> 判据：`app/scripts/check-registry.mjs`（四条＋结构＋54 条派生对账；负控制 `--neg-control`）。

| 项 | 值 |
|---|---|
| 登记表版本 | `param-registry/1` / `v1` |
| 登记表指纹 sha256[0:16] | `9542cb75a2c5394b` |
| 生成器 | `_tmp/a1/gen-registry.mjs（A1 首版；只登记不改值）` |
| 总条数 | 147 |
| class=`framework` | 25 |
| class=`persona` | 13 |
| class=`derived` | 61 |
| class=`state` | 17 |
| class=`learned` | 31 |
| 断面字段（断面文件里的叶子路径） | 85（未登记 0） |
| 每条字段（顺序） | `id` / `class` / `range` / `source` / `producer` / `consumers` / `droppable` |

口径：`id` 与断面路径一致（块级前缀防重名）；`range` 是**该量自身的取值范围**，`null` 表示文档/数据件未载（逐条见 §6）；
`producer` 给「函数名 @ 文件:行（内容锚）」——**内容锚为准**，行号由生成器按锚实时算出（RULES §2）。

## 1 · 断面字段一览（输入／状态／派生混排，按断面顺序）

| 字段 | class | range | producer | droppable |
|---|---|---|---|---|
| `schema` | framework | null（见未载区间） | 外部输入（code-constant）：app/src/core/snapshot.ts:24（锚：`export const SNAPSHOT_SCHEMA`） | 否 |
| `classId` | persona | null（见未载区间） | 外部输入（form）：建档表单（10 轴极性） | 否 |
| `preset.version` | framework | null（见未载区间） | 外部输入（code-constant）：app/src/core/init/preset-gen.ts:20（锚：`export const PRESET_GEN_VERSION`） | 否 |
| `preset.values.aff_attach_anx` | derived | [0.24, 0.614] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.aff_attach_avo` | derived | [0.122, 0.518] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.aff_intimacy` | derived | [-1, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.aff_commitment` | derived | [-1, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.aff_trust` | derived | [-1, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.aff_longing` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_joy` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_sadness` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.addr_threshold_anx` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.addr_threshold_avo` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.exp_address_thr_emo` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.rate_attach_anx` | derived | [0.02, 0.05] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.rate_attach_avo_internal` | derived | [0.02, 0.05] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.rate_attach_avo_expression` | derived | [0.02, 0.05] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.time_percept_anx` | derived | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.time_percept_longing` | derived | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.time_percept_commitment` | derived | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.time_percept_avoid` | derived | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_fear` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_anticipation` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_approach` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_distance` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_acceptance` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_disgust` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.emo_anger` | derived | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.values.aff_drift_band` | derived | null（见未载区间） | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | 是 |
| `preset.pending` | framework | null（见未载区间） | 外部输入（data-file）：app/data/preset-axis.json#pending | 否 |
| `character.emotion.emo_joy` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_sadness` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_acceptance` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_disgust` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_fear` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_anger` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_anticipation` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_approach` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.emotion.emo_distance` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.archive.name` | persona | null（见未载区间） | 外部输入（form）：建档表单原值（死档案 WORM 封存） | 否 |
| `character.archive.self_claim` | persona | null（见未载区间） | 外部输入（form）：建档表单原值（死档案 WORM 封存） | 否 |
| `character.archive.birthday` | persona | null（见未载区间） | 外部输入（form）：建档表单原值（死档案 WORM 封存） | 否 |
| `character.archive.user_name` | persona | null（见未载区间） | 外部输入（form）：建档表单原值（死档案 WORM 封存） | 否 |
| `character.archive.user_gender` | persona | null（见未载区间） | 外部输入（form）：建档表单原值（死档案 WORM 封存） | 否 |
| `character.archive.user_birth_month` | persona | null（见未载区间） | 外部输入（form）：建档表单原值（死档案 WORM 封存） | 否 |
| `character.emotionResting.emo_joy` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_sadness` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_acceptance` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_disgust` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_fear` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_anger` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_anticipation` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_approach` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.emotionResting.emo_distance` | derived | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | 是 |
| `character.affectionBase.aff_intimacy` | derived | [-0.85, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | 是 |
| `character.affectionBase.aff_commitment` | derived | [-0.85, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | 是 |
| `character.affectionBase.aff_trust` | derived | [-0.85, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | 是 |
| `character.affectionBase.aff_longing` | derived | [0.15, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | 是 |
| `character.affectionBase.aff_attach_anx` | derived | [0.2961, 0.5579000000000001] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | 是 |
| `character.affectionBase.aff_attach_avo` | derived | [0.1814, 0.4586] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | 是 |
| `character.affection.aff_intimacy` | state | [-1, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.affection.aff_commitment` | state | [-1, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.affection.aff_trust` | state | [-1, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.affection.aff_longing` | state | [0, 1] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.affection.aff_attach_anx` | state | [0.24, 0.614] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.affection.aff_attach_avo` | state | [0.122, 0.518] | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | 否 |
| `character.expression.actionDensity` | derived | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | 是 |
| `character.expression.metaphorTemperature` | derived | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | 是 |
| `character.expression.selfDisclosure` | derived | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | 是 |
| `character.expression.initiative` | derived | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | 是 |
| `character.expression.addressForm` | derived | null（见未载区间） | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | 是 |
| `character.memory.count` | derived | null（见未载区间） | `seedMemory.length` @ app/src/cli/init-first.ts:180（锚：`memory: { count: seeds.length }`） | 否 |
| `gaps` | derived | null（见未载区间） | `gapsOf` @ app/src/cli/init-first.ts:95（锚：`const gapsOf = (pending`） | 是 |
| `at` | state | null（见未载区间） | 外部输入（clock）：调用方传入的墙钟读数（init-first.mjs 缺省 Date.now()/1000） | 否 |
| `turn` | state | null（见未载区间） | 外部输入（state）：初始化置 0；回合推进由主循环写 | 否 |
| `world.nature` | persona | null（见未载区间） | 外部输入（form）：建档输入（世界两维／种子） | 否 |
| `world.civ` | persona | null（见未载区间） | 外部输入（form）：建档输入（世界两维／种子） | 否 |
| `world.seed` | persona | null（见未载区间） | 外部输入（form）：建档输入（世界两维／种子） | 否 |
| `world.weather` | derived | null（见未载区间） | `initialWeather` @ app/src/core/world/weather.ts:98（锚：`export function initialWeather(`） | 是 |
| `world.daypart` | derived | null（见未载区间） | `daypartOf` @ app/src/core/world/daypart.ts:60（锚：`export function daypartOf(`） | 是 |
| `world.section` | derived | null（见未载区间） | `worldBriefOf` @ app/src/core/world/context-brief.ts:52（锚：`export function worldBriefOf(`） | 是 |
| `world.seedSource` | persona | null（见未载区间） | 外部输入（form）：建档输入（世界两维／种子） | 否 |
| `world.description` | derived | null（见未载区间） | `shapeOf` @ app/src/core/perception/world-shape.ts:76（锚：`export function shapeOf(`） | 是 |
| `world.weatherWeights` | derived | null（见未载区间） | `shapeOf` @ app/src/core/perception/world-shape.ts:76（锚：`export function shapeOf(`） | 是 |
| `pending` | derived | null（见未载区间） | `pendingOf` @ app/src/cli/init-first.ts:91（锚：`const pendingOf = (expressionPending`） | 是 |

## 2 · 派生（`class=derived`）逐条

「可丢后重算」＝删掉该键后能用输入＋数据件逐字复算（d6 §8 口径）。

| 派生 | range | 谁算（文件:行） | 输入 | 消费者 | 可丢后重算 |
|---|---|---|---|---|---|
| `preset.values.aff_attach_anx` | [0.24, 0.614] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.aff_attach_avo` | [0.122, 0.518] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.aff_intimacy` | [-1, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.aff_commitment` | [-1, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.aff_trust` | [-1, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.aff_longing` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_joy` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_sadness` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.addr_threshold_anx` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.addr_threshold_avo` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.exp_address_thr_emo` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.rate_attach_anx` | [0.02, 0.05] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.rate_attach_avo_internal` | [0.02, 0.05] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.rate_attach_avo_expression` | [0.02, 0.05] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.time_percept_anx` | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.time_percept_longing` | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.time_percept_commitment` | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.time_percept_avoid` | [0.5, 1.5] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_fear` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_anticipation` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_approach` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_distance` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_acceptance` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_disgust` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.emo_anger` | [0, 1] | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `preset.values.aff_drift_band` | null（见未载区间） | `presetOf/valuesFrom` @ app/src/core/init/preset-gen.ts:81（锚：`function valuesFrom(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`preset-axis._band.cutpoints` | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_joy` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_sadness` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_acceptance` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_disgust` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_fear` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_anger` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_anticipation` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_approach` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.emotionResting.emo_distance` | [0.02, 0.35] | `restingOf` @ app/src/core/init/preset-gen.ts:162（锚：`export function restingOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`resting.band`＋`resting.floor`＋`resting.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.affectionBase.aff_intimacy` | [-0.85, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`affection.band`＋`affection.floor`＋`affection.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/adapters/preset-feed.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.affectionBase.aff_commitment` | [-0.85, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`affection.band`＋`affection.floor`＋`affection.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/adapters/preset-feed.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.affectionBase.aff_trust` | [-0.85, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`affection.band`＋`affection.floor`＋`affection.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/adapters/preset-feed.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.affectionBase.aff_longing` | [0.15, 0.85] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`affection.band`＋`affection.floor`＋`affection.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/adapters/preset-feed.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.affectionBase.aff_attach_anx` | [0.2961, 0.5579000000000001] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`affection.band`＋`affection.floor`＋`affection.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/adapters/preset-feed.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.affectionBase.aff_attach_avo` | [0.1814, 0.4586] | `affectionBaseOf` @ app/src/core/init/preset-gen.ts:198（锚：`export function affectionBaseOf(`） | `classId`＋`preset-axis.axes`＋`preset-axis.formulas`＋`affection.band`＋`affection.floor`＋`affection.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/adapters/preset-feed.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `character.expression.actionDensity` | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | `derived.emo_arousal`＋`derived.emo_ambivalence`＋`expression.scalarBounds`＋`expression.equalShare.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `character.expression.metaphorTemperature` | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | `derived.emo_valence`＋`character.affectionBase.aff_intimacy`＋`character.emotionResting.emo_sadness`＋`character.emotionResting.emo_disgust`＋`expression.scalarBounds`＋`expression.equalShare.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `character.expression.selfDisclosure` | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | `character.affectionBase.aff_attach_avo`＋`character.affectionBase.aff_attach_anx`＋`character.emotionResting.emo_acceptance`＋`character.affectionBase.aff_intimacy`＋`expression.scalarBounds`＋`expression.equalShare.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `character.expression.initiative` | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | `character.affectionBase.aff_attach_avo`＋`character.affectionBase.aff_intimacy`＋`character.emotionResting.emo_joy`＋`character.emotionResting.emo_sadness`＋`expression.scalarBounds`＋`expression.equalShare.weights` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `character.expression.addressForm` | null（见未载区间） | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | `address.thresholds`＋`character.affectionBase.aff_attach_anx`＋`character.affectionBase.aff_attach_avo`＋`derived.emotionStrength` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `character.memory.count` | null（见未载区间） | `seedMemory.length` @ app/src/cli/init-first.ts:180（锚：`memory: { count: seeds.length }`） | `memory.seed.count` | `app/src/core/init/memory-seed.ts`、`app/src/cli/init-first.ts`、`app/src/adapters/snapshot-entry.ts` | **否**（见 §8） |
| `world.weather` | null（见未载区间） | `initialWeather` @ app/src/core/world/weather.ts:98（锚：`export function initialWeather(`） | `world.seed`＋`world.weatherWeights`＋`world.weather.w0Step`＋`world.weather.wxDomain` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` | 是 |
| `world.daypart` | null（见未载区间） | `daypartOf` @ app/src/core/world/daypart.ts:60（锚：`export function daypartOf(`） | `at`＋`daypart.startHours`＋`daypart.utcOffsetHours` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` | 是 |
| `world.section` | null（见未载区间） | `worldBriefOf` @ app/src/core/world/context-brief.ts:52（锚：`export function worldBriefOf(`） | `world.nature`＋`world.civ`＋`world.seed`＋`world.weatherWeights`＋`world.weather`＋`world.daypart`＋`world.shape.natures`＋`daypart.startHours` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` | 是 |
| `world.description` | null（见未载区间） | `shapeOf` @ app/src/core/perception/world-shape.ts:76（锚：`export function shapeOf(`） | `world.nature`＋`world.civ`＋`world.shape.natures` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` | 是 |
| `world.weatherWeights` | null（见未载区间） | `shapeOf` @ app/src/core/perception/world-shape.ts:76（锚：`export function shapeOf(`） | `world.nature`＋`world.shape.natures` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` | 是 |
| `gaps` | null（见未载区间） | `gapsOf` @ app/src/cli/init-first.ts:95（锚：`const gapsOf = (pending`） | `preset.pending`＋`character.memory.count`＋`character.emotionResting.emo_joy`＋`character.emotionResting.emo_sadness`＋`character.affectionBase.aff_attach_anx`＋`world.weather`＋`world.daypart`＋`derived.expression.sentenceLength` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/snapshot.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/cli/init-first.ts` | 是 |
| `pending` | null（见未载区间） | `pendingOf` @ app/src/cli/init-first.ts:91（锚：`const pendingOf = (expressionPending`） | `preset.pending`＋`derived.expression.sentenceLength` | `app/src/adapters/snapshot-entry.ts`、`app/src/core/snapshot.ts`、`app/src/core/init/snapshot-selfcheck.ts`、`app/src/cli/init-first.ts` | 是 |
| `derived.emo_valence` | [0, 1] | `mass` @ app/src/core/numeric/vad.ts:55（锚：`export function mass(`） | `character.emotionResting.emo_joy`＋`character.emotionResting.emo_sadness`＋`character.emotionResting.emo_acceptance`＋`character.emotionResting.emo_disgust`＋`character.emotionResting.emo_fear`＋`character.emotionResting.emo_anger`＋`character.emotionResting.emo_anticipation`＋`character.emotionResting.emo_approach`＋`character.emotionResting.emo_distance`＋`emotion.pn.weights` | `app/src/core/numeric/vad.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `derived.emo_ambivalence` | null（见未载区间） | `mass` @ app/src/core/numeric/vad.ts:55（锚：`export function mass(`） | `character.emotionResting.emo_joy`＋`character.emotionResting.emo_sadness`＋`character.emotionResting.emo_acceptance`＋`character.emotionResting.emo_disgust`＋`character.emotionResting.emo_fear`＋`character.emotionResting.emo_anger`＋`character.emotionResting.emo_anticipation`＋`character.emotionResting.emo_approach`＋`character.emotionResting.emo_distance`＋`emotion.pn.weights` | `app/src/core/numeric/vad.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `derived.emo_arousal` | null（见未载区间） | `arousalWithBaseline` @ app/src/core/numeric/vad.ts:217（锚：`export function arousalWithBaseline(`） | `character.emotionResting.emo_joy`＋`character.emotionResting.emo_sadness`＋`character.emotionResting.emo_acceptance`＋`character.emotionResting.emo_disgust`＋`character.emotionResting.emo_fear`＋`character.emotionResting.emo_anger`＋`character.emotionResting.emo_anticipation`＋`character.emotionResting.emo_approach`＋`character.emotionResting.emo_distance`＋`vad.loads`＋`vad.resting` | `app/src/core/numeric/vad.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `derived.emotionStrength` | null（见未载区间） | `emotionStrengthOf` @ app/src/core/expression-derivation.ts:147（锚：`export function emotionStrengthOf(`） | `character.emotionResting.emo_joy`＋`character.emotionResting.emo_sadness`＋`character.emotionResting.emo_acceptance`＋`character.emotionResting.emo_disgust`＋`character.emotionResting.emo_fear`＋`character.emotionResting.emo_anger`＋`character.emotionResting.emo_anticipation`＋`character.emotionResting.emo_approach`＋`character.emotionResting.emo_distance` | `app/src/core/numeric/vad.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` | 是 |
| `derived.exp_self_disclosure` | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | `character.affectionBase.aff_attach_avo`＋`character.affectionBase.aff_attach_anx`＋`character.emotionResting.emo_acceptance`＋`character.affectionBase.aff_intimacy`＋`expression.scalarBounds`＋`expression.equalShare.weights` | `app/src/core/expression-derivation.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `derived.expression.sentenceLength` | [0, 1] | `expressionBaselineOf` @ app/src/core/expression-derivation.ts:138（锚：`export function expressionBaselineOf(`） | `derived.exp_self_disclosure`＋`derived.emo_arousal`＋`character.emotionResting.emo_joy`＋`character.emotionResting.emo_sadness`＋`character.emotionResting.emo_anger`＋`character.affectionBase.aff_attach_avo`＋`expression.scalarBounds`＋`expression.equalShare.weights` | `app/src/core/expression-derivation.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |
| `memory.seed.count` | null（见未载区间） | `seedMemory` @ app/src/core/init/memory-seed.ts:82（锚：`export function seedMemory(`） | `memory.seed.prose` | `app/src/core/expression-derivation.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` | 是 |

## 3 · 框架常数与数据件参数（`class=framework`）

| 参数 | range | 出处 | producer（外部输入/常量） | 消费者 |
|---|---|---|---|---|
| `schema` | null（见未载区间） | asset：team/spec-snapshot.md §一／§二（schema 版本号） | 外部输入（code-constant）：app/src/core/snapshot.ts:24（锚：`export const SNAPSHOT_SCHEMA`） | `app/src/core/snapshot.ts`、`app/src/adapters/snapshot-entry.ts` |
| `preset.version` | null（见未载区间） | asset：app/src/core/init/preset-gen.ts PRESET_GEN_VERSION | 外部输入（code-constant）：app/src/core/init/preset-gen.ts:20（锚：`export const PRESET_GEN_VERSION`） | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` |
| `preset.pending` | null（见未载区间） | asset：app/data/preset-axis.json pending（预设待裁项只记名、不代拟） | 外部输入（data-file）：app/data/preset-axis.json#pending | `app/src/adapters/draft-store.ts`、`app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` |
| `preset-axis.axes` | null（见未载区间） | asset：team/spec-preset-gen.md §1（十轴） | 外部输入（data-file）：app/data/preset-axis.json#axes | `app/src/core/init/preset-gen.ts` |
| `preset-axis.formulas` | null（见未载区间） | asset：team/spec-preset-gen.md §2（式子表） | 外部输入（data-file）：app/data/preset-axis.json#formulas | `app/src/core/init/preset-gen.ts` |
| `preset-axis._band.cutpoints` | null（见未载区间） | asset：team/spec-preset-gen.md（档位切点） | 外部输入（data-file）：app/data/preset-axis.json#_band.cutpoints | `app/src/core/init/preset-gen.ts` |
| `resting.band` | [0, 1] | asset：team/spec-resting-weights.md §5（带宽 r）＋ app/data/resting-weights.json r | 外部输入（data-file）：app/data/resting-weights.json#r | `app/src/core/init/preset-gen.ts` |
| `resting.floor` | [0, 1] | asset：app/src/core/init/preset-gen.ts RESTING_FLOOR（自陈：0.02 无 spec 依据，待依据方给定） | 外部输入（code-constant）：app/src/core/init/preset-gen.ts:123（锚：`export const RESTING_FLOOR`） | `app/src/core/init/preset-gen.ts` |
| `resting.weights` | null（见未载区间） | asset：team/spec-resting-weights.md §3（每 term 挂依据 B-1..B-6） | 外部输入（data-file）：app/data/resting-weights.json#rows | `app/src/core/init/preset-gen.ts` |
| `affection.band` | [0, 1] | asset：app/data/affection-weights.json _bandNote（团队构造·可调） | 外部输入（data-file）：app/data/affection-weights.json#band | `app/src/core/init/preset-gen.ts` |
| `affection.floor` | [0, 1] | asset：app/data/affection-weights.json _bandNote（团队构造·可调） | 外部输入（data-file）：app/data/affection-weights.json#floor | `app/src/core/init/preset-gen.ts` |
| `affection.weights` | null（见未载区间） | asset：team/spec-resting-weights.md §8（形态逐字）＋ app/data/affection-weights.json rows | 外部输入（data-file）：app/data/affection-weights.json#rows | `app/src/core/init/preset-gen.ts` |
| `vad.loads` | null（见未载区间） | asset：派生量与动力学.md §2.4（负载排序；具体值文档未载 ⇒ 文件自标团队构造·待确认） | 外部输入（data-file）：app/data/vad-loads.json#loads | `app/src/core/numeric/vad.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` |
| `vad.resting` | [0, 1] | asset：派生量与动力学.md「唤醒静息基线 0.55」（文件自标待确认） | 外部输入（data-file）：app/data/vad-loads.json#_meta.baseline.arousal_resting | `app/src/core/numeric/vad.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` |
| `emotion.pn.weights` | null（见未载区间） | asset：app/src/core/compile/derived-current.ts CONSTRUCTED_PN_WEIGHTS（组内等分 1/|组|，团队构造·可调） | 外部输入（code-constant）：app/src/core/compile/derived-current.ts:30（锚：`export const CONSTRUCTED_PN_WEIGHTS`） | `app/src/core/numeric/vad.ts`、`app/src/core/compile/derived-current.ts`、`app/src/cli/init-first.ts` |
| `expression.scalarBounds` | [0, 1] | asset：变量定义 §3.1–3.6 界 0–1（表达式五标量的硬界） | 外部输入（code-constant）：app/src/core/expression-derivation.ts:96（锚：`export const EXPRESSION_SCALAR_BOUNDS`） | `app/src/core/expression-derivation.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` |
| `expression.driveSigns` | null（见未载区间） | asset：变量定义 L615–782 驱动表（只有方向、无幅度） | 外部输入（code-constant）：app/src/core/expression-derivation.ts:22（锚：`export const EXPRESSION_DRIVE_SIGNS`） | `app/src/core/expression-derivation.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` |
| `expression.equalShare.weights` | null（见未载区间） | asset：app/src/core/expression-derivation.ts EXPRESSION_EQUAL_SHARE_WEIGHTS（1/|驱动集|，团队构造·可调） | 外部输入（code-constant）：app/src/core/expression-derivation.ts:37（锚：`export const EXPRESSION_EQUAL_SHARE_WEIGHTS`） | `app/src/core/expression-derivation.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` |
| `world.shape.natures` | null（见未载区间） | asset：世界标签库.md §一／§二；app/src/core/perception/world-shape.ts NATURES（内联常数；d6 §9 指出注释称来源 world-library.json 与实现不符） | 外部输入（code-constant）：app/src/core/perception/world-shape.ts:43（锚：`const NATURES: readonly NatureRow[]`） | `app/src/core/perception/world-shape.ts`、`app/src/core/world/context-brief.ts` |
| `world.weather.staticPercent` | null（见未载区间） | asset：世界系统.md L454–460 第二列（七种天气静态概率，合计 100） | 外部输入（code-constant）：app/src/core/world/weather.ts:32（锚：`export const WEATHER_STATIC_PERCENT`） | `app/src/core/world/weather.ts`、`app/src/core/world/context-brief.ts` |
| `world.weather.w0Step` | [0, 0] | asset：世界预设库.md L132「k₀｜常数 0」 | 外部输入（code-constant）：app/src/core/world/weather.ts:81（锚：`export const W0_STEP`） | `app/src/core/world/weather.ts`、`app/src/core/world/context-brief.ts` |
| `world.weather.wxDomain` | null（见未载区间） | asset：世界预设库.md L134「PRNG(种子, 0, "wx")」 | 外部输入（code-constant）：app/src/core/world/weather.ts:84（锚：`export const WX_DOMAIN`） | `app/src/core/world/weather.ts`、`app/src/core/world/context-brief.ts` |
| `daypart.startHours` | null（见未载区间） | asset：世界系统.md L526–L533 八行范围表（左闭整点） | 外部输入（code-constant）：app/src/core/world/daypart.ts:27（锚：`export const DAYPART_START_HOURS`） | `app/src/core/world/daypart.ts`、`app/src/core/world/context-brief.ts` |
| `daypart.utcOffsetHours` | [-12, 14] | asset：世界系统.md L517「时区｜默认 UTC+8」 | 外部输入（code-constant）：app/src/core/world/daypart.ts:36（锚：`export const DEFAULT_UTC_OFFSET_HOURS`） | `app/src/core/world/daypart.ts`、`app/src/core/world/context-brief.ts` |
| `archive-form.fields` | null（见未载区间） | asset：app/data/archive-form.json fields（表单规格；日期上限吃墙钟＝d6 R5） | 外部输入（data-file）：app/data/archive-form.json#fields | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/archive-form.ts`、`app/src/cli/init-first.ts` |

## 4 · 人格输入（`class=persona`）

| 参数 | range | 出处 | 谁给（外部输入） | 消费者 |
|---|---|---|---|---|
| `classId` | null（见未载区间） | asset：app/data/preset-axis.json _source（所有者裁定逐字：「预设＝极性组合；库＝函数、不存表；滑块＝无极偏移、不翻转极性；不偏＝区间中点；保留 classId」） | 外部输入（form）：建档表单（10 轴极性） | `app/src/adapters/init-preset.ts`、`app/src/adapters/snapshot-entry.ts`、`app/src/core/init/snapshot-emotion.ts`、`app/src/cli/init-first.ts` |
| `character.archive.name` | null（见未载区间） | asset：app/data/archive-form.json fields（表单字段规格）＋ d6 §8 对照表 | 外部输入（form）：建档表单原值（死档案 WORM 封存） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/archive-form.ts`、`app/src/cli/init-first.ts` |
| `character.archive.self_claim` | null（见未载区间） | asset：app/data/archive-form.json fields（表单字段规格）＋ d6 §8 对照表 | 外部输入（form）：建档表单原值（死档案 WORM 封存） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/archive-form.ts`、`app/src/cli/init-first.ts` |
| `character.archive.birthday` | null（见未载区间） | asset：app/data/archive-form.json fields（表单字段规格）＋ d6 §8 对照表 | 外部输入（form）：建档表单原值（死档案 WORM 封存） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/archive-form.ts`、`app/src/cli/init-first.ts` |
| `character.archive.user_name` | null（见未载区间） | asset：app/data/archive-form.json fields（表单字段规格）＋ d6 §8 对照表 | 外部输入（form）：建档表单原值（死档案 WORM 封存） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/archive-form.ts`、`app/src/cli/init-first.ts` |
| `character.archive.user_gender` | null（见未载区间） | asset：app/data/archive-form.json fields（表单字段规格）＋ d6 §8 对照表 | 外部输入（form）：建档表单原值（死档案 WORM 封存） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/archive-form.ts`、`app/src/cli/init-first.ts` |
| `character.archive.user_birth_month` | null（见未载区间） | asset：app/data/archive-form.json fields（表单字段规格）＋ d6 §8 对照表 | 外部输入（form）：建档表单原值（死档案 WORM 封存） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/init/archive-form.ts`、`app/src/cli/init-first.ts` |
| `world.nature` | null（见未载区间） | asset：世界标签库.md §一（四类自然）＋ app/data/parameters.json #30 env_nature | 外部输入（form）：建档输入（世界两维／种子） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` |
| `world.civ` | null（见未载区间） | asset：世界标签库.md §二（四类人文）＋ app/data/parameters.json #31 env_civ | 外部输入（form）：建档输入（世界两维／种子） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` |
| `world.seed` | null（见未载区间） | asset：世界预设库.md（种子）；d6 §3：随机来源时是唯一一份 | 外部输入（form）：建档输入（世界两维／种子） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` |
| `world.seedSource` | null（见未载区间） | asset：app/src/core/init/world-seed.ts SEED_SOURCES | 外部输入（form）：建档输入（世界两维／种子） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` |
| `memory.seed.prose` | null（见未载区间） | asset：app/reports/d6-init-audit.md §8 对照表（prose 是输入，正文不在断面） | 外部输入（form）：建档输入散文（草稿 _tmp/i1/draft.json 的 prose） | `app/src/core/init/memory-seed.ts`、`app/src/cli/init-first.ts`、`app/src/adapters/snapshot-entry.ts` |
| `address.thresholds` | null（见未载区间） | asset：变量定义 L774–782（称呼三路）＋ app/src/core/expression-derivation.ts AddressThresholds | 外部输入（form）：调用方传入（当前未给 ⇒ 称呼沿用基线） | `app/src/core/expression-derivation.ts`、`app/src/cli/init-first.ts`、`app/src/core/compile/derived-current.ts` |

## 5 · 运行时状态与成长学到（`class=state` / `class=learned`）

| 参数 | class | range | 出处 | producer | 消费者 |
|---|---|---|---|---|---|
| `character.emotion.emo_joy` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_sadness` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_acceptance` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_disgust` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_fear` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_anger` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_anticipation` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_approach` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.emotion.emo_distance` | state | [0, 1] | asset：app/data/parameters.json 该维文档范围 0–1；初始化时从静息值拷贝一次，此后独立（d6 §8「真正该存的输入与状态」） | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/emotion-round.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/numeric/modulation.ts`、`app/src/core/pipeline.ts` |
| `character.affection.aff_intimacy` | state | [-1, 1] | asset：app/data/parameters.json 该维范围；初始化时从感情基线拷贝一次，此后独立 | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/affection-state.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/pipeline.ts` |
| `character.affection.aff_commitment` | state | [-1, 1] | asset：app/data/parameters.json 该维范围；初始化时从感情基线拷贝一次，此后独立 | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/affection-state.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/pipeline.ts` |
| `character.affection.aff_trust` | state | [-1, 1] | asset：app/data/parameters.json 该维范围；初始化时从感情基线拷贝一次，此后独立 | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/affection-state.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/pipeline.ts` |
| `character.affection.aff_longing` | state | [0, 1] | asset：app/data/parameters.json 该维范围；初始化时从感情基线拷贝一次，此后独立 | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/affection-state.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/pipeline.ts` |
| `character.affection.aff_attach_anx` | state | [0.24, 0.614] | asset：app/data/parameters.json 该维范围；初始化时从感情基线拷贝一次，此后独立 | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/affection-state.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/pipeline.ts` |
| `character.affection.aff_attach_avo` | state | [0.122, 0.518] | asset：app/data/parameters.json 该维范围；初始化时从感情基线拷贝一次，此后独立 | 外部输入（state-copy）：snapshot-emotion.ts copyOnce（初始化拷贝一次，之后不追平） | `app/src/core/numeric/affection-state.ts`、`app/src/adapters/turn-assembly.ts`、`app/src/core/pipeline.ts` |
| `at` | state | null（见未载区间） | asset：app/reports/d6-init-audit.md §8 对照表（输入·时钟读数） | 外部输入（clock）：调用方传入的墙钟读数（init-first.mjs 缺省 Date.now()/1000） | `app/src/adapters/snapshot-entry.ts`、`app/src/core/perception/world-state.ts`、`app/src/core/snapshot.ts`、`app/src/cli/init-first.ts` |
| `turn` | state | null（见未载区间） | asset：app/reports/d6-init-audit.md §8 对照表（状态·常数起点） | 外部输入（state）：初始化置 0；回合推进由主循环写 | `app/src/core/snapshot.ts`、`app/src/adapters/snapshot-entry.ts` |
| `growth.tierOffset.strong` | learned | null（见未载区间） | team：app/data/growth-params.json tierOffset.strong（strong 档轴偏移量（B9 派单逐字；所有者原话件未载））；consumer app/src/core/memory/growth.ts | 外部输入（data-file）：app/data/growth-params.json#tierOffset.strong.value | `app/src/core/memory/growth.ts` |
| `growth.tierOffset.mid` | learned | null（见未载区间） | team：app/data/growth-params.json tierOffset.mid（mid 档轴偏移量）；consumer app/src/core/memory/growth.ts | 外部输入（data-file）：app/data/growth-params.json#tierOffset.mid.value | `app/src/core/memory/growth.ts` |
| `growth.tierOffset.weak` | learned | null（见未载区间） | team：app/data/growth-params.json tierOffset.weak（weak 档轴偏移量）；consumer app/src/core/memory/growth.ts | 外部输入（data-file）：app/data/growth-params.json#tierOffset.weak.value | `app/src/core/memory/growth.ts` |
| `growth.cap` | learned | null（见未载区间） | team：app/data/growth-params.json cap（十维偏移的整体封顶）；consumer app/src/core/memory/growth.ts | 外部输入（data-file）：app/data/growth-params.json#cap.value | `app/src/core/memory/growth.ts` |
| `growth.maxAxesPerCreed` | learned | null（见未载区间） | team：app/data/growth-params.json maxAxesPerCreed（每条信条最多动几条轴）；consumer app/src/core/memory/growth.ts | 外部输入（data-file）：app/data/growth-params.json#maxAxesPerCreed.value | `app/src/core/memory/growth.ts` |
| `mem.forgetting.baseDays` | learned | null（见未载区间） | team：app/data/evolution-params.json forgetting.baseDays（遗忘基准天数（spec-memory M-05））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#forgetting.baseDays.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.forgetting.weightCoeff` | learned | null（见未载区间） | team：app/data/evolution-params.json forgetting.weightCoeff（权重系数 0.5（M-05））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#forgetting.weightCoeff.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.forgetting.arousalCoeff` | learned | null（见未载区间） | team：app/data/evolution-params.json forgetting.arousalCoeff（唤醒系数 0.4（M-05））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#forgetting.arousalCoeff.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.forgetting.recallCountCoeff` | learned | null（见未载区间） | team：app/data/evolution-params.json forgetting.recallCountCoeff（想起次数系数 0.6（M-05））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#forgetting.recallCountCoeff.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.forgetting.archiveAt` | learned | null（见未载区间） | team：app/data/evolution-params.json forgetting.archiveAt（模糊度归档阈 0.90（M-05））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#forgetting.archiveAt.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.activation.tauADays` | learned | null（见未载区间） | team：app/data/evolution-params.json activation.tauADays（激活时间常数天数（§5／§6））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#activation.tauADays.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.activation.weightCoeff` | learned | null（见未载区间） | team：app/data/evolution-params.json activation.weightCoeff（激活权重系数 0.5）；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#activation.weightCoeff.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.activation.rankCap` | learned | null（见未载区间） | team：app/data/evolution-params.json activation.rankCap（排序用封顶 5.0（§9.8））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#activation.rankCap.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.recall.activationBase` | learned | null（见未载区间） | team：app/data/evolution-params.json recall.activationBase（回想激活基 0.5（M-07））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#recall.activationBase.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.recall.recallCountGain` | learned | null（见未载区间） | team：app/data/evolution-params.json recall.recallCountGain（想起次数步长 1（M-07））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#recall.recallCountGain.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `mem.duplicate.tokenOverlap` | learned | null（见未载区间） | team：app/data/evolution-params.json duplicate.tokenOverlap（词元重合判重阈 0.6（M-11））；consumer app/src/core/memory/evolution.ts | 外部输入（data-file）：app/data/evolution-params.json#duplicate.tokenOverlap.value | `app/src/core/memory/evolution.ts`、`app/src/adapters/memory-store.ts` |
| `creed.conflict.takeoverLead` | learned | null（见未载区间） | team：app/data/creed-params.json conflict.takeoverLead（取代门槛（spec-creed §8.2））；consumer app/src/core/memory/creed-conflict.ts | 外部输入（data-file）：app/data/creed-params.json#conflict.takeoverLead.value | `app/src/core/memory/creed-conflict.ts` |
| `creed.conflict.resolveLead` | learned | null（见未载区间） | team：app/data/creed-params.json conflict.resolveLead（彻底解决分差门槛）；consumer app/src/core/memory/creed-conflict.ts | 外部输入（data-file）：app/data/creed-params.json#conflict.resolveLead.value | `app/src/core/memory/creed-conflict.ts` |
| `creed.conflict.resolveHoldDays` | learned | null（见未载区间） | team：app/data/creed-params.json conflict.resolveHoldDays（解决保持天数）；consumer app/src/core/memory/creed-conflict.ts | 外部输入（data-file）：app/data/creed-params.json#conflict.resolveHoldDays.value | `app/src/core/memory/creed-conflict.ts` |
| `creed.tension.tauBaseDays` | learned | null（见未载区间） | team：app/data/creed-params.json tension.tauBaseDays（张力时间常数 21 天（§8.3））；consumer app/src/core/memory/creed-conflict.ts | 外部输入（data-file）：app/data/creed-params.json#tension.tauBaseDays.value | `app/src/core/memory/creed-conflict.ts` |
| `creed.stateFilter.emo_fear` | learned | null（见未载区间） | team：app/data/creed-params.json stateFilter.emo_fear（状态滤镜·恐惧系数（§8.4））；consumer app/src/core/memory/creed-conflict.ts | 外部输入（data-file）：app/data/creed-params.json#stateFilter.emo_fear.value | `app/src/core/memory/creed-conflict.ts` |
| `creed.stateFilter.aff_trust` | learned | null（见未载区间） | team：app/data/creed-params.json stateFilter.aff_trust（状态滤镜·信任系数）；consumer app/src/core/memory/creed-conflict.ts | 外部输入（data-file）：app/data/creed-params.json#stateFilter.aff_trust.value | `app/src/core/memory/creed-conflict.ts` |
| `creed.stateFilter.emo_distance` | learned | null（见未载区间） | team：app/data/creed-params.json stateFilter.emo_distance（状态滤镜·疏离系数）；consumer app/src/core/memory/creed-conflict.ts | 外部输入（data-file）：app/data/creed-params.json#stateFilter.emo_distance.value | `app/src/core/memory/creed-conflict.ts` |
| `refresh.skip.minElapsedSeconds` | learned | null（见未载区间） | team：app/data/refresh-config.json skip.minElapsedSeconds（结算跳过面（Δt 小于阈））；consumer app/src/core/refresh.ts | 外部输入（data-file）：app/data/refresh-config.json#skip.minElapsedSeconds | `app/src/core/refresh.ts`、`app/src/adapters/snapshot-entry.ts` |
| `refresh.dayCut.splitHour` | learned | null（见未载区间） | team：app/data/refresh-config.json dayCut.splitHour（日切小时（参数清单 #72））；consumer app/src/core/refresh.ts | 外部输入（data-file）：app/data/refresh-config.json#dayCut.splitHour | `app/src/core/refresh.ts`、`app/src/adapters/snapshot-entry.ts` |
| `refresh.dayCut.offsetHours` | learned | null（见未载区间） | team：app/data/refresh-config.json dayCut.offsetHours（日切时区偏移（团队构造·可调））；consumer app/src/core/refresh.ts | 外部输入（data-file）：app/data/refresh-config.json#dayCut.offsetHours | `app/src/core/refresh.ts`、`app/src/adapters/snapshot-entry.ts` |
| `refresh.consolidation.periodSeconds` | learned | null（见未载区间） | team：app/data/refresh-config.json consolidation.periodSeconds（强制巩固周期（参数清单 #73））；consumer app/src/core/refresh.ts | 外部输入（data-file）：app/data/refresh-config.json#consolidation.periodSeconds | `app/src/core/refresh.ts`、`app/src/adapters/snapshot-entry.ts` |
| `proactive.recallThreshold` | learned | null（见未载区间） | team：app/data/proactive-config.json recallThreshold（回忆阈值（approved-values-memory mem.retrieval_threshold_tau 中点））；consumer app/src/core/proactive-rate.ts | 外部输入（data-file）：app/data/proactive-config.json#recallThreshold | `app/src/core/proactive-rate.ts`、`app/src/adapters/proactive-refresh.ts` |
| `proactive.decay.halfLifeHours` | learned | null（见未载区间） | team：app/data/proactive-config.json decay.halfLifeHours（激活半衰期（团队构造·可调））；consumer app/src/core/proactive-rate.ts | 外部输入（data-file）：app/data/proactive-config.json#decay.halfLifeHours | `app/src/core/proactive-rate.ts`、`app/src/adapters/proactive-refresh.ts` |
| `proactive.batch.maxCandidates` | learned | null（见未载区间） | team：app/data/proactive-config.json batch.maxCandidates（一批最多几条念头）；consumer app/src/core/proactive-rate.ts | 外部输入（data-file）：app/data/proactive-config.json#batch.maxCandidates | `app/src/core/proactive-rate.ts`、`app/src/adapters/proactive-refresh.ts` |
| `proactive.batch.gapSeconds` | learned | null（见未载区间） | team：app/data/proactive-config.json batch.gapSeconds（连珠炮间隔秒）；consumer app/src/core/proactive-rate.ts | 外部输入（data-file）：app/data/proactive-config.json#batch.gapSeconds | `app/src/core/proactive-rate.ts`、`app/src/adapters/proactive-refresh.ts` |

## 6 · 未载区间（`range=null`）逐条——这些**不许**被当阈值/门槛

| 参数 | 为什么没有区间 |
|---|---|
| `preset.values.aff_drift_band` | 档位型（非数值）：app/data/parameters.json #20 range=null／rangeStatus=undetermined ⇒ 无区间可登记 |
| `character.expression.addressForm` | 档名（枚举：防御式／直呼／默认），非数值，无区间 |
| `character.memory.count` | 条数：文档未载上限；由 prose 条目数决定，无区间依据 |
| `world.weather` | 七名枚举（WEATHER_NAMES），非数值 |
| `world.daypart` | 八段名枚举（DAYPART_NAMES），非数值 |
| `world.section` | 组合文本行（自然×人文×天气×时段），非数值 |
| `world.description` | 十六格文本（世界标签库 §一×§二），非数值 |
| `world.weatherWeights` | 7 项 {name,weight} 表（合计 100）；单值区间无依据 |
| `gaps` | 文本列表（逐条口径说明，22 条现状），非数值 |
| `pending` | 文本列表（待定项说明），非数值 |
| `schema` | 常量字符串（snapshot/1），非数值 |
| `classId` | 10 轴极性逐字拼接（如 LLRRRRRLLL），非数值；取值域＝2^10 极性组合 |
| `preset.version` | 版本号字符串（预设生成器版本），非数值 |
| `preset.pending` | 待定项名列表（字符串数组），非数值 |
| `character.archive.name` | 表单原值（文本／枚举／日期／年月），非数值区间 |
| `character.archive.self_claim` | 表单原值（文本／枚举／日期／年月），非数值区间 |
| `character.archive.birthday` | 表单原值（文本／枚举／日期／年月），非数值区间 |
| `character.archive.user_name` | 表单原值（文本／枚举／日期／年月），非数值区间 |
| `character.archive.user_gender` | 表单原值（文本／枚举／日期／年月），非数值区间 |
| `character.archive.user_birth_month` | 表单原值（文本／枚举／日期／年月），非数值区间 |
| `at` | 时钟读数（epoch 秒），非数值区间；一次性取值不可再取（d6 §3） |
| `turn` | 回合计数（初始化硬置 0，此后递增），文档未载上限 |
| `world.nature` | 四类枚举（海洋性／内陆平原／高纬／山地），非数值 |
| `world.civ` | 四类枚举（孤居／城市／乡镇／府邸），非数值 |
| `world.seed` | 字符串种子，非数值 |
| `world.seedSource` | 来源标签（user-entered／random），非数值 |
| `derived.emo_ambivalence` | 矛盾度（min(P,N)）：界未载 |
| `derived.emo_arousal` | 唤醒（基线＋负载）：界未载 |
| `derived.emotionStrength` | 情绪强度＝十维最大值；口径之一、界未载 |
| `memory.seed.count` | 种子记忆条数（由 prose 切分得出），非数值 |
| `memory.seed.prose` | 散文正文（长文本），非数值；只在建档输入与草稿里，不在断面 |
| `address.thresholds` | 三个称呼阈值（anx／avo／emo）：初始化链未由调用方给出（省略 ⇒ 三路判不了，记 gap），文档未载可调区间 |
| `preset-axis.axes` | 轴表（id／极性端点取向），非数值 |
| `preset-axis.formulas` | 式子表（形状／取向），非数值 |
| `preset-axis._band.cutpoints` | 切点表（切档用），界未载 |
| `resting.weights` | 10 行×29 列稀疏权重矩阵，非单一数值 |
| `affection.weights` | 6 行×29 列稀疏权重矩阵，非单一数值 |
| `vad.loads` | 八维负载表，非单一数值 |
| `emotion.pn.weights` | P／N 组内等分权重，非单一数值 |
| `expression.driveSigns` | 方向表（键名＋正负号），非数值 |
| `expression.equalShare.weights` | 等分权重表（结构量派生），非单一数值 |
| `world.shape.natures` | 四行自然×四列人文的文本与天气权重表，非单一数值 |
| `world.weather.staticPercent` | 七项静态概率表，非单一数值 |
| `world.weather.wxDomain` | PRNG 域名（字符串），非数值 |
| `daypart.startHours` | 八个起始整点（0..23），表而非单值 |
| `archive-form.fields` | 六个字段规格表，非单一数值 |
| `growth.tierOffset.strong` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `growth.tierOffset.mid` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `growth.tierOffset.weak` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `growth.cap` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `growth.maxAxesPerCreed` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.forgetting.baseDays` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.forgetting.weightCoeff` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.forgetting.arousalCoeff` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.forgetting.recallCountCoeff` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.forgetting.archiveAt` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.activation.tauADays` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.activation.weightCoeff` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.activation.rankCap` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.recall.activationBase` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.recall.recallCountGain` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `mem.duplicate.tokenOverlap` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `creed.conflict.takeoverLead` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `creed.conflict.resolveLead` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `creed.conflict.resolveHoldDays` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `creed.tension.tauBaseDays` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `creed.stateFilter.emo_fear` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `creed.stateFilter.aff_trust` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `creed.stateFilter.emo_distance` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `refresh.skip.minElapsedSeconds` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `refresh.dayCut.splitHour` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `refresh.dayCut.offsetHours` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `refresh.consolidation.periodSeconds` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `proactive.recallThreshold` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `proactive.decay.halfLifeHours` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `proactive.batch.maxCandidates` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |
| `proactive.batch.gapSeconds` | 规格／数据件给点值或阈值；未声明该参数本身的可调区间（本表不发明） |

## 7 · 阈值位点（rule 3 的判据面）

登记在案的「拿某参数当分界」的位置；表里点名的参数必须有已载 `range`（否则判据红）。

| 参数 | 位点（内容锚） | 用途 |
|---|---|---|
| `preset.values.addr_threshold_anx` | app/src/core/expression-derivation.ts:197（锚：`if (hits > anx)`） | 称呼第 1 路判定：aff_attach_anx 超阈值 ⇒ 防御式（变量定义 L774–782） |
| `preset.values.addr_threshold_avo` | app/src/core/expression-derivation.ts:198（锚：`avoids < avo && input.emotionStrength > emo`） | 称呼第 2 路判定：aff_attach_avo 低于阈值且情绪强度高 ⇒ 直呼 |
| `preset.values.exp_address_thr_emo` | app/src/core/expression-derivation.ts:198（锚：`avoids < avo && input.emotionStrength > emo`） | 称呼第 2 路的情绪强度阈值 |

## 8 · `droppable=false` 的派生例外

- `character.memory.count`：d6 §8：唯一不可重算的派生（输入 prose 不在断面；删后仅凭断面无法逐字复原，需 memory.json 条目数）。spec-params §2「derived⇒true」的例外，已上报口径。

## 9 · 未决（本表不自裁）

- rule3 字面读法 vs learned 阈值：spec-params §3「range=null 不许当阈值」若按字面推广到 learned 类（如 mem.forgetting.archiveAt=0.9、mem.duplicate.tokenOverlap=0.6、creed.conflict.takeoverLead=3）则这些在册阈值都在「用未载界卡人」。本版只把**判定位点**登记为 thresholdSites（三处称呼阈值，均有已载区间 [0,1]），learned 的那些未列入 ⇒ 未作判断，交核验方/口径方裁。
- character.memory.count 的 droppable=false 是 spec-params §2「derived⇒true」的唯一例外（d6 §8 证据：输入 prose 不在断面）。已登记在 droppableExceptions，未改 spec。
- resting.floor=0.02 在代码里自陈「无 spec 依据」；本表如实登记其来源与缺口，未改值、未补依据。
- grade 说明：producer.at 同时给内容锚与行号；以内容锚为准（RULES §2）。行号由锚实时算出，锚漂移即生成失败。

## 10 · 生成时读到的源件指纹（sha256[0:16]）

| 源件 | 指纹 |
|---|---|
| `app/data/preset-axis.json` | `3bf7f8a85cb3114a` |
| `app/data/resting-weights.json` | `9cf2a56e86e49b50` |
| `app/data/affection-weights.json` | `46ce0ff222c545a3` |
| `app/data/vad-loads.json` | `d1d4d3314830dd7e` |
| `app/data/parameters.json` | `4c1cacb9c29a67ce` |
| `app/data/archive-form.json` | `25415d222c8b7165` |
| `app/runtime/snapshot.json` | `dc7be0369992f82e` |
| `app/reports/d6-init-audit.md` | `670f0078f5c839c5` |

