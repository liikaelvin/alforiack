# REVIEW-R109 — 成长扩到全轴（核心记忆在 13 轴上的加减）

**结论一句话**：成长的作用面由「感情六维」扩到「13 根初始化轴」（`轴值 = 初始值 ＋ Σ 有效核心记忆在该轴的增量`），
形状复用既有 push 记录、落点复用既有 `initParams` 块、闸复用既有 `BASE_WRITE_SOURCES`，抖动一格写不进去。

## 一、改法（6 个产品文件 ＋ 1 个自检脚本）

| 文件 | 改了什么 |
| --- | --- |
| `core/memory/creed-growth.ts` | ①`GrowthParams.axisIds`（注入 13 轴 id）；②`validateGrowthPush` 键族由「只 aff_」扩为「aff_ ＋ 任意初始化轴 id」，自造轴 id 记不合格点名；③新增 `recomputeAxes`（按轴重算，不夹区间）／`rebaseAxes`（移除旧核＋加入新核，与 `rebaseAffection` 同一条式子）；④`recomputeAffection` 遇轴键**跳过并写 skipped**（两族键共存一条记录，互不吞） |
| `core/numeric/base-layer.ts` | `assertAxisWriteSource`（**复用** `BASE_WRITE_SOURCES`，不另立表）＋`assertAxesUnchanged`（与 `assertBaseUnchanged` 同一段比对逻辑）；`assertBaseWriteSource` 措辞/行为一字未改 |
| `core/init/init-params.ts` | `initParams.axisValues?`＝13 轴**当前值**（初始化那一刻＝`axes` 拷贝；`axes` 初始值永不改）；读回键集必须与 `axes` 逐键相同，写后逐位回读 |
| `adapters/creed-config.ts` | `loadPresetAxisIds()` 逐字读 `app/data/preset-axis.json`（`axes[]`＋`personalityAxes[]`，不手抄）⇒ 注入 `growth.axisIds` |
| `adapters/creed-induction-wire.ts` | 新增 ⑦b「轴重算」：过 `assertAxisWriteSource` → `rebaseAxes` → 交 `axesRecompute`／`axesDelta`／`axesWrite`；核心集没变 ⇒ `noop`、`axesWrite=null` |
| `adapters/axis-writeback.ts`（新） | 唯一轴写回口：`writeAxesBack`（写 `initParams.axisValues`，`axes` 逐位抄回）＋来路/按值闸＋`axisValuesOfSnapshot` |
| `adapters/ui-api.ts` | 把 `initParams.axes`/`axisValues` 喂进信念链；回合末写回 `axisValues`；抖动轮按值核 `assertAxesUnchanged(前后)` |
| `app/scripts/r109-growth-axes-check.mjs`（新） | ①–⑦＋负控制，39 条断言，产出四份读数 |

## 二、四份读数（`_tmp/r109/`）

- **`axes.md`** ①升核 `他答应的事总会算数`（S3 +0.2／P4 −0.15）：S3 60→**60.2**、P4 −21→**−21.15**，其余 11 根逐位不动（13 轴表给前后）；
  ③同一条改 `superseded`：13 轴**逐位回初始值，误差 0**（S3 60.2→60、P4 −21.15→−21）；④负增量 `他不太会主动说心里话`：P5 45→**44.75**（−0.25）。
- **`stack.md`** ②两条核心叠在 S3（+0.2 与 −0.1）⇒ 净 **0.1**，当前值 60.1；核心集倒序读数逐位相同。
- **`neg.md`** ⑤抖动不写轴：`assertAxisWriteSource('jitter')` 真抛（原文入档）／无升核一轮 `rebaseAxes` noop／成长轮写盘 `written:true` 且 `axes` 不动、抖动轮盘上 13 轴逐位不变／假「抖动写轴」实现被 `assertAxesUnchanged` 真拦。
  ⑥非法轴 id：`S9` 重算期抛（点名）＋装载期 S9/P6/S33/X1 记不合格；缺 `axisIds`／缺一根初始值也抛。
- **`gate.md`** ⑦门槛未动：`creed.json:params.promote`＝5／0／30 天逐字在位，判据仍在 `creed-face.ts` L156/L158/L159/L162；本 run 改的文件不含门槛文件、不新增时间门槛判据。
  门禁：`tsc -p app/tsconfig.build.json` 0 错；`check-layers.mjs --root .` `LAYERS PASS`（violations 0）。

## 三、负控制与回归

- 变异负控制：把 `recomputeAxes` 改成「`superseded` 也照样算增量」⇒ 自检 **③／③b 真红**（37 PASS/2 FAIL），复原后 39/0。
- 既有自检：`r68-base-persona-check` 20/20 PASS、`r60-creed-expectation-check` 24/24 PASS、`h317` 20/21（唯一红＝缺 `_tmp/h317/replay.json` 真跑读数）。
  `h318`／`h319`／`r62` 在本树**改前即红**（缺 `_tmp/h318/replay.json`、`_tmp/h309/run-1.json`、`_tmp/r62/lib.mjs`、`_tmp/h319/replay.json` 真跑产物），与本次改动无关。

**风险与留白**：轴值**不夹区间**（−100…+100 是滑条值域，不是本层边界；单条 ±0.3、核心最多 12 面 ⇒ 最坏 ±3.6）；轴增量沿用 `pushMaxAbs`（未新增参数）；
旧断面无 `initParams`／`axisValues` ⇒ 轴不重算、写回不落盘并报缺（不拿 0 或初始值顶）。
