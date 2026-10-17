# 未见211·情绪/感情（第五组）—— 三条结构实现（`miss-emo4`）

- **单号 `miss-emo4`**；**写域**：`app/src/core/numeric/**`、`app/selfcheck/check-miss-emo4.mjs`、`app/reports/impl-miss-emo4.md`、`_tmp/miss-emo4/**`
- **口径**：只落**结构／只读面／校验器／谓词**——**不自定数值**、**不发明 id／名**、**不新增写入口**；未取值一律不替代。
- **与历批不重复**：三条均取自主表 `design-code-pending-master.md` **仍标「未见」**且**代码落点栏为空或他件**的格子，且**未出现在** `impl-miss-emo-aff.md`（五量「面」／两维不进统计／`win_peak` 读「出现」）、`impl-miss-emo2.md`（时间感知系数／渴望边饱和／感情读面）、`impl-miss-emo3.md`（六维→情绪必要条件表／支配负载表／评价范围「混用」）任何一份里。
- **排除的一条（如实记）**：`日记系统.md` **L247**（**索引行**：`| **情绪(写完的情感底色)** | 情绪 | 每篇之后 | §9.7 |`，本行**不含**条款正文）·**L555–L571**（§9.7 正文，`## 9.7 情感底色:不是二选一` 起至 L571 `两种作用不对立,而是**按情绪类型分流**。`）「按情绪类型分流（宣泄／整理／确认）写回情绪」看似同族，但它**已**由 `impl-miss-init3.md`（条目 2，`core/diary/emotion-backdrop.ts`）落过 ⇒ 本单**不取**（避免重复）。
- **引用逐行核**：`check-miss-emo4.mjs` 直接读**资产正文**，逐位点核「行非空 ∧ 该行含原样串」——行号漂了或串不在，**当场 FAIL**。

## 一 · 选取（3 条，皆「未见」且**不需取值**）

| # | 资产条款（行号＋原样句） | 片内三态 | 本轮落什么 |
|---|---|---|---|
| 1 | `定义层.md` **L299**「**升**(满足任一)」＋**L301**「关系信号模糊或矛盾」／**L303**「参照物出现」／**L305**「个人自信受挫」；**L308**「**降**(**全部**满足)」＋**L310**「关系信号的明确性与稳定性」／**L312**「个人价值被直接确认」／**L314**「持续一段时间」；**L361**「**升**(满足任一)」＋**L363**「亲密请求被拒绝或惩罚」／**L365**「脆弱暴露后被用于攻击」／**L366**「被迫依赖但结果不确定」；**L369**「**降**(**全部**满足)」＋**L371**「正向关系事件反复出现」／**L373**「信任被建立」／**L376**「正向依赖体验」／**L378**「无法抑制」 | **未见**（主表 DL 行：`L299~L315｜N｜aff_attach_anx 升 3 条…／降 3 条…｜/`、`L361~L380｜N｜aff_attach_avo 升 3 条／降 4 条｜/`——**落点栏是空的 `/`**；仓内 `grep` 这些原样串**0 命中**） | **补**：只读面 `AttachmentRiseGroup`／`AttachmentRiseItem` ＋ `assertAttachmentRiseGroups(groups, expectedCounts?)`（**恰四组**、**升＝any／降＝all** 与资产原样对齐、序号从 1 连续、组内引用自洽；**条数由调用方给** ⇒ 本文件不写 3／4）＋ `assertRiseFallAsymmetry`（升 2 组 any／降 2 组 all）＋ `ATTACHMENT_RISE_TABLE_SOURCE` |
| 2 | `定义层.md` **L428**「### 后果一:不能有"通用好感度"」；**L430**「"用户 对她好"不能当作一个通用的"好感度 +1"开关。」；**L432**「做一个单一好感度,任何正向互动都加一点」；**L433**「在机制上就是错的」；**L435**「降低焦虑,需要**明确的、指向她存在价值的确认**」；**L436**「降低回避,需要**在脆弱时刻反复被安全地接住**」；**L438**「两者不能互相替代。**所以输入必须按类型分流,而不是笼统加分。**」 | **未见**（主表 DL 行：`L428~L438｜N｜后果一：不能有「通用好感度」、输入不许笼统加分｜/`——落点栏空；`design-code-definition-layer.md:28` 记「`grep 好感度｜分流｜classifyInput` 全库 **0 命中**」） | **补**：`FAVORABILITY_BAN`（被禁开关写法 L430 ＋ 被禁字段名表 ＋ L438 口径逐字）＋ `AFFECTION_LOWER_NEEDS`（**恰两条**：anx←L435／avo←L436，各带 `needle` 机器对位串）＋ `assertFavorabilityBan`／`assertLowerNeedsPair`／`assertNoFavorabilitySwitch`／`assertNeedsNotInterchangeable`（**全真抛**） |
| 3 | `定义层.md` **L548**「每条输入都要先判断它属于哪一类:」；**L550**「\| 输入类型 \| 影响 \|」；**L552–L560** 九行（↓焦虑 2／↓回避 3／↑焦虑 2／↑回避 2）；**L562**「**同一件事可能同时属于多类,也可能一类都不属于。**」 | **未见**（主表 DL 行：`L550~L560｜N｜后果五：输入按类型分流表（9 行：↓焦虑 3／↓回避 3／↑焦虑 …｜/`——落点栏空；`design-code-definition-layer.md:33` 记「**无输入类型枚举、无分流器**」） | **补**：只读面 `INPUT_ROUTING_ROWS`（**恰九行**，行序＝L552–L560，首列逐字）＋ `INPUT_ROUTING_COLUMNS`／`INPUT_ROUTING_READING`（L562 逐字「可多属／可零属」）＋ `assertInputRoutingTable`（恰九行／名不重复／**影响格与目标＋方向同向**）／`assertRoutingCoverage`／`primaryTargets`（表外**真抛**，不推定） |

**为什么是这三条**：三条都是「结构能做、取值不做」——资产在这三处**一个数都没有**：条 1 全是文字判据与量词（「任一／全部」）；条 2 明写反对「好感度 +1」这种取值写法；条 3 只给「类型 → 影响哪个变量 ＋ 方向」，**不给强度、权重、阈值**。**未取的**：`定义层.md` L550–L560 表里 `↓焦虑 3` 与实列 `↓焦虑 2` 的**口径差**（主表摘句与正文行数不一致）——本单**按正文实测九行落表**，差由核验方／所有者裁；`定义层.md` L444–L522（后果二～后果四：双通道／优先级合成）**未落**。

## 二 · 改动（**新增 3 个源文件 ＋ 追加 1 处导出**）

| 文件 | 行 | `sha256_16` | 内容 |
|---|---|---|---|
| `app/src/core/numeric/attachment-rise-rules.ts`（新） | 145 | `821ab33863751863` | 四组升降清单结构 ＋ 两个校验器（升 any／降 all；条数由调用方给） |
| `app/src/core/numeric/favorability-ban.ts`（新） | 126 | `729a5a36cc867ec5` | 禁令面 ＋ 两条不可互替判据 ＋ 四个校验器 |
| `app/src/core/numeric/input-routing.ts`（新） | 112 | `0c2b228ee6052b5e` | 九行分流表 ＋ 读法 ＋ 三个校验器 |
| `app/src/core/numeric/index.ts`（**追加**导出块） | 222 → 258 | `836536a158025201` | 只**追加**：三文件的导出面（**未改任何既有行**） |
| `app/selfcheck/check-miss-emo4.mjs`（新） | 225 | `5c5bc59539500f37` | 机检（正式 23 ＋ 负控制 11）＝**34 条**结果 |
| `app/dist/core/numeric/{attachment-rise-rules,favorability-ban,input-routing}.{js,d.ts,js.map}` | 9 个产物 | — | 由**简报钉死的那条**构建命令生成（见 §四） |

- **写入口条数未变**：三个新文件的导出面**没有** `write／set／put／create／delete／remove／save／commit／update／append` 命名（`grep` 空，exit 1）；本单**未触碰** `core/injection.ts`／`adapters/ui-api.ts`／`core/authority/**`。
- **数值面**：三个新文件里**没有**任何取值常量。文件里出现的整数只有**结构计数**：`4`（四组）、`9`（九行）、`2`（两条判据）——**全是资产里数出来的条数，不是新取的量值**；条 1 的 `3／4` 条数**明写由调用方给**（`expectedCounts`），本文件不落。
- **一次真报错（如实记）**：首版导出类型名 `AttachmentCoordinateId` 与 `core/compile/attachment.ts:50` **重名** ⇒ `tsc -p app/tsconfig.build.json` **exit 2**（`TS2308 … already exported a member named 'AttachmentCoordinateId'`）；改名 `AttachmentAxisId` 后 exit 0。**本单未改 `compile/attachment.ts`**（不在写域）。

**指纹／读数订正（`report-gaps`，2026-10-17；上表原记录保留不动）**：`app/src/core/numeric/index.ts` **复核时点**实读＝**277 行**／`sha256_16` **`a044eba4`**（全值 `a044eba4004077662a0857d9aad1db5a0b8ff5a11c541ac2dc6f6ca0fc195158`），与上表所记 `222 → 258`／`836536a158025201` **不同** ⇒ 该文件内容在该单交付后已变；变更来源**本件不下结论**（交核验方）。同表另三件新源**复核时点与记录一致**：`attachment-rise-rules.ts` 145 行 `821ab33863751863`／`favorability-ban.ts` 126 行 `729a5a36cc867ec5`／`input-routing.ts` 112 行 `0c2b228ee6052b5e`。

## 三 · 断言与负控制（`check-miss-emo4.mjs`；34 条＝正式 23 ＋ 负控制 11）

- **正式**：`E1a0/E1a/E1a1/E1b/E1c/E1d/E1e/E1f`（条 1，含引用在位核：`定义层.md` L299／L301／L303／L305／L308／L310／L312／L314／L361／L363／L365／L366／L369／L371／L373／L376／L378）· `E2a0/E2a/E2b/E2c/E2d/E2e/E2f`（条 2，含 L428／L430／L432／L433／L435／L436／L438）· `E3a0/E3a/E3b/E3c/E3d/E3e/E3f/E3g`（条 3，含 L548／L550／L552／L556／L557／L560／L562）。
- **负控制 11 条（`_tmp/miss-emo4/probe-negctl.mjs` 逐条抽查，11/11 真抛）**：**N1** 四组少一组 ⇒ 抛；**N2** 升组量词改成 `all` ⇒ 抛；**N3** 序号 1,3,4 ⇒ 抛；**N4** 条数与给定期望不符（3≠5）⇒ 抛；**N5** `requirement` 换句 ⇒ 抛；**N6** 两判据指同一变量 ⇒ 抛；**N7** 输入面含「好感度」⇒ 抛；**N8** 分流表 8 行 ⇒ 抛；**N9** 首行箭头翻转 ⇒ 抛；**N10** 缺 `up` 方向 ⇒ 抛；**N11** 查表外类型 ⇒ 抛。

## 四 · 回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.json --pretty false` | **0** | 无输出（全仓类型检查无错） |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | 无输出（简报钉死的那条；本单三份 `.js/.d.ts/.js.map` 已落 `app/dist/core/numeric/`） |
| `MISS_EMO4_DIST=<_tmp/miss-emo4/dist> "$n" app/selfcheck/check-miss-emo4.mjs` | **0** | `[check-miss-emo4] 34/34 passed`（**未写 `app/dist` 时**也跑得起来） |
| `"$n" app/selfcheck/check-miss-emo4.mjs`（**默认路径**） | **0** | `[check-miss-emo4] 34/34 passed` |
| `"$n" app/selfcheck/check-all.mjs --filter miss-emo4` | **0** | `{"total":97,"passed":1,"failed":0,"skipped":96,"exit":0,"failures":[]}` |
| `"$n" app/selfcheck/check-all.mjs`（收尾） | **0** | `{"total":97,"passed":81,"failed":0,"skipped":16,"exit":0,"failures":[]}` |
| `"$n" _tmp/miss-emo4/probe-negctl.mjs` | **0** | `N1..N11` 全 `THROW`；`thrown 11/11` |

- **本单贡献读数**：`check-all` 件数 **97**（含本单新增 `check-miss-emo4.mjs`＝**＋1 件**）；`--filter miss-emo4` 下 `passed 1`。
- `$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## 五 · 未决项（不隐去；**不自行下「无影响」结论**）

1. **主表摘句与资产正文的口径差**：主表 DL 行写「9 行：**↓焦虑 3**／↓回避 3／↑焦虑 …」，而 `定义层.md` **L552–L560 正文实为 9 行＝↓焦虑 2／↓回避 3／↑焦虑 2／↑回避 2**。本单**按正文落表**（九行、行序照抄），**差由核验方／所有者裁**，本单不代判、不改主表、不改资产。
2. **条 1 的条数（anx 3＋3／avo 3＋4）不由本单硬编码**：`assertAttachmentRiseGroups` 只在调用方给 `expectedCounts` 时对数 ⇒「资产该不该合并某两条」仍归所有者。**本单不落默认清单表**（因此也没有「谁对谁」的名单裁定）。
3. **条 2 只判「有没有那个开关」，不判语义**：`assertNoFavorabilitySwitch` 按**字段名**命中，不做语义分类；「哪条输入属哪一类」在条 3 的表里，**两处不互相推断**。
4. **条 3 的「可零属」没有正例可跑**：L562 后半「也可能一类都不属于」本单只落**口径字段**（`zeroClassAllowed: true`）＋引用在位核，**没有**任何函数的返回值为「零属」——因为「零属」不是一种输入类型，表里没有它的行。若核验方要求一个可执行判据，需先有「未分类输入」的载体，本单**不发明**。
5. **`app/dist` 由本单跑全量构建刷新**：用的是简报钉死的那条命令（`-p app/tsconfig.build.json`），**未改任何编译 flag、未清 `outDir`**。并行单若也在写 `app/dist`，**并发覆盖与否由核验方判**，本单不下「无影响」结论。
6. **`_tmp/miss-emo4/**` 只放探针与临时产物**（`probe-lines.mjs`／`probe-negctl.mjs`／`tsconfig.emo4.json`／`dist/**`），**不留最终产物**。
7. **本件指纹**：写自身会改自身 ⇒ 终值以回报行所报为准。
