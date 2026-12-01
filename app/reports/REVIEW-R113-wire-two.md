# R113 · 两处空跑接线（调制振幅／人格判据）

## 一 · C-05／C-06 调制振幅：改前「算了没人看见」→ 改后「缺就明写未载」

- **改前走不到**：`s5.tuning` 只在 `runPipeline` 的 `readings` 内存里（`pipeline.ts:1846` 装配），`turn-assembly.ts:turnContextOf` 只搬 `s3`／`s6`，`/turn` 回执 `pipelineReading` 只给段名／缺项 ⇒ 缺振幅**产品侧一个字都看不到**（实测改前 `pipeline.modulation = null`，`tuning.why` 只是「调制幅度未给…」）。
- **来源核查（无来源，不编数）**：`app/data/*.json` 里带 `modulationAmplitude` 的＝**0 个**；带 ModAmplitude 键名的只有 `turn-cache-schema.json`（段形状声明，无取值）。
- **改后走到**：`modulation.ts:113` 唯一读数原文 `调制未载（缺振幅）`；`:195` `modulationLoadOf`；`pipeline.ts:1068` 写进 `s5.tuning.why`；`entry-pipeline.ts:485-505` 并进 `pipelineReading().modulation` ⇒ `POST /turn` 的 `pipeline`（`ui-api.ts:1523`）带 `{loaded:false, reading:'调制未载（缺振幅）', applied:false, reason:'#39 幅度表未载'}`。
- **负控制**（`modulation.ts:146-149`）：`amplitude=null` 却给 `targets` ⇒ 真抛「调制未载（缺振幅）：amplitude=null 却给了 targets ⇒ 不许按 0 参与计算（…）」。
- 读数：`_tmp/r113/amplitude.md`（探针 `app/scripts/r113-modulation-amplitude-check.mjs`，**23/23 PASS**，日志 `_tmp/r113/amplitude.log`）。

## 二 · F-06／F-07 人格两条判据：改前只在归档自检里跑 → 改后建档确认时拦人

- **改前走不到**：两判据的调用点只有 `selfcheck/archive/check-miss-init.mjs:70`／`:77` ⇒ 产品链上从没执行。
- **改后走到**：`draft-store.ts:245` 在 `confirmDraft` 的「语义校验全部先于任何写」块①内读草稿可选键 `dimensions[]`，逐条调 `checkCriterionOne`（`:221`）／`checkCriterionTwo`（`:228`）；不合格**真抛且点名哪一维／哪一条**，回执 `DraftPromotion.dimensions` 随 `/init/confirm` 的 `preset.promotion` 交回。
- **拦截原文**：`dim_candidate_no_ztc: 判据二未答 —— 既写不出「她停在哪」（零点 / 基线），…⇒ 不许进那 29 项（人格分类.md L383–L389）`；拦住时断面／死档案**都不在盘上**。判据一同形（`…判据一未答 —— …（L372–L381）`）。
- **不误伤**：无 `dimensions` 键的合法草稿照常确认（回执 `declared:0` ＋「无对象可查（不是「已通过」）」）；合格档成功；只答「多久回到那儿」也算答出。
- 读数：`_tmp/r113/gate.md`（探针 `app/scripts/r113-persona-gate-check.mjs`，**16/16 PASS**，日志 `_tmp/r113/gate.log`）；调用点行号：`_tmp/r113/callsites.md`。

## 三 · 自验（命令与输出）

```
node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json   → tsc exit=0
node app/scripts/check-layers.mjs --root .                               → LAYERS violations: 0 / LAYERS PASS
node app/scripts/r113-modulation-amplitude-check.mjs                     → R113 调制振幅：23/23 PASS
node app/scripts/r113-persona-gate-check.mjs                             → R113 人格判据：16/16 PASS
```

## 四 · 风险与未决（不修，登记）

1. `node app/scripts/gate.mjs` 本机**红在 S4 `smoke-chain`**：「第S4c步（压缩执行层）：atoms 未下降（2 → 2）」（S1／S2／S3／S3b 全 PASS）。该步走 `/turn → 写侧压缩`（`core/memory/compress.ts`／`snapshot-entry.ts:applyWriteSide`，**本单未改**），与本次四处改动无调用关系；但仓里没有这 4 个文件的改前版本可 checkout ⇒ **未做改前对照，不能断言它改前就红**，留给复核方对表。
2. `tuned.appraisal`（`pleasantnessInput`／`ambiguitySensitivity`）**全仓无消费点**（`landing.appraisal` 从未置 true）⇒ 日后接上振幅，A 落点仍是「算出来没人吃」；接它要改评价层入口（算式侧），本单不碰。
3. 产品草稿当前**不产** `dimensions[]`（七屏没有「加维度」一屏）⇒ 判据闸「有对象才查」，无对象时回执明写，不冒充「已通过」。

## 一句话

两处都不再空跑：振幅缺了在 `/turn` 回执里明写「调制未载（缺振幅）」且不按 0 参与（给 `targets` 就抛）；人格两条判据在 `confirmDraft` 建档时就拦人并点名哪一维哪一条；tsc＋layers 绿，剩下的是 gate S4 那处与本单无关的红。
