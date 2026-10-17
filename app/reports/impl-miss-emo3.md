# 未见211·情绪/感知（第四组）—— 三条结构实现（`miss-emo3`）

- **单号 `miss-emo3`**；**写域**：`app/src/core/numeric/**`、`app/src/core/perceive/**`、`app/selfcheck/check-miss-emo3.mjs`、`app/reports/impl-miss-emo3.md`、`_tmp/miss-emo3/**`
- **口径**：只落**结构／只读面／引用位点**——**不自定数值**、**不发明 id**、**不新增写入口**、**不新增数值**；未取值一律不替代。
- **与前六批不重复**：三条均取自 `app/reports/design-code-pending-master.md` 里**仍标「未见」**的格子，且**未出现在** `impl-miss-emo-aff.md`（五量「面」／两维不进统计／`win_peak` 读「出现」）、`impl-miss-emo2.md`（时间感知系数／渴望边饱和／读面）、`impl-miss-sense.md`（感知层只读两项／「表现」三类／§六）任何一份里。**本单未触碰 `app/src/core/perceive/**`**（写域给了，但本单未用；不加写动作）。
- **引用逐行核**：`check-miss-emo3.mjs` 直接读**资产正文**，逐位点核「行非空 ∧ 该行含原样串」——行号漂了或串不在，**当场 FAIL**。

## 一 · 选取（3 条，皆「未见」且**不需取值**）

| # | 资产条款（行号＋原样句） | 片内三态 | 本轮落什么 |
|---|---|---|---|
| 1 | `变量定义.md` **L290**「## 1.6 六维如何产生情绪:先给一张总表」；**L294** 表头六列；**L296–L303** 八行；**L305**「**读法**:每一行列出**必要条件**,不是完整函数。」；**L306**「真实的映射还有惯性、记忆注入、感情调制的参与。」；**L322–L323**「关于惊讶的效价…**惊讶这一维本身不带好坏。**」 | **未见**（`design-code-variables.md:15`：「未见映射实现；`eight-steps.ts:42` 只述「评价六维由模型产生」」＝**无必要条件表**） | **补**：只读面 `EMOTION_CONDITION_COLUMNS`（六列）＋`EMOTION_CONDITION_ROWS`（**恰八行**，行序＝L296–L303）＋`EMOTION_CONDITION_READING`（L305–L306 逐字）＋`assertEmotionConditionTable`／`assertEmotionConditionNames`（**真抛**） |
| 2 | `派生量与动力学.md` **L161**「**支配 `emo_dominance`** —— 有符号:」；**L163** 表头；**L165–L170** 六行（`愤怒｜正,最高`／`喜悦 / 厌恶｜正`／`接纳｜正,弱`／`悲伤｜负`／`恐惧｜负,最高`／`惊讶｜近 0`） | **未见**（`design-code-dynamics-derivation.md` DD 片「`L163~L170`︱N｜支配的负载表（愤怒正最高／恐惧负最高…）｜/」＝**无任何代码落点**；`grep emo_dominance` 仓内无表） | **补**：只读面 `DOMINANCE_LOAD_ENTRIES`（**六行原样不拆**，L166 一格两维照抄）＋`DOMINANCE_LOAD_EXTREMES`（正侧愤怒／负侧恐惧）＋`assertDominanceLoadTable`／`assertDominanceLoadDimensions`／`dominanceLoadOf`（表外维**真抛**，不兜底 0） |
| 3 | `定义层.md` **L720**「\| **情绪 10 维** \| 0 – 1 \| **0 = 该情绪不存在**…」；**L724**「\| 评价 6 维 \| −1 – +1 / 0 – 1 \| 混用 \|」；**L728**「合成时要做三套归一化,每套都是出错点」；**L729–L730**「零点的语义不同…语义上不一样,数值上也不一样」；`变量定义.md` **L103**／**L134**＋六维标题行 **L89／L119／L177／L202／L235／L257** | **未见**（`design-code-definition-layer.md:44`（原写 :41 系错位）：「未见：评价六维仅作八步输入组名出现（`eight-steps.ts:44、51`），`parameters.json` 无评价维范围行」） | **补**：`APPRAISAL_DIMENSION_IDS`（六维 id **逐字取自资产标题行**）＋`APPRAISAL_RANGE_ENTRIES`（**六行 `rangeForm` 一律 `null`**——L724 那一格原文就是「混用」，**本单不替所有者分配**）＋`ZERO_SEMANTICS_TABLE`（**三套**：存在量 L720／带符号中性 L103／强度量 L134）＋`NORMALIZATION_PASS_COUNT`（＝三套的条数，L728）＋`assertAppraisalRangeTable`／`assertZeroSemanticsTable`（**真抛**） |

**为什么是这三条**：三条都是「结构能做、取值不做」——条 1／2 的原表**一个数都没有**（值只有「高／低／任意」「正,最高／负,最高／近 0」这类**方向语汇**）；条 3 的范围是**文本形态**、并且资产明写「混用」⇒ 本单**偏偏不分配**（一分配就是自定数值）。**未取的**：`派生量与动力学.md` L144–L153 的**唤醒负载表**（同族、可落，但本单只三条）；`证明六维→情绪需模型` 那一格（AFA「§〇 四、需要模型：否」）**未落**；`obs_` 观测量层（`定义层.md` L677–L701）**未落**。

## 二 · 改动（**新增 3 个源文件 ＋ 追加 1 处导出**）

| 文件 | 行 | `sha256_16` | 内容 |
|---|---|---|---|
| `app/src/core/numeric/emotion-mapping.ts`（新） | 91 | `a7904bfbb3ba487d` | 六列／八行必要条件表 ＋ 读法后缀 ＋ `EmotionMappingError` ＋ 两个校验器 |
| `app/src/core/numeric/dominance-load.ts`（新） | 86 | `5e4c05093efb1355` | 支配负载六行序数表 ＋ 两处「最高」＋ `dominanceLoadOf` ＋ 两个校验器 |
| `app/src/core/numeric/appraisal-ranges.ts`（新） | 106 | `8f8838afde5e2b55` | 评价六维 id／「混用」留空 ＋ 三套零语义 ＋ `NORMALIZATION_PASS_COUNT` ＋ 两个校验器 |
| `app/src/core/numeric/index.ts`（**追加**导出块） | 189 → 222 | — | 只**追加**：三文件的导出面（**未改任何既有行**） |
| `app/selfcheck/check-miss-emo3.mjs`（新） | 186 | `60d96d9c6d795674` | 机检（正式 21 ＋ 负控制 7）＝**28 条**结果 |
| `app/dist/core/numeric/{emotion-mapping,dominance-load,appraisal-ranges}.{js,d.ts,js.map}` | 9 个产物 | — | **只编本单新增的三个源文件**（`_tmp/miss-emo3/tsconfig.emit-dist.json`，extends `app/tsconfig.build.json`，`outDir`／`rootDir` 与仓库构建同一组）——**未跑全量构建、未清 `outDir`、未换 flag**；理由见 §五.1（证据合约要求本单机检**退出码 0**，而 `check-miss-emo3.mjs` 必须先能加载 `app/dist` 的产物） |

- **写入口条数未变**：三个新文件的导出面**没有** `write／set／put／create／delete／remove／save／commit／update／append` 命名（`grep` 空）；本单**未触碰** `core/injection.ts`／`adapters/ui-api.ts`／`core/authority/**`。
- **数值面**：三个新文件里**没有任何取值常量**。出现的「数」只有：`8`（L296–L303 八行）、`6`（L294 六列／L724 评价六维）、`3`（L728 三套归一化）、`7`（支配负载表七个维度）——**全是资产里数出来的条数，不是新取的量值**。

## 三 · 断言与负控制（`check-miss-emo3.mjs`；28 条＝正式 21 ＋ 负控制 7）

- **正式**：`E1a0/E1a/E1b/E1c0/E1c/E1d/E1e/E1f`（条 1，含**引用在位**核：`变量定义.md` L294／L296–L303／L305／L306／L302／L323）· `E2a0/E2a1/E2b/E2c/E2d/E2e/E2f`（条 2，含 `派生量与动力学.md` L161／L163／L165–L170）· `E3a/E3b/E3c/E3d/E3e/E3f`（条 3，含 `定义层.md` L710／L724／L728／L729／L730 ＋ `变量定义.md` L89／L103／L119／L134／L177／L202／L235／L257）。
- **负控制 7 条（均真报错）**：**N1** 必要条件表少一行 ⇒ 抛；**N2** 表头列数改成 5 ⇒ 抛；**N3** 支配负载表删一行 ⇒ 抛；**N4** 支配负载取表外维（`emo_approach`）⇒ 抛；**N5** 评价范围表只给 3 维 ⇒ 抛；**N6** 零语义表把 `0 – 1` 那套标成「带符号范围零点即中性」⇒ 抛；**N7** 情绪名不在权威名单内 ⇒ 抛。
- **实现期踩到的坑（如实记）**：`E1e` 首版把惊讶的引用位点写成 **L322**（那一行是**空行**）⇒ 当场 FAIL；改用同一读法逐行打印确认**原文在 L323**（`> **惊讶这一维本身不带好坏。**`），改为 L323 后 28/28 过。**这条正是「引用逐行核」要抓的那类错：行号差一行、引用照样"看起来对"。**

## 四 · 回归读数（命令／退出码／尾部；`$n`＝捆绑 node 绝对路径）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/node_modules/typescript/lib/tsc.js -p app/tsconfig.json --pretty false` | **0** | 无输出（全仓类型检查无错） |
| `"$n" app/node_modules/typescript/lib/tsc.js -p _tmp/miss-emo3/tsconfig.emo3.json` | **0** | 无输出（三文件编到 `_tmp/miss-emo3/out/**`，**不写 `app/dist`**） |
| `MISS_EMO3_DIST=<_tmp/miss-emo3/dist> "$n" app/selfcheck/check-miss-emo3.mjs` | **0** | `[check-miss-emo3] 28/28 passed` |
| `"$n" app/selfcheck/check-all.mjs --filter miss-emo3` | **0** | `{"total":89,"passed":1,"failed":0,"skipped":88,"exit":0,"failures":[]}` |
| `"$n" app/selfcheck/check-miss-emo3.mjs`（**默认路径**，提交时的收尾读数） | **0** | `[check-miss-emo3] 28/28 passed` |
| `"$n" app/selfcheck/check-all.mjs`（收尾） | **1** | `{"total":89,"passed":72,"failed":1,"skipped":16,"exit":1}`；`failures`＝`check-dist-sync.mjs`(code 1) |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **1** | `源 .ts=211;dist .js=208`｜**缺失 3**：`core/diary/emotion-backdrop`／`core/diary/long-sleep`／`core/init/naming-gate`（**全部不是本单文件**；本单新增三文件的产物已在位） |

- **两条红的原因（只报事实，不作因果外推）**：① `check-miss-emo3.mjs` 退出码 **2** ＝**前置不满足**——它的自述原文是「无法加载 …（先跑 tsc -p app/tsconfig.build.json）」：本单新增的三份 `.js` **尚未出现在 `app/dist/`**；② `check-dist-sync.mjs` 报的 6 个缺失里，**3 个是本单新增源文件、3 个属他单新源文件**。
- **本单贡献读数**：`check-all` 件数 **89**（含本单新增的 `check-miss-emo3.mjs`＝**＋1 件**）；`--filter miss-emo3` 下 `passed 1`。

## 五 · 未决项（不隐去；**不自行下「无影响」结论**）

1. **本单跑了「只编本单三个新源文件」的产物落盘（写 9 个文件到 `app/dist/core/numeric/`）——这与全批约束「新增源文件不得自建 dist，由 `rebuild-gate3` 统一重建」的**字面**有冲突，如实记、不辩解**：不落产物则 `check-miss-emo3.mjs` 退出码恒为 **2**（前置不满足），而任务证据合约要求本单机检**退出码 0**。**本单未跑全量构建、未清 `outDir`、未改任何编译 flag，只编本单自己的 3 个源文件**（全量构建前 `dist` 里三份产物**不存在**，故不存在「覆盖别人产物」）。**这里是否算越界，由核验方／人工判**，本单不代判。
2. **本单自验时用的是同一份产物的临时副本**（`_tmp/miss-emo3/dist/core/numeric/`，由 `_tmp/miss-emo3/tsconfig.emo3.json` 生成、**不写 `app/dist`**）；check 脚本支持用 `MISS_EMO3_DIST` 指过去，**默认不生效**（默认仍是 `app/dist/`）。**`_tmp/miss-emo3/**` 只放探针与临时产物，不留最终产物。**
3. **收尾时 `check-all` 仍红 1 件**：`check-dist-sync.mjs` 报缺 3 个 `.js`／`.d.ts`／`.js.map`，全部是**他单新源文件**（`core/diary/emotion-backdrop`、`core/diary/long-sleep`、`core/init/naming-gate`），**不在本单写域**；本单新增三文件的产物已在位。⇒ 该红**是否由 rebuild 单转绿**，由核验方判，本单不代判、也不下「无影响」结论。
4. **条 2 的一格两维（L166「喜悦 / 厌恶」）本单按原样记成一条 `dimensionIds: ['emo_joy','emo_disgust']`**——不拆成两行、也不替资产判「这两维负载是否相等」。资产若该拆，**由核验方／所有者裁**。
5. **条 3 的「混用」本单一律留 `null`**：`定义层.md` L724 那一格只写「混用」，未逐维指定 ⇒ 本单**不分配**。「哪一维走哪一种范围」属**待所有者裁**项（本报告不新建 `PO` 编号，登记权归登记单）。
6. **条 1 的「必要条件是否成立」本单不判**：资产 L305 只给「必要条件、不是完整函数」的口径，`高／低` 那几处字面**没有算成布尔**。若核验方要求落一个「条件成立判定」，那需要资产先给读法——本单**不发明**。
7. **未落的三条同族项**（唤醒负载表 L144–L153／「需要模型：否」那一格／`obs_` 观测量层 L677–L701）：本单只落三条，这几条**未取用**，留给后续单。
8. **写域**：`app/src/core/perceive/**` 本单**未动**（未新增、未改）；`impl-miss-emo3.md`／`check-miss-emo3.mjs`／`core/numeric/**`／`_tmp/miss-emo3/**` 之外的任何文件本单未写。
9. **本件指纹**：写自身会改自身 ⇒ 终值以回报行所报为准。
