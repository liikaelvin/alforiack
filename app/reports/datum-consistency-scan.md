# 数据对账扫描报告（datum-scan）

> 扫描器：`app/selfcheck/check-datum-consistency.mjs`（可重跑）。**只报告不修**，本报告不改任何数据文件。

## 0. 扫描口径与总量

- 工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`（本批多单并行写盘，故位点数随扫描时刻变化——本节数字＝**扫描时刻快照**）
- 扫描文件：**1934** 个、行 **244936**（md/json/mjs/js/ts/tsx；跳 node_modules/.git/.pnpm-store/_tmp/_asar/dist/_备份/_杂项/_tools/.dsh-swarm 与 *.bak）
- 数据名集：**150** 个 = 参数清单编号 86 ＋ 变量定义名 41 ＋ approved-values id 23（去重后）
- 位点（名×行命中）：**8295** 处
- 判定分布：冲突 **29**｜仅一处 1｜未找到值 117
- 扩覆盖（三类扰动，见 §1.2–§1.5）：**在册值≠位点值 19** 处｜**疑似改名 86** 处｜**依据失效（可定位） 4522** 处｜**依据不可定位 6134** 处
- 抽取口径：先剔**行号引用**（`L624`／`:267`／`L389–405`）；再在该名所在**表格单元**（无 `|` 时＝前后 60 字窗口）里按 `value|默认|取值 := n` → `: n／= n` → `×n` → `a–b` 取第一个数；表格行本格只认显式标记（不把「上一轮」「约 6 × 8」里的裸数字当值）；本格无数时只认**右邻格的显式值标记或「整格就是一个数」**。

- 已知局限：`app/data/*.json` 里值与 `id` 常**不同行**（如 `emo.decay_rate.emo_joy` 在 L137、`"value": 0.05` 在 L144）⇒ 逐名明细里其位点判「未找到值」；**在册值见 §0.1**，对账以 §0.1 为基准侧。

### 0.1 在册值（`app/data/approved-values-stage3.json`，按 id 提取的 `value`）

| id | 在册 value |
|---|---|
| aff.drift_coefficient | `0.03` |
| aff.drift_band | `{ "high": 0.06, "base": 0.03, "low": 0.015 }` |
| stage.boundary.intimacy | `0.5` |
| stage.boundary.longing_commitment | `0.5` |
| stage.boundary.commitment_safety | `0.5` |
| aff.asymmetry_multiplier | `{ "from": 1.1, "to": 2.2, "mode": "linear" }` |
| impact.theta | `{ "base": 0.6, "min": 0.35 }` |
| impact.cap_c | `1.0` |
| emo.decay_rate.emo_joy | `0.05` |
| emo.decay_rate.emo_anticipation | `0.05` |
| emo.decay_rate.emo_surprise | `0.05` |
| emo.decay_rate.emo_sadness | `0.02` |
| emo.decay_rate.emo_fear | `0.02` |
| emo.decay_rate.emo_anger | `0.02` |
| emo.decay_rate.emo_acceptance | `0.03` |
| emo.decay_rate.emo_disgust | `0.03` |
| emo.decay_rate.emo_approach | `0.03` |
| emo.decay_rate.emo_distance | `0.03` |
| aff.regression_coefficient | `0.02` |
| inertia.beta_emo | `0.2` |
| inertia.beta_aff | `0.5` |
| inertia.push_gain_k | `1.0` |
| appr.bias_w | `null` |
## 1. 冲突清单（重点：同一名两处值不同）

排序：先**分散型**（无任何单一取值占多数 ⇒ 更像真冲突），再按位点数。`★` ＝分散型。下表＝索引，逐名明细见 1.1。

| 名 | 源 | 取值数 | 取值分布（值×位点数） | 位点 | 型 |
|---|---|---|---|---|---|
| safe_breaker | 变量定义名 | 3 | `4`×1｜`258`×1｜`1`×1 | 73 | ★分散 |
| emo_ | 变量定义名 | 45 | `0`×18｜`0.9`×2｜`0.122`×1｜`87`×1｜`88`×1｜`10`×8｜`11`×6｜`296`×1｜`297`×1｜`298`×1｜`299`×1｜`300`×1｜`301`×1｜`302`×1｜`303`×1｜`1`×12｜`9`×3｜`8`×3｜`29`×1｜`3`×3｜`110`×1｜`6`×1｜`0.5`×2｜`2`×2｜`4`×1｜`5`×2｜`0.1`×8｜`0.2`×4｜`0.4`×1｜`0.6`×4｜`0.3`×2｜`99`×3｜`0.15`×1｜`0.05`×1｜`0.01`×1｜`0.8`×1｜`12`×5｜`13`×5｜`14`×5｜`15`×5｜`16`×5｜`17`×5｜`18`×5｜`19`×5｜`0.02`×3 | 1850 | 集中 |
| #2 | 参数清单编号 | 45 | `0.02`×12｜`18`×1｜`-10`×1｜`10`×7｜`20`×7｜`23`×5｜`44`×2｜`1`×36｜`29`×7｜`22`×3｜`2`×11｜`6`×12｜`21`×4｜`0`×5｜`8`×5｜`-104`×1｜`-113`×1｜`-122`×1｜`-131`×1｜`-158`×2｜`35`×1｜`25`×2｜`0.24`×1｜`161`×1｜`5`×3｜`-140`×1｜`-149`×1｜`3`×5｜`-14`×1｜`11985`×1｜`36`×2｜`0.03`×3｜`0.06`×1｜`0.015`×1｜`31`×2｜`304`×1｜`307`×1｜`5.1`×2｜`17`×1｜`82`×3｜`4`×1｜`27`×1｜`73`×1｜`28`×1｜`32`×1 | 696 | 集中 |
| aff_ | 变量定义名 | 17 | `1`×9｜`-10`×1｜`0`×4｜`28`×5｜`-1`×1｜`2`×7｜`6`×2｜`161`×1｜`32`×2｜`5`×1｜`20`×2｜`307`×1｜`7`×1｜`3`×1｜`29`×1｜`168`×1｜`25`×1 | 468 | 集中 |
| appr_ | 变量定义名 | 16 | `0.9`×1｜`1`×3｜`180`×1｜`2`×1｜`21`×1｜`29`×1｜`5`×1｜`6`×1｜`22`×2｜`211`×1｜`506`×1｜`4`×1｜`7`×1｜`10`×1｜`25`×1｜`-1`×1 | 455 | 集中 |
| #1 | 参数清单编号 | 32 | `1`×11｜`2`×2｜`35`×2｜`51`×1｜`48`×1｜`10`×3｜`9`×1｜`16`×2｜`2.4`×1｜`0`×3｜`11`×2｜`72`×1｜`121`×1｜`5.6`×3｜`5`×2｜`31`×1｜`5.2`×1｜`175`×1｜`12`×1｜`5.14`×1｜`4`×1｜`17`×1｜`7`×1｜`45`×1｜`8`×1｜`6`×1｜`29`×1｜`3`×1｜`1.5`×1｜`44`×1｜`30`×1｜`14`×1 | 407 | 集中 |
| exp_ | 变量定义名 | 12 | `17`×3｜`1`×2｜`2`×2｜`3`×2｜`4`×1｜`5`×2｜`6`×3｜`55`×1｜`83`×1｜`-1`×1｜`29`×1｜`9`×5 | 374 | 集中 |
| #8 | 参数清单编号 | 31 | `95`×1｜`3`×2｜`109`×1｜`35`×1｜`68`×1｜`10`×1｜`8`×6｜`1`×12｜`20`×1｜`27`×1｜`0`×1｜`1800`×1｜`29`×1｜`2`×2｜`30`×2｜`7`×1｜`2.4`×1｜`182`×1｜`6`×3｜`42`×1｜`4`×4｜`82`×4｜`23`×1｜`83`×3｜`5`×1｜`44`×3｜`86`×2｜`88`×4｜`91`×1｜`14`×1｜`32`×2 | 373 | 集中 |
| aff_attach_anx | 变量定义名 | 7 | `5`×4｜`2`×5｜`6`×1｜`0`×2｜`1`×8｜`29`×1｜`7`×1 | 361 | 集中 |
| aff_attach_avo | 变量定义名 | 5 | `6`×5｜`1`×13｜`0`×2｜`29`×1｜`7`×1 | 352 | 集中 |
| #6 | 参数清单编号 | 28 | `0.24`×2｜`0`×4｜`1`×15｜`7`×7｜`16`×2｜`245`×1｜`68`×1｜`44`×2｜`10`×1｜`6`×3｜`62`×21｜`3`×3｜`66`×1｜`100`×2｜`65`×4｜`49`×4｜`1.4`×1｜`11`×1｜`29`×1｜`411`×1｜`13`×6｜`40`×1｜`45`×1｜`2`×1｜`82`×1｜`4`×3｜`14`×1｜`5`×1 | 347 | 集中 |
| win_ | 变量定义名 | 8 | `0`×2｜`1`×2｜`4`×1｜`33`×1｜`88`×1｜`3`×1｜`94`×1｜`227`×1 | 299 | 集中 |
| #4 | 参数清单编号 | 27 | `1`×12｜`8`×2｜`0.5`×2｜`3`×2｜`16`×2｜`312`×1｜`5`×1｜`44`×3｜`20`×1｜`35`×1｜`31`×1｜`47`×1｜`43`×5｜`-1`×1｜`23`×1｜`21`×1｜`175`×1｜`4.2`×4｜`5.13`×2｜`0`×1｜`38`×1｜`45`×1｜`24`×1｜`4`×2｜`83`×1｜`73`×1｜`14`×1 | 269 | 集中 |
| aff_intimacy | 变量定义名 | 11 | `3`×5｜`0`×3｜`0.122`×1｜`6`×1｜`1`×9｜`-1`×2｜`-5`×1｜`0.4`×1｜`5`×1｜`307`×1｜`1.5`×1 | 244 | 集中 |
| #3 | 参数清单编号 | 25 | `29`×3｜`-7`×1｜`0`×5｜`55`×1｜`32`×2｜`0.9`×3｜`3`×2｜`1`×5｜`44`×2｜`20`×1｜`68`×1｜`31`×6｜`10`×1｜`8`×2｜`35`×1｜`21`×1｜`72`×2｜`6`×1｜`14`×2｜`18`×1｜`30`×1｜`5`×2｜`2`×1｜`45`×1｜`0.02`×1 | 225 | 集中 |
| #7 | 参数清单编号 | 17 | `-11`×1｜`10`×8｜`35`×1｜`36`×1｜`56`×2｜`7`×2｜`14`×3｜`29`×1｜`2`×2｜`3`×2｜`2.1`×1｜`1`×7｜`110`×1｜`38`×1｜`23`×1｜`43`×1｜`44`×1 | 219 | 集中 |
| aff_longing | 变量定义名 | 7 | `-1`×4｜`0.5`×1｜`5`×1｜`6`×1｜`4`×7｜`1`×7｜`2`×2 | 212 | 集中 |
| #5 | 参数清单编号 | 24 | `0.5`×1｜`0.24`×2｜`300`×1｜`16`×2｜`245`×1｜`198`×1｜`32`×1｜`10`×1｜`47`×1｜`1`×4｜`72`×1｜`50`×1｜`274`×1｜`0`×4｜`62`×1｜`29`×1｜`100`×1｜`13`×6｜`11`×1｜`5.13`×2｜`38`×1｜`45`×1｜`0.9`×1｜`14`×1 | 188 | 集中 |
| aff_trust | 变量定义名 | 5 | `0`×1｜`6`×2｜`3`×6｜`1`×6｜`5`×1 | 172 | 集中 |
| #9 | 参数清单编号 | 21 | `-11`×1｜`95`×1｜`101`×1｜`35`×1｜`10`×1｜`47`×1｜`9`×1｜`20`×1｜`90`×2｜`2`×1｜`5`×1｜`5.7`×1｜`3.3`×1｜`1`×3｜`302`×1｜`42`×1｜`24`×1｜`8`×1｜`88`×4｜`30`×1｜`14`×1 | 161 | 集中 |
| #44 | 参数清单编号 | 11 | `44`×11｜`20`×1｜`1`×4｜`21`×2｜`10`×1｜`-1`×1｜`91`×1｜`82`×1｜`4`×2｜`29`×1｜`73`×1 | 148 | 集中 |
| aff_security | 变量定义名 | 2 | `1`×20｜`5`×1 | 92 | 集中 |
| #85 | 参数清单编号 | 3 | `35`×1｜`1`×2｜`2`×1 | 40 | 集中 |
| #33 | 参数清单编号 | 2 | `33`×2｜`-2`×1 | 26 | 集中 |
| inertia.beta_emo | approved-values id | 2 | `1`×1｜`0.5`×4 | 22 | 集中 |
| appr.bias_w | approved-values id | 2 | `22`×1｜`1`×2 | 22 | 集中 |
| impact.theta | approved-values id | 2 | `0.9`×5｜`0.6`×3 | 21 | 集中 |
| inertia.beta_aff | approved-values id | 3 | `0.5`×3｜`1`×1｜`0.2`×1 | 19 | 集中 |
| aff.drift_coefficient | approved-values id | 3 | `0.03`×2｜`1`×2｜`18`×1 | 17 | 集中 |

### 1.1 逐名明细（每位点一行；每名最多列 8 个位点）

#### ★ safe_breaker（源：变量定义名）— 取值 3 个｜位点 73

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| safe_breaker | app/reports/design-sliders.md:31 | 4 | 有值 |
| safe_breaker | app/reports/impl-miss-safety6.md:57 | 258 | 有值 |
| safe_breaker | app/selfcheck/check-miss-safety6.mjs:163 | 1 | 有值 |
| safe_breaker | app/reports/citation-audit.md:659、app/reports/citation-audit.md:693 等 70 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `4`：`app/reports/design-sliders.md:31` 「| 45–48 | 安全四件 `safe_breaker`·`safe_fail_count`·`safe_frozen`·`safe_death_record` | 4 | `变量列表.md`:296–299 | C·D |」
- 值 `258`：`app/reports/impl-miss-safety6.md:57` 「| `"$n" _tmp/miss-safety6/scan-readers.mjs`（读侧**读数**） | **0** | `src 件数=258`；`四名合计命中=6`；`frozen 同形名命中=5`；`名字唯一三名命中=1`（＝并」
- 值 `1`：`app/selfcheck/check-miss-safety6.mjs:163` 「['自证3：读侧扫描器认得一行合成读点', findReaders({ 'app/src/x.ts': 'const a = safe_breaker;\n' }, ['safe_breaker']).length === 1],」

#### emo_（命名空间前缀，非数据项）— 位点 1850，明细略

#### #2（源：参数清单编号）— 取值 45 个｜位点 696

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #2 | app/data/numeric-landing-20261015.json:41 | 0.02 | 有值 |
| #2 | app/data/numeric-landing-20261015.json:350 | 18 | 有值 |
| #2 | app/data/preset-library.json:109 | -10 | 有值 |
| #2 | app/reports/chain-5-merge.md:37 | 10 | 有值 |
| #2 | app/reports/cover-recheck.md:18 | 20 | 有值 |
| #2 | app/reports/cover-recheck.md:35 | 23 | 有值 |
| #2 | app/reports/coverage-progress.md:39 | 44 | 有值 |
| #2 | app/reports/design-code-functional-modules.md:40 | 1 | 有值 |
| #2 | app/data/approved-values-stage3.json:42、app/data/numeric-landing-20261015.json:263 等 533 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `0.02`：`app/data/numeric-landing-20261015.json:41` 「"note": "**有据可推**（推导所得区间；刻度＝每小时）。⚠️ **不得与文档载值互相印证、更不得相减**：`parameters.json` #22–#24 的 0.02–0.05 是**另一件事**（参数清单 L164／L166」；`app/src/core/compile/param-ranges-derived.ts:77` 「note: "**有据可推**（推导所得区间；刻度＝每小时）。⚠️ **不得与文档载值互相印证、更不得相减**：`parameters.json` #22–#24 的 0.02–0.05 是**另一件事**（参数清单 L164／L166 ＋」
- 值 `18`：`app/data/numeric-landing-20261015.json:350` 「"_countsNote": "landedRecords 与 newNumericRegistrations 同值＝18（都是「本条登记」的数）；另有 4 条同时把 parameters.json 里已有行（#25–#28）的 range」
- 值 `-10`：`app/data/preset-library.json:109` 「{ "id": "O-10", "field": "#20/#21/#29 三件", "q": "aff_drift_band 档位定义／ASEM 表头／评价偏见前置 G-014", "src": "app/src/core/compile」
- 值 `10`：`app/reports/chain-5-merge.md:37` 「- **乙**（27 项）：情绪十维静息值×10（`#7`；`初始化清单.md:316–325`）｜感情六维基础值×6（`#23–#28`；`:307–312`）｜**表达六维基线×6**（`:139`）｜**`cache_attentio」；`app/reports/fix-cover.md:24` 「**第 1–3 处＝核验件 15 条抽查命中的 3 处相冲**；第 4–7 处＝同一句「预设也没有档」覆盖下的同源相冲（`preset-v2-verify.md` §2 ① 全量对账：缺口 10 条中 **7/10** 与 v2 实档相冲，」
- 值 `20`：`app/reports/cover-recheck.md:18` 「- **基准 12·19·20·21·22·24·27＝相符**（v2 八类该 face# 档全为 L/M/H 真档 ⇒「预设该类档直落」有档可落；编号↔face#：20→#22、21→#23、22→#24、24→#25、27→#28，该映」；`app/reports/design-sliders.md:102` 「**修订记录（fix-cover）**：§4 原把 20–23／24–28 一律列作「缺口（预设也没有档）」；经核验件全量对账（`app/reports/preset-v2-verify.md` §2 ①），20–22（三率，face#22」
- 值 `23`：`app/reports/cover-recheck.md:35` 「- 「缺口 3 条＝OWNER 位」我复核成立：23→face#21=OWNER-2 · 28→face#29=OWNER-3 · 29→face#20=OWNER-1（八类一致）。」；`app/reports/init-db-recon.md:40` 「- `#23–28` **有式子**：`回归 = (基础值 − 当前值) × 回归系数`（`人格分类.md:204`）——亲密／承诺／信任／渴望「**"多少算高"没有分区含义**」。」
- 值 `44`：`app/reports/coverage-progress.md:39` 「- **必须等取值／裁定**（21 条，例）：#44 检索噪声 s（L275）／#43 落选者减半系数（L277）／#64 飞升确认冷却时长（L369）／#202 符号表 9 个「待定」（L472~490）／#204＋#205 触发率未定（」；`人格原型库.md:910` 「| **一** | **人格参数的条数:13 还是 14** | [参数清单](参数清单.md) §15.1 已写「**人格参数 13 项**(本轮由 14 降为 13:#44 改归派生量)」;而 [人格分类](人格分类.md) §2.0 」
- 值 `1`：`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」；`app/reports/init-db-C-29items.md:38` 「| 25 | 时间感知系数·渴望 `percept_time_scale_longing` | `0.5 – 1.5` | 乙 `:132-140`「同 #25（中性＝1.0）」 | 同上 |」
- 值 `29`：`app/reports/design-code-init-list.md:40` 「| §5.5.2 六组分组计数 6+3+10+4+5+1＝29（L303） | 部分：`parameters.json` 的 `group` 字段实测 **6+3+10+1+4+5＝29**（＋世界 2）⇒ **集合等价**；但组名 **文」；`app/reports/init-db-owner-table.md:42` 「| 参数表面｜框架常数 | 31＝29 项＋世界 2；三桶＝区间 26＋缺口 3＋枚举 2；`#20`／`#21`／`#29` 不给数；框架常数 `r`/`β_emo`/`β_aff`＝3、不来自档案 | A:L73–75（`param-r」
- 值 `22`：`app/reports/design-code-params-b.md:6` 「- ⚠️ **编号口径警告（本片最容易读错的一点）**：资产的 `#NN` **≠** `parameters.json` 的 `index`。例：资产 **#29 漂移系数** ⇒ `parameters.json` **index 22」；`app/reports/fix-radar-group.md:24` 「4. **改前的组归属**还错一格：`adapters/ui-api.ts` 的 `groupOf` 把范围写成 `22–24`（丢掉了参数表里同属「依恋机制」的 #21），末行 `return '动力学'` 作**兜底** ⇒ 参数表 #」
- 值 `2`：`app/reports/design-code-pending.md:56` 「| pa:L13＋pc:L57 | **#2 评价偏见强度** `bias = Σ(aff − aff基础值)×w`（L87；人格 ⚠️）；#2 评价偏见 `bias_d = Σ(aff_i − aff_i基础值)×w_{d,i}`／`cl」；`app/reports/task-B-group-triage.md:63` 「- **已载但被写成待办 ＝ 2 条**：**B2**（`#21` 表头已载 2×10，`spec-param-basis.md` L94 仍写「表头亦未见载」）／**B8**（旧表述「描述层四项【未载】」只对 `世界预设库.md` 成立，」
- 值 `6`：`app/reports/design-code-personality-class.md:29` 「| §3.2 #2/#21/#69 处置：w＝6×6、尺度＝触发率（**触发率本身仍缺**）、#69 形状已裁 L239,241,244 | ① w 6×6 ✅＝`bias.ts:21,33–53`（见上）；② 触发率**无容身之处**：`」；`app/reports/task-B-group-triage.md:15` 「## B2 · 偏见权重 `w` 6×6（G-014）＋ `#21` ASEM 权重 —— `team/pending-numbers.md` L52／L53」
- 值 `21`：`app/reports/design-code-personality-class.md:32` 「| §3.4 缺口分类：结构缺口**本轮已清空**／刻度缺口＝#21 触发率·#44 倍率·亲密承诺信任渴望的分区含义 L272–286 | `app/src/core/compile/param-ranges.ts:163–180` 的 」；`team/dsh/asset-digest-20261015.md:105` 「4. **U4** `#20`／`#21`／`#29` 三项仍待定。触发＝`#21` 表头已补（转"有结构缺数值"）／`#29` 先解 `G-014`／`#20` 由 Lead 裁档位定义。阻塞：定值阶段的这三项。（`team/impl-r」
- 值 `0`：`app/reports/design-code-world-presets.md:38` 「| **#22 `k₀` ＝常数 0**（L132） | `app/src` 无 `k₀`／`k0` 标识（唯一 `k0` 类命中在 `world.ts` 的 `0x…` 位运算常量外**无**）；世界状态 `time` 只有 `epoch」；`app/reports/reanchor-rule.md:38` 「**初跑不一致件数＝0**：本器首跑时红态**已被并行单修锚回绿**，故当时无不一致件；红态由 **#2 回放**复现（回退 `TARGETS` 与标注行号到 316／967／971 ⇒ 本器报 3 处），证明本器**确实抓得到当初那条红*」
- 值 `8`：`app/reports/design-code-world-presets.md:49` 「- 表二 8 条：已实现 **2**（#21、#27）；部分实现 **3**（#23、#24、#25）；未见 **3**（#22、#26、#28）。2＋3＋3＝8，闭合。」；`app/reports/fix-cover.md:29` 「- v2 块自洽：`OWNER` 位仅 #20／#21／#29（`_meta.pendingFields` 记 24＝8×3），与 bands 实测一致（`_tmp/fix-cover/check-cover.mjs` 全量对账）；核验件 」
- 值 `-104`：`app/reports/init-db-C-29items.md:34` 「| 21 | 焦虑速率 `aff_attach_anx_rate` | `0.02 – 0.05` | 乙（id `rate_attach_anx` #22）：`:96-104`；原句「**带已载**：`0.02 – 0.05`（`参数清单」
- 值 `-113`：`app/reports/init-db-C-29items.md:35` 「| 22 | 回避速率（内部侧）`aff_attach_avo_rate_i` | `0.02 – 0.05` | 乙（id `rate_attach_avo_internal` #23）：`:105-113`；⚠️ 同行注「「与回避差一个」
- 值 `-122`：`app/reports/init-db-C-29items.md:36` 「| 23 | 回避速率（表达侧）`aff_attach_avo_rate_e` | `0.02 – 0.05` | 乙（id `rate_attach_avo_expression` #24）：`:114-122`；原句「**带已载**：`」
- 值 `-131`：`app/reports/init-db-C-29items.md:37` 「| 24 | 时间感知系数·焦虑 `percept_time_scale_anx` | `0.5 – 1.5` | 乙（id `time_percept_anx` #25）：`:123-131`；推导式「**带未载** ⇒ 取**倍率的对称」
- 值 `-158`：`app/reports/init-db-C-29items.md:40` 「| 27 | 时间感知系数·回避 `percept_time_scale_avo` | `0.5 – 1.5` | 乙（id `time_percept_avoid` #28）：`:150-158`「同 #25」；方向「↑压缩」 | 同上 」；`app/reports/spec-s4-29items.md:43` 「| 27 | 时间感知系数·回避 `percept_time_scale_avo` | `0.5 – 1.5` | C 件 L40：`:150-158`「同 #25」；方向「↑压缩」 | ⊘ | 同上 |」
- 值 `35`：`app/reports/inv-theory.md:67` 「- 不变量条数：**35**（主表 #1-#28 ＋ 补充 #29-#35）」
- 值 `25`：`app/reports/param-ranges-verification.md:28` 「| **G6** 团队构造有理由 | **通过** | `team-constructed` ＝ #25／#26／#27／#28，**4 条均有"理由"句** |」；`_verify/task-verify-15/verify-report.md:41` 「| `parameters.json` 非参数行是否被填数 | 逐行 diff 改前 `.bak` ↔ 现状（自跑 python，31 行逐行比 `range`／`rangeStatus`） | 仅 4 行变化：#25–#28 `time_」
- 值 `0.24`：`app/reports/preset-v2-verify.md:26` 「- ② 区间：以 param-ranges.ts 原文自解析（26 项区间＋3 项无区间）为真值逐行比 low/high；#5/#6 外部参照带 0.240–0.614／0.122–0.518 与原文一致；#20/#21/#29 写「无区间」
- 值 `161`：`app/reports/preset-v2-verify.md:46` 「4. **引用精度**（1 例）：design-sliders.md 第 25 行给 ASEM 权重标出处「同件:161–173」，其中 161–167 实为 face#20 aff_drift_band 的记录（ASEM 记录＝168–1」
- 值 `5`：`app/reports/qa-expr-framework-rounds.md:79` 「3. 引用连带口径（非冲突）：`exp_*` 六项**不在** 29 项参数集合内 `team/theory-ledger.md:L4489`；`#20 = 5 个数` ≠ 本表 6 行 `量化层设计.md:L211–218`。」；`变量关系表.md:145` 「> 而其中**五行是数值基线**(`参数清单` **#20 = 5 个数**),」
- 值 `-140`：`app/reports/spec-s4-29items.md:41` 「| 25 | 时间感知系数·渴望 `percept_time_scale_longing` | `0.5 – 1.5` | C 件 L38：`:132-140`「同 #25（中性＝1.0）」 | ⊘ | 同上 |」
- 值 `-149`：`app/reports/spec-s4-29items.md:42` 「| 26 | 时间感知系数·承诺 `percept_time_scale_commit` | `0.5 – 1.5` | C 件 L39：`:141-149`「同 #25」；方向「↑压缩」（`感情更新机制` §10.2） | ⊘ | 同上 」
- 值 `3`：`app/reports/spec-s4-29items.md:56` 「| 其余各"❌"项 | 17 | **不是"天然不可分"，而是"缺参照/缺档位"**——`人格原型库.md` L727–732 把 ❌ 的 27 项按成因分五类：**A「它是框架 —— 原型**不该**定它」=3（`#43`/`#47`/`」；`team/INDEX.md:92` 「| `spec-value-layer.md` | **数值层定形（含定值阶段）**（**三组区间＋依据补全**：框架常数 **0.2–0.6**（`参数清单` L769／L423）／情绪衰减 **1–6 tick**／遗忘曲线 **1–7」
- 值 `-14`：`app/reports/task-B-group-triage.md:18` 「**③ 先问清**：a. `w` 的「哪个 `d` 对哪个 `i`」由资产回流还是授权团队构造？ b. `#21` 的 2×10 表头是否与 `#29` 一并处理（`#29` 前置＝`G-014`，已绑定）？」
- 值 `11985`：`app/reports/task-bgroup-correct.md:11` 「- 判据件：`app/reports/task-B-group-triage.md`（`9251057e3a34f6ca`，`ctx-probe`：11985 B／68 行）。**§汇总 L63 原样句**：`**已载但被写成待办 ＝ 2 」
- 值 `36`：`app/reports/task-bgroup-correct.md:58` 「L52 len=568 head="| **B2** | **评价偏见权重矩阵 `w` 的 6×6＝36 元**（G-014）＋ *" tail="。本行「`#21` 前置＝先补表头」为旧口径，只此片段已过期，非整行作废；旧行文字与行号保留」；`team/dsh/state-snapshot.md:92` 「| B2 | 评价偏见权重 `w`（6×6＝36 元，G-014）＋ASEM `#21` | 各元落入参数表且 `check-param-ranges` 退出码 0 |」
- 值 `0.03`：`app/reports/values-proposal-check-r2.md:51` 「| **2 · 越界是否已按「不构成越界」改正；自检表是否仍声称「全部在界内」** | **通过**。§六 已把漂移分维倍率标为「⚠️ 越出，但不构成越界 —— 上一版误称『全部在界内』，已更正」；情绪十维衰减率标为「⚠️ 无界可判」；`#」；`app/reports/values-proposal-check-r2.md:92` 「PASS  §二 #29 漂移系数（唯一受 0.02–0.05 管辖的项） = 0.03 ∈ [0.02, 0.05]」
- 值 `0.06`：`app/reports/values-proposal-check-r2.md:155` 「PASS(正确抓到)  负控制·#29 取到界外高 = 0.06」
- 值 `0.015`：`app/reports/values-proposal-check-r2.md:156` 「PASS(正确抓到)  负控制·#29 取到界外低 = 0.015」
- 值 `31`：`app/selfcheck/check-param-ranges.mjs:10` 「*   **① 的期望集＝「全 31 项去掉 #20／#21／#29（不给数）与 #30／#31（枚举）」⇒ 仍是 26。**」；`app/selfcheck/check-param-ranges.mjs:27` 「* ① **26 项齐备**（＝全 31 项去掉 #20／#21／#29（不给数）与 #30／#31（枚举））**且 `low ≤ high`**；」
- 值 `304`：`app/viz/model-map-data.js:68` 「{seg:"emotion",what:"评价六维→情绪八维无生产式（原引 变量定义.md:305 为空行，chain-7 校正到 :304/:306）",type:"无式子",where:"变量定义.md:304/306；chain-1 」
- 值 `307`：`app/viz/model-map-data.js:86` 「"情绪静息值 ⑦（#7，同上）","情绪静息值 ⑧（#7，同上）","情绪静息值 ⑨（#7，同上）","情绪静息值 ⑩（#7，同上）","亲密感（aff_intimacy，#23；:307-312）","承诺感（aff_commitment」
- 值 `5.1`：`harness/src/types/wiring.notes.md:55` 「### ✅ #2 档案的写者归属:§5.1 与 §5.11」；`team/asset-index.md:3058` 「- L55–66 ### ✅ #2 档案的写者归属:§5.1 与 §5.11」
- 值 `17`：`team/closure-sweep.md:56` 「| **其中"真正等所有者"的条数** | **5** | 分母同上；＝#17／#20／#23／#24／#25（**#16 已转「已关闭」**，**其余各条一律给了触发条件或依据**）。（**回改（`task-arch` 2026-10-1」
- 值 `82`：`team/INDEX.md:397` 「| T-045 | T-045 回查：`#82 ASEM 权重式` 与 `#2 评价偏见敏感结构`（阶段 3 评价层前置）（2026-10-12） | 已回查（两条的「待回查确认」标记已解除） |」；`team/tools/asset-catalog-detail-20261015.md:2460` 「- L1205 H2 T-045 回查：`#82 ASEM 权重式` 与 `#2 评价偏见敏感结构`（阶段 3 评价层前置）（2026-10-…」
- 值 `4`：`team/spec-param-29.md:68` 「5. **「时间感知四项」⇒ 盘上属「调制」组，且该组是 5 项**（#25–28 时间感知 ×4 ＋ **#29 `appr_bias`**）⇒ **"时间感知四项"是"调制"组的子集，不是独立组**。」
- 值 `27`：`人格原型库.md:734` 「> **`3 + 4 + 11 + 0 + 9 = 27`** —— 逐项落在上面那张表里,不重不漏。**B 类从 5 掉到 4**(`#21c` 随那一组离场)。」
- 值 `73`：`参数清单.md:491` 「> **逐行实得 = 框架 73 / 人格 13 / 派生量 1(=`#44`)/ 不计入 4(=`#20` 的类为 `D`、`#40`、`#42`、以及 `#13`)**」
- 值 `28`：`归档/team-tomb-20261015/closure-remaining.md:94` 「| 去重后本表条目 | **30** | 口径＝**按"同一件事"合并**后的行数（含 1 行"其余项"= #28） |」
- 值 `32`：`项目现状.md:272` 「| **十三** | 🛑 **29 / 32 的守门人** | ✅ **已裁** —— `#21` 称呼三阈值 = **人格参数**。**而裁完发现两个数各指一件事**：**32 = 最小独立集**（含 3 框架数值）· **29 = 初」

#### aff_（命名空间前缀，非数据项）— 位点 468，明细略

#### appr_（命名空间前缀，非数据项）— 位点 455，明细略

#### #1（源：参数清单编号）— 取值 32 个｜位点 407

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #1 | app/reports/admin-final-verify.md:32 | 1 | 有值 |
| #1 | app/reports/cover-final.md:26 | 2 | 有值 |
| #1 | app/reports/coverage-progress.md:28 | 35 | 有值 |
| #1 | app/reports/coverage-progress.md:38 | 51 | 有值 |
| #1 | app/reports/coverage-progress.md:40 | 48 | 有值 |
| #1 | app/reports/design-code-functional-modules.md:40 | 10 | 有值 |
| #1 | app/reports/design-code-functional-modules.md:41 | 9 | 有值 |
| #1 | app/reports/design-code-world-presets.md:12 | 16 | 有值 |
| #1 | .toolchain-phone/jdk17/legal/jdk.crypto.cryptoki/pkcs11cryptotoken.md:1、.toolchain-phone/jdk17/legal/jdk.crypto.cryptoki/pkcs11cryptotoken.md:3 等 354 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `1`：`app/reports/admin-final-verify.md:32` 「- **实跑**：`#1` 即上一轮唯一命中的**逐字旧行**（对照 `fix-admin-residue2-verify.md` L15 原文逐字一致）⇒ 旧检查件**已改完**（新口径已执行），此 6 处是改口径的**副产品**。」；`app/reports/param-ranges-verification.md:39` 「G2： #1[-1,1] #2[-1,1] #3[-1,1] #4[0,1] #5[0.24,0.614] #6[0.122,0.518] #7[0,1] #8[0,1] #9[0,1]」
- 值 `2`：`app/reports/cover-final.md:26` 「> 数据侧独立复算（不引用被验方）：v2 OWNER 位＝**20/21/29**；9 个抽样面档全为 L/M/H（face#12 `H,H,H,H,M,M,L,M`｜#19 `L,M,M,L,L,L,H,H`｜#22 `M,M,M,M,H」；`team/closure-pending-rulings.md:17` 「- **口径一（33 行内）＝2 条**：**#8 十项区间/上界（并入 #3）／#15 数值缺口总量（并入）**。」
- 值 `35`：`app/reports/coverage-progress.md:28` 「**逐条核（无合并、无推定）**：35 格／36 条 ＝ #4、#12、#72、#76–79、#84、#85、#87、#89、#90–92、#94–97、#100、#114、#116、#120–122、#124、#127、#135、#137」；`app/reports/inv-theory.md:67` 「- 不变量条数：**35**（主表 #1-#28 ＋ 补充 #29-#35）」
- 值 `51`：`app/reports/coverage-progress.md:38` 「- **不需取值可继续做**（例）：#68 派生量禁令（L18~20·51~54）／#30 四条机器可查检查（L400~408）／#88 类型枚举只有三值（L195~196）／#118 生活空间＝一个整体、位置不追踪（L352~370）／#」
- 值 `48`：`app/reports/coverage-progress.md:40` 「- 同栏另 15 条（取值类）：#31 世界调制幅度（天气7×时段8）／#32–38 表达六驱动权重·下压强度比·表达基线／#48–51 核心记忆上限·成长值·偏移有界·整体封顶／#53–55 天气转移矩阵·时长·随机事件概率／#115 昼」
- 值 `10`：`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」；`app/src/adapters/ui-api-debug-dict.ts:37` 「['resting', '十维静息值（emo_* #10–19）', '情绪十维各自的**静息值区间**（刻度 0–1；区间不是点值）', OUT('app/src/core/compile/param-ranges.ts', 'L85–L」
- 值 `9`：`app/reports/design-code-functional-modules.md:41` 「- 表二 9 条：已实现 **0**；部分实现 **4**（#12、#13、#16、#17）；未见 **5**（#14、#15、#18、#19）＋#14 内含三字段。4＋5＝9，闭合。」
- 值 `16`：`app/reports/design-code-world-presets.md:12` 「| **#1 两组标签乘积＝16 组合，自由度来自乘积**（L15–L22） | `app/src/core/compile/world.ts` L42 `WORLD_COMBO_COUNT=16`／L113–120 `worldCombo」；`app/reports/design-code-world-tags.md:45` 「7. **`worldCombos()`（`world.ts:114`）无调用点**：已入公共导出面（`compile/index.ts:106`）却无人消费；`check-init-world.mjs:231` 只核 `combos ==」
- 值 `2.4`：`app/reports/impl-world-partial.md:28` 「- **未落**：§2.4 乙 的**三列调制度量**（唤醒基线／句长／自我暴露）——`design-diff-world.md` #10／#14 记其承接形状未定；本件只落「时刻 → 段名」（**字符串类别**，像七种天气名）。」
- 值 `0`：`app/reports/param-ranges-verification.md:44` 「- **口径**：① spec 侧「值域」列里 `同上` 按前一行**已解析值**继承（#11–#19 继承 #10 的 `0 – 1`）；② json 侧 `range` 是**二元数组** `[low,high]`（`undetermi」；`app/reports/reanchor-rule.md:40` 「**负控制（≥2，全部真报错）**：① 正文首行后插一行 ⇒ 行号漂移必报；② 改声明哈希末位 ⇒ 必报；③ 抹掉一条标注 ⇒ 必报「标注数=0」。三条同时不通过 ⇒ 本器自判 FAIL（见 #1 的 PASS 行）。」
- 值 `11`：`app/reports/spec-eval-emo-derivation.md:95` 「cᵢ = #11 的权重（取值留空）」；`app/viz/model-map-data.js:69` 「{seg:"emotion",what:"#11 P/N 权重与归一算子未载",type:"未载",where:"参数清单.md:121；chain-1 #5"},{seg:"emotion",what:"情绪段硬约束清单未载（只有「禁止某」
- 值 `72`：`app/reports/spec-eval-emo-derivation.md:129` 「**计数**：本文件补 **2 条**（①1 形式、①3 形式）；**仍缺 4 条**：a) `#3` 的 `W`／`b` 取值 72＋8 数；b) `#11` 的 `cᵢ` 7 数；c) `#5` 的 `τ_base／κ_τ／w_τ` 3」
- 值 `121`：`app/reports/sup-derivation-verify.md:26` 「| E1 | sup-eval | `参数清单.md:121`（位点勘正 :120） | :121 `#11` 逐字命中；:120 实测＝`|---|---|---|---|---|` ⇒ **勘正成立** | 通过 |」
- 值 `5.6`：`app/reports/task-b12-consistency.md:27` 「| 记忆 | `MemoryReads`(367) `MemoryWrites`(401) `MemorySchedule`(415) | §5.6(730) | **不一致**（notes #10：§5.6「每轮结束后」vs §5.13 」；`harness/src/types/wiring.notes.md:140` 「### #10 记忆的时基:§5.6「每轮结束后」vs §5.13 表里「记忆读写」在轮、遗忘在 tick」
- 值 `5`：`app/reports/task-b12-consistency.md:93` 「- **T3 情绪**：本报告判「**不一致**」，前提＝notes #15「矩阵『情绪 ← 档案』是 `—`，§5.4 读表有『档案』」；**现测原文**＝§5.0 矩阵情绪行 **L379 档案列＝✓**，§5.4 读表 **L649 」；`app/reports/task-c4-canon.md:18` 「| 2 | `team/closure-sweep.md` | **L56** | 424 B | 629 B（+205） | 计数行「真正等所有者＝**5**」，已注 #16 转已关闭 |」
- 值 `31`：`app/reports/task-numB1-basis.md:25` 「| E17 | `app/data/parameters.json` L4 | `…**世界两维是枚举(4 值)、不是数值格**:\`range=null\`、\`rangeStatus=undetermined\`…` | `undete」
- 值 `5.2`：`app/reports/task-verify-b12b14-independent.md:49` 「**不符的两条给出两边证据**：B12 依据＝`wiring.notes.md` #17（L195：「§5.2 写表里没有它」，正文称「写表**五行**里没有这一条」）与 #15（L183：「矩阵…**—**」）；我的依据＝**同一份文档的」
- 值 `175`：`app/reports/verify-miss-batch7.md:90` 「2. **`cov-progress`（数字部分通过；指纹一例不成立）**：`instr-B2-cov.mjs` 独立复算 ⇒ 分母 `︱N=211`／`︱P=244`／`合计 455`（正则与我自写 `<td>` 解析、以及被核方 `sc」
- 值 `12`：`harness/src/types/wiring.notes.md:169` 「> - ⚠️ 附带:#12 原先在类型里完全**没有**这条边,本轮是**新增**,不是改注释。」
- 值 `5.14`：`harness/src/types/wiring.ts:295` 「* 出处:§5.14 一(写游标),§5.2 写表未列,见 wiring.notes.md #17」
- 值 `4`：`team/closure-pending-rulings.md:18` 「- **口径二（`closure-rulings.md` B 栏）＝4 条**：**C-1 可核半／#15 并入说明／#8 并入说明／Q-010 旧诉求标废**。」
- 值 `17`：`team/closure-sweep.md:56` 「| **其中"真正等所有者"的条数** | **5** | 分母同上；＝#17／#20／#23／#24／#25（**#16 已转「已关闭」**，**其余各条一律给了触发条件或依据**）。（**回改（`task-arch` 2026-10-1」
- 值 `7`：`team/closure-sweep.md:90` 「**计数更新（仍只用四值、不新造第五种；分母＝33 行）**：**已关闭 6→7**（**N2 转入**）／**挂起 18→17**（**N2 转出**）／**已并入他条 2（不变）**／**等所有者 7（不变）** ⇒ **仍未闭环 25」
- 值 `45`：`team/dsh/decision-world-seed-20261015.md:77` 「| 2 | `收束报告.md` **§五**（世界行 **L149**＝`season_hint` 与 `h₀` 的合成规则） | 局部过期：口径**实已在** `世界预设库.md` §六 L133（对账件 §2 行 #10 L95；`as」
- 值 `8`：`team/research/derived-vs-base-01.md:53` 「**基础参数 ＝ 8 条**（#1–#8）／**派生量 ＝ 1 条**（**#9 `time_percept_*`**）／**判不了 ＝ 0 条**。」
- 值 `6`：`team/spec-param-29.md:65` 「2. **「感情六维」＝6 项 ⇒ 对上**（#1–6）。」
- 值 `29`：`team/spec-param-29.md:76` 「**计数（口径＝本表 29 行）**：**【值域已载 `documented`】19 项**（#1–19）／**【只给带 `band_only`】3 项**（#22–24；**带＝`0.02–0.05`**）／**【值域未载 `undete」
- 值 `3`：`team/sync/asset-provenance-map.md:95` 「**⇒ 疑似无效（可判）＝ 3 条**（#1 局部／#2 已废／#3 建议删）＋**冗余副本 1 类（64 份）**；另 **1 条明确"不是无效"**（`模块审计待处置`）。」
- 值 `1.5`：`_verify/task-verify-15/verify-report.md:142` 「| NC-N1 | `PARAM_RANGE_BANDS` #1 `aff_intimacy` 的 `low` 改成 `high+0.5`（＝1.5>1） | 必报错 | `FAIL（有效，报错：bands#1(aff_intimacy) 」
- 值 `44`：`参数清单.md:491` 「> **逐行实得 = 框架 73 / 人格 13 / 派生量 1(=`#44`)/ 不计入 4(=`#20` 的类为 `D`、`#40`、`#42`、以及 `#13`)**」
- 值 `30`：`归档/team-tomb-20261015/closure-remaining.md:45` 「**处置分布（口径＝本表 30 行）**：**已关闭 4**（#9／#10／#12＋…）／**挂起 16**／**等所有者 8**／**已并入他条 2**（#8／#15）。**四值以外未产生新取值**。」
- 值 `14`：`归档/team-tomb-20261015/closure-remaining.md:63` 「- **编号集合（照该文件原样转引，不另立一套）**：**多为 `参数清单` 中 ⚠️ 状态的中低优先项**，例如 **#3／#4／#5／#9／#10／#11／#12／#14–19／#30（重复）／#36–39／#45–46／#50–51／」

#### exp_（命名空间前缀，非数据项）— 位点 374，明细略

#### #8（源：参数清单编号）— 取值 31 个｜位点 373

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #8 | app/reports/chain-5-merge.md:37 | 95 | 有值 |
| #8 | app/reports/chain-5-merge.md:38 | 3 | 有值 |
| #8 | app/reports/chain-7-verify.md:33 | 109 | 有值 |
| #8 | app/reports/coverage-progress.md:28 | 35 | 有值 |
| #8 | app/reports/coverage-progress.md:38 | 68 | 有值 |
| #8 | app/reports/design-code-functional-modules.md:40 | 10 | 有值 |
| #8 | app/reports/design-code-pending.md:61 | 8 | 有值 |
| #8 | app/reports/design-code-personality-class.md:26 | 1 | 有值 |
| #8 | app/reports/asset-validity-verify-v2.md:20、app/reports/asset-validity-verify.md:31 等 306 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `95`：`app/reports/chain-5-merge.md:37` 「- **乙**（27 项）：情绪十维静息值×10（`#7`；`初始化清单.md:316–325`）｜感情六维基础值×6（`#23–#28`；`:307–312`）｜**表达六维基线×6**（`:139`）｜**`cache_attentio」
- 值 `3`：`app/reports/chain-5-merge.md:38` 「- **丙**（23 项）：`#3` 6×8 权重／`#8` 更新速率／`#43` 分维 r／`#47` β_emo（`参数清单.md:101/111/237/241`）｜`#62`、`#68`（`:327/340`）｜`#50` d、`#」；`app/reports/spec-s4-29items.md:56` 「| 其余各"❌"项 | 17 | **不是"天然不可分"，而是"缺参照/缺档位"**——`人格原型库.md` L727–732 把 ❌ 的 27 项按成因分五类：**A「它是框架 —— 原型**不该**定它」=3（`#43`/`#47`/`」
- 值 `109`：`app/reports/chain-7-verify.md:33` 「- 核心记忆表：被验件引 `:182`＋`#88`；实况是 `:103`「**核心记忆表是「最深的 ≤ 5 条」**」与 `:105/:109`「⚠️ **本文不裁,登记为待裁**」⇒ **是待裁项，非已认定初值**，归入“必需初值”不成立」
- 值 `35`：`app/reports/coverage-progress.md:28` 「**逐条核（无合并、无推定）**：35 格／36 条 ＝ #4、#12、#72、#76–79、#84、#85、#87、#89、#90–92、#94–97、#100、#114、#116、#120–122、#124、#127、#135、#137」
- 值 `68`：`app/reports/coverage-progress.md:38` 「- **不需取值可继续做**（例）：#68 派生量禁令（L18~20·51~54）／#30 四条机器可查检查（L400~408）／#88 类型枚举只有三值（L195~196）／#118 生活空间＝一个整体、位置不追踪（L352~370）／#」
- 值 `10`：`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」
- 值 `8`：`app/reports/design-code-pending.md:61` 「| pa:L19＋pb:L12 | **#8 每轮的更新速率**（“情绪跟随评价的快慢”）（L110；框架 ⚠️）；#8 每轮更新速率（L110） （两片同条：#8 每轮更新速率） | `data/approved-values-stage」；`team/pending-owners.md:124` 「| P8 | 死档案第 8 块（管理员设置）留不留：文档一处说删、一处说留 | 裁定 | `app/reports/preset-lib-onepage.md:69`；`app/data/preset-library.json:25` | 」
- 值 `1`：`app/reports/design-code-personality-class.md:26` 「| §2.1 #~~**86**~~ 依恋安全→时间感知：**已删**，「派生量不得作为任何更新的输入」 L210 | 公式在＝`app/src/core/numeric/compose.ts:17–18`（`attachmentSecur」；`app/reports/preset-lib-onepage-v2.md:77` 「- 八类内部 id：`C1`–`C8`（数据件 `v2.classes`；待拍 #8 未定名）」
- 值 `20`：`app/reports/design-code-world-presets.md:48` 「- 表一 20 条：已实现 **5**（#1、#2、#3、#4、#20）；部分实现 **6**（#5、#6、#7、#10、#14、#19）；未见 **9**（#8、#9、#11、#12、#13、#15、#16、#17、#18）。5＋6＋9＝」
- 值 `27`：`app/reports/design-sliders.md:37` 「**三处口径差（照实标，不硬凑）**：① 四件自计互不相等（A 27／B 27／C 断面 51 行／D 29 行），本件**只并集、不凑数**（差源与"取 27"的登记见 `app/reports/spec-init-27values.md」
- 值 `0`：`app/reports/impl-ascension.md:35` 「- **冷却期参数不自定默认值**：`cooldownSeconds` **必须由调用方给**，`<= 0` 直接抛错；代码里**不写 1800**（值属所有者定论／`参数清单.md` #80，见 §4）。」
- 值 `1800`：`app/reports/impl-ascension.md:68` 「1. **参数值不在代码里**：`admin_ascend_cooldown` 的**值**（30 min＝1800 s，§8.2 L106）由调用方传入 ⇒ 调用方接线的值应与 `参数清单.md` **#80** 一致（§8.2 L108」
- 值 `29`：`app/reports/init-redesign.md:31` 「**⇒ 不能由四类推、必须由①直给：29 项全部。** 其中①**已直接给到 9 个项点**（上表 8 条覆盖 9 项，C1 一条覆盖 `#7`＋`#8`）；其余 20 项①给的是**项索引与默认位置**，点值待定值阶段（`app/repo」
- 值 `2`：`app/reports/preset-v2-verify.md:45` 「3. **命名混用**（1 例）：v2 paramFace 同一三元组内混用两套名——#7/#8 写 addr_threshold_*，#9 写 exp_address_thr_emo（件内 P6 已声待裁，但表内不齐；design-sli」；`team/closure-pending-rulings.md:17` 「- **口径一（33 行内）＝2 条**：**#8 十项区间/上界（并入 #3）／#15 数值缺口总量（并入）**。」
- 值 `30`：`app/reports/qa-ascension-archive.md:143` 「| **① 冷静期＝30 分钟** | **旧件未载** | 反证：`30 ?分钟`／`三十分钟` 在 **范围全 0 命中**（`team/**`、根资产 `*.md`、`app/reports/**`，且 `_备份/`＋`归档/` 亦 」；`app/reports/qa-ascension-archive.md:162` 「- **冷静期取值＝30 分钟**（旧件**只有形状没有值**，且 #80 自陈 ⚠️ 未定）；」
- 值 `7`：`app/reports/record-owner-batch5.md:32` 「- **两行同批获裁、同标已闭**：`P7`（落满 16 只）／`P8`（#8 删）行尾由本单锚注；**旧行原样保留**（`待确认…` 字样未删），**照实并列不调和**。」
- 值 `2.4`：`app/reports/task-c2-steps-v2.md:67` 「- 走查 §1 十条 → **10 处**：#1 PATH＝§1.3／#2 术语未解释＝§0／#3 Defender·SmartScreen＝§1.4–1.5／#4 没写怎么起服务＝§2.1／#5 端口死结＝§2.4／#6 无自检＋窗口不许」
- 值 `182`：`app/reports/viz-data-verify.md:37` 「- **F2（引用·锚点不精确）**：闭包项引 `初始化清单.md:182` 证「核心记忆表 ≤5 条」，:182 实为「进不进」判定；同项内 `#88`（`参数清单.md:298`）正确。」
- 值 `6`：`app/verify/out/task58-nc/nc-b-c1-available.md:71` 「**口径更新**：**「未转述」≠「未载」（R-011）** —— 凡报缺须写明属哪一类；**A-1（#82）＝只差定值**；**A-2（#2）＝式子与 6×6 已载、按 L-39 落地、各元留空（G-014）**。」；`team/design-gaps.md:75` 「**口径更新**：**「未转述」≠「未载」（R-011）** —— 凡报缺须写明属哪一类；**A-1（#82）＝只差定值**；**A-2（#2）＝式子与 6×6 已载、按 L-39 落地、各元留空（G-014）**。」
- 值 `42`：`app/viz/model-map-data.js:89` 「"上一轮十维状态（惯性残留，#9）","记忆库四类／自传体／关于用户（:42/95-99）","核心记忆表 ≤5 条（:182，#88）"」
- 值 `4`：`team/closure-pending-rulings.md:18` 「- **口径二（`closure-rulings.md` B 栏）＝4 条**：**C-1 可核半／#15 并入说明／#8 并入说明／Q-010 旧诉求标废**。」；`人格原型库.md:527` 「> + `#44`(1)+ `#69`(1 行 = 4 个数)+ `#82`(1)。」
- 值 `82`：`team/INDEX.md:397` 「| T-045 | T-045 回查：`#82 ASEM 权重式` 与 `#2 评价偏见敏感结构`（阶段 3 评价层前置）（2026-10-12） | 已回查（两条的「待回查确认」标记已解除） |」；`team/tools/asset-catalog-detail-20261015.md:2460` 「- L1205 H2 T-045 回查：`#82 ASEM 权重式` 与 `#2 评价偏见敏感结构`（阶段 3 评价层前置）（2026-10-…」
- 值 `23`：`team/spec-param-basis.md:33` 「**方向出处**：**`人格分类` §2.1 对照表（第 199–210 行）**——该表逐组给「**语义定义（是什么 · 高/低的表现）**」；**行号对应**：#2→**L201**／#7→**L202**／#21→**L203**／#」
- 值 `83`：`team/spec-param-basis.md:67` 「**⚠️ 一处必须同读**：#83／#84 那条「**与回避应当差一个量级**」在 `人格分类` **L208** 里**自带标注「工程假设，不是文献结论」** ⇒ **不得把它写成文档结论**（照它自己的标注引）。」；`人格原型库.md:302` 「| **inertia / 时间常数** | ← 用 **lag-1 自相关**或 **OU 阻尼**定义:`#83` / `#84` / `#43` |」
- 值 `5`：`team/spec-value-layer.md:22` 「- **已载的形状**：**`参数清单` #43「衰减基础速率的分组／按维度」**（**L189–L206**：**它管"情绪十维"的基础衰减率、类＝框架**；**与 `#84 速率` 对照＝"那 5 口气 vs 1 个数"**）；**`变」
- 值 `44`：`人格原型库.md:910` 「| **一** | **人格参数的条数:13 还是 14** | [参数清单](参数清单.md) §15.1 已写「**人格参数 13 项**(本轮由 14 降为 13:#44 改归派生量)」;而 [人格分类](人格分类.md) §2.0 」；`变量关系表.md:194` 「> ✅ **合计是 32** —— 两笔已裁:`#44` 移出(−1),`#84` 拆双通道(+1)。逐格对平见 §三 末尾的注。」
- 值 `86`：`参数清单.md:431` 「> **编号说明**:`#86` 就是**原来的 #86**(「依恋安全 → 时间感知」),**现在空着**——」；`参数清单.md:455` 「> ⚠️ **本行已按 A1 的处置重算**:#86「依恋安全 → 时间感知」**已删**(见 §十四),」
- 值 `88`：`参数清单.md:468` 「> ✅ **本轮新补 5 项,全部归「框架常数」**:#88 核心记忆表 / #89 成长值 / #90 实际底色 /」；`参数清单.md:541` 「> **⇒ 所以:`#88`–`#92` 是表行 · `§15.1` 的 74 对 · 86 作废 · 「应当 96(91 + 5)」作废(那 5 已在 91 里)。**」
- 值 `91`：`参数清单.md:536` 「| **60 vs 59** | 同一个 ⚠️/❌ 划分,表和注写了两套 | **本节已统一为 `30 + 61 + 0 = 91`**;若采纳"❌ 单独计"的读法,则是 `30 + 61 = 91` 加一个不计入的 #86 |」
- 值 `14`：`归档/team-tomb-20261015/closure-remaining.md:63` 「- **编号集合（照该文件原样转引，不另立一套）**：**多为 `参数清单` 中 ⚠️ 状态的中低优先项**，例如 **#3／#4／#5／#9／#10／#11／#12／#14–19／#30（重复）／#36–39／#45–46／#50–51／」
- 值 `32`：`档案编译规范.md:839` 「| **数值** | 全文**没有一个被定下的数值**;出现的数只有:32(库定口径)、§2.5 的「第 33–35 项」这一处**引用自己 §2.5 标题**的说法、以及 `#70` / `#88–92` 这类**参数登记号** |」；`项目现状.md:254` 「| ~~五~~ | ~~`变量关系表` 合计 31 还是 32~~ | ✅ **已裁:32**(回避速率拆 `#84i` / `#84e`) | 全库 `31 项` / `31 维` 已扫平 **133 处** |」

#### aff_attach_anx（源：变量定义名）— 取值 7 个｜位点 361

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| aff_attach_anx | app/data/init-s3-prototypes.json:5 | 5 | 有值 |
| aff_attach_anx | app/data/preset-library.json:29 | 2 | 有值 |
| aff_attach_anx | app/data/preset-library.json:42 | 2 | 有值 |
| aff_attach_anx | app/data/preset-library.json:55 | 2 | 有值 |
| aff_attach_anx | app/data/preset-library.json:68 | 2 | 有值 |
| aff_attach_anx | app/reports/design-sliders.md:22 | 6 | 有值 |
| aff_attach_anx | app/reports/impl-init-partial.md:31 | 5 | 有值 |
| aff_attach_anx | app/reports/init-db-owner-table.md:47 | 0 | 有值 |
| aff_attach_anx | app/data/extraction.sample-recorded.json:61、app/data/extraction.sample-recorded.json:73 等 339 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `5`：`app/data/init-s3-prototypes.json:5` 「{ "symbol": "x", "paramIndex": 5, "id": "aff_attach_anx", "name": "依恋焦虑", "range": [0, 1], "rangeStatus": "documented" }」；`app/reports/impl-init-partial.md:31` 「- **依据（原样句）**：`app/data/init-s3-prototypes.json` 的 `normalization` 逐字 `"form": "u = (anx - 0.5) / 0.5, v = (avo - 0.5) /」
- 值 `2`：`app/data/preset-library.json:29` 「"inputs": { "options": [{"optionId":"A1","paramIds":["aff_attach_avo"],"band":"low","basis":"OPT+T"},{"optionId":"A2","p」；`app/data/preset-library.json:42` 「"inputs": { "options": [{"optionId":"A1","paramIds":["aff_attach_avo"],"band":"low","basis":"OPT+T"},{"optionId":"A2","p」
- 值 `6`：`app/reports/design-sliders.md:22` 「| 1–6 | 感情六维：`aff_intimacy`·`aff_commitment`·`aff_trust`（−1–+1）·`aff_longing`（0–1）·`aff_attach_anx`（0.240–0.614）·`aff_at」
- 值 `0`：`app/reports/init-db-owner-table.md:47` 「1. `aff_attach_anx`／`aff_attach_avo`：文档值域 `0 – 1`（B:L15–16 `变量列表` L105/106）↔ 外部参照带 `0.24–0.614`／`0.122–0.518`（C:5–6 ECR-」；`app/selfcheck/check-stage35.mjs:8` 「* ② **两坐标在场**：id 恰好是 `aff_attach_anx`／`aff_attach_avo`（顺序固定）；且**值域栏照抄为 `0 – 1`**」
- 值 `1`：`app/reports/spec-fix-mememo.md:48` 「- 第 8 条必须写成 `effects: [{ target: 'aff_longing', direction: -1 }, { target: 'aff_attach_anx', direction: 1 }]`——**渴望向下**，」；`app/reports/stage2-verification-r2.md:85` 「- **T7**（所有 C 类 `resolution` 不处于 `deferred`）：唯一 1 条 C 类（`aff_attach_anx` 的方向冲突）为 `flagged_user` ⇒ **无未决冲突**。」
- 值 `29`：`app/reports/task-reg-batch-s3.md:17` 「| `s4-29` | `app/reports/spec-s4-29items.md` ｜ 79 行／10468 B ｜ `4e110fb00b33cf4f` | **「S4 表草案」**：有值 **2**（`#5 aff_attach_」
- 值 `7`：`team/explore/init-chain-actual.md:66` 「| **实际读数** | 生成器 **exit 0**；自检 `node app/selfcheck/check-stage35.mjs` **exit 0**，打印＝**共 8 条目：7 条实数通过 ＋ 1 条「空真」不计为证据（不通过 」

#### aff_attach_avo（源：变量定义名）— 取值 5 个｜位点 352

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| aff_attach_avo | app/data/init-s3-prototypes.json:6 | 6 | 有值 |
| aff_attach_avo | app/data/preset-library.json:29 | 1 | 有值 |
| aff_attach_avo | app/data/preset-library.json:42 | 1 | 有值 |
| aff_attach_avo | app/data/preset-library.json:55 | 1 | 有值 |
| aff_attach_avo | app/data/preset-library.json:68 | 1 | 有值 |
| aff_attach_avo | app/reports/design-sliders.md:22 | 6 | 有值 |
| aff_attach_avo | app/reports/impl-init-partial.md:31 | 6 | 有值 |
| aff_attach_avo | app/reports/init-db-owner-table.md:47 | 0 | 有值 |
| aff_attach_avo | app/data/extraction.sample-recorded.json:49、app/data/extraction.standard-sample.json:43 等 330 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `6`：`app/data/init-s3-prototypes.json:6` 「{ "symbol": "y", "paramIndex": 6, "id": "aff_attach_avo", "name": "依恋回避", "range": [0, 1], "rangeStatus": "documented" }」；`app/reports/design-sliders.md:22` 「| 1–6 | 感情六维：`aff_intimacy`·`aff_commitment`·`aff_trust`（−1–+1）·`aff_longing`（0–1）·`aff_attach_anx`（0.240–0.614）·`aff_at」
- 值 `1`：`app/data/preset-library.json:29` 「"inputs": { "options": [{"optionId":"A1","paramIds":["aff_attach_avo"],"band":"low","basis":"OPT+T"},{"optionId":"A2","p」；`app/data/preset-library.json:42` 「"inputs": { "options": [{"optionId":"A1","paramIds":["aff_attach_avo"],"band":"low","basis":"OPT+T"},{"optionId":"A2","p」
- 值 `0`：`app/reports/init-db-owner-table.md:47` 「1. `aff_attach_anx`／`aff_attach_avo`：文档值域 `0 – 1`（B:L15–16 `变量列表` L105/106）↔ 外部参照带 `0.24–0.614`／`0.122–0.518`（C:5–6 ECR-」；`app/selfcheck/check-stage35.mjs:8` 「* ② **两坐标在场**：id 恰好是 `aff_attach_anx`／`aff_attach_avo`（顺序固定）；且**值域栏照抄为 `0 – 1`**」
- 值 `29`：`app/reports/task-reg-batch-s3.md:17` 「| `s4-29` | `app/reports/spec-s4-29items.md` ｜ 79 行／10468 B ｜ `4e110fb00b33cf4f` | **「S4 表草案」**：有值 **2**（`#5 aff_attach_」
- 值 `7`：`team/explore/init-chain-actual.md:66` 「| **实际读数** | 生成器 **exit 0**；自检 `node app/selfcheck/check-stage35.mjs` **exit 0**，打印＝**共 8 条目：7 条实数通过 ＋ 1 条「空真」不计为证据（不通过 」

#### #6（源：参数清单编号）— 取值 28 个｜位点 347

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #6 | app/data/preset-library.json:12 | 0.24 | 有值 |
| #6 | app/reports/admin-final-verify.md:31 | 0 | 有值 |
| #6 | app/reports/admin-final-verify.md:63 | 0 | 有值 |
| #6 | app/reports/chain-3-world.md:23 | 1 | 有值 |
| #6 | app/reports/chain-3-world.md:24 | 7 | 有值 |
| #6 | app/reports/chain-5-merge.md:14 | 1 | 有值 |
| #6 | app/reports/chain-5-merge.md:25 | 1 | 有值 |
| #6 | app/reports/chain-5-merge.md:31 | 1 | 有值 |
| #6 | app/data/numeric-landing-20261015.json:221、app/reports/admin-final-verify.md:33 等 255 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `0.24`：`app/data/preset-library.json:12` 「"RNGB": "app/src/core/compile/param-ranges.ts:57-81（#5/#6 外部参照带：0.240–0.614／0.122–0.518）",」；`app/reports/preset-v2-verify.md:26` 「- ② 区间：以 param-ranges.ts 原文自解析（26 项区间＋3 项无区间）为真值逐行比 low/high；#5/#6 外部参照带 0.240–0.614／0.122–0.518 与原文一致；#20/#21/#29 写「无区间」
- 值 `0`：`app/reports/admin-final-verify.md:31` 「- **实跑**：`app/src`＋`app/dist`（424 件）＝**0/0/0**；`app/selfcheck` 6 处**全在检查件自己身上**，`#3–#6` 全是**新检查件的反例/负控制本性**，不是"把管理员当权限层"」；`app/reports/admin-final-verify.md:63` 「1. **「改前基线」核不到**（无改前快照、`git` 不可用 ⇒ 只核改后）；**「旧行不删」的代价**：新检查件把**逐字旧行**留在锚注块 ⇒ **A 从 1 升到 6**；若要求「含检查件的全目标集＝0/0/0」，与「旧行不删」*」
- 值 `1`：`app/reports/chain-3-world.md:23` 「- **B1｜无值**：全局种子 `#65` 标 ⚠️（`参数清单.md` L330）。1–4 行的 PRNG 全链都缺这个起手整数。」；`app/reports/chain-5-merge.md:14` 「③ 全局种子 #65(⚠️无值) ─▶ PRNG ─▶ 段时长(#63✅1–6h) ─▶ 段天气(#62 矩阵⚠️)」
- 值 `7`：`app/reports/chain-3-world.md:24` 「- **B2｜无值**：转移概率矩阵 `#62` 7×7 标 ⚠️（`参数清单.md` L327）——马尔可夫式（L412）拿不到转移权重。」；`app/reports/impl-miss-world.md:18` 「`#66 天气概率分布`＝`:331` **✅**；而 `#62 天气转移概率矩阵 7×7`＝`:327` 状态栏 **⚠️ 无值**」
- 值 `16`：`app/reports/cover-final.md:11` 「- **冻结行号口径（判据原文）：相符 16 ／不符 0 ／无法判定 4**（4 条＝#45·#55·#56·#60，真值锚源件被并行单改写、行号漂移 ⇒ 按原文行号**核不到**）→ 逐字判据下**未达 20/20**。」；`app/reports/owner-return-brief.md:56` 「| 45 | 覆盖终判（两读数并列） | **冻结行号口径（判据原文）：相符 16／不符 0／无法判定 4 ⇒ 未达 20/20**（4 条＝#45·#55·#56·#60，锚源件被并行单改写致行号漂移）；**同句按内容重定位（相对读数、非」
- 值 `245`：`app/reports/cover-final.md:23` 「| `参数清单.md`（锚源） | 9fe361650492771c | — | **已变**（#55→:245、#56→:257、#60→:377；原锚 237／241／353 已非该句） |」
- 值 `68`：`app/reports/coverage-progress.md:38` 「- **不需取值可继续做**（例）：#68 派生量禁令（L18~20·51~54）／#30 四条机器可查检查（L400~408）／#88 类型枚举只有三值（L195~196）／#118 生活空间＝一个整体、位置不追踪（L352~370）／#」
- 值 `44`：`app/reports/coverage-progress.md:39` 「- **必须等取值／裁定**（21 条，例）：#44 检索噪声 s（L275）／#43 落选者减半系数（L277）／#64 飞升确认冷却时长（L369）／#202 符号表 9 个「待定」（L472~490）／#204＋#205 触发率未定（」；`人格原型库.md:910` 「| **一** | **人格参数的条数:13 还是 14** | [参数清单](参数清单.md) §15.1 已写「**人格参数 13 项**(本轮由 14 降为 13:#44 改归派生量)」;而 [人格分类](人格分类.md) §2.0 」
- 值 `10`：`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」
- 值 `6`：`app/reports/design-code-personality-class.md:29` 「| §3.2 #2/#21/#69 处置：w＝6×6、尺度＝触发率（**触发率本身仍缺**）、#69 形状已裁 L239,241,244 | ① w 6×6 ✅＝`bias.ts:21,33–53`（见上）；② 触发率**无容身之处**：`」；`app/reports/design-sliders.md:29` 「| 36–41 | 世界面：`env_nature`·`env_civ`（各 4 选 1）·`k₀`·`h₀`·`w₀`·全局种子 `#65` | 6 | `世界预设库.md`:132–134 | A·B·C·D |」
- 值 `62`：`app/reports/impl-miss-world.md:43` 「- `:63` `export const TRANSITION_MATRIX_STATUS = '未取值：#62 天气转移概率矩阵 7×7 无值（参数清单.md L327 ⚠️）';`」；`app/reports/task-b1-narrow.md:48` 「**共性代价（五个候选都逃不掉）**：`#62`／`#66` 的编号**不在 `app/data/parameters.json` 的 1–31 内**，任一落桶都会先触发现成机检的「合计＝31」断言（`app/src/core/compi」
- 值 `3`：`app/reports/spec-s4-29items.md:56` 「| 其余各"❌"项 | 17 | **不是"天然不可分"，而是"缺参照/缺档位"**——`人格原型库.md` L727–732 把 ❌ 的 27 项按成因分五类：**A「它是框架 —— 原型**不该**定它」=3（`#43`/`#47`/`」；`app/reports/task-b1-narrow.md:65` 「- **J1**：`team/pending-numbers.md` 的 `#62` 相关行**同时**出现「静态概率」与七个数（`35%`／`25%`／`15%`／`10%`／`5%`×3），且**不出现**独立的「49 个数」表述（允许」
- 值 `66`：`app/reports/task-B-group-triage.md:11` 「**② 现状**：**未载（值）／量纲已载**。资产 `参数清单.md` L351 `| 62 | **天气转移概率矩阵** | 7 × 7 | 框架 | ⚠️ |`；已给值的是**邻近另一项** `#66`——`参数清单.md` L355」
- 值 `100`：`app/reports/task-b1-narrow.md:33` 「**应写什么**：七名（V1／V2 逐字）＋七个静态概率（V2 逐字）＋和＝100% ＋ #65 的「一个整数、值未给」＋两个出处行号。」；`app/reports/task-b1-narrow.md:73` 「**待所有者拍板（本单不裁）**：**①** §3 形状——七个数**维持点值＋标记**还是取区间（甲／乙／丙／丁／戊）？行和＝100% 用"归一化算符"还是"联合可行域"承载？**②** §3 落桶——`#62`／`#66` **另开落地」
- 值 `65`：`app/reports/task-b1-narrow.md:60` 「**需先答的一句**：`#65` 到底还**要不要有消费者**（若永远不消费，"等一个整数"是不是应改判为"仅登记、不阻塞验收"）。」；`app/reports/task-b1-narrow.md:71` 「- **J7**：`#65` 的**类型**判据二选一，须所有者先选：(a) 停在资产原话「一个整数」——则判据＝文本含「一个整数」且**不含**「字符串」；(b) 改收字符串（代码 L117 现状）——则判据＝文本含「字符串」且引用 `a」
- 值 `49`：`app/reports/task-bgroup-correct.md:17` 「- ⇒ 资产给的是**七种天气静态概率 ＋ PRNG 加权抽取**，**无行和约束**；「转移概率矩阵 7×7＝49 个数」为**误读**。`#65` 与天气无关，**不受影响**。」；`app/reports/task-bgroup-correct.md:27` 「| ① | `remaining-work` **L51**（B1） | `\| **B1** \| **世界侧两个缺数**：``#62`` **天气转移概率矩阵（7×7＝49 个数）**＋ ``#65``…` | 「7×7＝49 个数」*」
- 值 `1.4`：`app/reports/task-c2-steps-v2.md:67` 「- 走查 §1 十条 → **10 处**：#1 PATH＝§1.3／#2 术语未解释＝§0／#3 Defender·SmartScreen＝§1.4–1.5／#4 没写怎么起服务＝§2.1／#5 端口死结＝§2.4／#6 无自检＋窗口不许」
- 值 `11`：`app/reports/task-numB1-survey.md:22` 「**正样本（证明检索有效，2 枚）**：① `世界标签库.md` L12 ``**共同约定:** `climate` 是七维权重(**未归一化,使用时按行归一**)。``——归一对象是 **`climate` 预设权重**，**非 #62 」
- 值 `29`：`app/reports/task-reg-batch-s3.md:17` 「| `s4-29` | `app/reports/spec-s4-29items.md` ｜ 79 行／10468 B ｜ `4e110fb00b33cf4f` | **「S4 表草案」**：有值 **2**（`#5 aff_attach_」
- 值 `411`：`app/reports/viz-data-verify.md:17` 「| 3 | 节点 dur | `世界系统.md:411`＋`参数清单.md:328` | :411 `段时长(k) = 1 + floor(PRNG(…) * 6)`；:328 `#63 天气时长 1–6 小时 ✅` | 一致 |」
- 值 `13`：`app/src/core/compile/param-ranges.ts:14` 「* - **§1 外部参照带硬边界**（第 13–26 行）—— **只许 #5／#6**、**换算假设**、**不得笛卡尔插值**。」；`app/verify/.task139-build/core/compile/param-ranges.d.ts:14` 「* - **§1 外部参照带硬边界**（第 13–26 行）—— **只许 #5／#6**、**换算假设**、**不得笛卡尔插值**。」
- 值 `40`：`team/dsh/decision-world-seed-20261015.md:66` 「**⇒ §3 总判**：三处资产写法与本解读**无直接矛盾**；四处待裁口现状＝**①已裁（乙·每个世界自己一枚）**／**②部分已定**（"可填字符串"经确认，**只收整数被否**；入口 hash 落点仍缺）／**③方向已定**（默认＝预」
- 值 `45`：`team/dsh/numeric-intervals-20261015.md:126` 「**两处与「余量」节原样转引的差异（照实上报，不改上游数）**：① **原样转引的抽样名单含"已在总表中部分覆盖"的重复项**（如 `#30`／`#45–46`／`#50–51`／`#62`／`#65`）⇒ **原样转引的"19"是抽样示例」
- 值 `2`：`team/spec-param-basis.md:33` 「**方向出处**：**`人格分类` §2.1 对照表（第 199–210 行）**——该表逐组给「**语义定义（是什么 · 高/低的表现）**」；**行号对应**：#2→**L201**／#7→**L202**／#21→**L203**／#」
- 值 `82`：`人格分类.md:278` 「| **结构缺口** | 缺的不是刻度,是"**这个东西长什么样 / 在不在**" | ✅ **本轮已清空** —— 原列的 #82 / #69 / #2 / #21 / #23–28 / #44 **全部转为「形状已定」**:`#82` 」
- 值 `4`：`人格原型库.md:527` 「> + `#44`(1)+ `#69`(1 行 = 4 个数)+ `#82`(1)。」；`人格原型库.md:649` 「| **8** | **`#69` 时间感知调制 ×4** | 4 | **③**;形状那条**已裁**(必须有饱和 / 上限) | **结构缺口**(饱和形状已裁为"必须有上限")+ **刻度缺口**(上界待定) |」
- 值 `14`：`归档/team-tomb-20261015/closure-remaining.md:63` 「- **编号集合（照该文件原样转引，不另立一套）**：**多为 `参数清单` 中 ⚠️ 状态的中低优先项**，例如 **#3／#4／#5／#9／#10／#11／#12／#14–19／#30（重复）／#36–39／#45–46／#50–51／」
- 值 `5`：`模块审计待处置.md:189` 「> **#69 的说明列是「焦虑/渴望放大,安全/承诺/回避压缩」= 5 个关系。**」

#### win_（命名空间前缀，非数据项）— 位点 299，明细略

#### #4（源：参数清单编号）— 取值 27 个｜位点 269

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #4 | app/data/numeric-landing-20261015.json:39 | 1 | 有值 |
| #4 | app/data/numeric-landing-20261015.json:313 | 8 | 有值 |
| #4 | app/data/numeric-landing-20261015.json:329 | 0.5 | 有值 |
| #4 | app/reports/chain-5-merge.md:38 | 3 | 有值 |
| #4 | app/reports/chain-6-trace.md:17 | 1 | 有值 |
| #4 | app/reports/cover-final.md:11 | 16 | 有值 |
| #4 | app/reports/cover-final.md:22 | 312 | 有值 |
| #4 | app/reports/cover-final.md:50 | 5 | 有值 |
| #4 | app/data/numeric-landing-20261015.json:104、app/data/numeric-landing-20261015.json:169 等 216 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `1`：`app/data/numeric-landing-20261015.json:39` 「"basisRef": "team/dsh/numeric-derivability-20261015.md §1 量2（第 17 行：「再代入 r = 1/τ 得 r_emo 的量级」）；参数清单 L943（衰减速率 = 1 − lag-」；`app/reports/chain-6-trace.md:17` 「| 7 | 情绪更新式 | `Δ = s·k·g(d) + 冲击(封顶 C) − d·r` | k＝1.0（`inertia.push_gain_k`）；`s`＝**未载**；冲击幅度＝**无值** | **断：两处无值** | 式 `量化」
- 值 `8`：`app/data/numeric-landing-20261015.json:313` 「"basisRef": "team/dsh/numeric-derivability-20261015.md §1 量4（第 20 行「两份正典冲突」）＋§3 第 8–9 行；参数清单 L242（k 编为 #49） vs 变量关系表 L32」；`app/src/core/compile/param-ranges-derived.ts:289` 「basisRef: "team/dsh/numeric-derivability-20261015.md §1 量4（第 20 行「两份正典冲突」）＋§3 第 8–9 行；参数清单 L242（k 编为 #49） vs 变量关系表 L322／」
- 值 `0.5`：`app/data/numeric-landing-20261015.json:329` 「"stillUndetermined": "**#45 焦虑对衰减的调制**走哪个分支（乘性倍率 0.5–1.5 vs 抑制比例 0–1）——**本单只落乘性分支，不代裁**",」；`app/src/core/compile/param-ranges-derived.ts:305` 「stillUndetermined: "**#45 焦虑对衰减的调制**走哪个分支（乘性倍率 0.5–1.5 vs 抑制比例 0–1）——**本单只落乘性分支，不代裁**",」
- 值 `3`：`app/reports/chain-5-merge.md:38` 「- **丙**（23 项）：`#3` 6×8 权重／`#8` 更新速率／`#43` 分维 r／`#47` β_emo（`参数清单.md:101/111/237/241`）｜`#62`、`#68`（`:327/340`）｜`#50` d、`#」；`app/reports/spec-s4-29items.md:56` 「| 其余各"❌"项 | 17 | **不是"天然不可分"，而是"缺参照/缺档位"**——`人格原型库.md` L727–732 把 ❌ 的 27 项按成因分五类：**A「它是框架 —— 原型**不该**定它」=3（`#43`/`#47`/`」
- 值 `16`：`app/reports/cover-final.md:11` 「- **冻结行号口径（判据原文）：相符 16 ／不符 0 ／无法判定 4**（4 条＝#45·#55·#56·#60，真值锚源件被并行单改写、行号漂移 ⇒ 按原文行号**核不到**）→ 逐字判据下**未达 20/20**。」；`app/reports/owner-return-brief.md:56` 「| 45 | 覆盖终判（两读数并列） | **冻结行号口径（判据原文）：相符 16／不符 0／无法判定 4 ⇒ 未达 20/20**（4 条＝#45·#55·#56·#60，锚源件被并行单改写致行号漂移）；**同句按内容重定位（相对读数、非」
- 值 `312`：`app/reports/cover-final.md:22` 「| `变量列表.md`（锚源） | c5bd025734067317 | — | **已变**（上轮读数未记其指纹；现 #45 真值句在 :312，原锚 :296 已非该句） |」
- 值 `5`：`app/reports/cover-final.md:50` 「| NC-D | 锚 `世界预设库.md`:134 那行改「常数 0」 | 红 | **exit 1**：`无法判定=5`（#40 锚未命中） |」
- 值 `44`：`app/reports/cover-recheck.md:20` 「- **相冲 3 条**＝#44／#40／#31（读数见 §3）。⇒ fix-cover 订正的 20–22、24–27 经我独立回查**成立**。」；`app/reports/coverage-progress.md:39` 「- **必须等取值／裁定**（21 条，例）：#44 检索噪声 s（L275）／#43 落选者减半系数（L277）／#64 飞升确认冷却时长（L369）／#202 符号表 9 个「待定」（L472~490）／#204＋#205 触发率未定（」
- 值 `20`：`app/reports/cover-recheck.md:43` 「② **相符 17 条／相冲 3 条**（#44／#40／#31）；fix-cover 订正的 20–22、24–27 独立回查成立。」
- 值 `35`：`app/reports/coverage-progress.md:28` 「**逐条核（无合并、无推定）**：35 格／36 条 ＝ #4、#12、#72、#76–79、#84、#85、#87、#89、#90–92、#94–97、#100、#114、#116、#120–122、#124、#127、#135、#137」
- 值 `31`：`app/reports/coverage-progress.md:40` 「- 同栏另 15 条（取值类）：#31 世界调制幅度（天气7×时段8）／#32–38 表达六驱动权重·下压强度比·表达基线／#48–51 核心记忆上限·成长值·偏移有界·整体封顶／#53–55 天气转移矩阵·时长·随机事件概率／#115 昼」
- 值 `47`：`app/reports/design-code-params-c.md:64` 「（其中 3 行是双号合并行：#47/#48、#56/#57、#91/#92；计数口径＝表行数，不是参数编号数。）」
- 值 `43`：`app/reports/design-code-prototype-a.md:25` 「| §3.4 两条口径差：`#43` 分维管**情绪十维** vs 漂移分维管**感情六维** L331–332 | 部分：十维分组入口已落＝`decay.ts:138–141`（`decayDimensions`，各自速率未定）；分维三档」；`人格原型库.md:556` 「> **口径**:**行数 8** = `#43` `r`(1)+ `#47` `β_emo`(1)+ `#48` `β_aff`(1)+ **漂移分维**(1)」
- 值 `-1`：`app/reports/impl-plan-599.md:33` 「**阻塞关系（实测）**：`O-01`(k)/`O-02`(θ)/`O-11`(β 分支) 阻塞 **M2** 全部更新式与 **M4** `#44/#47/#48/#49`；`O-04/O-05` 阻塞 **M1** 天气与段时长；`O-」
- 值 `23`：`app/reports/init-db-recon.md:87` 「6. **`#23–28` 的「多少算高」分区含义**——亲密档位挂 `#41`，**信任／渴望连挂靠线都没有**（`人格分类.md:204`）。」
- 值 `21`：`app/reports/owner-return-brief.md:45` 「| 35 | 覆盖证明「相冲」订正 ＋ 独立重验 | `fix-cover` 订正后由独立方**重验**：自抽 **20** 条 **相符 17／相冲 3**；结构六行全对（滑块 14／基准 21／常量 16／输入件 4／旁路 2／缺口 3」
- 值 `175`：`app/reports/verify-miss-batch7.md:90` 「2. **`cov-progress`（数字部分通过；指纹一例不成立）**：`instr-B2-cov.mjs` 独立复算 ⇒ 分母 `︱N=211`／`︱P=244`／`合计 455`（正则与我自写 `<td>` 解析、以及被核方 `sc」
- 值 `4.2`：`app/src/core/numeric/structure.ts:5` 「* - §5 **关系阶段分区**(源 `派生量与动力学` §4.2–4.3 L285–313;`参数清单` #41/#42);」；`app/verify/.task139-build/core/numeric/structure.d.ts:5` 「* - §5 **关系阶段分区**(源 `派生量与动力学` §4.2–4.3 L285–313;`参数清单` #41/#42);」
- 值 `5.13`：`harness/src/types/wiring.notes.md:81` 「### ✅ #4 管理员层的时基:§5.13 明确说「不挂」vs §5.1 说「每次显式操作时」」；`team/asset-index.md:3060` 「- L81–94 ### ✅ #4 管理员层的时基:§5.13 明确说「不挂」vs §5.1 说「每次显式操作时」」
- 值 `0`：`team/dsh/decision-world-seed-20261015.md:82` 「**小计**：**贴作废标注 2**（#1／#2，均在资产侧，须所有者或资产侧链路执行）／**团队侧改标 2**（#3／#4，其中 #4 含**计数回改**）／**不动 1**（#5）。**本单已执行＝0 条**。」
- 值 `38`：`team/dsh/numeric-intervals-20261015.md:124` 「**点名计数＝38 个 `#NN`**（**≥19 达标**；**逐行实测口径＝`grep -c '^| \`#[0-9]'` ＝ 38**）。**其中 15 条已在本件 §1 拿到区间**（#43／#45／#46／#53／#75／#76 」
- 值 `45`：`team/dsh/numeric-intervals-20261015.md:126` 「**两处与「余量」节原样转引的差异（照实上报，不改上游数）**：① **原样转引的抽样名单含"已在总表中部分覆盖"的重复项**（如 `#30`／`#45–46`／`#50–51`／`#62`／`#65`）⇒ **原样转引的"19"是抽样示例」
- 值 `24`：`team/dsh/world-triage-20261015.md:111` 「**计数**：**24 行** ＝ **纯金子 16**／**金＋含过期半 3**（#4／11／12）／**纯过期 5**（#9／10／18／19／22）。**"烂摊子＝0"**：按 `asset-provenance-map.md` §3」
- 值 `4`：`team/spec-value-layer.md:177` 「- **仍未载（各带触发）＝4 条**：**N1 框架常数的"可拍依据"**（触发＝Lead／所有者拍）／**N2 `#45`／`#46` 调制层取值**（触发＝进入实现）／**N3 遗忘曲线形状**（触发＝进入实现）／**N4 评价六维第」；`模块审计待处置.md:182` 「> **补(已查到源头)**:`参数清单` §七 动力学是原始枚举,`r`(#43)/正负方向(#44)/`β_emo`(#47)/`β_aff`(#48) = **4**,与分组表一致 ✓」
- 值 `83`：`人格原型库.md:302` 「| **inertia / 时间常数** | ← 用 **lag-1 自相关**或 **OU 阻尼**定义:`#83` / `#84` / `#43` |」
- 值 `73`：`参数清单.md:491` 「> **逐行实得 = 框架 73 / 人格 13 / 派生量 1(=`#44`)/ 不计入 4(=`#20` 的类为 `D`、`#40`、`#42`、以及 `#13`)**」
- 值 `14`：`归档/team-tomb-20261015/closure-remaining.md:63` 「- **编号集合（照该文件原样转引，不另立一套）**：**多为 `参数清单` 中 ⚠️ 状态的中低优先项**，例如 **#3／#4／#5／#9／#10／#11／#12／#14–19／#30（重复）／#36–39／#45–46／#50–51／」

#### aff_intimacy（源：变量定义名）— 取值 11 个｜位点 244

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| aff_intimacy | app/data/preset-library.json:29 | 3 | 有值 |
| aff_intimacy | app/data/preset-library.json:42 | 3 | 有值 |
| aff_intimacy | app/data/preset-library.json:55 | 3 | 有值 |
| aff_intimacy | app/data/preset-library.json:68 | 3 | 有值 |
| aff_intimacy | app/reports/aff-drift-band-verification.md:17 | 0 | 有值 |
| aff_intimacy | app/reports/chain-2-affect.md:42 | 0 | 有值 |
| aff_intimacy | app/reports/design-axes-sliders.md:25 | 0.122 | 有值 |
| aff_intimacy | app/reports/design-sliders.md:22 | 6 | 有值 |
| aff_intimacy | app/data/connect-produced.json:3、app/data/connect-run-a.json:29 等 218 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `3`：`app/data/preset-library.json:29` 「"inputs": { "options": [{"optionId":"A1","paramIds":["aff_attach_avo"],"band":"low","basis":"OPT+T"},{"optionId":"A2","p」；`app/data/preset-library.json:42` 「"inputs": { "options": [{"optionId":"A1","paramIds":["aff_attach_avo"],"band":"low","basis":"OPT+T"},{"optionId":"A2","p」
- 值 `0`：`app/reports/aff-drift-band-verification.md:17` 「`tierMeaning` **已写明**：`tier` 标的是**值域项**的档位（②＝值域有据／③＝纯拍），并明说**不是「默认值」的档**、两者**不得共用一个 `tier`**；`emo_joy`／`aff_intimacy` ＝ 」；`app/reports/chain-2-affect.md:42` 「- **B6（量纲不符·阻断）**：`感情更新机制.md:244` 的公式是 `(窗口统计值 − 当前感情值) × 系数`（**相减/点值式**），而实现只给**规则表＋方向 ±1**（`window-drift.ts:55–141`）：`」
- 值 `0.122`：`app/reports/design-axes-sliders.md:25` 「| A2 | 往前凑还是往后撤 | 想贴着你／自己待着 | `app/src/core/compile/param-ranges.ts`:73「low: 0.122,」／:74「high: 0.518,」＋:53「aff_intimacy」」
- 值 `6`：`app/reports/design-sliders.md:22` 「| 1–6 | 感情六维：`aff_intimacy`·`aff_commitment`·`aff_trust`（−1–+1）·`aff_longing`（0–1）·`aff_attach_anx`（0.240–0.614）·`aff_at」
- 值 `1`：`app/reports/design-sliders.md:47` 「| S3 | 她对你的亲近感 | 滑轨 3 停位 | 预设 `aff_intimacy` 档 | 1 | 直给 | −1–+1 |」；`app/reports/sup-derivation-verify.md:73` 「| sup-affworld | **部分通过** | 世界侧计数与位点（W1/W2/W3/W5）逐条复现；扣分＝**1 处虚构依据**（「0 命中」为假）、2 处行号错、`变量列表.md:101–103` 证据不足（那三行是 aff_in」
- 值 `-1`：`app/reports/fix-datum-scanner.md:94` 「1. **口径差异这一档我给不出条目**。产品里确实存在「不同上下文、同一个名承载不同量」的写法（例：`aff_intimacy` 的 `−1–+1` 是值域、`1` 是下标），但那是**「同一个名被用在两个意思上」**，属假阳性的成因，不」；`app/reports/q004-verification.md:34` 「- `aff_intimacy`（声称「感情位置量 −1–+1」）⇒ **命中**（句内含 `−1 – +1`，**L101**）；」
- 值 `-5`：`app/reports/stage2-verification-r2.md:138` 「| 1 | **坏 quote ⇒ T3 必须不通过且该条作废** | `T3=fail :: ev-005(aff_intimacy) 作废:quote 未在 source 处逐字命中:这句话在档案里根本不存在` | **有效**（坏 q」
- 值 `0.4`：`app/selfcheck/check-emotion-partial.mjs:107` 「aff_intimacy: { s: 0.4, d: -0.25, beta: 0.2, gain: 1, rate: 0.03 },」
- 值 `5`：`app/selfcheck/check-emotion-partial.mjs:134` 「5: () => ok({ continuous: { aff_trust: ok(1), aff_intimacy: ok(0.4) }, impact: { magnitude: 5, steps: 9 } }),」
- 值 `307`：`app/viz/model-map-data.js:86` 「"情绪静息值 ⑦（#7，同上）","情绪静息值 ⑧（#7，同上）","情绪静息值 ⑨（#7，同上）","情绪静息值 ⑩（#7，同上）","亲密感（aff_intimacy，#23；:307-312）","承诺感（aff_commitment」
- 值 `1.5`：`_verify/task-verify-15/verify-report.md:142` 「| NC-N1 | `PARAM_RANGE_BANDS` #1 `aff_intimacy` 的 `low` 改成 `high+0.5`（＝1.5>1） | 必报错 | `FAIL（有效，报错：bands#1(aff_intimacy) 」

#### #3（源：参数清单编号）— 取值 25 个｜位点 225

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #3 | app/data/parameters.json:2 | 29 | 有值 |
| #3 | app/data/preset-library.json:106 | -7 | 有值 |
| #3 | app/data/stage97-q004.json:74 | 29 | 有值 |
| #3 | app/data/values-g012-approved.json:68 | 29 | 有值 |
| #3 | app/reports/admin-final-verify.md:31 | 0 | 有值 |
| #3 | app/reports/admin-final-verify.md:63 | 0 | 有值 |
| #3 | app/reports/axes-var-verify.md:37 | 55 | 有值 |
| #3 | app/reports/axes-var-verify.md:59 | 32 | 有值 |
| #3 | app/data/approved-values-stage3.json:258、app/data/parameters.json:4 等 176 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `29`：`app/data/parameters.json:2` 「"_source": "team/spec-stage2-appendix.md §3(29 项清单与量纲;由 `变量关系表` §三 / `人格分类` / `参数清单` / `变量列表` 抽取)——**R-031(`task-164`)改前」；`app/data/stage97-q004.json:74` 「"note": "**口径区分**（R-031 · `task-164`：改前「29＝`INIT_PARAMS` 1–29 行(项数)」→ 改后「31＝参数表**总项数**＝29 附录项 ＋ 世界两维枚举 2 项(#30 `env_natu」
- 值 `-7`：`app/data/preset-library.json:106` 「{ "id": "O-7", "field": "表达六维（#30–35）是否纳入", "q": "不纳入 ↔ 纳入", "src": "team/spec-preset-classes.md:67", "status": "待所有者：本件」
- 值 `0`：`app/reports/admin-final-verify.md:31` 「- **实跑**：`app/src`＋`app/dist`（424 件）＝**0/0/0**；`app/selfcheck` 6 处**全在检查件自己身上**，`#3–#6` 全是**新检查件的反例/负控制本性**，不是"把管理员当权限层"」；`app/reports/admin-final-verify.md:63` 「1. **「改前基线」核不到**（无改前快照、`git` 不可用 ⇒ 只核改后）；**「旧行不删」的代价**：新检查件把**逐字旧行**留在锚注块 ⇒ **A 从 1 升到 6**；若要求「含检查件的全目标集＝0/0/0」，与「旧行不删」*」
- 值 `55`：`app/reports/axes-var-verify.md:37` 「- **但「20/20」≠ 全量闭合**：同判据扩到 60 条＝**`FULL60 相符=55 相冲=5`**，5 条＝**#30·32·33·34·35**（表达六维 `exp_baseline_1`／`3`–`6`）claim=基准而 」
- 值 `32`：`app/reports/axes-var-verify.md:59` 「③ 缺口 **5 例**（#30·32–35 无档可落）／**混列 5 例**（未被修复；我方扫描无漏报，另 1 处图例表属过报不计）／口径相冲 ADV **3 例**（E 列 7 轴不符、参照带取中点、两件归属差 9 条）。」；`app/reports/owner-return-brief.md:101` 「**2026-10-16 更新（`reg-runD`）**：本 run 新出的「待你拍」＝**三处相冲的处置尾巴 5 例**（#30·32–35 表达六维无档可落；被验方已自陈）＋**口径相冲 3 例**（轴件 E 列 7 轴不符自定式／轴」
- 值 `0.9`：`app/reports/chain-1-emotion.md:15` 「| 3 | 情绪某维值 | 冲击判定（触发） | 判定式**有**：`刺激与接口.md:657`「**某维 ≥ θ**」；`派生量与动力学.md:392`「冲击的触发｜感情更新机制 3.2｜**某维 ≥ 0.9**」 | `emo_` 0–」；`app/reports/chain-5-merge.md:9` 「① 评价六维 appr_ ─[无生产式]▶ 情绪前四对 ─▶ 冲击判定 emo_某维≥θ(#34=0.9✅)」
- 值 `3`：`app/reports/chain-5-merge.md:38` 「- **丙**（23 项）：`#3` 6×8 权重／`#8` 更新速率／`#43` 分维 r／`#47` β_emo（`参数清单.md:101/111/237/241`）｜`#62`、`#68`（`:327/340`）｜`#50` d、`#」；`team/sync/asset-provenance-map.md:95` 「**⇒ 疑似无效（可判）＝ 3 条**（#1 局部／#2 已废／#3 建议删）＋**冗余副本 1 类（64 份）**；另 **1 条明确"不是无效"**（`模块审计待处置`）。」
- 值 `1`：`app/reports/chain-6-trace.md:17` 「| 7 | 情绪更新式 | `Δ = s·k·g(d) + 冲击(封顶 C) − d·r` | k＝1.0（`inertia.push_gain_k`）；`s`＝**未载**；冲击幅度＝**无值** | **断：两处无值** | 式 `量化」；`app/reports/param-ranges-verification.md:39` 「G2： #1[-1,1] #2[-1,1] #3[-1,1] #4[0,1] #5[0.24,0.614] #6[0.122,0.518] #7[0,1] #8[0,1] #9[0,1]」
- 值 `44`：`app/reports/cover-recheck.md:20` 「- **相冲 3 条**＝#44／#40／#31（读数见 §3）。⇒ fix-cover 订正的 20–22、24–27 经我独立回查**成立**。」；`app/reports/task-reg-runC.md:27` 「- **覆盖重验＝部分通过**（`cover-recheck.md`，**独立件、不采用被验方自检**）：自抽 **20** 条 **相符 17／相冲 3／无法判定 0**；三处相冲＝#44 归「滑块」不成立 · #40 初始天气 w₀ 归」
- 值 `20`：`app/reports/cover-recheck.md:43` 「② **相符 17 条／相冲 3 条**（#44／#40／#31）；fix-cover 订正的 20–22、24–27 独立回查成立。」
- 值 `68`：`app/reports/coverage-progress.md:38` 「- **不需取值可继续做**（例）：#68 派生量禁令（L18~20·51~54）／#30 四条机器可查检查（L400~408）／#88 类型枚举只有三值（L195~196）／#118 生活空间＝一个整体、位置不追踪（L352~370）／#」
- 值 `31`：`app/reports/coverage-progress.md:40` 「- 同栏另 15 条（取值类）：#31 世界调制幅度（天气7×时段8）／#32–38 表达六驱动权重·下压强度比·表达基线／#48–51 核心记忆上限·成长值·偏移有界·整体封顶／#53–55 天气转移矩阵·时长·随机事件概率／#115 昼」；`app/reports/init-db-A-input.md:75` 「| 参数表总项数 | 已定 **31** ＝ 29 项 ＋ 世界两维 2 项 | `app/data/parameters.json` `_counts`「`initialParamCount`: 31」＋「**改后＝29 项 ＋ 世界两维」
- 值 `10`：`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」
- 值 `8`：`app/reports/impl-eval-emo-checks.md:29` 「2. `W`(72 数)：只有**形状**（9×8）与符号约束已检，取值未载（`参数清单.md:101` `#3`）。」；`app/reports/spec-eval-emo-derivation.md:134` 「- **升华（附改造理由）**：`参数清单.md:101` `#3`「约 6 × 8 个数」 → 本文件 **9 × 8 ＋ 8**。」
- 值 `35`：`app/reports/inv-theory.md:67` 「- 不变量条数：**35**（主表 #1-#28 ＋ 补充 #29-#35）」
- 值 `21`：`app/reports/owner-return-brief.md:45` 「| 35 | 覆盖证明「相冲」订正 ＋ 独立重验 | `fix-cover` 订正后由独立方**重验**：自抽 **20** 条 **相符 17／相冲 3**；结构六行全对（滑块 14／基准 21／常量 16／输入件 4／旁路 2／缺口 3」
- 值 `72`：`app/reports/spec-eval-emo-derivation.md:69` 「- **待所有者/参数表给的取值**：`W` 72 数、`b` 8 数（→ 归入 `参数清单.md:101` `#3`，本文件不给数）。」；`app/reports/spec-eval-emo-derivation.md:129` 「**计数**：本文件补 **2 条**（①1 形式、①3 形式）；**仍缺 4 条**：a) `#3` 的 `W`／`b` 取值 72＋8 数；b) `#11` 的 `cᵢ` 7 数；c) `#5` 的 `τ_base／κ_τ／w_τ` 3」
- 值 `6`：`app/reports/task-reg-teamops.md:23` 「**结果：6 条中 5 条符、1 条不符**（**不符 ＝ #3，属行号级**）。」
- 值 `14`：`app/reports/values-proposal-check-r2.md:76` 「- **③＝14** 分项：情绪十维 10 · 回归系数 `#30` 1 · `β_emo` 1 · `β_aff` 1 · `k` 1 ✓」；`归档/team-tomb-20261015/closure-remaining.md:63` 「- **编号集合（照该文件原样转引，不另立一套）**：**多为 `参数清单` 中 ⚠️ 状态的中低优先项**，例如 **#3／#4／#5／#9／#10／#11／#12／#14–19／#30（重复）／#36–39／#45–46／#50–51／」
- 值 `18`：`app/reports/values-proposal-check.md:82` 「声明的 **②＝18** 只有在把「**情绪十维展开为 10 项**」时才自洽：10（十维）＋1（漂移分维）＋1（`r`）＋1（θ）＋1（C）＋3（三根轴边界）＋1（非对称倍率）＝ **18** ✓；**③ ＝ 4**（#30、β_emo、」
- 值 `30`：`app/verify/check-values-proposal-r2.mjs:35` 「{ id: '#30 回归系数', tier: '3' }, { id: 'β_emo', tier: '3' }, { id: 'β_aff', tier: '3' }, { id: 'k 推动增益', tier: '3' },」
- 值 `5`：`harness/src/types/wiring.notes.md:67` 「### ✅ #3 管理员层是否读世界:§5.0 矩阵 vs §5.1 读表」；`team/asset-index.md:3059` 「- L67–80 ### ✅ #3 管理员层是否读世界:§5.0 矩阵 vs §5.1 读表」
- 值 `2`：`team/closure-pending-rulings.md:17` 「- **口径一（33 行内）＝2 条**：**#8 十项区间/上界（并入 #3）／#15 数值缺口总量（并入）**。」
- 值 `45`：`team/dsh/numeric-intervals-20261015.md:126` 「**两处与「余量」节原样转引的差异（照实上报，不改上游数）**：① **原样转引的抽样名单含"已在总表中部分覆盖"的重复项**（如 `#30`／`#45–46`／`#50–51`／`#62`／`#65`）⇒ **原样转引的"19"是抽样示例」
- 值 `0.02`：`人格原型库.md:475` 「> `θ` 默认 **0.9**([参数清单](参数清单.md) #34)· 漂移系数基准带宽 **0.02–0.05**([参数清单](参数清单.md) #29)·」

#### #7（源：参数清单编号）— 取值 17 个｜位点 219

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #7 | app/data/preset-library.json:110 | -11 | 有值 |
| #7 | app/reports/chain-5-merge.md:37 | 10 | 有值 |
| #7 | app/reports/coverage-progress.md:28 | 35 | 有值 |
| #7 | app/reports/coverage-progress.md:32 | 36 | 有值 |
| #7 | app/reports/design-code-functional-modules.md:40 | 10 | 有值 |
| #7 | app/reports/design-code-params-c.md:41 | 56 | 有值 |
| #7 | app/reports/design-code-pending.md:60 | 7 | 有值 |
| #7 | app/reports/design-code-pending.md:101 | 56 | 有值 |
| #7 | app/data/numeric-landing-20261015.json:195、app/reports/chain-1-emotion.md:34 等 183 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `-11`：`app/data/preset-library.json:110` 「{ "id": "O-11", "field": "表达维 2 的指认", "q": "本件取法＝称呼阈值三件 #7–#9 的高低两档（我方推演）", "src": "team/spec-preset-classes.md:47", "st」
- 值 `10`：`app/reports/chain-5-merge.md:37` 「- **乙**（27 项）：情绪十维静息值×10（`#7`；`初始化清单.md:316–325`）｜感情六维基础值×6（`#23–#28`；`:307–312`）｜**表达六维基线×6**（`:139`）｜**`cache_attentio」；`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」
- 值 `35`：`app/reports/coverage-progress.md:28` 「**逐条核（无合并、无推定）**：35 格／36 条 ＝ #4、#12、#72、#76–79、#84、#85、#87、#89、#90–92、#94–97、#100、#114、#116、#120–122、#124、#127、#135、#137」
- 值 `36`：`app/reports/coverage-progress.md:32` 「- **已落 N ＝ 36 条**（本表 35 格；#76＋#77 同一份实现覆盖）。**仍未见 M ＝ 175**（211 − 36；按 35 格算则 **176**，两可项见 §4-0-4）。」
- 值 `56`：`app/reports/design-code-params-c.md:41` 「| #71 环境描述模板 7×8＝56（L342） | **未见**。搜过 `环境描述`／`env_desc`／`56` | 未见 |」；`app/reports/design-code-pending.md:101` 「| pc:L41 | #71 环境描述模板 7×8＝56（L342） | **未见**。搜过 `环境描述`／`env_desc`／`56` | 未见 | 挂账 |」
- 值 `7`：`app/reports/design-code-pending.md:60` 「| pa:L18＋pb:L11 | **#7 十维静息值** 10 个零点（L109；人格 ⚠️）；#7 十维静息值（L109） （两片同条：#7 十维静息值） | `app/data/parameters.json` index 10–1」；`app/reports/record-owner-batch5.md:12` 「- **#7 同批获裁**：`P7`＝「这批落满 16 只」⇒ **行尾同标已闭**（`team/pending-owners.md:123`），旧行未改。」
- 值 `14`：`app/reports/design-code-personality-class.md:31` 「| §3.3 计数：14 行里 **✅ 完整 1 行（#7）／不完整 13 行**；28 个数值里完整 12／不完整 16 L250–270 | 无对应机检。可做正样本的只有 `param-ranges.ts` 的逐条 `basisKind」；`team/closure-sweep.md:43` 「| **N1** | **`#20／#21／#29` 三项留空（新）** | （旧表无此行） | **挂起**（逐项触发条件已在 `spec-param-basis.md` **§4②**；**#29 前置＝G-014＝#7**） | **」
- 值 `29`：`app/reports/init-redesign.md:31` 「**⇒ 不能由四类推、必须由①直给：29 项全部。** 其中①**已直接给到 9 个项点**（上表 8 条覆盖 9 项，C1 一条覆盖 `#7`＋`#8`）；其余 20 项①给的是**项索引与默认位置**，点值待定值阶段（`app/repo」
- 值 `2`：`app/reports/preset-v2-verify.md:45` 「3. **命名混用**（1 例）：v2 paramFace 同一三元组内混用两套名——#7/#8 写 addr_threshold_*，#9 写 exp_address_thr_emo（件内 P6 已声待裁，但表内不齐；design-sli」；`team/spec-param-basis.md:33` 「**方向出处**：**`人格分类` §2.1 对照表（第 199–210 行）**——该表逐组给「**语义定义（是什么 · 高/低的表现）**」；**行号对应**：#2→**L201**／#7→**L202**／#21→**L203**／#」
- 值 `3`：`app/reports/spec-s4-29items.md:56` 「| 其余各"❌"项 | 17 | **不是"天然不可分"，而是"缺参照/缺档位"**——`人格原型库.md` L727–732 把 ❌ 的 27 项按成因分五类：**A「它是框架 —— 原型**不该**定它」=3（`#43`/`#47`/`」；`team/spec-param-29.md:66` 「3. **「称呼阈值三项」＝3 项 ⇒ 对上**（#7–9）。」
- 值 `2.1`：`app/reports/task-c2-steps-v2.md:67` 「- 走查 §1 十条 → **10 处**：#1 PATH＝§1.3／#2 术语未解释＝§0／#3 Defender·SmartScreen＝§1.4–1.5／#4 没写怎么起服务＝§2.1／#5 端口死结＝§2.4／#6 无自检＋窗口不许」
- 值 `1`：`app/reports/time-rollback-design.md:28` 「**计点口径（供独立核验）**：写入＝#1／#3／#4（3 处落盘）；状态变化＝#2／#5／#6／#7／#8／#10／#11（7 处）；拒绝面＝#9（1 处）；现成合规样本＝#12（1 处）⇒ **合计 12 处**。」；`team/dsh/handoff-ledger-20261015.md:16` 「- **① 三态对账**（`task-builder-reports`）：`team/dsh/world-triage-20261015.md` **`a2b791a1e545ac21`／24997 B／142 行**；四节＝§1 初始化机」
- 值 `110`：`app/reports/viz-data-verify.md:21` 「| 7 | 节点 rest＋闭包静息值 | `参数清单.md:110`＋`初始化清单.md:316` | :110 `#7 十维静息值 10 个零点 ⚠️`；:316 `emo_joy 喜悦(静息值) #7` | 一致 |」
- 值 `38`：`team/dsh/numeric-intervals-20261015.md:124` 「**点名计数＝38 个 `#NN`**（**≥19 达标**；**逐行实测口径＝`grep -c '^| \`#[0-9]'` ＝ 38**）。**其中 15 条已在本件 §1 拿到区间**（#43／#45／#46／#53／#75／#76 」
- 值 `23`：`人格原型库.md:301` 「| **baseline(零点)** | ← 第 1、2 层供:`#23–#28` 感情基础值 / `#7` 十维静息值 |」
- 值 `43`：`人格原型库.md:754` 「| **一** | **"零点"与"时长"** | `#7` 静息值是**零点**(撤掉输入后停在哪);Verduyn & Lavrijsen 给的是**时长**(哪种情绪持续得久,=`#43` 那一侧)。**两者都由情绪种类决定,但不是同」
- 值 `44`：`人格原型库.md:910` 「| **一** | **人格参数的条数:13 还是 14** | [参数清单](参数清单.md) §15.1 已写「**人格参数 13 项**(本轮由 14 降为 13:#44 改归派生量)」;而 [人格分类](人格分类.md) §2.0 」

#### aff_longing（源：变量定义名）— 取值 7 个｜位点 212

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| aff_longing | app/reports/chain-2-affect.md:42 | -1 | 有值 |
| aff_longing | app/reports/design-axes-sliders.md:28 | 0.5 | 有值 |
| aff_longing | app/reports/design-code-affection-b.md:27 | 5 | 有值 |
| aff_longing | app/reports/design-sliders.md:22 | 6 | 有值 |
| aff_longing | app/reports/design-sliders.md:50 | 4 | 有值 |
| aff_longing | app/reports/fix-mememo-impl.md:18 | 1 | 有值 |
| aff_longing | app/reports/spec-fix-mememo.md:48 | 1 | 有值 |
| aff_longing | app/reports/stage2-verification-r2.md:139 | 4 | 有值 |
| aff_longing | app/data/extraction.sample-recorded.json:91、app/data/extraction.standard-sample.json:79 等 189 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `-1`：`app/reports/chain-2-affect.md:42` 「- **B6（量纲不符·阻断）**：`感情更新机制.md:244` 的公式是 `(窗口统计值 − 当前感情值) × 系数`（**相减/点值式**），而实现只给**规则表＋方向 ±1**（`window-drift.ts:55–141`）：`」；`app/selfcheck/check-mememo.mjs:236` 「check('C9-b 第 8 条的 aff_longing 方向 = **-1**(渴望 ↓,不是单调递增)', longing !== undefined && longing.direction === -1, `aff_longin」
- 值 `0.5`：`app/reports/design-axes-sliders.md:28` 「| A5 | 想不想你 | 不惦记／老想着 | `app/src/core/compile/param-ranges.ts`:56「aff_longing」 | 0.5 | 0.5 | 4 |」
- 值 `5`：`app/reports/design-code-affection-b.md:27` 「2. **`aff_longing` 无更新通道**：全局 5 处命中全是 id／值域／阶段边界键名（`id-authority.ts` L39、`param-ranges.ts` L56／L133、`approved-config.ts`」
- 值 `6`：`app/reports/design-sliders.md:22` 「| 1–6 | 感情六维：`aff_intimacy`·`aff_commitment`·`aff_trust`（−1–+1）·`aff_longing`（0–1）·`aff_attach_anx`（0.240–0.614）·`aff_at」
- 值 `4`：`app/reports/design-sliders.md:50` 「| S6 | 想不想你 | 滑轨 3 停位 | 预设 `aff_longing` 档 | 4 | 直给 | 0–1 |」；`app/reports/stage2-verification-r2.md:139` 「| 2 | **删掉某项全部证据 ⇒ T6 必须报缺项** | `条目 31 → 30；T6=fail :: 4 aff_longing(渴望) 零覆盖` | **有效**（若仍 pass，T6 判定判为**无效**） |」
- 值 `1`：`app/reports/fix-mememo-impl.md:18` 「| `src/core/numeric/window-drift.ts` | 不存在 | **新增**(210 行):`WINDOW_DRIFT_RULES`(**8 条**,`sourceLine` L263–270 各一次)、`eval」；`app/reports/spec-fix-mememo.md:48` 「- 第 8 条必须写成 `effects: [{ target: 'aff_longing', direction: -1 }, { target: 'aff_attach_anx', direction: 1 }]`——**渴望向下**，」
- 值 `2`：`app/selfcheck/check-miss-emo2.mjs:86` 「bounds: { maxMultiplierByDimension: { aff_longing: 2 } },」；`app/selfcheck/check-miss-emo2.mjs:96` 「edge.edgeMultiplierBound(selfLoop, 'aff_longing').value === 2,」

#### #5（源：参数清单编号）— 取值 24 个｜位点 188

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #5 | app/data/approved-values-memory.json:139 | 0.5 | 有值 |
| #5 | app/data/preset-library.json:12 | 0.24 | 有值 |
| #5 | app/reports/chain-5-merge.md:38 | 300 | 有值 |
| #5 | app/reports/cover-final.md:11 | 16 | 有值 |
| #5 | app/reports/cover-final.md:23 | 245 | 有值 |
| #5 | app/reports/cover-final.md:42 | 198 | 有值 |
| #5 | app/reports/coverage-progress.md:40 | 32 | 有值 |
| #5 | app/reports/design-code-functional-modules.md:40 | 10 | 有值 |
| #5 | app/data/approved-values-memory.json:21、app/data/numeric-landing-20261015.json:221 等 150 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `0.5`：`app/data/approved-values-memory.json:139` 「"rangeBasis": "**团队构造（无文档依据）**：资产只给方向——`记忆系统.md:277–279`「`s` 小 → 精确,总是检索到最强的那条；`s` 大 → 模糊,弱一些的记忆也有机会浮现」、`参数清单.md:276`（#5」
- 值 `0.24`：`app/data/preset-library.json:12` 「"RNGB": "app/src/core/compile/param-ranges.ts:57-81（#5/#6 外部参照带：0.240–0.614／0.122–0.518）",」；`app/reports/preset-v2-verify.md:26` 「- ② 区间：以 param-ranges.ts 原文自解析（26 项区间＋3 项无区间）为真值逐行比 low/high；#5/#6 外部参照带 0.240–0.614／0.122–0.518 与原文一致；#20/#21/#29 写「无区间」
- 值 `300`：`app/reports/chain-5-merge.md:38` 「- **丙**（23 项）：`#3` 6×8 权重／`#8` 更新速率／`#43` 分维 r／`#47` β_emo（`参数清单.md:101/111/237/241`）｜`#62`、`#68`（`:327/340`）｜`#50` d、`#」
- 值 `16`：`app/reports/cover-final.md:11` 「- **冻结行号口径（判据原文）：相符 16 ／不符 0 ／无法判定 4**（4 条＝#45·#55·#56·#60，真值锚源件被并行单改写、行号漂移 ⇒ 按原文行号**核不到**）→ 逐字判据下**未达 20/20**。」；`app/reports/owner-return-brief.md:56` 「| 45 | 覆盖终判（两读数并列） | **冻结行号口径（判据原文）：相符 16／不符 0／无法判定 4 ⇒ 未达 20/20**（4 条＝#45·#55·#56·#60，锚源件被并行单改写致行号漂移）；**同句按内容重定位（相对读数、非」
- 值 `245`：`app/reports/cover-final.md:23` 「| `参数清单.md`（锚源） | 9fe361650492771c | — | **已变**（#55→:245、#56→:257、#60→:377；原锚 237／241／353 已非该句） |」
- 值 `198`：`app/reports/cover-final.md:42` 「> 另：`参数清单.md` 全文含该句的行＝198／245／261（#55）、257／919（#56）；漂移由**并行单改写锚源件**引起（我未写这些文件）。」
- 值 `32`：`app/reports/coverage-progress.md:40` 「- 同栏另 15 条（取值类）：#31 世界调制幅度（天气7×时段8）／#32–38 表达六驱动权重·下压强度比·表达基线／#48–51 核心记忆上限·成长值·偏移有界·整体封顶／#53–55 天气转移矩阵·时长·随机事件概率／#115 昼」
- 值 `10`：`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」
- 值 `47`：`app/reports/design-code-params-c.md:64` 「（其中 3 行是双号合并行：#47/#48、#56/#57、#91/#92；计数口径＝表行数，不是参数编号数。）」
- 值 `1`：`app/reports/param-ranges-verification.md:39` 「G2： #1[-1,1] #2[-1,1] #3[-1,1] #4[0,1] #5[0.24,0.614] #6[0.122,0.518] #7[0,1] #8[0,1] #9[0,1]」；`app/reports/time-rollback-design.md:28` 「**计点口径（供独立核验）**：写入＝#1／#3／#4（3 处落盘）；状态变化＝#2／#5／#6／#7／#8／#10／#11（7 处）；拒绝面＝#9（1 处）；现成合规样本＝#12（1 处）⇒ **合计 12 处**。」
- 值 `72`：`app/reports/spec-eval-emo-derivation.md:129` 「**计数**：本文件补 **2 条**（①1 形式、①3 形式）；**仍缺 4 条**：a) `#3` 的 `W`／`b` 取值 72＋8 数；b) `#11` 的 `cᵢ` 7 数；c) `#5` 的 `τ_base／κ_τ／w_τ` 3」
- 值 `50`：`app/reports/spec-memory-three-quantities.md:32` 「`B_i(t) = ln( Σ_j ( (t − t_j)/3600 )^(−d) )`，`t_j`＝第 j 次使用的 epoch 秒，`d`＝`#50`。」
- 值 `274`：`app/reports/sup-derivation-verify.md:23` 「| M4 | sup-mem | `参数清单.md:274/275/276` | :274 `#50 d` ⚠️／:275 `#51 τ` ⚠️／:276 `#52 s` ✅(方向已定) 逐字命中 | 通过 |」
- 值 `0`：`app/reports/sup-derivation-verify.md:56` 「- 其余「未载／未定」声明经抽查**均为真且未被当已解决**：sup-mem `#50/#51` ⚠️ 无值、`usageBoost` 资产侧未载（我 grep `*.md`：正典 0 命中，仅报告/代码有）、`F_max/t_c/α` 在」；`app/reports/task-c2-steps-v2.md:67` 「- 走查 §1 十条 → **10 处**：#1 PATH＝§1.3／#2 术语未解释＝§0／#3 Defender·SmartScreen＝§1.4–1.5／#4 没写怎么起服务＝§2.1／#5 端口死结＝§2.4／#6 无自检＋窗口不许」
- 值 `62`：`app/reports/task-numB1-basis.md:39` 「**`basisKind` 三选一的约束**（`param-ranges.ts` L22）：`#62` 若想走外部参照（气象学／气候转移带）＝`external-norm-band`，但 ④ 只许 #5／#6（`check-param-ra」
- 值 `29`：`app/reports/task-reg-batch-s3.md:17` 「| `s4-29` | `app/reports/spec-s4-29items.md` ｜ 79 行／10468 B ｜ `4e110fb00b33cf4f` | **「S4 表草案」**：有值 **2**（`#5 aff_attach_」
- 值 `100`：`app/selfcheck/check-po17-20.mjs:75` 「'P17-c 三级点值照抄已载（参数清单.md:282 #58）：100／60／20',」
- 值 `13`：`app/src/core/compile/param-ranges.ts:14` 「* - **§1 外部参照带硬边界**（第 13–26 行）—— **只许 #5／#6**、**换算假设**、**不得笛卡尔插值**。」；`app/verify/.task139-build/core/compile/param-ranges.d.ts:14` 「* - **§1 外部参照带硬边界**（第 13–26 行）—— **只许 #5／#6**、**换算假设**、**不得笛卡尔插值**。」
- 值 `11`：`app/viz/model-map-data.js:69` 「{seg:"emotion",what:"#11 P/N 权重与归一算子未载",type:"未载",where:"参数清单.md:121；chain-1 #5"},{seg:"emotion",what:"情绪段硬约束清单未载（只有「禁止某」
- 值 `5.13`：`harness/src/types/wiring.notes.md:95` 「### #5 安全层的求解时机:§5.13 说「步」vs §5.11 说「每一次写入之前」」；`team/asset-index.md:3061` 「- L95–100 ### #5 安全层的求解时机:§5.13 说「步」vs §5.11 说「每一次写入之前」」
- 值 `38`：`team/dsh/numeric-intervals-20261015.md:124` 「**点名计数＝38 个 `#NN`**（**≥19 达标**；**逐行实测口径＝`grep -c '^| \`#[0-9]'` ＝ 38**）。**其中 15 条已在本件 §1 拿到区间**（#43／#45／#46／#53／#75／#76 」
- 值 `45`：`team/dsh/numeric-intervals-20261015.md:126` 「**两处与「余量」节原样转引的差异（照实上报，不改上游数）**：① **原样转引的抽样名单含"已在总表中部分覆盖"的重复项**（如 `#30`／`#45–46`／`#50–51`／`#62`／`#65`）⇒ **原样转引的"19"是抽样示例」
- 值 `0.9`：`人格分类学调研.md:163` 「| **相邻但不在 32 里的阈值** | **#34 冲击阈值 `θ`**(框架,默认 0.9)· **#36 阈值下限 `θ_min`**(框架)· **#37 / #38** 焦虑 / 回避对阈值的调制系数(框架)· **#5** 恐」
- 值 `14`：`归档/team-tomb-20261015/closure-remaining.md:63` 「- **编号集合（照该文件原样转引，不另立一套）**：**多为 `参数清单` 中 ⚠️ 状态的中低优先项**，例如 **#3／#4／#5／#9／#10／#11／#12／#14–19／#30（重复）／#36–39／#45–46／#50–51／」

#### aff_trust（源：变量定义名）— 取值 5 个｜位点 172

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| aff_trust | app/reports/design-axes-sliders.md:27 | 0 | 有值 |
| aff_trust | app/reports/design-code-definition-layer.md:35 | 6 | 有值 |
| aff_trust | app/reports/design-sliders.md:22 | 6 | 有值 |
| aff_trust | app/reports/design-sliders.md:49 | 3 | 有值 |
| aff_trust | app/selfcheck/check-emotion-partial.mjs:106 | 1 | 有值 |
| aff_trust | app/selfcheck/check-emotion-partial.mjs:134 | 5 | 有值 |
| aff_trust | app/src/core/compile/param-ranges.ts:55 | 3 | 有值 |
| aff_trust | app/src/core/numeric/window-drift.ts:66 | 1 | 有值 |
| aff_trust | app/data/extraction.real-local-20261012T213624.json:53、app/data/extraction.real-local-20261013T174827.json:53 等 156 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `0`：`app/reports/design-axes-sliders.md:27` 「| A4 | 信不信你 | 先存疑／先信你 | `app/src/core/compile/param-ranges.ts`:55「aff_trust」 | 0 | 0.5 | 3 |」
- 值 `6`：`app/reports/design-code-definition-layer.md:35` 「| §4.5 感情层＝6 状态量 + 1 派生量，`aff_trust` 关于对方 L593–624 | `app/data/parameters.json` #1–#6；`compose.ts:16`；`id-authority.ts:3」；`app/reports/design-sliders.md:22` 「| 1–6 | 感情六维：`aff_intimacy`·`aff_commitment`·`aff_trust`（−1–+1）·`aff_longing`（0–1）·`aff_attach_anx`（0.240–0.614）·`aff_at」
- 值 `3`：`app/reports/design-sliders.md:49` 「| S5 | 她信不信你 | 滑轨 3 停位 | 预设 `aff_trust` 档 | 3 | 直给 | −1–+1 |」；`app/src/core/compile/param-ranges.ts:55` 「{ index: 3, id: 'aff_trust', low: -1, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2」
- 值 `1`：`app/selfcheck/check-emotion-partial.mjs:106` 「aff_trust: { s: 1, d: 0.5, beta: 0.2, gain: 1, rate: 0.03 },」；`app/src/core/numeric/window-drift.ts:66` 「{ target: 'aff_trust', direction: 1 },」
- 值 `5`：`app/selfcheck/check-emotion-partial.mjs:134` 「5: () => ok({ continuous: { aff_trust: ok(1), aff_intimacy: ok(0.4) }, impact: { magnitude: 5, steps: 9 } }),」

#### #9（源：参数清单编号）— 取值 21 个｜位点 161

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #9 | app/data/preset-library.json:110 | -11 | 有值 |
| #9 | app/reports/chain-5-merge.md:37 | 95 | 有值 |
| #9 | app/reports/chain-5-merge.md:38 | 101 | 有值 |
| #9 | app/reports/coverage-progress.md:28 | 35 | 有值 |
| #9 | app/reports/design-code-functional-modules.md:40 | 10 | 有值 |
| #9 | app/reports/design-code-params-c.md:64 | 47 | 有值 |
| #9 | app/reports/design-code-pending.md:62 | 9 | 有值 |
| #9 | app/reports/design-code-world-presets.md:48 | 20 | 有值 |
| #9 | app/reports/axes-var-verify.md:29、app/reports/breakpoints-triage.md:42 等 134 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `-11`：`app/data/preset-library.json:110` 「{ "id": "O-11", "field": "表达维 2 的指认", "q": "本件取法＝称呼阈值三件 #7–#9 的高低两档（我方推演）", "src": "team/spec-preset-classes.md:47", "st」
- 值 `95`：`app/reports/chain-5-merge.md:37` 「- **乙**（27 项）：情绪十维静息值×10（`#7`；`初始化清单.md:316–325`）｜感情六维基础值×6（`#23–#28`；`:307–312`）｜**表达六维基线×6**（`:139`）｜**`cache_attentio」
- 值 `101`：`app/reports/chain-5-merge.md:38` 「- **丙**（23 项）：`#3` 6×8 权重／`#8` 更新速率／`#43` 分维 r／`#47` β_emo（`参数清单.md:101/111/237/241`）｜`#62`、`#68`（`:327/340`）｜`#50` d、`#」
- 值 `35`：`app/reports/coverage-progress.md:28` 「**逐条核（无合并、无推定）**：35 格／36 条 ＝ #4、#12、#72、#76–79、#84、#85、#87、#89、#90–92、#94–97、#100、#114、#116、#120–122、#124、#127、#135、#137」
- 值 `10`：`app/reports/design-code-functional-modules.md:40` 「- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。」
- 值 `47`：`app/reports/design-code-params-c.md:64` 「（其中 3 行是双号合并行：#47/#48、#56/#57、#91/#92；计数口径＝表行数，不是参数编号数。）」
- 值 `9`：`app/reports/design-code-pending.md:62` 「| pa:L20＋pb:L13 | **#9 惯性残留的比例**（上一轮位移带入本轮）（L111；框架 ⚠️）；#9 惯性残留比例（L111） （两片同条：#9 惯性残留比例） | `eight-steps.ts` L51（第 2 步输入 」
- 值 `20`：`app/reports/design-code-world-presets.md:48` 「- 表一 20 条：已实现 **5**（#1、#2、#3、#4、#20）；部分实现 **6**（#5、#6、#7、#10、#14、#19）；未见 **9**（#8、#9、#11、#12、#13、#15、#16、#17、#18）。5＋6＋9＝」
- 值 `90`：`app/reports/impl-miss-mem5.md:144` 「- **O-C**（B/C 条）：`成长值` 的**消费者**（`成长滤镜` → `实际底色`）＝`#90`，其**滤镜函数形式**属」；`team/dsh/numeric-intervals-20261015.md:125` 「**另有 4 条不属本集合、单列说明（不混入计数）**：`#90`（实际底色的滤镜函数，**函数式未定**）、`#91`／`#92`（成长值机制的两个待定量，**`参数清单` §1.1 明写"现在不许填"**）、`#36–#39` 之外的 」
- 值 `2`：`app/reports/preset-v2-verify.md:45` 「3. **命名混用**（1 例）：v2 paramFace 同一三元组内混用两套名——#7/#8 写 addr_threshold_*，#9 写 exp_address_thr_emo（件内 P6 已声待裁，但表内不齐；design-sli」
- 值 `5`：`app/reports/spec-growth-filter.md:14` 「- `G`＝成长值该维分量＝≤5 条核心记忆的偏移之和（`记忆系统.md:477`「成长值 = 各条携带的 29 维偏移之和」），受 `#92` 封顶 `|G| ≤ C`（C 未定）。」
- 值 `5.7`：`app/reports/task-b12-consistency.md:28` 「| 日记 | `DiaryReads`(420) `DiaryWrites`(438) `DiarySchedule`(463) | §5.7(777) | **不一致**（notes #9：§5.7「24 小时触发」没有时基） |」
- 值 `3.3`：`app/reports/task-c2-steps-v2.md:67` 「- 走查 §1 十条 → **10 处**：#1 PATH＝§1.3／#2 术语未解释＝§0／#3 Defender·SmartScreen＝§1.4–1.5／#4 没写怎么起服务＝§2.1／#5 端口死结＝§2.4／#6 无自检＋窗口不许」
- 值 `1`：`app/reports/time-rollback-design.md:28` 「**计点口径（供独立核验）**：写入＝#1／#3／#4（3 处落盘）；状态变化＝#2／#5／#6／#7／#8／#10／#11（7 处）；拒绝面＝#9（1 处）；现成合规样本＝#12（1 处）⇒ **合计 12 处**。」；`team/spec-init-options.md:6` 「**与"参数框架"的对齐（可引用；`task-77`）**：**本件 8 条逐条落到 `app/data/parameters.json` 的既有项**（**编号 1–19 区间内**：A 组 → #1／#2／#5／#6；B 组 → #10」
- 值 `302`：`app/reports/viz-data-verify.md:20` 「| 6 | 断点 timemem-9 | `参数清单.md:302` | :302 `#92 整体封顶…⚠️待定(数值未定)` | 一致 |」
- 值 `42`：`app/viz/model-map-data.js:89` 「"上一轮十维状态（惯性残留，#9）","记忆库四类／自传体／关于用户（:42/95-99）","核心记忆表 ≤5 条（:182，#88）"」
- 值 `24`：`team/dsh/world-triage-20261015.md:111` 「**计数**：**24 行** ＝ **纯金子 16**／**金＋含过期半 3**（#4／11／12）／**纯过期 5**（#9／10／18／19／22）。**"烂摊子＝0"**：按 `asset-provenance-map.md` §3」
- 值 `8`：`team/research/derived-vs-base-01.md:53` 「**基础参数 ＝ 8 条**（#1–#8）／**派生量 ＝ 1 条**（**#9 `time_percept_*`**）／**判不了 ＝ 0 条**。」
- 值 `88`：`参数清单.md:468` 「> ✅ **本轮新补 5 项,全部归「框架常数」**:#88 核心记忆表 / #89 成长值 / #90 实际底色 /」；`参数清单.md:541` 「> **⇒ 所以:`#88`–`#92` 是表行 · `§15.1` 的 74 对 · 86 作废 · 「应当 96(91 + 5)」作废(那 5 已在 91 里)。**」
- 值 `30`：`归档/team-tomb-20261015/closure-remaining.md:45` 「**处置分布（口径＝本表 30 行）**：**已关闭 4**（#9／#10／#12＋…）／**挂起 16**／**等所有者 8**／**已并入他条 2**（#8／#15）。**四值以外未产生新取值**。」
- 值 `14`：`归档/team-tomb-20261015/closure-remaining.md:63` 「- **编号集合（照该文件原样转引，不另立一套）**：**多为 `参数清单` 中 ⚠️ 状态的中低优先项**，例如 **#3／#4／#5／#9／#10／#11／#12／#14–19／#30（重复）／#36–39／#45–46／#50–51／」

#### #44（源：参数清单编号）— 取值 11 个｜位点 148

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #44 | app/reports/axes-var-verify.md:28 | 44 | 有值 |
| #44 | app/reports/cover-recheck.md:20 | 44 | 有值 |
| #44 | app/reports/cover-recheck.md:22 | 44 | 有值 |
| #44 | app/reports/cover-recheck.md:43 | 20 | 有值 |
| #44 | app/reports/coverage-progress.md:39 | 44 | 有值 |
| #44 | app/reports/design-code-pending-master.md:57 | 1 | 有值 |
| #44 | app/reports/design-code-personality-class.md:32 | 21 | 有值 |
| #44 | app/reports/design-code-prototype-b.md:42 | 10 | 有值 |
| #44 | app/reports/cover-recheck.md:29、app/reports/coverage-progress.md:46 等 122 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `44`：`app/reports/axes-var-verify.md:28` 「- 第 4 处 `参数清单.md`:238「派生量」＝`#44` 本轮降格条，仍与框架行同表。」；`app/reports/cover-recheck.md:20` 「- **相冲 3 条**＝#44／#40／#31（读数见 §3）。⇒ fix-cover 订正的 20–22、24–27 经我独立回查**成立**。」
- 值 `20`：`app/reports/cover-recheck.md:43` 「② **相符 17 条／相冲 3 条**（#44／#40／#31）；fix-cover 订正的 20–22、24–27 独立回查成立。」
- 值 `1`：`app/reports/design-code-pending-master.md:57` 「<tr><td></td><td></td><td>L471~L483︱P｜非对称性随人格翻转＝f(感情基础值)、#44 类改为派生量｜/<br>L492~L502︱P｜衰减速率＝1 − lag-1 自回归系数、可由历史数据反推｜/<br>」；`app/reports/init-db-recon.md:77` 「5. **推导式栏**：`d(·,·)` 距离函数与判定阈值 `δ`（`人格原型库.md:156`、`:863`）；**三件 → 偏移量**的换算规则（`team/design-init-flow.md:18`）；**合成后钳制界**（`:」
- 值 `21`：`app/reports/design-code-personality-class.md:32` 「| §3.4 缺口分类：结构缺口**本轮已清空**／刻度缺口＝#21 触发率·#44 倍率·亲密承诺信任渴望的分区含义 L272–286 | `app/src/core/compile/param-ranges.ts:163–180` 的 」；`app/reports/owner-return-brief.md:45` 「| 35 | 覆盖证明「相冲」订正 ＋ 独立重验 | `fix-cover` 订正后由独立方**重验**：自抽 **20** 条 **相符 17／相冲 3**；结构六行全对（滑块 14／基准 21／常量 16／输入件 4／旁路 2／缺口 3」
- 值 `10`：`app/reports/design-code-prototype-b.md:42` 「| §7.1／7.2／7.3 状态表：已定 10 项／待定 7 项（`d` 与 `δ`／`#7` 清单／表达维·主动性维／`#44`／VAD-PAD／判据二／Q2–Q4）／依赖 7 项（含「**小规模自校准 ❌ 未做**」）L844–881」
- 值 `-1`：`app/reports/impl-plan-599.md:33` 「**阻塞关系（实测）**：`O-01`(k)/`O-02`(θ)/`O-11`(β 分支) 阻塞 **M2** 全部更新式与 **M4** `#44/#47/#48/#49`；`O-04/O-05` 阻塞 **M1** 天气与段时长；`O-」
- 值 `91`：`人格分类.md:164` 「> **框架 74 / 人格 13 / 派生量 1 / 不计入 3 = 91**;**两者差的那一项就是 #44** ——」
- 值 `82`：`人格分类.md:278` 「| **结构缺口** | 缺的不是刻度,是"**这个东西长什么样 / 在不在**" | ✅ **本轮已清空** —— 原列的 #82 / #69 / #2 / #21 / #23–28 / #44 **全部转为「形状已定」**:`#82` 」
- 值 `4`：`人格原型库.md:527` 「> + `#44`(1)+ `#69`(1 行 = 4 个数)+ `#82`(1)。」；`模块审计待处置.md:182` 「> **补(已查到源头)**:`参数清单` §七 动力学是原始枚举,`r`(#43)/正负方向(#44)/`β_emo`(#47)/`β_aff`(#48) = **4**,与分组表一致 ✓」
- 值 `29`：`人格原型库.md:896` 「> | **一 · 人格参数 13 还是 14** | ✅ **已收口** —— `#44` 降派生量后是 **13**;`人格分类` §2.0 现写 **26(人格)+ 3(框架)= 29** |」
- 值 `73`：`参数清单.md:491` 「> **逐行实得 = 框架 73 / 人格 13 / 派生量 1(=`#44`)/ 不计入 4(=`#20` 的类为 `D`、`#40`、`#42`、以及 `#13`)**」

#### aff_security（源：变量定义名）— 取值 2 个｜位点 92

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| aff_security | app/reports/design-code-definition-layer.md:20 | 1 | 有值 |
| aff_security | app/reports/design-code-dynamics-derivation.md:21 | 1 | 有值 |
| aff_security | app/reports/design-code-params-c.md:55 | 1 | 有值 |
| aff_security | app/reports/design-code-pending.md:113 | 1 | 有值 |
| aff_security | app/reports/design-code-personality-class.md:26 | 1 | 有值 |
| aff_security | app/reports/design-code-prototype-a.md:22 | 1 | 有值 |
| aff_security | app/reports/design-code-prototype-a.md:38 | 1 | 有值 |
| aff_security | app/reports/design-code-variables.md:26 | 1 | 有值 |
| aff_security | app/reports/design-code-affection-a.md:26、app/reports/design-code-affection-b.md:17 等 71 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `1`：`app/reports/design-code-definition-layer.md:20` 「| 层级混淆②依恋安全是**派生**量、不是可独立更新的状态 L275、L611、L623 | `app/src/core/numeric/compose.ts:16`（`attachmentSecurity=(1−anx)(1−avo)`」；`app/reports/design-code-dynamics-derivation.md:21` 「| `aff_security=(1−anx)(1−avo)` 乘积型（L216） | `compose.ts:16 attachmentSecurity`＋`eight-steps.ts:163 attachSecurity: (1-an」
- 值 `5`：`app/reports/impl-plan-599.md:60` 「- **单/写域**：`b5-1` 2×2 象限＋`aff_security` 归属（**O-03 ⇒ 只登记不改判**）；`b5-2` `G-008` 解冻回填位＋T1/T2 显式 `notExecuted`（**O-10/O-12**）」

#### #85（源：参数清单编号）— 取值 3 个｜位点 40

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #85 | app/reports/coverage-progress.md:28 | 35 | 有值 |
| #85 | app/reports/design-code-params-c.md:55 | 1 | 有值 |
| #85 | app/reports/design-code-pending.md:113 | 1 | 有值 |
| #85 | 人格原型库.md:358 | 2 | 有值 |
| #85 | app/data/init-s3-prototypes.json:30、app/reports/coverage-progress.md:14 等 36 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `35`：`app/reports/coverage-progress.md:28` 「**逐条核（无合并、无推定）**：35 格／36 条 ＝ #4、#12、#72、#76–79、#84、#85、#87、#89、#90–92、#94–97、#100、#114、#116、#120–122、#124、#127、#135、#137」
- 值 `1`：`app/reports/design-code-params-c.md:55` 「| #85 四象限边界（两条线于 anx／avo）＋`aff_security=(1−anx)(1−avo)`（L381／L655／L708） | 公式：`core/numeric/compose.ts` L15–18 `attachmen」；`app/reports/design-code-pending.md:113` 「| pc:L55 | #85 四象限边界（两条线于 anx／avo）＋`aff_security=(1−anx)(1−avo)`（L381／L655／L708） | 公式：`core/numeric/compose.ts` L15–18 `」
- 值 `2`：`人格原型库.md:358` 「**2×2 的象限坐标(照 [参数清单](参数清单.md) §十七·三 #85)**」

#### #33（源：参数清单编号）— 取值 2 个｜位点 26

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| #33 | app/reports/design-code-params-b.md:38 | 33 | 有值 |
| #33 | app/reports/design-code-pending.md:73 | 33 | 有值 |
| #33 | app/reports/verify-miss-batch1.md:101 | -2 | 有值 |
| #33 | app/reports/breakpoints-triage.md:21、app/reports/chain-2-affect.md:24 等 23 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `33`：`app/reports/design-code-params-b.md:38` 「- 次一条：#33「峰值＋回落」是资产自称的**承诺感唯一机制**，代码侧 0 命中（连 `承诺感` 也只在 `id-authority.ts` L37 的 id 表与 `structure.ts` L21 的阶段轴上出现）。」；`app/reports/design-code-pending.md:73` 「| pb:L32＋pc:L59 | #33 形状统计：峰值＋回落两个量（L168，承诺感唯一机制）；#33 形状统计 `win_peak`＋`win_recovery`（含 `α`／`W`）（L651） （两片同条：#33 形状统计） | 」
- 值 `-2`：`app/reports/verify-miss-batch1.md:101` 「| `参数清单.md:172`「形状有了,**判定的线还没有**」 | L170（该行是 #33 状态栏） | −2 | `window-shape.ts:11,18`；情绪报告 L13／L30／L76 |」

#### inertia.beta_emo（源：approved-values id）— 取值 2 个｜位点 22

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| inertia.beta_emo | app/reports/design-code-params-b.md:13 | 1 | 有值 |
| inertia.beta_emo | app/reports/design-diff-emotion.md:20 | 0.5 | 有值 |
| inertia.beta_emo | app/reports/fix-beta-direction.md:43 | 0.5 | 有值 |
| inertia.beta_emo | app/reports/qa-time-verify.md:21 | 0.5 | 有值 |
| inertia.beta_emo | app/reports/source-vs-descendants.md:24 | 0.5 | 有值 |
| inertia.beta_emo | app/data/approved-values-stage3.json:14、app/data/approved-values-stage3.json:269 等 17 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `1`：`app/reports/design-code-params-b.md:13` 「| #9 惯性残留比例（L111） | `app/src/core/numeric/dynamics.ts` L32 / L40 / L44（`g(d)=1/(1+β·d)`、`inertiaPush`）＋`undetermined.ts`」
- 值 `0.5`：`app/reports/design-diff-emotion.md:20` 「| `派生量与动力学.md:616–618`「情绪｜**小**｜情绪摆得开」「感情｜**大**」 | `approved-values-stage3.json:267 "value": 0.5`（`inertia.beta_emo`）、`:」；`app/reports/fix-beta-direction.md:43` 「- **只换向、不新增数量级**：`inertia.beta_emo: 0.5 → 0.2`（改后该值在 L276）／`inertia.beta_aff: 0.2 → 0.5`（改后 L294）；两条 value 多重集改前/改后同为 `[」

#### appr.bias_w（源：approved-values id）— 取值 2 个｜位点 22

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| appr.bias_w | app/reports/stage3-verification.md:38 | 22 | 有值 |
| appr.bias_w | app/reports/stage3-verification.md:97 | 1 | 有值 |
| appr.bias_w | app/verify/check-stage3.mjs:59 | 1 | 有值 |
| appr.bias_w | app/data/approved-values-stage3.json:319、app/reports/chain-6-trace.md:13 等 19 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `22`：`app/reports/stage3-verification.md:38` 「| 3 | R8 来源标注可机检 | **通过**：22 条**全部**带 `tier(②/③)` ＋ `approvalDate` ＋ `approvalRef`；档位 **②8／③14**；「不推」`appr.bias_w` 的 `va」
- 值 `1`：`app/reports/stage3-verification.md:97` 「不推项(单位:条)=1：appr.bias_w(评价偏见 w 的 36 个元) value=null」；`app/verify/check-stage3.mjs:59` 「report('3 「不推」的 appr.bias_w 36 元一处未填 value=null', np.length === 1 && bias !== undefined && bias.value === null, `不推项 ${n」

#### impact.theta（源：approved-values id）— 取值 2 个｜位点 21

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| impact.theta | app/reports/chain-6-trace.md:15 | 0.9 | 有值 |
| impact.theta | app/reports/design-code-dynamics-derivation.md:43 | 0.6 | 有值 |
| impact.theta | app/reports/design-code-dynamics-derivation.md:55 | 0.9 | 有值 |
| impact.theta | app/reports/design-code-master.md:14 | 0.9 | 有值 |
| impact.theta | app/reports/design-code-params-a.md:16 | 0.6 | 有值 |
| impact.theta | app/reports/impl-emotion-partial.md:88 | 0.9 | 有值 |
| impact.theta | app/reports/verify-datum-scanner2.md:19 | 0.6 | 有值 |
| impact.theta | team/dsh/design-code-coverage-20261015.md:26 | 0.9 | 有值 |
| impact.theta | app/reports/design-code-affection-a.md:31、app/reports/design-code-dynamics-derivation.md:45 等 13 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `0.9`：`app/reports/chain-6-trace.md:15` 「| 5 | 冲击判定 | 某维 ≥ θ | θ：文档 0.9 vs 批准 0.6 | **断：自相矛盾** | `参数清单.md:216`「默认 0.9」；`派生量与动力学.md:392`「某维 ≥ 0.9」；**但**批准值 `impac」；`app/reports/design-code-dynamics-derivation.md:55` 「- 最值得注意的一条：**冲击阈值的在册点值（`impact.theta.base = 0.6`）与本资产 L643 写的「阈值 `θ` = 0.9」不一致**，且同一份在册项带 `min = 0.35`——文档只说「θ_min 必须存在」」
- 值 `0.6`：`app/reports/design-code-dynamics-derivation.md:43` 「| 冲击触发阈值 `θ`＝**0.9**（L643） | 在册值＝`approved-values-stage3.json:104–110 impact.theta {base:0.6, min:0.35}`；读点 `approved-co」；`app/reports/design-code-params-a.md:16` 「| **#5 恐惧/愤怒阈值**（一条线在应对潜能上，位置由可控性移动）（L102；框架 ⚠️形状已定） | `app/src/core/numeric/dynamics.ts` L104–124 `thresholdUnderAnxiet」

#### inertia.beta_aff（源：approved-values id）— 取值 3 个｜位点 19

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| inertia.beta_aff | app/reports/design-diff-emotion.md:20 | 0.5 | 有值 |
| inertia.beta_aff | app/reports/fix-beta-direction.md:43 | 0.5 | 有值 |
| inertia.beta_aff | app/reports/fix-datum-scanner.md:96 | 1 | 有值 |
| inertia.beta_aff | app/reports/qa-time-verify.md:21 | 0.5 | 有值 |
| inertia.beta_aff | app/reports/source-vs-descendants.md:24 | 0.2 | 有值 |
| inertia.beta_aff | app/data/approved-values-stage3.json:14、app/data/approved-values-stage3.json:287 等 14 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `0.5`：`app/reports/design-diff-emotion.md:20` 「| `派生量与动力学.md:616–618`「情绪｜**小**｜情绪摆得开」「感情｜**大**」 | `approved-values-stage3.json:267 "value": 0.5`（`inertia.beta_emo`）、`:」；`app/reports/fix-beta-direction.md:43` 「- **只换向、不新增数量级**：`inertia.beta_emo: 0.5 → 0.2`（改后该值在 L276）／`inertia.beta_aff: 0.2 → 0.5`（改后 L294）；两条 value 多重集改前/改后同为 `[」
- 值 `1`：`app/reports/fix-datum-scanner.md:96` 「3. 核验方另报的误报 2 例（`aff.drift_coefficient`、`inertia.beta_aff`）：第 1 例我判**假阳性**（同结论）；第 2 例我判**真冲突**——那一处 `0.2` 与在册 `0.5` 是**实」
- 值 `0.2`：`app/reports/source-vs-descendants.md:24` 「- 后代：`app/data/approved-values-stage3.json` L267「      "value": 0.5,」（`inertia.beta_emo`）／L279「      "value": 0.2,」（`ine」

#### aff.drift_coefficient（源：approved-values id）— 取值 3 个｜位点 17

| 名称 | 位点 | 该行值/区间 | 判定 |
|---|---|---|---|
| aff.drift_coefficient | app/reports/chain-2-affect.md:27 | 0.03 | 有值 |
| aff.drift_coefficient | app/reports/design-code-params-b.md:28 | 0.03 | 有值 |
| aff.drift_coefficient | app/reports/design-diff-emotion.md:22 | 1 | 有值 |
| aff.drift_coefficient | app/reports/fix-datum-scanner.md:96 | 1 | 有值 |
| aff.drift_coefficient | app/reports/verify-datum-scanner2.md:41 | 18 | 有值 |
| aff.drift_coefficient | app/data/approved-values-stage3.json:41、app/reports/chain-6-trace.md:27 等 12 处 | — | 未找到值（仅引用行） |

**两侧原句**（每个取值给 ≤2 处）：
- 值 `0.03`：`app/reports/chain-2-affect.md:27` 「| 感情六维当前值 | 感情六维更新值 | **有**：`感情更新机制.md:244`「偏移量 =（窗口统计值 − 当前感情值）× 感情更新系数」；`compose.ts:43` `clamp(基线 + Σ 染色)` | 左：窗口值 0–1」；`app/reports/design-code-params-b.md:28` 「| #29 漂移系数 · 基准带宽 0.02–0.05（L164、L178、L196–198） | `param-ranges.ts` L95–103（index 22 `rate_attach_anx`，note **直引 `参数清单` 」
- 值 `1`：`app/reports/design-diff-emotion.md:22` 「| `感情更新机制.md:244`「偏移量 = (窗口统计值 − 当前感情值) × 感情更新系数」＋`:247`「系数 0.02 – 0.05」 | `dynamics.ts:63–79 affectionContinuousStep` 返」；`app/reports/fix-datum-scanner.md:96` 「3. 核验方另报的误报 2 例（`aff.drift_coefficient`、`inertia.beta_aff`）：第 1 例我判**假阳性**（同结论）；第 2 例我判**真冲突**——那一处 `0.2` 与在册 `0.5` 是**实」
- 值 `18`：`app/reports/verify-datum-scanner2.md:41` 「小计：18 个有值位点里 **7 处归属错误**（39%）；名级 4 名入冲突清单 —— `aff.drift_coefficient` **1 名纯误报**、3 名真但夹噪声，`impact.cap_c` 1 名判对。」

## 1.2 【T1 改值】在册值与位点写法不一致（基准侧×位点侧交叉比对）

判据：在册 `value` 的数字 token 若在位点原句里一个都不出现 ⇒ 记一处。原版两路（§0.1 与 §1）互不共享，故在册值被改不可见。

| 名 | 在册 value | 位点 | 原句 |
|---|---|---|---|
| aff.drift_coefficient | `0.03` | app/reports/fix-datum-scanner.md:88 | 「| 27 | `aff.drift_coefficient`（同 2 的重复登记） | 见 2 | 假 | 同 2 | 核过 |」 |
| aff.drift_coefficient | `0.03` | app/reports/fix-datum-scanner.md:96 | 「3. 核验方另报的误报 2 例（`aff.drift_coefficient`、`inertia.beta_aff`）：第 1 例我判**假阳性**（同结论）；第 2 例我判**真冲突**——那一处 `0.2` 与在册 `0.5` 是**实打实的对不上**，不是抽取噪声（核验方自陈的「另两处 0.5 是隔壁 β_emo 的数」是**另一件事**，说明 3 个 `0.5` 位点里至少 2 个归因可疑」 |
| aff.drift_coefficient | `0.03` | app/reports/fix-mememo-impl.md:44 | 「4. **旧债(非本轮引入)**:`core/numeric/dynamics.ts` 里 `undetermined('inertia.push_gain_k')`／`undetermined('aff.drift_coefficient')` 两个 id **不在** `UNDETERMINED_INPUTS` 里 ⇒ 走到该分支会抛「未登记的未定输入 id」。本轮未改(越界)。」 |
| aff.drift_coefficient | `0.03` | app/reports/verify-datum-scanner2.md:41 | 「小计：18 个有值位点里 **7 处归属错误**（39%）；名级 4 名入冲突清单 —— `aff.drift_coefficient` **1 名纯误报**、3 名真但夹噪声，`impact.cap_c` 1 名判对。」 |
| stage.boundary.longing_commitment | `0.5` | app/reports/design-code-affection-b.md:14 | 「| §10.3 主观时长写入 `aff_longing` 与 `aff_attach_anx` 的输入（L704–705）；§10.3 接口自足说明「主观时长由感知层算出再送进本模块」（L718–722） | 未见。检索词：`aff_longing` 全仓命中共 5 处（`id-authority.ts` L39、`param-ranges.ts` L56、`param-ranges.ts` L1」 |
| impact.cap_c | `1.0` | app/reports/design-diff-emotion.md:24 | 「| `派生量与动力学.md:575`「封顶 `C` —— 再大的事,单次冲击最多 3 档」＋`:644`「封顶 `C` = 3 档」 | `dynamics.ts:29 IMPACT_MAX_STEPS = 3`（档数）＋`:95 capImpactMagnitude(value, capC)`（`json:116 impact.cap_c` = 归一化幅度上限）；`:84` 注释「与 `C` 不」 |
| impact.cap_c | `1.0` | app/reports/fix-datum-scanner.md:12 | 「| 2 | 改名（名被改一格） | 未报 | `impact.cap_cX` 在报告内命中 0 次 |」 |
| inertia.beta_emo | `0.2` | app/reports/design-code-dynamics-derivation.md:42 | 「| `β` 的**类**登记（框架 vs 人格） | `undetermined.ts:89–97` 有 `core.framework_beta_emo/aff`「数值未载」，与 `inertia.beta_emo/aff:36–44`「机制已载但数值未定」**同项双登记**，且两处都已被 approved 值覆盖 | 部分（差：类名对，登记表未随值收敛） |」 |
| inertia.beta_emo | `0.2` | app/reports/design-code-params-b.md:13 | 「| #9 惯性残留比例（L111） | `app/src/core/numeric/dynamics.ts` L32 / L40 / L44（`g(d)=1/(1+β·d)`、`inertiaPush`）＋`undetermined.ts` L33 / L39（`inertia.beta_emo`／`beta_aff`） | 部分（软约束式在、β 未载；**「残留比例」这一命名在代码里 0 命中*」 |
| inertia.beta_emo | `0.2` | app/reports/fix-beta-direction.md:23 | 「| `inertia.beta_emo` | `approved-values-stage3.json` L268（单位 L269 `"每轮"`） | `      "value": 0.5,` | `"approvalRef": "L-51"`（L265）／`"approvalDate": "2026-10-12"`／`tier ③` |」 |
| inertia.beta_emo | `0.2` | app/reports/fix-beta-direction.md:32 | 「| C1 | `app/src/core/numeric/approved-config.ts` L139–L140 | `  const betaEmo = scalar('inertia.beta_emo');` ／ `  const betaAff = scalar('inertia.beta_aff');`（值取自 JSON，代码不硬写数） |」 |
| inertia.beta_emo | `0.2` | app/reports/fix-beta-direction.md:35 | 「| C4 | `app/src/core/numeric/dynamics.ts` L50–L51 | `  if (typeof beta !== 'number' \|\| !Number.isFinite(beta)) {` ／ `    return undetermined<number>('inertia.beta_emo');`（β 缺 ⇒ 未定，不填默认值） |」 |
| inertia.beta_emo | `0.2` | app/reports/fix-datum-scanner.md:47 | 「| base | 不注 | 基线：`valueMismatch 1｜nameVariant 0｜basisGap 7`，T1 命中 1（`inertia.beta_emo` 本就对不上，非注入） |」 |
| inertia.beta_aff | `0.5` | app/reports/fix-beta-direction.md:24 | 「| `inertia.beta_aff` | `approved-values-stage3.json` L280（单位 L281 `"每轮"`） | `      "value": 0.2,` | 同上（L277） |」 |
| inertia.beta_aff | `0.5` | app/reports/fix-beta-direction.md:32 | 「| C1 | `app/src/core/numeric/approved-config.ts` L139–L140 | `  const betaEmo = scalar('inertia.beta_emo');` ／ `  const betaAff = scalar('inertia.beta_aff');`（值取自 JSON，代码不硬写数） |」 |
| inertia.beta_aff | `0.5` | app/reports/fix-beta-direction.md:38 | 「`app/src/**` 与 `dist/**` 内**无** β 的数值硬写（grep 命中仅 id 字符串与读取语句）。**实测：`inertia.beta_aff` 在 `app/src/**` 里除 C1／C2 外无消费点**（全文命中＝`undetermined.ts` L39、`approved-config.ts` L140）——现状陈述，不是影响判定。」 |
| inertia.beta_aff | `0.5` | app/reports/fix-beta-direction.md:73 | 「3. `inertia.beta_aff` 无消费点（见 §3）；`unit` 仍为 `"每轮"`（tick 口径属另一单）。」 |
| inertia.beta_aff | `0.5` | app/reports/verify-beta-and-record.md:46 | 「2. **`inertia.beta_aff` 消费点**：本人 `grep` 复核 `app/src`／`app/dist` 命中仅 `approved-config.ts` L140／L183 与 `undetermined.ts` L39 ＝ 与报备一致；**「无其他消费点」在本单为推读（grep 未必穷尽），未逐调用链实测。**」 |
| inertia.push_gain_k | `1.0` | app/reports/fix-mememo-impl.md:44 | 「4. **旧债(非本轮引入)**:`core/numeric/dynamics.ts` 里 `undetermined('inertia.push_gain_k')`／`undetermined('aff.drift_coefficient')` 两个 id **不在** `UNDETERMINED_INPUTS` 里 ⇒ 走到该分支会抛「未登记的未定输入 id」。本轮未改(越界)。」 |
（共 19 处；只列前 40）

## 1.3 【T2 改名】位点里的标识符含数字但与名集不符

判据：位点出现 `前缀…数字…` 的 token 且不在名集、但与某个已知名共前缀 ⇒ 提示「旧名被改一格／新名未登记」。

| 疑似新名 | 相近已知名 | 位点 | 原句 |
|---|---|---|---|
| appr_bias | appr_ | app/reports/design-axes-sliders.md:66 | 「| 28 | `appr_bias` 无区间、`w` 未定（`app/src/core/compile/param-ranges.ts`:178「不得给数」）⇒ **转报所有者**」 |
| appr_asem_weight | appr_ | app/reports/design-code-affection-a.md:37 | 「| §6 ASEM 层级下移：事件**不直接作用**，须经情绪→窗口 L392–409 | 无 ASEM 通路落点；`app/src/core/compile/param-rang」 |
| appr_bias | appr_ | app/reports/design-code-params-a.md:13 | 「| **#2 评价偏见强度** `bias = Σ(aff − aff基础值)×w`（L87；人格 ⚠️） | `app/src/core/numeric/bias.ts` L5 」 |
| appr_asem_weight | appr_ | app/reports/design-code-personality-class.md:24 | 「| §2.1 #**82** ASEM 权重：落点在**评价层**、形状＝「事件类别 × 情绪维度」矩阵、尺度＝「可替代性必须为 0」 L207 | `app/src/core/n」 |
| appr_asem_weight | appr_ | app/reports/design-code-personality-class.md:32 | 「| §3.4 缺口分类：结构缺口**本轮已清空**／刻度缺口＝#21 触发率·#44 倍率·亲密承诺信任渴望的分区含义 L272–286 | `app/src/core/compi」 |
| appr_bias | appr_ | app/reports/design-code-personality-class.md:32 | 「| §3.4 缺口分类：结构缺口**本轮已清空**／刻度缺口＝#21 触发率·#44 倍率·亲密承诺信任渴望的分区含义 L272–286 | `app/src/core/compi」 |
| appr_asem_weight | appr_ | app/reports/design-code-prototype-b.md:32 | 「| §5.5.1／5.5.2 **主统计 7／25／32**＋25 项逐项「缺哪一条」＋**结构缺口 4／刻度缺口 21** L618–654 | **部分**：代码侧唯一同类物＝」 |
| appr_bias | appr_ | app/reports/design-code-prototype-b.md:32 | 「| §5.5.1／5.5.2 **主统计 7／25／32**＋25 项逐项「缺哪一条」＋**结构缺口 4／刻度缺口 21** L618–654 | **部分**：代码侧唯一同类物＝」 |
| appr_bias | appr_ | app/reports/design-code-prototype-b.md:43 | 「| §7.5 库内矛盾 7 条现状（一 13/14／二 `#44` 类／三 漂移分维类／四 `#43` 分维／七 `#2` 两处相反）L888–915 | **部分（可逐条对照，无」 |
| emo_sadness.high | emo_sadness | app/reports/fix-check-citation.md:48 | 「但其首个结论「检件放『高』列」——检件 `F2_expe` 确在 `emo_sadness.high`——两者相合，**不是位相反**；」 |
| impact.cap_cX | impact.cap_c | app/reports/fix-datum-scanner.md:12 | 「| 2 | 改名（名被改一格） | 未报 | `impact.cap_cX` 在报告内命中 0 次 |」 |
| impact.cap_cX | impact.cap_c | app/reports/fix-datum-scanner.md:20 | 「2. **T2 改名**：新增 §1.3。除原有「含数字的 token」外，额外按**反引号整段**取样符号，命中「以某个已知名为前缀、但自身不在名集」即报（`impact.cap」 |
| impact.cap_cX | impact.cap_c | app/reports/fix-datum-scanner.md:49 | 「| v2 改名 | 反引号内 `impact.cap_c` → **`impact.cap_cX`**（旧名不再出现） | T2 **命中**：`nameVariant 0→1`，」 |
| aff_longing_2 | aff_longing | app/reports/fix-datum-scanner.md:101 | 「2. **§1.3 的 62 处「疑似改名」全是待判**：判据只说「以已知名为前缀、但不在名集」，会把 `impact.cap_cX` 这类真改名和 `aff_longing_2`」 |
| impact.cap_cX | impact.cap_c | app/reports/fix-datum-scanner.md:101 | 「2. **§1.3 的 62 处「疑似改名」全是待判**：判据只说「以已知名为前缀、但不在名集」，会把 `impact.cap_cX` 这类真改名和 `aff_longing_2`」 |
| appr_asem_weight | appr_ | app/reports/fix-radar-group.md:24 | 「4. **改前的组归属**还错一格：`adapters/ui-api.ts` 的 `groupOf` 把范围写成 `22–24`（丢掉了参数表里同属「依恋机制」的 #21），末行 」 |
| appr_asem_weight | appr_ | app/reports/init-db-C-29items.md:12 | 「**⚠️ 命名口径差（不是错，是两套表）**：`app/src/core/compile/param-ranges.ts` 用 `addr_threshold_anx`(#7)／`」 |
| appr_bias | appr_ | app/reports/init-db-C-29items.md:12 | 「**⚠️ 命名口径差（不是错，是两套表）**：`app/src/core/compile/param-ranges.ts` 用 `addr_threshold_anx`(#7)／`」 |
| appr_asem_weight | appr_ | app/reports/init-db-C-29items.md:33 | 「| 20 | ASEM 分层权重 `appr_asem_weight` | **不给数** | 乙：`PARAM_RANGE_GAPS` `:169-174`；原句「**权重矩阵*」 |
| aff_attach_anx_rate | aff_attach_anx | app/reports/init-db-C-29items.md:34 | 「| 21 | 焦虑速率 `aff_attach_anx_rate` | `0.02 – 0.05` | 乙（id `rate_attach_anx` #22）：`:96-104`；」 |
| aff_attach_avo_rate_i | aff_attach_avo | app/reports/init-db-C-29items.md:35 | 「| 22 | 回避速率（内部侧）`aff_attach_avo_rate_i` | `0.02 – 0.05` | 乙（id `rate_attach_avo_internal` 」 |
| aff_attach_avo_rate_e | aff_attach_avo | app/reports/init-db-C-29items.md:36 | 「| 23 | 回避速率（表达侧）`aff_attach_avo_rate_e` | `0.02 – 0.05` | 乙（id `rate_attach_avo_expression」 |
| appr_bias | appr_ | app/reports/init-db-C-29items.md:41 | 「| 28 | 评价偏见强度 `appr_bias` | **不给数** | 乙：`PARAM_RANGE_GAPS` `:175-181`；原句「感情偏离量 × 权重矩阵 `w`(」 |
| appr_asem_weight | appr_ | app/reports/init-db-C-29items.md:53 | 「| 20 | `appr_asem_weight` | **完全没有式子**——「**式子：没有。**……**这是 14 项里函数定义最不完整的一项：三条判据全缺**」；表头亦未见」 |
| appr_bias | appr_ | app/reports/init-db-C-29items.md:54 | 「| 28 | `appr_bias` | 式子**有形状、无权重**——「**未定。** 没有给 w 的区间、上界,也没给"多大算大"的判据」；`w` 的个数与形状只写 `w_{d」 |
| appr_asem_weight | appr_ | app/reports/init-db-human.md:102 | 「| 她会从事件里学到什么情绪 | `appr_asem_weight` |」 |
| appr_bias | appr_ | app/reports/init-db-human.md:103 | 「| 情绪偏心强度 | `appr_bias` |」 |
| aff_attach_anx_rate | aff_attach_anx | app/reports/init-db-owner-table.md:12 | 「| 依恋机制·速率 ×3 `aff_attach_anx_rate`／`_avo_rate_i`／`_avo_rate_e` | `0.02 – 0.05`（「差一个量级」＝工程假」 |
| appr_asem_weight | appr_ | app/reports/init-db-owner-table.md:13 | 「| 依恋机制·ASEM 分层权重 `appr_asem_weight` | **不给数**（权重矩阵单元格、表头亦未载） | B:L68；C:20（`param-ranges.ts」 |
| appr_bias | appr_ | app/reports/init-db-owner-table.md:15 | 「| 调制·评价偏见强度 `appr_bias` | **不给数**（`w` 6×6 无区间、无上界） | B:L69；C:28（`param-ranges.ts:175–181` 」 |
| appr_asem_weight | appr_ | app/reports/init-db-owner-table.md:55 | 「2. **待补式子**：B 记 **18** 条；C §3 逐条点明 **29 项里没有一项具备「档案文本→默认值」的完整推导式**（堵点：`appr_asem_weight`／三」 |
| appr_pleasure | appr_ | app/reports/spec-eval-emo-derivation.md:137 | 「- **纠错（标识符代名）**：`chain-1-emotion.md:13` 用 `appr_` 泛指六维，本单**照资产原名钉死标识符**（`变量列表.md:38-43`）：愉」 |
| appr_expectation | appr_ | app/reports/spec-eval-emo-derivation.md:137 | 「- **纠错（标识符代名）**：`chain-1-emotion.md:13` 用 `appr_` 泛指六维，本单**照资产原名钉死标识符**（`变量列表.md:38-43`）：愉」 |
| appr_attribution | appr_ | app/reports/spec-eval-emo-derivation.md:137 | 「- **纠错（标识符代名）**：`chain-1-emotion.md:13` 用 `appr_` 泛指六维，本单**照资产原名钉死标识符**（`变量列表.md:38-43`）：愉」 |
| appr_asem_weight | appr_ | app/reports/spec-s4-29items.md:36 | 「| 20 | ASEM 分层权重 `appr_asem_weight` | **不给数** | C 件 L33：`PARAM_RANGE_GAPS :169-174`「**权重矩阵」 |
| aff_attach_anx_rate | aff_attach_anx | app/reports/spec-s4-29items.md:37 | 「| 21 | 焦虑速率 `aff_attach_anx_rate` | `0.02 – 0.05` | C 件 L34：`:96-104`「**带已载**：`0.02 – 0.05」 |
| aff_attach_avo_rate_i | aff_attach_avo | app/reports/spec-s4-29items.md:38 | 「| 22 | 回避速率（内部侧）`aff_attach_avo_rate_i` | `0.02 – 0.05` | C 件 L35：`:105-113`；同行注「「与回避差一个量级」 |
| aff_attach_avo_rate_e | aff_attach_avo | app/reports/spec-s4-29items.md:39 | 「| 23 | 回避速率（表达侧）`aff_attach_avo_rate_e` | `0.02 – 0.05` | C 件 L36：`:114-122`「**带已载**：`0.02」 |
| appr_bias | appr_ | app/reports/spec-s4-29items.md:44 | 「| 28 | 评价偏见强度 `appr_bias` | **不给数** | C 件 L41：`PARAM_RANGE_GAPS :175-181`「感情偏离量 × 权重矩阵 `w`」 |
| appr_asem_weight | appr_ | app/reports/spec-s4-29items.md:67 | 「| **未载** | **2** | #20 `appr_asem_weight` · #28 `appr_bias`（C 件 L33／L41 入 `PARAM_RANGE_GAP」 |
（共 86 处；只列前 40）

## 1.4 【T3 依据被删/失效】位点自带的「文件:行」引用查不到原句

判据：`文件:行` 的被引文件不存在、行不存在、或该行已不含任何已知名 ⇒ 记一处（原版把行号引用先剔掉，删依据零痕迹）。

| 引用 | 出自 | 理由 | 原句 |
|---|---|---|---|
| `记忆系统.md:338` | app/data/approved-values-memory.json:18 | 被引行已无该名（依据被删／被改行） | 「"basis": "所有者 2026-10-16 追认原 spec §6-O4 暂定项（照抄派单）；原暂定依据＝`app/reports/spec-memory」 |
| `记忆系统.md:370` | app/data/approved-values-memory.json:21 | 被引行已无该名（依据被删／被改行） | 「"loadedPointsBasis": "已载点值，本单不重写：`记忆系统.md:370–373`（三级表）／`参数清单.md:282`（#58）"」 |
| `参数清单.md:282` | app/data/approved-values-memory.json:21 | 被引行已无该名（依据被删／被改行） | 「"loadedPointsBasis": "已载点值，本单不重写：`记忆系统.md:370–373`（三级表）／`参数清单.md:282`（#58）"」 |
| `参数清单.md:279` | app/data/approved-values-memory.json:45 | 被引行已无该名（依据被删／被改行） | 「"约 3 天后明显下降": "t* = 259200 s（3 天）：`t*` ＝ 该形的**半衰期**（F 达到 F_max 一半的时刻），故「约 3 天后明显」 |
| `记忆系统.md:306` | app/data/approved-values-memory.json:46 | 被引行已无该名（依据被删／被改行） | 「"曲线缓": "α = ln2 / ln 2 = 1（由 t* ＝ 半衰期**决定**，不是独立拍数）：F(t) = F_max·(1 − (1+t/t*)^(」 |
| `app/reports/spec-memory-three-quantities.md:51` | app/data/approved-values-memory.json:56 | 被引行已无该名（依据被删／被改行） | 「"conflictNote": "`app/reports/spec-memory-three-quantities.md:51` 的 α∈[0.259,0.3」 |
| `记忆系统.md:310` | app/data/approved-values-memory.json:58 | 被引行已无该名（依据被删／被改行） | 「"note": "照实报（`_tmp/impl-po1720/readings.mjs` 实跑）：本项三参在 `记忆系统.md:310–313` 四锚点上的读数」 |
| `team/pending-owners.md:86` | app/data/approved-values-memory.json:72 | 被引行已无该名（依据被删／被改行） | 「"basis": "所有者 2026-10-16 裁原 `CONF-1`／`CONF-2`（登记见 `team/pending-owners.md:86`；冲突」 |
| `参数清单.md:285` | app/data/approved-values-memory.json:84 | 被引行已无该名（依据被删／被改行） | 「"basis": "资产已载：`参数清单.md:285`（#61）「**编码权重** ｜ **三者取最小值**——是\"都要满足\",不是可互补的分数 ｜ 框架」 |
| `记忆系统.md:508` | app/data/approved-values-memory.json:84 | 被引行已无该名（依据被删／被改行） | 「"basis": "资产已载：`参数清单.md:285`（#61）「**编码权重** ｜ **三者取最小值**——是\"都要满足\",不是可互补的分数 ｜ 框架」 |
| `记忆系统.md:210` | app/data/approved-values-memory.json:85 | 被引行已无该名（依据被删／被改行） | 「"formula": "编码权重 = min( 情感强度/10 , 重要性 , cache_attention )（三输入各先归一到 [0,1]，值域依据：`记」 |
| `记忆系统.md:277` | app/data/approved-values-memory.json:139 | 被引行已无该名（依据被删／被改行） | 「"rangeBasis": "**团队构造（无文档依据）**：资产只给方向——`记忆系统.md:277–279`「`s` 小 → 精确,总是检索到最强的那条；`」 |
| `参数清单.md:276` | app/data/approved-values-memory.json:139 | 被引行已无该名（依据被删／被改行） | 「"rangeBasis": "**团队构造（无文档依据）**：资产只给方向——`记忆系统.md:277–279`「`s` 小 → 精确,总是检索到最强的那条；`」 |
| `src/cli/stage97.ts:71` | app/reports/aff-drift-band-verification.md:14 | 被引文件不存在（依据被删／改名） | 「- **改动点清单（我方扫描，逐处可定位，共 15 处）**：`src/cli/stage97.ts:71`／`src/core/compile/index.t」 |
| `data/parameters.json:453` | app/reports/aff-drift-band-verification.md:14 | 被引文件不存在（依据被删／改名） | 「- **改动点清单（我方扫描，逐处可定位，共 15 处）**：`src/cli/stage97.ts:71`／`src/core/compile/index.t」 |
| `归档/蓝安安-系统开发大纲-v1.3.md:22` | app/reports/asset-baseline-t005.md:72 | 被引行已无该名（依据被删／被改行） | 「- 检索一（窄，范围 `归档/**`）：`作废|已被取代|时机未到|不要引用` ⇒ 命中 **1 处／6 件**＝`归档/蓝安安-系统开发大纲-v1.3.md:」 |
| `team/spec-time-traceability.md:44` | app/reports/attr-check.md:39 | 被引行已无该名（依据被删／被改行） | 「| 正 2 | `pos2-adjacent-pointer.md`（邻行 `team/spec-time-traceability.md:44`） | 同上 」 |
| `team/spec-stage6.md:31` | app/reports/attr-check.md:56 | 被引行已无该名（依据被删／被改行） | 「- **行内直陈引文但未加引号**（例 `team/spec-stage6.md:31`、`team/spec-stage8.md:197`、`app/repo」 |
| `team/spec-stage8.md:197` | app/reports/attr-check.md:56 | 被引行已无该名（依据被删／被改行） | 「- **行内直陈引文但未加引号**（例 `team/spec-stage6.md:31`、`team/spec-stage8.md:197`、`app/repo」 |
| `app/reports/fix-time-sync-growth.md:52` | app/reports/attr-check.md:56 | 被引行已无该名（依据被删／被改行） | 「- **行内直陈引文但未加引号**（例 `team/spec-stage6.md:31`、`team/spec-stage8.md:197`、`app/repo」 |
| `app/reports/fix-a1-rest-conf.md:28` | app/reports/attr-check.md:57 | 被引行已无该名（依据被删／被改行） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `owner-return-brief.md:69` | app/reports/attr-check.md:57 | 被引文件不存在（依据被删／改名） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `fix-admin-residue.md:27` | app/reports/attr-check.md:57 | 被引文件不存在（依据被删／改名） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `fix-fear-tier-verify.md:3` | app/reports/attr-check.md:57 | 被引文件不存在（依据被删／改名） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `team/spec-breakpoints-rulings.md:45` | app/reports/attr-check.md:57 | 被引行已无该名（依据被删／被改行） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `team/INDEX.md:498` | app/reports/attr-check.md:57 | 被引行已无该名（依据被删／被改行） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `team/theory-ledger.md:3171` | app/reports/attr-check.md:57 | 被引行已无该名（依据被删／被改行） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `team/tools/asset-catalog-detail-20261015.md:2654` | app/reports/attr-check.md:57 | 被引行已无该名（依据被删／被改行） | 「- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`own」 |
| `派生量与动力学.md:610` | app/reports/breakpoints-triage-verify.md:12 | 被引行已无该名（依据被删／被改行） | 「| ①2 | 未载/A1 | `派生量与动力学.md:610` `g(d) = 1 / (1 + β·d)`；`:632`「参考系里的距离 `d`(它由基础值定」 |
| `感情更新机制.md:788` | app/reports/breakpoints-triage-verify.md:12 | 被引行已无该名（依据被删／被改行） | 「| ①2 | 未载/A1 | `派生量与动力学.md:610` `g(d) = 1 / (1 + β·d)`；`:632`「参考系里的距离 `d`(它由基础值定」 |
| `刺激与接口.md:649` | app/reports/breakpoints-triage-verify.md:12 | 被引行已无该名（依据被删／被改行） | 「| ①2 | 未载/A1 | `派生量与动力学.md:610` `g(d) = 1 / (1 + β·d)`；`:632`「参考系里的距离 `d`(它由基础值定」 |
| `量化层设计.md:429` | app/reports/breakpoints-triage-verify.md:13 | 被引行已无该名（依据被删／被改行） | 「| ①4 | 未载/A2 | `量化层设计.md:429`「\| **人格硬约束** \| 禁止某些组合 \|」——全库确无该清单条目 | 相符 | 站得住 |」 |
| `参数清单.md:172` | app/reports/breakpoints-triage-verify.md:14 | 被引行已无该名（依据被删／被改行） | 「| ②1 | 缺值/B | `window-stats.ts:102` `if (typeof level !== 'number' \|\| !Number.」 |
| `世界系统.md:412` | app/reports/breakpoints-triage-verify.md:17 | 被引行已无该名（依据被删／被改行） | 「| ③3 | 矛盾/D | `世界系统.md:412` `段天气(k) = 加权抽取(PRNG(全局种子,k,"wx"), 段天气(k-1)) # 马尔可夫`；」 |
| `记忆系统.md:383` | app/reports/breakpoints-triage-verify.md:18 | 被引行已无该名（依据被删／被改行） | 「| ④8 | 缺值/B | `记忆系统.md:383`「**触发**:**长时间未互动后再次唤醒**时,执行一次「睡眠巩固」」——「长时间」无区间、无阈值 | 」 |
| `记忆系统.md:581` | app/reports/breakpoints-triage-verify.md:19 | 被引行已无该名（依据被删／被改行） | 「| ④11 | 矛盾/D | `记忆系统.md:581`「成长值 ⚙ 派生 ｜ 重算:tick」；`:637`「**所以成长值的时标 = 核心记忆表的时标 = 」 |
| `chain-5-merge.md:28` | app/reports/breakpoints-triage.md:3 | 被引文件不存在（依据被删／改名） | 「来源：`app/reports/chain-1-emotion.md`、`chain-2-affect.md`、`chain-3-world.md`、`chai」 |
| `量化层设计.md:419` | app/reports/breakpoints-triage.md:15 | 被引行已无该名（依据被删／被改行） | 「| ①1 | 评价六维→情绪八维无生产式 | 无式子 | A1 | 按 `量化层设计.md:419` 通则补映射式；`#3` 权重数值另走 B | chain-」 |
| `变量定义.md:305` | app/reports/breakpoints-triage.md:15 | 被引行已无该名（依据被删／被改行） | 「| ①1 | 评价六维→情绪八维无生产式 | 无式子 | A1 | 按 `量化层设计.md:419` 通则补映射式；`#3` 权重数值另走 B | chain-」 |
| `参数清单.md:101` | app/reports/breakpoints-triage.md:15 | 被引行已无该名（依据被删／被改行） | 「| ①1 | 评价六维→情绪八维无生产式 | 无式子 | A1 | 按 `量化层设计.md:419` 通则补映射式；`#3` 权重数值另走 B | chain-」 |
（共 4522 处；只列前 40）

## 1.5 【T4 依据不可定位】位点只写行号、不写文件名

判据：`L643`／`第 643 行` 这类引用没有文件名 ⇒ 依据是否还在无从查证（原版漏报 3 的同类）。只列前 20 处。

| 引用 | 出自 | 原句 |
|---|---|---|
| L71–L84 | app/data/a5-blindspot-rerun.md:3 | 「- 单据：`task-blindspot`（A5）／依据：`team/eng-standards.md` L71–L84 §4.1、`team/dsh/remaining-work」 |
| L39 | app/data/a5-blindspot-rerun.md:3 | 「- 单据：`task-blindspot`（A5）／依据：`team/eng-standards.md` L71–L84 §4.1、`team/dsh/remaining-work」 |
| L39 | app/data/a5-blindspot-rerun.md:17 | 「- **与 `remaining-work-20261015.md` L39 的"静态枚举 12 件"不一致（记差异，不记人）**：该行把 `check-stage1-loop`／」 |
| L81 | app/data/a5-blindspot-rerun.md:17 | 「- **与 `remaining-work-20261015.md` L39 的"静态枚举 12 件"不一致（记差异，不记人）**：该行把 `check-stage1-loop`／」 |
| 第 2 | app/data/approved-values-memory.json:113 | 「"jointAnchorCheck": "对区间内**任一** (A_min, span, τ) 组合：A₀(情感强度=8, 重要性=1, cache_attention=1) =」 |
| L25 | app/data/note-negative-tier-20261015.md:10 | 「**裁定与依据行号**：见 `team/dsh/worldview-rulings-20261015.md` §六（甲＝基础值同档、快慢由反刍与调制决定；依据＝`派生量与动力学.m」 |
| 第 4 | app/data/numeric-landing-20261015.json:28 | 「"note": "**有据可推**（本条＝推导所得，不是照录）。`numeric-intervals` §3 第 4 条把\"情绪几小时平一次\"呈给所有者认，`numeric-d」 |
| L969–L975 | app/data/numeric-landing-20261015.json:28 | 「"note": "**有据可推**（本条＝推导所得，不是照录）。`numeric-intervals` §3 第 4 条把\"情绪几小时平一次\"呈给所有者认，`numeric-d」 |
| L256–258 | app/data/numeric-landing-20261015.json:41 | 「"note": "**有据可推**（推导所得区间；刻度＝每小时）。⚠️ **不得与文档载值互相印证、更不得相减**：`parameters.json` #22–#24 的 0.02」 |
| 第 1 | app/data/numeric-landing-20261015.json:67 | 「"note": "**有据可推**（**这是\"时标比\"，不是\"β 的倍数\"**）。⚠️ 同件第 64 行给出 `β_aff/β_emo = (τ_aff/τ_emo)·(r」 |
| L164 | app/data/numeric-landing-20261015.json:106 | 「"note": "**照录提案**。⚠️ 该件 §1.2 自标**团队构造**，并明写 B 档（0.01–0.10）**需 Lead 认\"越出 L164 不算越界\"** ⇒ *」 |
| 第 60 | app/data/numeric-landing-20261015.json:236 | 「"note": "**文档已载（无需区间）**：`numeric-intervals` §1.3 第 60 行明写\"已载，无需区间\"。**点值不在此重写**。"」 |
| 第 61 | app/data/numeric-landing-20261015.json:249 | 「"note": "⚠️ **依据只到团队件**：`team/dsh/numeric-intervals-20261015.md` §1.3 第 61 行。**本单未自行读 `记忆系」 |
| L365–L367 | app/data/numeric-landing-20261015.json:249 | 「"note": "⚠️ **依据只到团队件**：`team/dsh/numeric-intervals-20261015.md` §1.3 第 61 行。**本单未自行读 `记忆系」 |
| L45 | app/data/stage102-wall-emission.json:2 | 「"structureNote": "**task-102 洞①接线**：插件产出**先过 `crossDimensionWall`**（`core/protection/dimen」 |
| L16 | app/data/stage102-wall-emission.json:2 | 「"structureNote": "**task-102 洞①接线**：插件产出**先过 `crossDimensionWall`**（`core/protection/dimen」 |
| L41 | app/data/stage102-wall-emission.json:2 | 「"structureNote": "**task-102 洞①接线**：插件产出**先过 `crossDimensionWall`**（`core/protection/dimen」 |
| L221 | app/data/stage102-wall-emission.json:2 | 「"structureNote": "**task-102 洞①接线**：插件产出**先过 `crossDimensionWall`**（`core/protection/dimen」 |
| L754 | app/data/stage102-wall-emission.json:2 | 「"structureNote": "**task-102 洞①接线**：插件产出**先过 `crossDimensionWall`**（`core/protection/dimen」 |
| 第 74–78 | app/data/stage133-layer-capabilities.json:2 | 「"structureNote": "**task-133 洞③：逐层能力档位落代码**（依据 `team/spec-plugin-permissions.md` §7.1 第 74」 |
（共 6134 处）

## 2. 仅一处出现的名（有值位点只有一个 ⇒ 无从对账）

共 **1** 个。

| 名称 | 源 | 位点 | 值 |
|---|---|---|---|
| #70 | 参数清单编号 | 档案编译规范.md:839 | 32 |

## 3. 未找到值（有位点、但无一处带可取值：多为「待定/⚠️」项）

共 **117** 个（位点合计 84 处）：#61、#21、#10、#11、#12、#13、#14、#15、#16、#17、#18、#19、#20、#22、#23、#24、#25、#26、#27、#28、#29、#30、#31、#32、#34、#35、#36、#37、#38、#39、#40、#41、#42、#43、#45、#46、#47、#48、#49、#50、#51、#52、#53、#54、#55、#56、#57、#58、#59、#60、#62、#63、#64、#65、#66、#67、#68、#69、#71、#72、#73、#74、#75、#76、#77、#78、#79、#80、#81、#82、#83、#84、#87、appr_importance、appr_pleasantness、emo_valence、appr_expectancy、emo_surprise、appr_agency、appr_controllability、appr_coping、mem_affect_intensity、emo_joy、emo_sadness、emo_acceptance、emo_disgust、emo_fear、emo_anger、obs_probe_rate、exp_gesture_density、emo_distance、emo_anticipation、emo_approach、exp_address_form、exp_sentence_length、emo_arousal、exp_self_disclosure、emo_ambivalence、exp_metaphor_warmth、exp_initiative、aff_commitment、obs_future_reference、aff.drift_band、stage.boundary.intimacy、stage.boundary.longing_commitment、stage.boundary.commitment_safety、aff.asymmetry_multiplier、emo.decay_rate.emo_joy、emo.decay_rate.emo_anticipation、emo.decay_rate.emo_surprise、emo.decay_rate.emo_sadness、emo.decay_rate.emo_fear、emo.decay_rate.emo_anger、emo.decay_rate.emo_acceptance、emo.decay_rate.emo_disgust、emo.decay_rate.emo_approach、emo.decay_rate.emo_distance

## 4. 待所有者审（本扫描器不下判）

**真冲突（已核原句）**：
- `inertia.beta_emo`／`inertia.beta_aff`：在册已互换（`app/data/approved-values-stage3.json` 内 `directionFix.changedOn=2026-10-15`，β_emo 现 **0.2**、β_aff 现 **0.5**，待追认）；而 `app/reports/qa-time-verify.md:21`、`app/reports/source-vs-descendants.md:24`、`app/reports/design-diff-emotion.md:20` 仍按**改前行号**引原值（β_emo **0.5**／β_aff **0.2**）⇒ 引用过期。
- `impact.theta`：在册 `{base: 0.6, min: 0.35}`（同 JSON 文件内 `impact.theta.value`），而 `app/reports/design-code-dynamics-derivation.md:43`「冲击触发阈值 `θ`＝**0.9**（L643）」、`app/reports/design-code-master.md:14`、`team/dsh/design-code-coverage-20261015.md:26` 写 **0.9** ⇒ 两套口径并存。

**其余（多为抽取噪声）**：
- `#N`（参数编号）的位点几乎全是引用行，行内数字常是别的量（「30 项」「95 行」）⇒ 参数编号本身没有「值位点」。
- 命名空间前缀（`appr_`/`emo_`/`aff_`/`exp_`/`win_`）不是数据项，其「冲突」是前缀偶然跟了数字，明细已略。
- `appr.bias_w`／`aff.drift_coefficient` 等在册值只落 `approved-values-stage3.json`（`appr.bias_w` 在册 `null`，L322）⇒ 冲突多为「报告期望值 vs 在册值」，须所有者定哪侧为准。
- 本单只报告不修：所有冲突均未改动任何文件。

