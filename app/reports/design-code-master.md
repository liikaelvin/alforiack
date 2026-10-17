# 波5 · 设计↔代码 覆盖对账 **总表**

波1–4 共 22 份对账表合并（只摘不判；未改任何被摘件／代码／资产）。行数一律 `ctx-probe` 口径。
口径：① 资产指纹＝本单当场 `ctx-probe` 复算，与各片自陈比对；② 三态计数＝各片自陈行，另列本单机械复算（未转义竖线切格、认 `\|`）；③ 最重缺口＝各片自标「最值得注意／最硬」那条，未自标者取其清单第 1 条。
来源 22 片报告均在 `app/reports/`，前缀 `design-code-`。复算／比对脚本：`_tmp/w5-merge/recount.mjs`。

| 资产件 → 片 | 报告路径 ＋ 报告指纹 | 资产指纹（复算＝自陈） | 计数 已/部/未（自陈→复算） | 该片最重缺口（一句 ＋ 行号） |
|---|---|---|---|---|
| 定义层.md → definition-layer | `app/reports/design-code-definition-layer.md` `1c837e166daae4be` | `23c51bb070321000` ✓ | 11/10/12＝33 → 12/10/12＝34 | `obs_` 观测量层代码侧**连类型都没有**：全库 0 处 `obs_`；资产 §4.6二 L677–701 立的「桥」无处可落 |
| 变量定义.md＋变量关系表.md → variables | `app/reports/design-code-variables.md` `1d820475ce80facb` | 定义 `1bc309ebb7fcf8e9` ✓ ／ 关系表 `b956bfc88b11348c` ✓ | 17/12/17＝46 → 17/12/18＝47 | 关系表 L322／L337／L381 收口格＝`r`／`β_emo`／`β_aff`（不含 `k`），代码认的却是含 `k` 那版（`approved-values-stage3.json:284`）——**权威归属冲突** |
| 参数清单.md（第 1–3 节） → params-a | `app/reports/design-code-params-a.md` `f8e9dd8c1966ccf0` | `97c7c888204f87fd` ✓ | 2/8/0＝10 → 2/8/0＝10 ✓ | #5 驱动量口径错位（L102）：文档写「位置由**可控性**移动」，代码与在册值走**焦虑**；`可控性` 宽搜 0 命中 |
| 参数清单.md（第 4–6 节） → params-b | `app/reports/design-code-params-b.md` `95f8d9e1b953dbed` | `97c7c888204f87fd` ✓ | 4/13/10＝27 → 4/8/10＝22 | #14–#18＋#20 表达层驱动权重 5 项＋表达基线（L134–137、L139）**整段未见**：表达层只有输出形状、没有驱动层 |
| 参数清单.md（第 7 节–文末） → params-c | `app/reports/design-code-params-c.md` `070b8cab37368dc9` | `97c7c888204f87fd` ✓ | 3/23/27＝53 → 3/23/27＝53 ✓ | §8.1 成长值机制 #88–#92（L297–301）**整块零落点**：已定形、未落地 |
| 派生量与动力学.md → dynamics-derivation | `app/reports/design-code-dynamics-derivation.md` `0b861862687822b4` | `f1d1314059d834f6` ✓ | 24/14/4＝42 → 24/14/4＝42 ✓ | 冲击阈值在册点值 `impact.theta.base=0.6/min=0.35` 与资产 L643「θ＝0.9」不一致——待所有者裁 |
| 感情更新机制.md（前半 L1–426） → affection-a | `app/reports/design-code-affection-a.md` `dc085d813b3031eb` | `e1800be13851763c` ✓ | 6/8/4＝18 → 3/12/12＝27 | `phase-order.ts:89` 的 `win_` 是**唯一**出现处，无消费者无生产者；§2.2 五量与整条读数链缺实现 |
| 感情更新机制.md（后半 L634–932） → affection-b | `app/reports/design-code-affection-b.md` `734380ef0ec7f5d8` | `e1800be13851763c` ✓ | 无自陈 → 3/5/4＝12 | §10.5 L753–764 裁定「时间感知系数按维有上界、必须饱和」——`app/src` 0 命中，**连登记都没有**（最硬缺口） |
| 记忆系统.md → memory | `app/reports/design-code-memory.md` `87fcf852bc854411` | `01edfeeb871414fa` ✓ | 1/5/15＝21 → 0/5/16＝21 | `eight-steps.ts:51` `memoryInjection` 列为情绪合成四加项之一但**全库无生产者**（设计件 L429–441「记忆→评价」这条最短路径在此处是断的） |
| 刺激与接口.md §1–3 → stimulus-a | `app/reports/design-code-stimulus-a.md` `2fae4f3506ff800a` | `0e713fc2d9fc094b` ✓ | 无自陈 → 7/16/4＝27 | §二 L107–119 两条结构检查「离线可跑」的**机检缺失**，`app/selfcheck/` 全套无对应脚本 |
| 刺激与接口.md §4–5 → stimulus-b | `app/reports/design-code-stimulus-b.md` `8c5c5cc952844ab2` | `0e713fc2d9fc094b` ✓ | 无自陈 → 6/12/1＝19 | §5.14一 L1263–1286 读游标：`world_seq`／`cache_world_cursor` 只活在注释、清单字符串与类型成员里，**运行时 0 命中** |
| 刺激与接口.md §6 起／下篇时基段 → stimulus-c | `app/reports/design-code-stimulus-c.md` `17f1dee16cf229ea` | `0e713fc2d9fc094b` ✓ | 10/9/4＝22 → 9/9/5＝23 | `刺激与接口.md:1230` 点名的 `UpdateFrequency.updateBases` **全库 0 命中**，实落点是单一形状的 `core/time.ts:71`——文档与代码口径不一致 |
| 世界系统.md → world-system | `app/reports/design-code-world-system.md` `0dc924ff1e329458` | `2dbbb15d2c0b092b` ✓ | 4/14/16＝34 → 4/14/16＝34 ✓ | §5.3 L480–500「天气 7 × 昼夜 8 ＝ 56 种」**两半都缺**（两类名各自 0 命中），乘积无从生成 |
| 世界预设库.md → world-presets | `app/reports/design-code-world-presets.md` `e81fa43aa52141f7` | `20f79b7c33edfd8c` ✓ | 7/9/12＝28 → 7/10/11＝28 | 产品路径根本没接上 `core/world`：权重只能由夹具传入（`world.ts` L40–43），标签枚举只做必选门、不参与计算（`ui-api-world.ts:47`），两半无「标签→预设字段→权重」转换 |
| 世界标签库.md → world-tags | `app/reports/design-code-world-tags.md` `db763b1cb5263e30` | `db40188ae3e5d1b9` ✓ | 4/4/15＝23 → 4/4/15＝23 ✓ | `nature_id`／`dwell_id` 8 个 slug（L20／L50／L79／L107／L155／L191／L215／L240）**无任何落点**，代码只用中文名（`world.ts:24、27`） |
| 日记系统.md → diary | `app/reports/design-code-diary.md` `99f603afabe23b6b` | `a432e714839a95f7` ✓ | 3/5/11＝19 → 3/5/12＝20 | `ports/scheduler.ts:51` `scheduleAt` 声明后全库无调用者 ⇒ **日记 24h 强制触发在产线上没有生产者** |
| 初始化清单.md → init-list | `app/reports/design-code-init-list.md` `f036edbf9d1a9a4e` | `4fa167a70cc8fe93` ✓ | 8/10/9＝27 → 9/13/8＝30 | `INITIAL_PARAM_COUNT` 同名不同义：资产 L299 写 29，代码 `scope.ts:40` 已是 31（29 改叫 `DERIVED_FROM_ARCHIVE_COUNT:18`） |
| 角色初始化.md → role-init | `app/reports/design-code-role-init.md` `9b42a53a2e9e6151` | `b40e5bd78148ad11` ✓ | 无自陈 → 11/9/4＝24 | §4.3 柔性归属（L196–206）**代码 0 命中**——「高方差步骤不再一次性污染全部 29 项」的唯一手段 |
| 功能模块.md → functional-modules | `app/reports/design-code-functional-modules.md` `12a2635e6f024dd6` | `bec6756cc9dd1e06` ✓ | 1/11/7＝19 → 表一＋表二 1/11/6＝18 | §八「声明表」整体不落代码：10 个必填字段与 4 个挂载点 **0 命中**，现役宿主另一套形状且自述「团队构造·文档未载」（`types/plugin.ts:4`／`host.ts:4`） |
| 人格分类.md → personality-class | `app/reports/design-code-personality-class.md` `f816eaf79aba00c4` | `1c211273b605e2d5` ✓ | 5/17/6＝28 → 5/17/6＝28 ✓ | 「类型→预设值」查表两端恒 `null`（`attachment.ts:68–75`、`prototypes.ts:19–31`、`distance.ts:1–12`）⇒ T1/T2 未执行（`G-008`） |
| 人格原型库.md（前半） → prototype-a | `app/reports/design-code-prototype-a.md` `9cc028d238f24c75` | `cc035fbf028d0be5` ✓ | 2/10/8＝20 → 2/10/9＝21 | 整片实体（16 格／10 原型／预设值表）**代码侧 0 落点**：`prototypes.ts:19–32` 只有 `G-008` 标记，`chain.ts:536–540` T1/T2 恒 `notExecuted` |
| 人格原型库.md（后半 L440–923） → prototype-b | `app/reports/design-code-prototype-b.md` `658e4d959982d61a` | `cc035fbf028d0be5` ✓ | 6/16/10＝32 → 6/16/10＝32 ✓ | 方向表／符号面／十原型列（`:472–490`、`:534–579`）**代码侧 0 落点**，生产侧与消费侧两端都空 |
| **合计 22 片** | 22 份报告，字节 271 888 | 17 份资产去重，**22/22 指纹全符** | 自陈 已 145／部 240／未 200＝585；复算 已 144／部 244／未 211＝599 | 最重缺口 22 条，按资产件归并后见左列 |

## 对账差异（如实记，只报不改）

1. **资产指纹 22/22 与各片自陈全部相符**（当场 `ctx-probe` 复算，无一份不符）。
2. **报告指纹**为上表所列 22 个 `sha256_16`（本单复算，报告自身不自陈该值）——供后续波次防漂移。
3. **三态计数自陈≠复算的 10 片**（复算＝未转义竖线切格、认 `\|`、跳过表头与分隔行）：
   `definition-layer` 33→34（已+1）、`variables` 46→47（未+1）、`params-b` 27→22（部−5）、`affection-a` 18→27（已−3／部+4／未+8）、`memory` 21→21（已−1／未+1）、`stimulus-c` 22→23（已−1／未+1）、`world-presets` 28→28（部+1／未−1）、`diary` 19→20（未+1）、`init-list` 27→30（已+1／部+3／未−1）、`prototype-a` 20→21（未+1）。
   其中 `affection-a` 差幅最大（自陈 18 条，其表实有 27 行）——**该片自陈行与表体不一致，建议所有者回查**；`functional-modules` 的自陈只含两张对账表（1/11/6＝18），另有「目录与层级对应」表 2/1/1 未计入。
4. 无自陈行的 4 片：`affection-b`、`stimulus-a`、`stimulus-b`、`role-init`，上表取值一律为本单复算。
5. **合计以逐片复算加总为准**：把上表「复算」列 22 行相加＝已 144／部 244／未 211＝**599**（初稿曾写 142／243／210＝595，系漏加 `functional-modules` 的「目录与层级对应」表 2/1/1 所致，本单已改）；`variables` 自陈 46 行＝其表实有 47 行，**该片表体比自陈多 1 行**。
6. **`刺激与接口.md` 触到「不可整份读」阈值**：本单当场 `ctx-probe` 复算 = 65 036 B／1 327 行／32 518 token 粗估（占 32K **99%**）⇒ 该片（stimulus-a/b/c）与其资产均**只能按段读**；本单未整份读它。

解释权在所有者；本单只有检索权与建议权。
