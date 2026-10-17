# 核验报告：未见211 第二批四件（miss-init / miss-diary / miss-expr / miss-params）

核验方＝独立 verifier（另建仪器、另跑读数；不采用被验方自检结论）。核验时点 2026-10-16 15:47（本机）。

## 0. 判据（动手前冻结，原文照抄任务简报）

> 核验第二批四件：
> 1. 先建 `app/reports/verify-miss-batch2.md` 骨架。
> 2. 逐件抽 ≥6 条回查；核**未动数值**、未新增写入口、断言真能报错；**表达单需核“只用现行框架”**（不得引已取代项）。
> 3. 自己跑 `check-all`；负控制 ≥2。
> 回答只三行：① 报告路径＋指纹 ② 六条结果 ③ 动数值/放宽/引已取代项 各几例。

**未自行加试、未换词表、未改样本量**：四件各回查 **7–8 条**（≥6，合计 31 条），负控制 **8 条**（≥2；POS×4 ＋ NC1／NC1b／NC2／NC3／NC4／NC5／T2）。
写域＝`app/reports/verify-miss-batch2.md`、`_tmp/verify-miss2/**`；**被检文件一字未改**（仪器全程只读真件，改坏一律在 `_tmp/verify-miss2/sb/` 副本上）。

## 1. 报告路径＋指纹（核验方现场自算，非引用被验方）

| 件 | 路径 | 字节 | sha256（核验方自算） |
|---|---|---|---|
| 本报告 | `app/reports/verify-miss-batch2.md` | 17985 字节（154 行） | 整文 sha256（写完即定；本节不内嵌该值，以免自指；值见最终回报 ①，可由文末命令复算） |
| 被验·初始化/人格 | `app/reports/impl-miss-init.md` | 9859 | `5c5da6a50fe719f13e8ec0df741446fbf143929a681ee18f7aebc1fab697533e` |
| 被验·日记 | `app/reports/impl-miss-diary.md` | 9429 | `9bbd2c6b1be6145197a7c36e8c9276ace243d7d372b6693a8d0ce49353de17c0` |
| 被验·表达 | `app/reports/impl-miss-expr.md` | 9360 | `8d8680b6c717ef268a6df9a3663e3155be541b07454c4120ded8a23ad18b21ee` |
| 被验·参数 | `app/reports/impl-miss-params.md` | 6065 | `e9973faa031585b3176eb33e035c6234768e138eb4cf04fcbdf409be2af4cc45` |

被验方自报指纹与本机自算比对（**逐条现场重算**）：

| 自报项 | 自报值 | 核验方自算 | 判 |
|---|---|---|---|
| init 报告 sha256 | `5c5da6a5…533e` | 同 | **相同** |
| diary 被测源 `sha256_16` | `f44d1163a644a972` | `f44d1163a644a972`（`library.ts` 前 16 位） | **相同** |
| expr SEAL（口径「除 SEAL 行外全文」） | `377ee7dd…e78d` | 自写 `seal.ts` 六口径穷举 ⇒ 口径 F/G 命中 `377ee7dd36d73624…` | **相同**（口径＝把 SEAL 那一行删掉、其余整文求 sha256；因该行不在被哈希面内，故自洽可复核） |
| params 判据件自指纹 | `52164804a7ef` | `52164804a7ef`（`check-miss-params.mjs` sha256 前 12 位） | **相同** |

被检件指纹（核验方自算，读数带指纹）：`expression.ts sha16=64e906f9e9b6f758`｜`types/expression.ts=90587db3428b54cd`｜`dimension-gate.ts=73d6846d9ac21ab7`｜`zero-time-constant.ts=32df45de8715e96a`｜`prototype-contract.ts=5d3a4f9f68fed804`｜`types/params.ts=cd00a20e6586627e`｜`check-miss-init.mjs=67cbcc229e8f9776`｜`check-miss-diary.mjs=7f46decea1c50a15`｜`check-miss-expr.mjs=9c48daa45a183430`｜`check-miss-params.mjs=52164804a7ef887d`。

## 2. 逐件回查（**7–8 条/件，共 31 条**；每条现场重取「文件＋行号＋原样句」）

仪器＝`_tmp/verify-miss2/re.ts`（核验方自写；逐行 `readFileSync` 实读）。输出存 `_tmp/verify-miss2/re.txt`：**HIT 29／MISS 2**，两条 MISS 经复核**均为核验方仪器自身的误报，不是被验件的问题**（I8 的正则把 `#83`／`L334` 一类出处串误当数值；P7 我漏了 `hit` 字段），已用 `re.ts` 逐条修正 ＋ `re2.ts` 以**直调真函数**复核。

**① miss-init（判据一/二/原型封闭面；8 条）**

| # | 实读位点（核验方重取） | 报告/源码所述 | 判 |
|---|---|---|---|
| I1 | `人格分类.md:372`「## 判据一:跨理论不重复计数」 | `dimension-gate.ts:4,50` 引 L372 | 一致 |
| I2 | `人格分类.md:380`「**操作形式**:类型库每进一个新维度,必须能回答」＋`:381`「**"它与已在库里的哪一根轴的相关是多少"**——答不出,就不进。」 | `dimension-gate.ts:5,24,50` 引 L380–L381 | 一致（`ask`＝`:381` 原样句，逐字） |
| I3 | `人格分类.md:385`「> ### **如果一个维度写不出它的「时间常数或零点」含义,就不许进那 29 项。**」 | `zero-time-constant.ts:5,33` 引 L385 | 一致 |
| I4 | `人格分类.md:387`「**她停在哪**(零点 / 基线),」／`:388`「也不描述**她多久回到那儿 / 多久变过去**(时间常数 / 速率),」 | `zero-time-constant.ts:6,19,21` 引 L387–L389 | 一致 |
| I5 | `人格原型库.md:334`「> **[工程推断]**:…原型库能对动力学切面做的**只有两件**:」 | `prototype-contract.ts:27` 封闭两类 | 一致 |
| I6 | `人格原型库.md:335`「**① 给 `#83` / `#84` 的档位方向**」／`:336`「**② 给"哪些原型波动更大"的方向**」 | `prototype-contract.ts:30,34` 两行 `gives`＝原样句 | 一致 |
| I7 | 源码落点：`dimension-gate.ts:46` `export function checkCriterionOne`／`zero-time-constant.ts:30` `export function checkCriterionTwo` | 报告 §条目1/2 | 一致 |
| I8 | **核验方直调真函数**（`re2.ts`）：缺声明 ⇒ `DimensionAdmissionError`；答出 ⇒ 不抛；两格皆空 ⇒ `ZeroTimeConstantError`；给其一 ⇒ 不抛；表外影响 ⇒ `PrototypeContractError`；`ADMISSION_CRITERIA`/`PROTOTYPE_INFLUENCE_KINDS` **无 number 值** | 报告 §自验 | **断言真能报错 4/4** |

**② miss-diary（D1/D2/D3；8 条全 HIT）**

| # | 实读位点 | 报告/源码所述 | 判 |
|---|---|---|---|
| D1 | `日记系统.md:199`「**"划掉"不是第四态,是「有内容」上的一个标记。**」 | `library.ts:136` 原样句 | 一致 |
| D2 | `日记系统.md:202`「内容**被保留在系统中**,但标记为私密 + 划掉。」 | `library.ts:137,149`（`struck:true, private:true`；`text`/`state` 不动） | 一致 |
| D3 | `日记系统.md:203`「**她可以在未来的某一天"重新打开"这段被划掉的文字。**」 | `library.ts:153,165`（只清 `struck`） | 一致 |
| D4 | `日记系统.md:244`「\| **批注** \| 日记库 \| 重读时她可能留一行 \| §9.3 \|」 | 报告 §2 D3 依据 | 一致 |
| D5 | `日记系统.md:543`「**已定 A。**」（`:539`「**A. 绝不改正文,只能批注**」） | `library.ts:170` 原样句 | 一致 |
| D6 | `library.ts:141` `strikeEntry`／`:157` `reopenEntry`／`:174` `annotateEntry` | 报告行号 | 一致（逐条对齐） |
| D7 | `types/memory.ts:181` `readonly struck?: boolean;`／`:186` `readonly private?: boolean;`／`:192` `readonly annotations?:` | 报告 §2 D1/D3 | 一致 |
| D8 | `core/diary/index.ts:13` `annotateEntry,`／`:19` `reopenEntry,`／`:20` `strikeEntry,` | 报告 §2 桶导出 | 一致 |

**③ miss-expr（形状/选择器/出口；8 条全 HIT）**

| # | 实读位点 | 报告/源码所述 | 判 |
|---|---|---|---|
| E1 | `施工决策.md:703`「**按 `变量定义.md` §三,它是:五个连续量 + 一个「句长」区间 + 一个「称呼」三路选择器。**」 | `expression.ts:96` 引 L701–706 | 一致 |
| E2 | `术语表.md:273`「> **`exp_address_form` 不是有序档位。**」 | `expression.ts:38` 引 L271–273 | 一致（行号精确） |
| E3 | `定义层.md:646`「**所以它不是一个从远到近的标量,而是一个三路选择器。**」 | `expression.ts:39` 引 L646 | 一致 |
| E4 | `team/theory-ledger.md:538`「\| 1 \| **句长** \|」…`:543`「\| 6 \| **称呼** \|」 | `EXPRESSION_DIMENSIONS` 六行键名/顺序 | 一致（六键名逐字同序） |
| E5 | `team/theory-ledger.md:617`「…**不携带任何定性解释或「高/低」标签**」 | `validateRenderedForm` 行内无「高/低」 | 一致 |
| E6 | `expression.ts` 六个 `name:` 现场抽取＝`句长,动作密度,比喻温度,自我暴露,主动,称呼` | L-15 顺序 | 一致 |
| E7 | `expression.ts:41` `ADDRESS_FORM_CHOICES`／`:107` `DIMENSION_GROUPS`／`:112` `validateDimensionGroups`／`:135` `validateAddressSelector`／`:153` `validateRenderedForm` | 报告 §一 三条 | 一致（三判据＋分组表俱在） |
| E8 | **只用现行框架**：`core/expression.ts`＋`types/expression.ts`＋`check-miss-expr.mjs` 扫 `双形态／exp_form／N 轮上限／三源` ⇒ **0 命中**（「有序档位」只作**拒斥**写法出现）；取用面＝`spec-expression-derivation.md` §1／§2 约束 1–2、4–7（`qa-expr-framework-rounds.md` §3 判「可用」），**未取** §2 第 3 条（§3 判「可用但须加注·待裁 C1」）与 §3 草案（§3 判「不可单独当依据·团队构造」） | 报告 §依据头 | **一致：0 例引已取代项** |

**④ miss-params（两栏形状/未取值登记/登记对账；7 条）**

| # | 实读位点 | 报告/源码所述 | 判 |
|---|---|---|---|
| P1 | `人格分类.md:74`「**参数走的是同一条路:它也不能被"升",不能被"降"。**」 | `types/params.ts:5` 引 62–78 | 一致 |
| P2 | `人格分类.md:76`「参数要补的那一栏,只能是另一件事——**"它在哪个式子里被读、当什么用"**。」 | `types/params.ts:7`（`函数格` 口径） | 一致 |
| P3 | `人格分类.md:224`「**三条缺任何一条 → 这一项现在给数就是拍的。**」 | 报告 §1 P2 引 226–233 | 一致（原样句在 `:224`；见 §6 附记 3） |
| P4 | `参数清单.md:728`「> **按规矩,真缺口登记下来,不替设计者决定。**」 | 报告 §1 P2 | 一致 |
| P5 | `人格分类.md:252`「**按登记行数(14 行):**」／`:256`「\| **✅ 完整** \| **1 行** \| #7 \|」／`:257`「\| **不完整** \| **13 行** \| #2 / #21 / #23–28 / #44 / #69 / #82 / #83 / #84 \|」 | 报告 §1 P3 | 一致 |
| P6 | `types/params.ts:29` `ParamRegistryEntry`／`:39` `语义格`／`:41` `函数格`／`:49` `未取值出处?`；现场 `wc -l`＝54 行 | 报告 §2 改后 | 一致 |
| P7 | `data/parameters.json` 行数＝**31**；`rangeStatus='undetermined'`＝**5**；`core/compile/**` 12 件 mtime 明细见 §6 附记 1 | 报告 §3「登记 31 行；未取值 5 行」 | 一致（数字面） |

## 3. 核验方自己跑的读数（命令原样 · 退出码 · 尾部）

`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（v24.21.0）。

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":73,"passed":57,"failed":0,"skipped":16,"exit":0,"failures":[]}`；skipList 只含 `check-miss-diary.mjs`（含写操作）⇒ 四件中三件真被执行 |
| `"$n" app/selfcheck/check-miss-init.mjs` | **0** | `23 PASS / 0 FAIL`；`[check-miss-init] all passed` |
| `"$n" app/selfcheck/check-miss-diary.mjs` | **0** | `9 PASS / 0 FAIL`；`源码指纹 sha256_16=f44d1163a644a972`；`failed=0` |
| `"$n" app/selfcheck/check-miss-expr.mjs` | **0** | `8 PASS / 0 FAIL`；`[check-miss-expr] 8/8 passed` |
| `"$n" app/selfcheck/check-miss-params.mjs` | **0** | `7 PASS / 0 FAIL`；`自指纹 52164804a7ef`；`登记 31 行；未取值 5 行；待定 [20,21,29,30,31]` |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=176;dist .js=176;.d.ts=176;.js.map=176` ⇒ 日记单自报的「缺 `types/params.js.map`」**已被并行构建补齐** |
| `"$n" _tmp/verify-miss2/fp.mjs`（自写） | 0 | 写入口 `srcDistinct=5`／`distDistinct=5`：`POST /init/archive`／`compile`／`confirm`／`restart`／`turn` |
| `"$n" _tmp/verify-miss2/re2.ts`（自写） | 0 | 三判据真抛类型全对（见 I8）；两条只读面内**无 number 值** |
| `"$n" _tmp/verify-miss2/seal.ts`（自写） | 0 | expr SEAL 六口径穷举：F/G 命中 `377ee7dd36d73624…` ⇒ 自洽 |

## 4. 负控制（核验方自建沙盒 `_tmp/verify-miss2/sb/`；共 8 条）

仪器＝`_tmp/verify-miss2/nc2.mjs`、`nc3.mjs`（核验方自写）。**判红口径＝exit 1**（exit 2＝前置不满足，不算红）。

| 用例 | 改坏点 | 判据读数 | 判 |
|---|---|---|---|
| **POS×4** | 不改坏（副本与真件逐字相同） | 四件全 **exit 0**（`all passed`／`failed=0`／`8/8 passed`／`断言 全过`） | 正样本可过 |
| NC1 | `dimension-gate.ts` 判据一守卫改 `if (false) {` | `check-miss-init` **exit 1**：`FAIL G6 — 负控制 N1/N2 均真报错且类型正确（undefined｜undefined）` | **真报红** |
| NC1b | `check-miss-diary.mjs` 自带「守卫原样锚」改成错锚 | **exit 1**：`FAIL 负控制① …变异失败：找不到守卫原样锚`（探针失效**不静默跳过**） | **真报红** |
| NC3 | `expression.ts` 选项表改序数 `['1','2','3']` | **exit 1**：`FAIL EX-2 …无数值形态=false` | **真报红** |
| NC4 | `data/parameters.json` 删 `#7` 行（31→30） | **exit 1**（`A0 行数不符` 路径） | **真报红** |
| NC5 | `data/parameters.json` 第 4 行 `id` 改 `WRONG_ID` | **exit 0**（`断言 全过`） | **未报红**（见 §5②.2） |
| NC2 | `expression.ts` 形状自检 `counted.标量 !== 4` → `!== 5`（dist 不动） | **exit 0**（`8/8 passed`） | **未报红**（见 §5②.1） |
| T2 | 只把 `dist/core/expression.js` 形状计数改 `4→5`（源码不动） | **exit 1**（D「真实现」条转 FAIL） | 真报红 |

**注**：第一版仪器里有一条写错锚的用例（把日记的守卫锚用在 `dimension-gate.ts` 上）直接抛锚缺失，属仪器自身错误，已删——**不据此判被验件**。

## 5. 三问结论（只看读数，不加不换判据）

**① 动数值：0 例。** 三件新源码（`dimension-gate.ts`／`zero-time-constant.ts`／`prototype-contract.ts`）与 `types/params.ts` 的**代码面数值字面量＝0 个**（自写 `fp.mjs` 去注释/去字符串后扫描：四件全 `[]`）；`expression.ts` 的 `4/1/1`、`7`、`3` 全是**形状计数/结构数**（六维分组的数、`1 块名+6 维` 行数、三路选项数），在资产有对应口径（`施工决策.md:703`、`变量定义.md:556–559`、`术语表.md:271–276`）；未裁取值（相关值／时间常数／触发率／幅度上限／系数 `w`／原型预设值）**没有一处写成常量**。`data/parameters.json` 数值面 mtime＝10-14 13:19，无本批改动证据。

**② 放宽：0 例「改判据换绿」，2 例「分辨力上限」如实登记：**
1. `check-miss-expr.mjs` 的 **EX-1 把形状计数 4/1/1 以字面写在自检件里**：把 `src/core/expression.ts` 的 `counted.标量 !== 4` 改成 `!== 5`，该件仍 `8/8 passed`（exit 0）⇒ **对「实现自检口径漂移」无分辨力**（判据读维度表、不读该常量）；只有连 `dist` 真实现一起改坏才红。
2. `check-miss-params.mjs` 的登记行由 `data/parameters.json` **现读现造**：改坏某行 `id` 仍 `全过`（只核「登记表 ↔ 数组」自洽，不核数值真伪与文档对账，本单自陈口径即「不动数值」）⇒ **对数值面/文档对账无分辨力**；另 P3 的「14 行口径 ↔ 31 行登记口径」**未做映射**，「完整 1 行／不完整 13 行」**未落成断言**（属未落项，非放宽）。

**③ 引已取代项：0 例。** 见 E8：表达单取用面全在 `qa-expr-framework-rounds.md` §2.1／§3「可用」行内，未取 §2.2 四条已取代项、未取 §2.3 待裁 C1、未取 §3 草案。

**另：写入口 0 新增。** `app/src/adapters/ui-api.ts:100` `WRITE_ACTIONS` 实读 5 条；产物 `app/dist/adapters/ui-api.js:84` 同 5 条（自写正则去重计数 src 5／dist 5）；四件新件 0 处 `node:fs`／写操作（仅 `check-miss-diary.mjs` 有 4 处，写在 `_tmp/miss-diary/**` 临时变体并 `rmSync`）。

## 6. 附记（只报不改；供所有者）

1. **「core/compile/** 本单未动」＝无法判定（核不到）**：`app/src/core/compile/index.ts` mtime＝**2026-10-16 15:23:55**、`world.ts`＝15:23:50，落在本批作业窗口（15:23–15:42；同窗口 `types/params.ts`＝15:41:27、`check-miss-params.mjs`＝15:41:56）；`index.ts` 内容**未见** params 相关新增，无备份可比对 ⇒ 核验方**既不判「本单写了它」，也不能判「本单没写它」**（mtime 非编辑者的可靠证据）。
2. NC5／NC2 两条「未报红」是**判据覆盖面**的如实读数，**不是「该判而静默通过」的放宽**（两条都不属于各自判据宣称的判决面）。
3. **出处行号偏差 1 处**：`check-miss-params.mjs` 写「人格分类.md:62–78」，但「三条缺任何一条 → …就是拍的」实测在 **`:224`**（`:218–224` 三条判据块；`:226–233` 是「第③条按角色分别落到不同的东西上」）⇒ 引用未逐行对齐，**不改数值、不影响行为**。其余 30 条原样句与行号**实测全对**（含批次 1 曾漂移的 `日记系统.md:199/202/203/244/543`、`术语表.md:273`、`定义层.md:646`、`人格原型库.md:334–336`）。
4. 本批四件**不下「无损失／无影响／等价」结论**（与四件自陈一致）；`app/dist/core/diary/library.js` **不含**三函数（日记单写域不含 `dist`），下游取 `dist` 者需重建。
5. 本报告**只核不改**：被检文件在核验期间指纹未变（仪器只读真件；改坏一律在 `_tmp/verify-miss2/sb/` 副本）。

## 附：本报告自指纹（**不用占位法**，只用可复算的整文 sha256）

口径：**本文件全文（整文原样，无自指段）的 sha256**，核验方写完本行后复算并记录；此后未再改动本文件。
复算命令（与所在目录无关）：

```
"$n" -e "const{readFileSync}=require('node:fs');const{createHash}=require('node:crypto');console.log(createHash('sha256').update(readFileSync('app/reports/verify-miss-batch2.md')).digest('hex'))"
```

读数：整文 sha256 由核验方在**最后一次改动之后**复算并写进最终回报 ①（本节**不内嵌该值**，以免自指）。
