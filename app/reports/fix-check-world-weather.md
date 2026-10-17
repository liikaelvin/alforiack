# 修检查件：`check-world-weather` 改事件驱动口径（不放宽断言＋负控制真报错）

- 任务：`fix-cww`（写域＝`app/selfcheck/check-world-weather.mjs`、`app/reports/fix-check-world-weather.md`、`_tmp/fix-cww/**`）
- 被测件：`app/selfcheck/check-world-weather.mjs`（**283 → 400 行**，md5 `9d10de1abd87f178917f937901cbcafa`；≤400 行红线内）
- 本报告：`app/reports/fix-check-world-weather.md`（非空；字节数每次改动都会变 ⇒ 以 `wc -c` 现读为准，本件不自报会自相矛盾的 md5／字节数）
- 未动：`app/src/**`、`app/selfcheck/` 其他件、`世界系统.md`、`世界标签库.md`、`app/data/**`

## 1. 改前失败原样输出（逐条列位点）

命令：`<node> app/selfcheck/check-world-weather.mjs` ⇒ **exit 1**，8 条判据中 **1 条 FAIL**：

```
FAIL  P7 资产对账（世界系统.md L454–460 ／ 世界标签库.md L20…L240）  —  天气行=["454:---/---","455:晴/35%","456:多云/25%","457:雨/15%","458:雾/10%","459:雪/5%","460:风暴/5%"]；id 行=["nat_coast","nat_inland","nat_boreal","nat_alpine","dwell_city","dwell_town","dwell_solitary","dwell_manor"]
[check-world-weather] 判据 P1–P8＝8 条；通过 7／失败 1
```

**失败原因（查明，非猜测）**：P7 只挂在**硬编码行号** `SYSTEM_WEATHER_ROWS = [454…460]`（旧 L52）。现盘
`世界系统.md` 的表头在 **L453**、分隔行在 **L454**、**数据在 L455–461** ⇒ 按 L454 起取 7 行会吃到分隔行、
末行「阴」被挤掉。资产侧**未被我改动**（`世界系统.md` mtime `2026-10-15 19:18:07`、md5 `f5b4f4639cd4e4349dda615b1c7e7cd1`，
本单开始前与结束后一致）。

**位点漂移是既成事实、且已被两次报过**（本件不改资产，不在写域）：

- `app/reports/fix-world-impl.md` L26（更早那次）原样读数：`PASS  P7 …— 天气行=["454:晴/35%",…,"460:阴/5%"]` ⇒ **当时 L454 就是「晴」**；
- `app/reports/impl-event-driven.md` L39：`世界系统.md L454–460 的天气行缺「阴」（454:---/---）—— 改前即失败（同一读数字节相同），与 tick 无关，属资产侧（T-008 边界）⇒ 本单未处置`；
- `app/reports/impl-safety-dimwall.md` L84–83：同一读数复现（`复跑 3 次稳定复现（exit=1 ×3）`）。

## 2. 逐条改动的断言（改了什么／位点／原样句）

**结论：8 条判据 → 11 条。修正 3 处、新增 3 条（P9＋NC-A＋NC-B）；未删任何一条断言，未放宽任何阈值。**

| # | 位点（新件行号） | 原样句（改前 → 改后） | 性质 |
|---|---|---|---|
| 1 | L253–298（P7 判据） | 改前 L240–257：`const SYSTEM_WEATHER_ROWS = [454, 455, 456, 457, 458, 459, 460];` 起逐行硬取 7 行 → 改后：`locateWeatherTable(assetLines(ASSET_SYSTEM))` **按语义锚点定位**（表头 `天气\|概率\|环境描述` → 分隔行 → 紧跟的数据行），断言体 `weatherTableVerdict(rows)` 仍要求**行数恰 7＋逐格名字与概率全等** | **订正**（定位方式），断言严格度不变 |
| 2 | L291–292（P7 位置金丝雀） | 新增：`located.from === SYSTEM_WEATHER_ROWS_ACTUAL[0] && located.to === SYSTEM_WEATHER_ROWS_ACTUAL[1]`（`[455, 461]`） | **新增约束**：整体再漂 ⇒ FAIL，不静默 |
| 3 | L163–209（P4） | 改前 L191–194：`// 原为 windowTicks: 3、现为事件驱动（2026-10-15 所有者裁定）⇒ 改给事件序列（时刻＋Δt）。` 且 events 为**自造** `[{atEpochSeconds:1,…},{atEpochSeconds:3,…}]`、`eventWeights: [{name:'无事',weight:6}]` → 改后：events 取夹具链 `chain.slice(0, 2)`、权重取 `fixture.eventWeights` | **消除自造数值**（不自定数值） |
| 4 | L205（P4 标签） | 改前：`'P4 守卫挂进调用链（4 坏全抛＋文本含「不许增删」；7 名好表放行）'` → 改后：`'…（4 坏样本全抛＋…）'` | **标签订正**：原标签「4 坏全抛」与 `guardRun`（好表放行）自相矛盾 |
| 5 | L315–352（**P9 新增**） | 新增判据：`'P9 事件驱动：观测的时刻/Δt 与事件入口链逐值相同＋窗口总 Δt＝末事件−初始锚点（无 tick）'` | **新增断言**（事件驱动口径） |
| 6 | L354–365（**NC-A 新增**） | 新增：`'NC-A 负控制：篡改资产文本 ⇒ P7 断言体必须报 false'` | **新增负控制** |
| 7 | L367–399（**NC-B 新增**） | 新增：`'NC-B 负控制：挪一个事件时刻／改事件格数 ⇒ 产出必变（不接线＝空壳会露）＋空事件必抛'` | **新增负控制** |

**P9 判据内容**（旧口径对这条路径**零断言**——旧 P4 只查「守卫是否抛错」）：

```js
const chain = anchorMod.advanceEventChain(fixture.initialEpochSeconds, fixture.eventEpochSeconds);
// 断言：每格 atEpochSeconds / elapsedSeconds 与入口链逐值相同；eventCount・格数＝链长；
//       elapsedWindowSeconds === 末事件时刻 − 初始锚点；windowDeclaration 含「事件条数 = 12」「窗口总 Δt = 4300007 秒」「tick 已删」
```

## 3. 负控制：**真报错**的证明

### NC-A：篡改资产文本 ⇒ P7 断言体必须返回 false（真报错，不是静默通过）

`_tmp/fix-cww/sandbox/tampered-world-system.md` ＝ 真资产副本，只把 **L461** `| 阴 | 5% | 同上 |` → `| 阴 | 6% | 同上 |`
（`_tmp/fix-cww/make-tampered.mjs` 原样输出：`BEFORE= | 阴 | 5% | 同上 |`／`AFTER = | 阴 | 6% | 同上 |`）。

**端到端（真跑整件，非只跑谓词）**——沙盒副本 `_tmp/fix-cww/sandbox/check-cww-sandbox.mjs` 仅把资产路径改为
`process.env.CWW_ASSET_OVERRIDE ?? join(ROOT, '..', '世界系统.md')`，其余字节同真件：

| 跑法 | exit | 原样行 |
|---|---|---|
| 篡改镜像 | **1** | `FAIL  P7 资产对账…— …天气行=["晴/35%","多云/25%","雨/15%","雾/10%","雪/5%","风暴/5%","阴/6%"]；…` ＋ `FAIL  NC-A …真盘判真=false` |
| 未篡改 | **0** | `PASS  P7 …— …阴/5%…` ＋ 11 条全过 |

⇒ 位置金丝雀**未被篡改触发**（位置没变），是**内容**断言抓住了篡改 ⇒ 断言**不是惰性的**。

### NC-B：事件驱动路径不得「不接线也静默通过」

同种子下三路对照，见证值**全部取自夹具**（`world-window.json`，未自定任何数值）：

| 对照 | 读数 |
|---|---|
| ① 第 2 个事件时刻后移 1s（仍只增） | 观测签名改变＝`true` |
| ② 事件格数 1 → 2 | 观测签名改变＝`true` |
| ③ 链首 Δt ＝ 首时刻 − 初始锚点（Δt 与时刻不是同一把刻度） | `true` |
| ④ 空事件序列 | `抛(事件序列不得为空(R9:窗口由事件入口/夹具指定,不得为空))` |

**旧口径对照（如实报）**：旧 P4 在同样输入下只做 `assertWeatherVocabulary(fixture.weatherWeights)` ⇒ 对上述 ①②③ **全数无感**
（`_tmp/fix-cww/nc1-attribution.mjs` 用旧 P4 的调用形状直跑：`旧 P4 runWorld ⇒ 静默`／`⇒ 静默`）。
本件把这个「无感」变成**必须看得见**：① 与 ② 要求「改了事件就必须改产出」，任何一格时刻/Δt/格数对不上就报 FAIL。

### 上游负控制套件（`_tmp/fix-world/`，非本单写域）

`<node> _tmp/fix-world/nc-run.mjs`（exit 0）：`[nc-run] 负控制 4 条；真报错 4／未报错 0`

```
PASS  NC-1 … FAIL=["P1","P3","P4","P9","NC-B"]
PASS  NC-2 … FAIL=["P2","P3"]
PASS  NC-3 … FAIL=["P4"]
PASS  NC-4 … FAIL=["P5","P6"]
```

**说明（我改动引入的一处退化，已修）**：NC-1 的变异体把 `assertWeatherVocabulary` **整段删掉**。我在压缩 P4 时
漏掉了原有的 `typeof guard === 'function'` 前置检查，且**新 P9 直接调 `runWorld` 未包 try** ⇒ NC-1 下整件
**崩掉（0 条 FAIL 行，exit 1）**而不是报 FAIL。已修（P4 恢复导出检查、P9 包 try、NC-B 的 `sigma()` 把「抛」
也当作一种签名）。修前：`真报错 3／未报错 1`；修后：**4／0**。

## 4. 回归（全部本单最后一版之后重跑）

| # | 命令（`<node>` ＝ 捆绑 Node） | exit | 原样尾行（节选） |
|---|---|---|---|
| V1 | `<node> app/selfcheck/check-world-weather.mjs` | **0** | `[check-world-weather] 判据＝11 条（P1–P9 ＋ NC-A／NC-B 负控制）；通过 11／失败 0；被测根=…\app\` |
| V2 | `<node> app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[]…}` |
| V3 | `<node> app/selfcheck/check-code-health.mjs` | **0** | `PASS ① 单文件 ≤ 400 行…越线=[]`；`PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5` |
| V4 | 沙盒·篡改资产镜像（NC-A 端到端） | **1** | `FAIL  P7 …阴/6%…`（**要的就是 1**） |
| V5 | 沙盒·未篡改 | **0** | `PASS` 11 条 |
| V6 | `<node> _tmp/fix-world/nc-run.mjs` | **0** | `负控制 4 条；真报错 4／未报错 0` |

**改前 → 改后总闸**：`{"total":42,"passed":31,"failed":1,…}` → **`{"total":42,"passed":32,"failed":0,…}`**。

**证据合同**：`app/reports/fix-check-world-weather.md`（本文件）存在且非空（核验方现读：`wc -l -c app/reports/fix-check-world-weather.md`）——
**V1／V2／V5 在本件与被测件定稿之后又复跑一次**（均 exit 0；`check-world-weather.mjs` md5 `9d10de1abd87f178917f937901cbcafa` 系同一次读数）。

## 5. 未决项与风险（不自证）

1. **资产位点漂移的归属未定**：`世界系统.md` 天气数据由 L454–460 变成 L455–461（`fix-world-impl.md` 当时是 L454）。
   本件**只改定位方式、不改资产**。**漂移的成因与是否需要把资产挪回原位，留给核验方／Lead 裁**——
   本件未做结论，也未改 `世界系统.md` 一个字节。
2. **P7 现在读的是「内容」而不是「绝对行号」**：名字／概率／行数仍逐格严判，并加了位置金丝雀把当前位置钉住；
   但「资产表若整体挪到别处」在本件下**只有当金丝雀不匹配时**才报 FAIL，不再因行号偏移而 FAIL。
   若所有者要求「必须钉死 L454–460」，则须先裁资产侧（改资产或改 spec §1）。**该决定不在本单写域。**
3. **P9 依赖夹具**：`fixture.eventEpochSeconds` 等取自 `app/selfcheck/fixtures/world-window.json`（自标「测试输入 · 非产品数值」），
   本件**未自定任何数值**，也未改夹具。
4. **写域**：仅 3 个路径（本报告、被测件、`_tmp/fix-cww/**`）。`_tmp/fix-world/**`（上游 NC 套件）**只读执行、未改**。
5. **未做**：未改 `app/src/**`、未改任何资产、未新增写入口（`check-code-health` ⑥ 仍 =5）、未把任务移到 `done`。
