# REVIEW-B37 · 沉淀腿接线（E-1：把 `sedimentOf` 接进产品路径）

**一句话**：沉淀**进入了她的感情**——`/turn` 每轮用同一份窗口样本算一次 `settle`，s7 的回归目标由 `base`
改为 `base + settle_d`；缺件（窗口／settle-map／端点）时 `settle` 交 `null`、读数点名缺什么，目标退回 `base`。
沉淀算式（`core/numeric/sediment.ts`）**一个数、一行都没动**。

## 一、接法（四步 ＋ 一处调用）

| 步 | 落点 | 做了什么 |
| --- | --- | --- |
| ① | `adapters/ui-api.ts:905` | 窗口样本＝`readWindowHistory(snapshotRawBefore)` 的**同一份**（`:874` 窗口读数已在用，不另开存储） |
| ②③ | `adapters/sediment-wire.ts:136 sedimentWireOf` | `samplesFromWindow` → `sedimentOf(samples, roundAt*1000, loadSettleMap(), endpointsOfImpulse())`；`windowDays`／权重取 `app/data/settle-map.json`，端点取 `affection-impulse.json`（#39 最重格） |
| ④ | `core/segments/steps.ts:63,105` | `affectionOfEmotion` 加第 9 参 `settle`，只在这一处传进 `affectionStep`（`:95`）；没给 ⇒ 一格不传 |
| 调用 | `core/pipeline.ts:1753,1777` | `snap.affectionSettle` → `affectionOfEmotion(..., affSettle)`；快照键由 `adapters/ui-api.ts:1083` 供给（`entry-pipeline.ts:64` 开到搬运口） |
| 时间 | `ui-api.ts:905` | `nowMs ＝ 本轮 roundAt`（#67）：两处调用点都从 main 的 `handle({now})`／`DialogueCompose.now` 原样转进来（`:1749`／`:1858`），本函数不另读钟 |
| 驱动维 | `sediment-wire.ts:170` | 驱动维（`affection-weights.json` 行上 `driver`，现为 `aff_longing`）**不进 settle**：它的值由驱动源直接落 `after` |

**无新增写盘**（纯读＋纯算；断面仍由入口既有 `writeSnapshot` 收口）；**一轮只算一次**（快照与读数共用）。
读数可读：`readings.sediment`＝`settle／skipped／nowMs／windowDays／included／excluded／empty／occupancy／shares／dev／weightedDev／endpoints／sources`。

## 二、读数（`_tmp/b37/`）

1. **`before-after.md`** ① 接前 `step.settle = {applied:false, values:{}, targets:{}, why:"沉淀层没给…"}`
   ⇒ 有效目标逐维＝base；接后 `applied:true`、`targets=base+settle`（焦虑 **+0.002333**、信任 **−0.004739**、
   亲密 −6.91e−5、承诺 +6.91e−5、回避 +0.001532）。两段读数原文都在。
2. **`personas.md`** ② 同人格、两份不同情绪占比的 5 天窗口：信任 −0.005009 vs **+0.002285**，
   焦虑 +0.002333 vs +6.84e−5；可给的五维**全部不同**。
3. **`idem.md`** ③ 同一 (窗口, roundAt) 两次：settle 逐位相同，sha256 `551ca0cefa5e609f…2ccd2f37` 两次一致。
4. **`neg.md`** ④ 均衡窗口（十维 0.4 × 7 轮 × 24h）：可给的维 settle 全部 `Object.is(x,0)`，`empty=false`。
5. **`neg.md`** ⑤ 缺窗口／缺 settle-map／缺端点 ⇒ 各自 `settle:null` ＋ `skipped` 点名「沉淀无输入（缺 X）」；
   负控制：均衡的「算出 0」（settle≠null、empty=false）与缺件的「null」分得开。
   （用不存在的路径代替真删数据件：并行任务共用工作区，不删真实 `app/data/settle-map.json`。）
6. **`live.md`／`live-turn.json`** 产品路径实跑（副本→三步初始化→播种 10 轮 5 天窗口→`POST /turn`）：
   回包 `readings.sediment = { settle:{信任 −0.004739／焦虑 +0.002333／…}, skipped:[], nowMs:1795526608000,
   windowDays:5, windowSamples:10, included:9, empty:false }`，`s7` 状态 `produced`——**产品路径真的通电**。

## 三、门禁与既有判据

- `tsc -p app/tsconfig.build.json` ⇒ **0 错**；`check-layers.mjs --root .` ⇒ `violations: 0`／`LAYERS PASS`。
- `r110-sediment-check.mjs` ⇒ **42 PASS / 0 FAIL**（沉淀算式回归全绿）。
- `gate.mjs --all` ⇒ S1–S6 全 PASS，末行 `GATE PASS`（S4 smoke-chain 406.1s）。
- 新增自检 `b37-sediment-wire-check.mjs` ⇒ **19 PASS / 0 FAIL**；`b37-live-sediment.mjs` ⇒ `PASS`（见上）。

## 四、留白与风险（如实登记）

- 沉淀的 `nowMs` 只用 `roundAt`；同轮 `feed`（窗口样本 `atEpochSeconds`、世界两维）仍取**入口钟**——两源尚未收敛
  （`h39-FA.md` ②6 已登记），本单不顺手改那一路。
- `settle` 只挪**目标**、不写 `base`／13 轴（`assertBaseUnchanged` 照旧）；`settle-map.json` 权重仍标「团队构造·待确认」。
