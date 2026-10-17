# impl-miss-world8 —— 未见 211 · 世界（第八组）：落三条结构实现

> 单号：`miss-world8`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world8.mjs`、本件、`_tmp/miss-world8/**`｜**只改世界侧**。
> 口径：只落**结构**（字段名／形态／落点／结构句），**不动任何数值**；未载处一律不落（不发明）。**数值＝乙**：新增件里出现的数字只有落点 `§4.1`，逐字来自资产。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 件内指纹（`sha256sum`，末次落盘）：
> - `app/src/core/world/civ-rooms.ts` ＝ `88dcfeaf6370ae44f36e9c76e35c9bc54d10e7702f56dfe6d88455741584b624`
> - `app/src/core/world/orthogonal-sides.ts` ＝ `5eb3b23d155e66e2ba973f460187cd1e0360132f4fb7c74197c45e20c38e4853`
> - `app/src/core/world/library-status.ts` ＝ `2ea58e7ec2348f51c344c52bc1670fe51536242b51130c0f2a4a4646a5670a59`
> - `app/selfcheck/check-miss-world8.mjs` ＝ `d1033957344a845a15bd07ac1a5eee503916dfb0fee85b0257e7caa9e7bc51f6`
> 本件**自身**的 sha256 **不内嵌**（自指必然变动）；复算命令见 §4。

## 0 · 未见性核对（动手前先查，且**先质疑一轮**）

清单里标 `N` 的格**未必仍未见** —— 先质疑再选，三格被否掉：

| 先被质疑的格 | 检索 | 质疑结论 |
|---|---|---|
| WS §5.3 两维枚举 7×8＝56 | `grep -rn "56 种" app/src` | **已有落点**：`app/src/core/world/segment.ts:96` 明写「天气 7 × 昼夜 8 ＝ 56 组合」段落 ⇒ **不选** |
| WS §6.2 昼夜八段范围表 | `grep -rn "00:00–05:00" app/src` | **已有落点**：`app/src/core/world/daypart.ts:21`（`DAYPART_NAMES`）与 `:27`（`DAYPART_START_HOURS`）⇒ **不选** |
| WP 步骤四／五（事件池并集／天空共通项） | `grep -rn "mergeEventPool" app/src` | **已有落点**：`app/src/core/world/event-pool.ts`（他单）⇒ **不选** |

本单三条的未见性（动手前检索，**不是**只声明）：

| 条 | 检索 | 动手前命中 |
|---|---|---|
| A 人文侧三字段的形态／落点 | `grep -rn "屋内分区清单\|固定家具清单" app/src` | **0**（`app/src/core/world/preset-sides.ts:22` 只有**字段名清单** `CIV_SIDE_FIELDS`，无形态／落点） |
| B 正交切分 ＋ 唯一合看处 | `grep -rn "自由度不来自备选数量\|正交组的乘积\|必须合看" app/src` | **0** |
| C 标签库定位 ＋ 角色无关 | `grep -rn "角色无关\|不是规格" app/src` | 只命中 `app/src/core/compile/scope.ts`（讲 32 中三个框架常数，与标签库无关）⇒ 未见 |

清单口径：本单三条对应 `app/reports/design-code-pending-master.md` L78（`人文 rooms 屋内分区清单`）、L79（`组合＝拼接不是覆盖；步骤一/二（各取自己的字段）`）、L83（`§四`）三处（短引文为弱引文）。

## 1 · 三条（资产条款＋行号＋原样句 → 落点）

**A · `世界预设库.md` §六 人文侧三字段（`rooms`／`threshold`／`threshold_fixtures`）**
- 资产原样句：
  - `世界预设库.md` L84「| 二 | `rooms` | **屋内分区清单**,每条 = 名字 + 一句描述 | §4.1 屋内 |」
  - `世界预设库.md` L85「| 三 | `threshold` | **过渡空间** = 名字 + 一句描述 | §4.1 过渡空间 |」
  - `世界预设库.md` L86「| 四 | `threshold_fixtures` | **该空间里的固定家具清单** | §4.1 |」
- 落点（新增 `app/src/core/world/civ-rooms.ts`，**59 行**、零 import）：`:13` `CIV_ROOM_FIELDS`／`:16` `CIV_ROOM_SHAPES`／`:23` `CIV_ROOM_LANDINGS`／`:34` `assertCivRoomField`／`:41` `assertCivRoomEntry`／`:54` `assertCivRoomsSet`；桶 `app/src/core/world/index.ts:168–177`

**B · `世界预设库.md` §一／§二 正交切分 ＋ 唯一合看处（`threshold`）**
- 资产原样句：
  - `世界预设库.md` L21「**自由度不来自备选数量,来自两个正交组的乘积。**」
  - `世界预设库.md` L22「**四个自然 × 四个人文 = 十六种地方,而库里只有八个标签。**」
  - `世界预设库.md` L34「**切法就是设计者给的那四个字:自然 / 人文。而它们的边界正好是那道门。**」
  - `世界预设库.md` L38「| **管什么** | **门外** —— 她在外面看得见、感觉得到的一切 | **门内** —— 她住的那个地方本身 |」
  - `世界预设库.md` L39「| **对应世界系统的表** | `climate`(天气权重)· `scenery`(远景/水面/开阔地面) | `regions`(屋内分区/过渡空间/固定家具) |」
  - `世界预设库.md` L40「| **对应的生活面** | **天气、潮汐、季节、她能看见的远景** | **房间、家具、她走动的那一小块地方** |」
  - `世界预设库.md` L41「| **事件池** | **自然类** —— 落雨、涨潮、鸟、霜 | **人文类** —— 有人来过、东西坏了、一封信 |」
  - `世界预设库.md` L43「> ### ⚠️ 而两者在**一处**必须合看:过渡空间」
  - `世界预设库.md` L45「> **它是门 —— 人文环境给它名字与家具,自然环境给它"它面对着什么"。**」
  - `世界预设库.md` L47「> **所以 `threshold` 的最终形态由组合决定,不由任何一组单独决定。**」
- 落点（新增 `app/src/core/world/orthogonal-sides.ts`，**48 行**、零 import）：`:15` `SIDES`／`:18` `PRODUCT_FREEDOM_RULE`／`:19` `PRODUCT_COUNT_RULE`／`:20` `SIDE_BOUNDARY_RULE`／`:23` `SIDE_ROWS`（四行 × 两侧）／`:30` `THRESHOLD_SHARED_RULE`／`:31` `THRESHOLD_OWNER_RULE`／`:32` `THRESHOLD_FINAL_RULE`／`:35` `assertThresholdNeedsBoth`／`:43` `assertSideName`；桶 `index.ts:178–189`

**C · `世界标签库.md` §四 本文状态（库／不是规格／角色无关）**
- 资产原样句：
  - `世界标签库.md` L297「| **它是什么** | **库** —— 自然四标签 + 人文四标签,字段填满;**十六种组合全写** |」
  - `世界标签库.md` L298「| **它不是什么** | **不是规格** —— 规格见 [世界预设库](世界预设库.md) |」
  - `世界标签库.md` L299「| **角色无关** | ✅ 全部条目与"她是谁"无关 |」
- 落点（新增 `app/src/core/world/library-status.ts`，**46 行**、零 import）：`:12` `LIBRARY_STATUS_KEYS`／`:15` `LIBRARY_IS`／`:16` `LIBRARY_IS_NOT`／`:17` `IDENTITY_FREE`／`:20` `assertLibraryStatus`／`:35` `assertIdentityFree`；桶 `index.ts:190–199`

A 的 3 处、B 的 10 处、C 的 3 处行号由机检 A4／B1–B3／C2 **逐行**钉住（读该行、断言该格**逐字命中**），另 A2／A3 按**整格相等**核对（剥 Markdown 记号后）。

## 2 · 改前 → 改后（**补**与**替换**分开记）

- **A**：改前＝`rooms`／`threshold`／`threshold_fixtures` **只出现在** `app/src/core/world/preset-sides.ts:22` 的字段名清单里（引 L110 步骤二），WP L84–L86 的**形态与落点 0 命中**。
  **补**（新件）：三字段名逐字同序 ＋ 形态逐字 ＋ 落点逐字 ＋ 字段名守卫 ＋ 条目形状守卫（`rooms`／`threshold` 每条＝名字＋一句描述两格非空）＋ 三字段块守卫（齐三、不得少、不得多）。
  **未落**：分区名、家具名、描述文本（`世界标签库.md` §二 的内容属**库**）。L86 只称「清单」、**未载**条目形状 ⇒ 家具条目只校验「非空字符串」，**此为我方收窄口径**（见 §5 未决项 1），**不是我方能裁的口径**。
- **B**：改前＝「正交组的乘积」「必须合看」「由组合决定」三条在 `app/src` **0 命中**。
  **补**（新件）：三条结构句逐字 ＋ 两侧对照表四行（每行两侧各一列，逐字）＋ 合看三句逐字 ＋ `assertThresholdNeedsBoth`（任一侧缺 ⇒ 真抛，引 L47）＋ `assertSideName`（只认 自然／人文）。
  **未落**：门内外的**内容**（落雨／涨潮／鸟／霜／有人来过／一封信 等属角色实例）**只作 L41 那一行原文引用**，**不落成数据**；`SIDE_ROWS` 的 `item` 列是行名（管什么…），**数值列不存在**（该表本无数值列）。
- **C**：改前＝`角色无关`／`不是规格` 在 `app/src` 只命中 `compile/scope.ts` 的**另一件事**（框架常数）。
  **补**（新件）：六个状态键逐字同序 ＋ 三条状态句逐字 ＋ `assertLibraryStatus`（缺键／多键／空值／「角色无关」改字 ⇒ 各真抛）＋ `assertIdentityFree`（条目含**调用方给的**身份标记 ⇒ 真抛）。
  **未落**：L300「加权」那一行的**取值**（1–5 权重、`civ_share` 占比属数值面）、L301 上游／下游两键的**链接文本**（键名落、值只作调用方输入）。
- **一处「追加」而非「替换」**：`app/src/core/world/index.ts` **追加** 32 行导出（原 171 → 203 行；第 168–199 行新增，原有导出一字未改、未删；判据 D4 断言原导出仍在）。
- **未新增写入口**：三件**零 import、零写路径**（无 `fs`、无 `writeFileSync`、无 `process.stdout`；判据 D1）—— 仍恰 5 条写入口（`check-code-health.mjs` 判据 6 的对象未被触碰）。
- **本单未跑 tsc 的 emit 路径**：本单 tsc 一律带 `--noEmit`（见 §4），**本单命令不写 dist**。

## 3 · 断言 ＋ 负控制（**≥2，且必须真报错**）

机检件＝`app/selfcheck/check-miss-world8.mjs`（**零写操作／零子进程** ⇒ 总闸不跳过它）。**被测对象＝源件 `.ts`**（node 类型擦除直读；本单**未自建 dist**）。

| 判据 | 断言 | 读数 |
|---|---|---|
| A1 | 三字段逐字同序 | PASS（3 字段） |
| A2 | 三条形态**整格相等**对 L84–L86 第三列 | PASS（3/3） |
| A3 | 三条落点**整格相等**对 L84–L86 第四列 | PASS（3/3） |
| A4 | 资产 `世界预设库.md:84/85/86` 原样句**按行在位** | PASS（3/3） |
| A5 | `rooms`／`threshold` 条目两格：合法不抛；单格／空格／三格 ⇒ **真抛** | PASS |
| A6 | `threshold_fixtures` 条目：非空不抛；空串 ⇒ **真抛** | PASS |
| A7 | 三字段块：齐三不抛；缺一 ⇒ **真抛**；多一（`events_civ`）⇒ **真抛** | PASS |
| A8 | 未知字段名（`contents`）⇒ **真抛** | PASS |
| B1 | 三条结构句逐字对 L21／L22／L34 | PASS |
| B2 | 四行两侧逐字对 L38–L41（4 行 × 两侧＝8 处） | PASS |
| B3 | 合看三句逐字对 L43／L45／L47 | PASS |
| B4 | `threshold` 须两组共同决定：两侧齐不抛；任一侧空 ⇒ **真抛** | PASS |
| B5 | 组名守卫：`自然`／`人文` 不抛；`门外` ⇒ **真抛** | PASS |
| C1 | 六键逐字同序 | PASS（6 键） |
| C2 | 三条状态句逐字对 L297／L298／L299 | PASS |
| C3 | 状态表：合法不抛；缺键／多键／空值／「角色无关」改字 ⇒ **各真抛** | PASS |
| C4 | 角色无关：干净条目不抛；含标记 ⇒ **真抛**；标记清单空 ⇒ **真抛** | PASS |
| D1 | 三件零 import、零写路径 | PASS（3/3） |
| D2 | 22 个新增导出名在 `app/src` 内**各只有一处定义** | PASS（22/22） |
| D3 | 数据位零数字（字段名／组名／状态键／形态与结构句；`§4.1` 落点逐字豁免） | PASS（4 组） |
| D4 | 桶导出在位且**原导出未被删**（`OUTDOOR_KINDS`／`LIVING_ZONES`／`INTERACTION_KINDS` 仍在） | PASS（3 名在桶） |

**负控制（5 例 · 在沙盒副本上跑同一个检验脚本，必须真报错）**：驱动器 `_tmp/miss-world8/run-nc.mjs`（拷三件进 `_tmp/miss-world8/sandbox-N/app/src/core/world/`，注入一处错，用 `MISS_WORLD8_SRC` 重跑）。

| 注入 | 期望 | 实测 |
|---|---|---|
| NC-0 未注入（正控制） | PASS | 退出码 **0**；失败判据＝无 |
| NC-1 `rooms` 形态丢掉「每条 = 名字 + 一句描述」 | FAIL | 退出码 **1**；`FAIL A2` |
| NC-2 `threshold` 改由单一组决定 | FAIL | 退出码 **1**；`FAIL B3` |
| NC-3 「角色无关」翻成「有关」 | FAIL | 退出码 **1**；`FAIL C2` |
| NC-4 人文侧少一个字段（删 `threshold_fixtures`） | FAIL | 退出码 **1**；`FAIL A1,A6,A7` |

## 4 · 跑了什么（命令 ＋ 退出码）

$n ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`；命令均在工作区根执行。

| 命令 | 退出码 | 尾部 |
|---|---|---|
| `& $n app/selfcheck/check-miss-world8.mjs` | **0** | `[check-miss-world8] total=21 failed=0` |
| `& $n _tmp/miss-world8/run-nc.mjs` | **0** | `OK NC-4 … 退出码=1(期望 1) 失败判据=A1,A6,A7` / `[run-nc] cases=5 bad=0` |
| `& $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js --noEmit -p app/tsconfig.build.json` | **0** | （无输出；**加了 `--noEmit`**：按全批约束本单不自建 dist） |
| `& $n _tmp/miss-world8/verify-my-citations.mjs` | **0** | `[verify-my-citations] files=5 total=… bad=0` |
| `sha256sum app/reports/impl-miss-world8.md` | **0** | 本件指纹复算（自指 ⇒ 每次改件后值变） |
| `test -s app/reports/impl-miss-world8.md` | **0** | 本件非空 |

**引用自查为什么不是 `app/selfcheck/check-citations.mjs`**：那一件**会写** `app/reports/citation-audit.md`，**落在本单写域之外**（写域见件首）⇒ 改用 `_tmp/miss-world8/verify-my-citations.mjs`：**同一套引用口径**（`文件名.md` ＋ `L/第/:` ＋ 行号 ＋ 「引文」，剥空白后逐字命中），只扫**本单五件**（报告 ＋ 三源件 ＋ 机检件）、**零写操作**。如实申报：全批若有其它单跑官方那件，以官方件为准。

（未跑 `docs`／总闸一类长命令；重建交由全批重建单。）

## 5 · 未决项（不裁）

1. **A 的家具条目形状＝我方收窄口径**：L86 只称「该空间里的固定家具清单」、**未载**每条的形状；本件对 `threshold_fixtures` 条目只要求「非空字符串」。**这一收窄是否即所有者要的读法，本单不裁。**
2. **A 的落点串形**：第四列 `§4.1 屋内`／`§4.1 过渡空间`／`§4.1` 三格逐字落（含末格**无后缀**这一原样），落点是否要与 `living-space.ts` 的 `LIVING_ZONES` 对齐成同一套名字，**本单不裁**。
3. **B 的 `SIDE_ROWS` 形状**：把 L38–L41 四行落成「行名 ＋ 两侧列」的**我方形状**（资产是四列 Markdown 表）；该形状是否即所有者要的，**本单不裁**。
4. **B 的合看判据面**：`assertThresholdNeedsBoth` 只判「两侧都非空」，**已载**的只有 L47 那句（「由组合决定，不由任何一组单独决定」）；「怎么合成最终形态」资产**未载** ⇒ **不落**，本单不裁。
5. **C 的「角色无关」判据面由调用方给**：本件**不发明**身份标记词表（`assertIdentityFree` 的 `identityMarkers` 由调用方传，清单空 ⇒ 真抛）。该判据面是否即所有者要的，**本单不裁**。
6. **C 的「角色无关」值须逐字等于 L299 那一句**（含 `✅`）—— 这是**我方**对「键值」的绑定，资产未写「不许改文案」；如此绑定是否过紧，**本单不裁**。
7. **C 未落 L300／L301 的值**（1–5 权重、`civ_share`、上下游链接）—— 属**数值面／库内容**，不属本单「不需取值」的三条，**本单不落**。
8. **扫描面声明**：D2 只扫 `app/src/**/*.ts`；**未覆盖** `app/dist/**`、`harness/**`、`team/**` ⇒ 本件只声明扫描面，**不做「全系统不存在」的断言**。
9. **重建**：本单按全批约束**未自建 dist**（tsc 一律 `--noEmit`）；类型侧以 `--noEmit` 跑通（退出码 0）。**最终以全批重建单产物为准**，本单不认领。
