# 未见211·感知与评价：落三条（报告）

- **单号**：miss-sense（未见211·第五批，主题＝**感知与评价**）。**写域**：`app/src/core/perceive/**`、`app/selfcheck/check-miss-sense.mjs`、`app/reports/impl-miss-sense.md`、`_tmp/miss-sense/**`。
- **口径**：只落**结构**（只读面／判据表／可判面）——**不新取值**（无阈值・系数・样本量）、**不新增写入口**、**不发明 id**、**不落第三条量以外的东西**。
- **本件自陈**：只报「改了什么／跑了什么／未决项」；**不下「无损失／无影响／等价」一类断言**（那属核验方）。

## 一 · 选取（3 条，皆自「未见 211」清单，皆**不需取值**）

指件＝`app/reports/design-code-pending-master.md`（455 条总表）；三态口径＝各片对账表原文。

| # | 资产条款（行号＋原样句） | 片内三态 | 本轮落什么 |
|---|---|---|---|
| P1 | `世界系统.md:137`「## 2.3.1 它读角色状态的**只有两项**」；`:143`「\| **感情四维**(焦虑 / 渴望 / 承诺 / 回避) \| 折算**主观时长** \|」；`:144`「\| **注意力焦点** `cache_attention` \| 决定**她注意到什么** \|」 | **未见**（`design-code-world-system.md` 第 17 行：`cache_attention` 只在 `phase-order.ts` 字符串清单里；上界（只有两项）与下界（至少读两项）**双向均无断言**） | **补**：只读面 `PERCEPT_CHARACTER_READS`（**恰两类**）＋**双向**断言 `assertCharacterReads`（多一项／缺一项／四维 id 不在权威表内／写面非零 ⇒ 真抛） |
| E1 | `定义层.md:217`「### 「表现」这个槽位名**被重载了三次**」；`:223`–`:225` 三行含义表；`:231`–`:233` 三行判据表 | **未见**（`design-code-definition-layer.md` 第 16 行：**无按量类型分派的判据表**） | **补**：`MANIFESTATION_CRITERIA`（**三行**：注入→AI／推不出来，派生→代码／有人读，观测→人／可计数·可二分）＋ `assertManifestationCriteria`（行数≠3／类名重复／字段空 ⇒ 真抛） |
| E2 | `定义层.md:743`「# 六、这一层带来的一个验收条件」；`:747`「> **每一个状态变量,都必须有可观察的表现。**」 | **未见**（`design-code-definition-layer.md` 第 44 行：`未见：无对应机检脚本`（同片备注 1 在 50 行）） | **补**：`assertEveryStateVariableHasManifestation(stateVariables, manifestations)`——缺表现的变量**原样列出并真抛**；量类型不在三类内亦抛 |

**为什么是这三条**：三条都属「结构能做、取值不做」——P1 的两项**名字来自资产**、四个 id **从既有权威表现取**（`id-authority.ts`，不新造）；E1／E2 是**判据面**而非数值面（表内没有数）。**不取的**：`定义层.md:175`–`179` 的「表现三态处置（留／删／移到 `obs_`）」同一族但**未取用**（本单只落三条）；`obs_` 层本身（`定义层.md:677`–`701`）**未落**。

## 二 · 改动（新增；`perception/**` 一字未改）

| 文件 | 行 | 字节 | `sha256_16` | 内容 |
|---|---|---|---|---|
| `app/src/core/perceive/character-reads.ts`（新） | 85 | 3931 | `7d16e7f3346f7a29` | `PERCEPT_CHARACTER_READS`（恰两类）／`PERCEPT_CHARACTER_WRITES = []`（只读）／`AFFECTION_FOUR_IDS`（由 `authoritativeId(名)` 从权威表现算）／`assertCharacterReads`／`PerceptionReadError` |
| `app/src/core/perceive/manifestation.ts`（新） | 73 | 4140 | `26c2ce0d85087fc9` | `MANIFESTATION_CRITERIA`（三行）／`assertManifestationCriteria`／`assertEveryStateVariableHasManifestation`／`ManifestationError` |
| `app/src/core/perceive/index.ts`（新） | 24 | 1063 | `660b30967a66115a` | 桶导出（**零写入口**：导出面无 `write/save/commit/update/set/put/append/create/delete/remove` 命名） |
| `app/selfcheck/check-miss-sense.mjs`（新） | 162 | 10959 | `f476e395bfbc7e5f` | 机检（4 正式判据＋4 负控制） |

`app/src/core/perception/**`（既有中性搬运层）**一字未改**：新桶与它**互不引用**。**写入口仍恰 5 条**（`adapters/ui-api.ts:100` `WRITE_ACTIONS` 未动；本单新增件导出面命名的 `write*` 类函数＝0）。

## 三 · 断言与负控制（`check-miss-sense.mjs`；8 条＝4 正式＋4 负控制）

- 正式：**SN-0** 引用在位（13 条「文件＋行号＋原样句」，**行号指向的行必须非空且含原样句**）／**SN-1** P1／**SN-2** E1／**SN-3** E2＋零写入口。
- 负控制（**坏必须真报错**）：**A** 只读面加第三项 ⇒ SN-1 FAIL｜**B** 判据「有人读」改「无人读」⇒ SN-2 FAIL｜**C** 引用行号 137 改指 136（**空行**）⇒ SN-0 FAIL（读数 `引用在位=12/13;不在位=[世界系统.md:136]`）｜**D** 跑 **dist 真实现**：`assertCharacterReads` 正常＝2 项、多一项／缺一项＝`PerceptionReadError`、`assertEveryStateVariableHasManifestation` 正常＝2、缺一条／坏量类型＝`ManifestationError`。**4/4 真报错**。
- ⚠️ **实现期踩到的坑（如实记）**：D 的首版把「正常不抛」写成 `good === 2`（把**返回值**与**是否抛**混成一条），实跑 FAIL ⇒ 改为 `probe` 同时读 `{error, value}` 后 8/8 过。**判据自证恒真／口径混淆类错误是本单负控制要看的对象。**

## 四 · 回归读数（命令／退出码／尾部）

| 命令（`$n`＝捆绑 node 绝对路径） | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.json` | **0** | 无输出（无类型错误） |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` | **0** | 无输出（`app/dist/core/perceive/*.js/.d.ts/.js.map` 已出） |
| `"$n" app/selfcheck/check-miss-sense.mjs` | **0** | `[check-miss-sense] 8/8 passed`（4 正式＋4 负控制） |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=196;dist .js=196;.d.ts=196;.js.map=196` ＋ `PASS —— 一一对应=true` |
| `"$n" app/selfcheck/check-all.mjs --filter miss-sense` | **0** | `{"total":84,"passed":1,"failed":0,"skipped":83,"exit":0,"failures":[]}` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":84,"passed":68,"failed":0,"skipped":16,"exit":0,"failures":[]}`（原始输出 `_tmp/miss-sense/check-all.out.txt`） |

- ⚠️ **计数口径（只报不改、不推定归属）**：**动手前**（本单首个动作，改动之前）实跑为 `{"total":82,"passed":65,"failed":1,"skipped":16,"exit":1,"failures":[{"file":"check-miss-debug.mjs","code":1,"error":""}]}`；**收尾**为 `84/68/0/16`。两读数**均非本单独有**：本单确定贡献＝**＋1 件（`check-miss-sense.mjs`）＋1 过**；其余变动（含 `check-miss-debug.mjs` 由红转绿、`check-miss-expr2.mjs` 入场）来自**同期他单**，本单**不作因果归属**。
- **`failed` 数**：收尾 **0**（开工前为 1，为 `check-miss-debug.mjs`，非本单件）。

## 五 · 未决项（不隐去；**不自行下「无影响」结论**）

1. **写域外生成物（如实记）**：本单跑了 `tsc -p app/tsconfig.build.json`，因此重写了 **`app/dist/core/perceive/**`（新增产物）** 与 `app/dist/**` 其余产物（构建不改语义、清理不删孤儿）。`app/dist/**` **不在本单声明的写域内** ⇒ **是否算越界由核验方／人工判**；不构建则 `check-dist-sync.mjs` 会因新 src 缺产物报红（本单开工前该件为绿）。
2. **`世界系统.md:143` 的「感情四维」用短名**（焦虑／渴望／承诺／回避），而权威表用**全名**（依恋焦虑／渴望／承诺感／依恋回避）；本件按**全名**取 id 并断言四维都在权威表内，**这处命名差本单不裁**。
3. **E2 的寄存器由调用方传入**：`assertEveryStateVariableHasManifestation` 只判「每个状态变量都有表现登记」，**不提供**「哪些变量算状态变量」总表、也**不写**每个变量该填什么表现文字（后者属内容，本单不发明）。以哪份表为「状态变量全集」**由核验方／所有者裁**。
4. **`cache_attention` 无权威 id 登记**：本件按资产原样句**逐字**使用该名（`变量关系表` §S 类），**未**把它并入 `id-authority.ts`（该文件不在写域内）。
5. **`obs_` 观测量层本身、以及「表现三态处置（留／删／移到 `obs_`）」**：属同族未见项，本单**未落**（只落三条）。
6. **写入口／数值面**：本单**未新增写入口**、**未写死任何阈值・系数・样本量**；但「恰 5 条」与「未动数值」的**独立复核**归核验方，本单不代判。
7. **本件指纹**：写自身会改自身 ⇒ 终值以本单回答所报为准。
