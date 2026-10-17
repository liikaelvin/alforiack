# 实现 · 世界与天气：七种天气与静态概率 ＋ 两维标签枚举 ＋「集合不许增删」守卫

> 依据＝`app/reports/spec-fix-world.md`（80 行／11386 字节／sha256 `be8a986b…5a91ed`）**逐条照落**；位点＝其 §1–§4。
> 本件＝48 行／sha256 `ed9c594af304937e6044e95cd34f736f52c620736df69f12e934dabab36fc801`。
> 只改被批准范围；**未新增写入口**（仍恰 5 条）；未动 `parameters.json`；未改资产、未改既有判据/期望值。
> 命令一律 `$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，工作区根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`。

## 1 · 改前 → 改后（逐件；指纹＝sha256 前 12 位）

| # | 文件 | 改前 | 改后 | 指纹（改后·全 64 位见 §3 命令输出） |
|---|---|---|---|---|
| 1 | `app/src/core/world/weather.ts` | 35 行；只有 `WeatherWeight`＋`selectWeather`（L20–22 只断言「非空」、L24–26「合计为正」）；**无名字表/概率表/类型/守卫** | 99 行；**补**：`WEATHER_NAMES`（`as const` 七名逐字逐位）／`WeatherName`／`WEATHER_STATIC_PERCENT`（35/25/15/10/5/5/5）／`WEATHER_SET_SIZE`／`WEATHER_PERCENT_SUM`／`weatherStaticWeights()`／`assertWeatherVocabulary()`；`selectWeather` **替换**为保留原两检（签名与行为一字未改） | `4f6cbec83f67…` |
| 2 | `app/src/core/world/world.ts` | 101 行；`advance()` 直接抽天气 | 104 行；**补** import＋在 `advance()` 抽天气**前**调 `assertWeatherVocabulary(inputs.weatherWeights)`（守卫**挂进调用链**）；事件表**不受**该守卫约束（`selectWeather` 保持通用） | `fed0a8985374…` |
| 3 | `app/src/core/world/index.ts` | 24 行；只导出 `selectWeather` | 33 行；**补**导出新表/新函数/新类型（桶面，无写操作） | `fa5fcb84c0a5…` |
| 4 | `app/src/core/compile/world.ts` | 133 行；8 个中文名（L24／L27）＋`env_nature`／`env_civ` | 163 行；**补** `WORLD_NATURE_IDS`／`WORLD_CIV_IDS`（序＝现常量行序）＋`worldIdsOf()`／`worldIdOf()`；**8 个中文名一字未改**、`env_nature`／`env_civ` 未与 slug 混写 | `afe8bf3e654e…` |
| 5 | `app/selfcheck/check-world-weather.mjs` | 不存在 | 新增 280 行**只读**仪器：P1–P8＋`--root` 换根（负控制用）；**不写盘**（故 `check-all` 把它当只读脚本**真跑**） | `f2948b609958…` |
| 6 | `app/selfcheck/fixtures/world-window.json` | `weatherWeights` 只 3 名（晴5/阴3/雨2）——**与「集合不许增删」不相容**，守卫一挂就没法跑 | `weatherWeights` 改为**资产常数**：七名＋静态概率（35/25/15/10/5/5/5），并加 `weatherWeightsKind` 注明「资产常数 · 非预设权重」；`eventWeights` 未动 | `e23c82e9a6d5…` |

`app/dist/**`：由 `tsc -p app/tsconfig.build.json` 重建（`dist/core/world/weather.js`＝`62282d8b0d90…`，`dist/core/compile/world.js`＝`4fd55347ee5e…`）。

## 2 · 自测与回归（命令 · 退出码 · 原样行）

1. **仪器正样本**：`"$n" app/selfcheck/check-world-weather.mjs` → **exit=0**
   `[check-world-weather] 判据 P1–P8＝8 条；通过 8／失败 0；被测根=…\app\`
   `[check-world-weather] 指纹 src/core/world/weather.ts=4f6cbec83f67… dist/core/world/weather.js=62282d8b0d90…`
   关键原样行：`PASS  P4 …坏表=[{"label":"6 名（去阴）","threw":true,"message":"天气类别集合不许增删:应为 7 种,收到 6"},{…"8 种,…收到 8"},{…"名字或顺序"…"晴 |多云…"}]；runWorld=抛(…)`；`PASS  P7 资产对账（世界系统.md L454–460 ／ 世界标签库.md L20…L240）— 天气行=["454:晴/35%",…,"460:阴/5%"]；id 行=["nat_coast",…,"dwell_manor"]`
2. **负控制 NC-1～NC-4**（沙盒副本 `_tmp/fix-world/NC-*`，各变异一处后**重编译**再跑仪器）：`"$n" _tmp/fix-world/nc-run.mjs` → **exit=0**，`[nc-run] 负控制 4 条；真报错 4／未报错 0`
   - NC-1 去「阴」⇒ `FAIL=["P1","P3","P4"]`（P7 对账**资产原文**，故 P7 仍 PASS ＝ 预期）；
   - NC-2 雾 10→12 ⇒ `FAIL=["P2","P3"]`；NC-3 抽掉 `world.ts` 的守卫调用 ⇒ `FAIL=["P4"]`（专抓空壳）；
   - NC-4 `nat_borealX` ⇒ `FAIL=["P5","P6"]`。
3. **check-code-health**：`"$n" app/selfcheck/check-code-health.mjs` → **exit=0**；`PASS ① 单文件 ≤ 400 行…文件=139;越线=[]`、`PASS ② 单函数 ≤ 80 行…函数=336;**债额=3**;新超线=[];陈旧例外=[]`、`PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5`。
4. **check-param-ranges**：`"$n" app/selfcheck/check-param-ranges.mjs` → **exit=0**；`[check-param-ranges] 九条：9/9 通过（…band=26／gap=3／enum=2／合计=31…）`（口径**冻结未动**）。
5. **check-dist-sync**（重建 dist 后）：`"$n" app/selfcheck/check-dist-sync.mjs` → **exit=0**；`[dist-sync] 源 .ts=139;dist .js=139;.d.ts=139;.js.map=139`、`PASS —— 一一对应=true`。
6. **check-stage4**（夹具被我改动 ⇒ 必核）：`"$n" app/selfcheck/check-stage4.mjs` → **exit=0**；`[selfcheck-stage4] 19/19 通过`；`PASS  2 天气在变 · …取值集合=[多云, 晴, 阴, 雨, 雪, 雾, 风暴] · 窗口=72 tick`、`PASS  3d/负控制 · 天气权重为空 ⇒ 抛错`。
7. **check-all**：`"$n" app/selfcheck/check-all.mjs` → **exit=1**；`{"total":40,"passed":29,"failed":1,"skipped":10,…"failures":[{"file":"check-mememo.mjs","code":90,"error":"第 j 次使用以来经过的时间必须为正,收到 0h(时刻=0)"}]}` —— 唯一失败件＝**别的任务**（记忆/情绪）在盘的中间态：该断言在 `activationAt()`（`core/memory/activation.ts`，**不在本批写域**）里被**前置校验抛出**；我的改动不触及该模块。本批新增仪器**已被总闸真跑**（不在 `skipList`）。

## 3 · 指纹（`sha256sum`，`app/` 内）
`4f6cbec83f67fbd58010271ede98df45c61292ae9a468ddb823af0514d96f205 src/core/world/weather.ts`
`fed0a8985374b0daf5b719160abfffe2d1474236a881aa9f4abf9331fe103150 src/core/world/world.ts`
`fa5fcb84c0a5ec58c308d765feb92cafc0cadb82b5ad6fb5a5ec400aa7ba13de src/core/world/index.ts`
`afe8bf3e654e369df5b33b143bbdc8feadafc2a37c153ca58f9fd946401c593e src/core/compile/world.ts`
`f2948b609958279c7e6908f2f65d99ce5fb8680199c94267581e21329d50e0f0 selfcheck/check-world-weather.mjs`
`e23c82e9a6d56a2e0385a990dec613207b6b8a10cd152dc5a1a5d5b482222c39 selfcheck/fixtures/world-window.json`

## 4 · 未决／风险（不自证）
1. **守卫口径是我的工程裁量（须复核方盯）**：spec §3 草案把守卫放在 `selectWeather` 内，但 `selectWeather` 同时被**事件**表调用（`world.ts` `advance` 第 2 次调用）⇒ 挂进去会把「七种天气」的守卫套到事件名上。我的落法：守卫＝独立导出 `assertWeatherVocabulary`，**天气侧在调用点先跑**；`selectWeather` 只留「非空＋合计为正」。若复核方认为「必须在 `selectWeather` 内」，请裁——那需要同时改事件表的选法。
2. **夹具被我改成七名＋静态概率**（`app/selfcheck/fixtures/world-window.json`）：不改则守卫一挂、阶段 4 夹具即废。此项**超出 spec §1 的显式清单**（它在 §1 只列 `weather.ts`／`compile/world.ts`），我按「位点清单不是唯一可动文件」越了一小步并显式申报；权重值取**资产常数**、未自拟数值。
3. **`check-all` 现为红**，红在**别的任务**的中间态（`check-mememo.mjs`／`activationAt` 前置校验），不在本批写域；本批四项回归（code-health／param-ranges／dist-sync／stage4）全绿。
4. `app/dist/core/world/weather.js` 等产物由本轮重建；本轮首次 `tsc` 曾因他人在盘中间态返回 exit=2，**第二次**返回 exit=0 且 139/139 同步。
