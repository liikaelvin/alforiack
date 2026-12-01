# REVIEW-B23 · 补演器（t1→t2 快速捋过）＋ 冬眠两条通知

**范围**：新建 `core/catchup/**`（8 件）；`core/events.ts` 加两条空白信号；`core/hibernate.ts` 参数类型加 `blankGapCoarsenDays`；`app/data/lifecycle-params.json` 加该键。**未改** `main.ts`、未进分派表（§五-1）。
**复跑**：`$n _tmp/b23/check-b23.mjs` ⇒ 13/13 PASS，exit 0（原始输出 `_tmp/b23/out.txt`）／`tsc -p app/tsconfig.build.json` exit 0／`check-layers.mjs --root .` ⇒ violations 0／`gate.mjs` ⇒ GATE PASS（`_tmp/b23/gate-rerun.txt`）。

## 一、补演器：`catchUp(t1, t2, state)` —— 事后诸葛亮

- 入口 `core/catchup/run.ts:catchUp`：只吃调用方给的两个时刻，**不读钟、不读盘、零定时器**（⑥ 扫过）。
- ① 枚举 `(t1, t2]`（`moments.ts`，时间升序，排序键 `at`→种类序→`ref`→`detail`，与插入/枚举顺序无关）：作息醒来/入睡（`schedule.ts`，清醒区间＝用户使用时段 #59）／时段边界八段 00·05·08·11·14·17·19·22（逐字）／期待到期（复用 `expectation-relapse.ts:windowOf`；远期词**无到期时刻**，记 gap 不发明期限）／睡眠巩固（每个「醒来」同刻一次，#58）。
- ② 离散动作按清单顺序补执行（`actions.ts`，五类各一处理器，**全部复用既有件**：`judgeRelapse`／`shouldTidyAtDaypartEnd` 等，不新造第二套）；**每行都记账**，`applied=false` 必带理由（不静默跳过）。
- ③ 连续量闭式一次算（`continuous.ts`）：`decayCurveClosedForm`（每维**一次**调用取末项）／`forgettingByCurve(Δt)`／`inertiaResidual`／`occupancyOf`＋`sharesOf`（采样点＝枚举出的时刻，不逐步推进状态）。
- ④ 幂等：fingerprint＝sha256(稳定串 of `{from,to,moments,actions,continuous}`)；`alreadyApplied`／`gaps` **不进指纹**。

## 二、冬眠：世界只发两条带时间戳的通知

- `core/events.ts`：`SIGNAL_IDS` 21 条，新增 `world.blank.begin`（载荷 `at`＝t1「上一次的时间戳」）／`world.blank.end`（`at`＝t2「当前时间戳」），`SIGNAL_REGISTER` 同集登记。
- `core/catchup/blank.ts:blankGapOf`：先取两条载荷的 `at` 再 `min/max` ⇒ **判时长只读载荷**，到达顺序只进 `notes`；缺 `at`／非整数／同刻 ⇒ 抛（不按 0 顶、不猜先后）。
- `≤5 天 ⇒ 补演`（走 `catchUp`）／`>5 天 ⇒ 冬眠`：`coarsenBlank` 连续量用同一份闭式，离散动作**合并成一次**「醒来整理」，同时逐类记账 `wouldBeStepwise`／`swallowed`（不逐段补，也不假装没发生）。
- 阈值只在数据件：`lifecycle-params.json:blankGapCoarsenDays=5`，`source` 逐字标「所有者裁定 #60」；代码无默认值（`hibernate.ts:102` 列表校验，缺键即抛）。

## 三、五份读数

| 件 | 内容 |
|---|---|
| `_tmp/b23/plan.md` | 四类时刻的枚举来源与判据、排序键、15h 清单与跨入睡案例、逐行执行记账 |
| `_tmp/b23/catchup.md` | ① 正确＋两算对照（补演 vs 直接闭式，`Object.is` 逐位）＋负控制；② 幂等指纹 |
| `_tmp/b23/hibernate.md` | ③ 8 天判冬眠、合并 1 次；④ 到达顺序对调结果逐位同＋负控制 |
| `_tmp/b23/idle.md` | ⑤ 空闲 3h 无补演记录、同段作空白有记录；⑥ 定时器 0 命中 |
| `_tmp/b23/out.txt` · `check-b23.mjs` | 13 项断言原始输出与检件本体（含三条负控制） |

## 四、验收逐条（摘录，全量见 out.txt）

- ① 15h（本地 08:00→23:00）：`moments=6`（期待到期 1＋时段边界 5）；连续量 10/10 维与「按 Δt 直接闭式」`Object.is` 相同（遗忘 13.793103448275854 vs 同值）；负控制「逐步乘 15 次」⇒ 10/10 维不再逐位相同（最大差 5.551e-17）⇒ 判据能红。
- ② 同 `(t1,t2)` 两次 ⇒ 指纹同为 `d3d84025…`；改一字符 ⇒ `845089b9…`（非常量指纹）。
- ③ 8 天：`8.000000 > 5` ⇒ 冬眠；`mergedActions=1`，若逐段补会补 90 个（醒来 8／时段边界 64／期待到期 2／入睡 8／巩固 8）。
- ④ 两条通知对调 ⇒ 指纹同为 `b7c0c671…`、`from/to` 同为 1785888000/1785897000；负控制「第二条减第一条」⇒ +9000s vs −9000s。
- ⑤ 空闲 3h：心跳照常（`stepHeartbeat` 120000→60000→8000ms）、补演记录 0；同段改作空白 ⇒ `mode=补演`、2 行记录。
- ⑥ `core/catchup/**`＋`events.ts`＋`hibernate.ts` 扫 10 文件：`setInterval|setTimeout|setImmediate|requestAnimationFrame|process.nextTick` **0 命中**。

## 五、边界与风险（如实登记，不当已解决）

1. **未接线**：`catchUp`／`settleBlank` 在 `core/catchup/**` 与检件之外**零调用方**；`main.ts` 分派表未注册 `world.blank.*`（写域外的装配活）。因此 §四-⑤ 的「空闲不补演」是**结构性证明**（空闲通路没有那条路／全仓无调用点），不是端到端跑出来的读数。
2. **期待到期边界差**：枚举按 `at+windowSeconds` 排，既有 `judgeRelapse` 在「恰好等于窗口」时判 `pending` ⇒ 该行 `applied=false`。本件不改既有判据边界，照录。
3. **时段整理本体不在本件**：只补「该整理的时刻」＋跑既有三条前置，调模型写盘归既有时段整理链 ⇒ `produced` 恒 0；同理睡眠巩固行 `applied=false`（既有件不可注入强度门槛）。
4. **粗化口径**为本单最简版（标「团队构造·待确认」）：合并成一次「醒来整理」；逐类分布已给，供所有者改成别的粗化粒度。

**一句话**：`(t1,t2]` 按时间顺序枚举、连续量闭式一次算、离散动作逐行记账；空白由两条**带载荷时间戳**的世界通知触发，≤5 天补演、>5 天粗化成一次醒来整理 —— 判时长与到达顺序无关，空闲通路根本不在这条路上。
