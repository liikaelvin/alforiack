# impl-miss-world7 —— 未见 211 · 世界（第七组）：落三条结构实现

> 单号：`miss-world7`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world7.mjs`、本件、`_tmp/miss-world7/**`｜**只改世界侧**。
> 本件指纹：`sha256 = cb5b3d7d69c9eb380c880e6d2d8fbae9817d802ae54140ca3338793fb0724fa4`（**写本行之前**的一次落盘值；自指后必然变动 ⇒ 复算请以末次落盘为准）。
> 口径：只落**结构**（名单／字段名／记号／禁令），**不动任何数值**；未载处一律不落（不发明）。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 判据来源（逐字）：
> - `世界系统.md` L187「### 乙 · 时段(昼夜八段)」；L189「它调的是清醒程度和话的长短。」（该行原句在**嵌套引号内**，此处只引后半段，见 §1）
> - `世界系统.md` L191「| 时段 | 唤醒基线 | 句长 | 自我暴露 |」；L193「| **凌晨**(00–05) | **↓↓** | **↓** | **↑** |」；L199「| **夜晚**(19–22) | **↓** | —— | —— |」
> - `世界系统.md` L535「### 落点:**见 2.4 乙**」；§6.2 范围表 L526–L533（八段名，机检 A4 逐行读）
> - `世界预设库.md` L59「| 三 | `distant` | 一条描述 —— **远处地形** | §4.2 远景 |」；L60「| 四 | `water` | 一条描述 —— **水面**;可为"无" | §4.2 水面 |」；L61「| 五 | `ground` | 一条描述 —— **开阔地面** | §4.2 开阔地面 |」；L62「| 六 | `season_hint` | **起始季节倾向** | 定 `h₀` 落在年内哪一段 |」
> - `世界标签库.md` L32「**`water`** —— 水面:**有**,而且很大。」；L60「**`water`** —— 水面:**无。**」；L61「潮汐那一条将从感知层抓取面上消失。」；L22「| `season_hint` | **四季温和**,温差小 |」；L52「| `season_hint` | **四季分明**,温差大 |」；L81「| `season_hint` | **昼短夜长**;冬季极长 |」；L109「| `season_hint` | **四季都有**,但温差随时段变 |」

## 0 · 未见性核对（动手前先查）

- **A §2.4 乙 昼夜八段调制表**：`grep -rn "唤醒基线" app/src app/data --include=*.ts --include=*.json` ⇒ 动手前**唯一命中** `app/src/core/world/daypart.ts:11` 的**说明注释**（「调制度量……是另一档」），**无表、无守卫** ⇒ 未见。
- **B 自然侧三可视字段 ＋ 水面可为「无」**：同法检索 `distant`／`ground`／`水面` ⇒ 动手前 `app/src` 命中＝`preset-sides.ts`（WP **L109 的字段归属**清单）与 `outdoors.ts`（WS §4.2 的**外景四类**），**WP L59–L61 的字段名／形态／落点与 WT「无」的后果 0 命中** ⇒ 未见。
- **C `season_hint` 四值**：`grep -rn "四季温和" app/src app/data` 与 `grep -rn "昼短夜长" app/src app/data` ⇒ 动手前**均 0 命中** ⇒ 未见。
- **公开待处置清单**里的三条为什么本件不选：`app/reports/design-code-pending-master.md` L74 里的 `L141~L144` 那一格（§2.3.1 感知层读角色状态只有两项，**已由 `impl-miss-sense.md` 承接**，故本件不重复）；§6.3 三层——资产 `世界系统.md` L548「这一层是感知层的职责」⇒ 归属感知层，**不在本单写域**；§9.5 五类——落点＝`app/src/core/protection/god-behavior.ts`，**不在本单写域**。本件**不落**它们。
- **清单口径**：本件三条对应 `app/reports/design-code-pending-master.md` L74「昼夜八段调制表」、L78「distant 远处地形」、L81「season_hint 四值」三格（**逐字命中为弱引文，短引文**）。

## 1 · 三条（资产条款＋行号＋原样句 → 落点）

**A · WS §2.4 乙：昼夜八段调制表（只记号、无幅度）**
- 资产原样句：`世界系统.md` L187「### 乙 · 时段(昼夜八段)」；`世界系统.md` L189「它调的是清醒程度和话的长短。」；`世界系统.md` L191「| 时段 | 唤醒基线 | 句长 | 自我暴露 |」；`世界系统.md` L193「| **凌晨**(00–05) | **↓↓** | **↓** | **↑** |」；`世界系统.md` L199「| **夜晚**(19–22) | **↓** | —— | —— |」；`世界系统.md` L535「### 落点:**见 2.4 乙**」
- 落点：`app/src/core/world/daypart-modulation.ts`：`:11` `DAYPART_MODULATION_LANDING`／`:14` `DAYPART_MODULATION_COLUMNS`／`:17` `MODULATION_MARKS`／`:20` `ModulationMark`／`:23` `DaypartModulationRow`／`:29` `DAYPART_MODULATION_ROWS`／`:40` `DAYPART_MODULATION_ROW_COUNT`／`:46` `assertDaypartModulation`；桶导出 `app/src/core/world/index.ts:141–149`

**B · WP §六 ＋ WT §一：自然侧三可视字段（`distant`／`water`／`ground`）与「水面可为无」**
- 资产原样句：`世界预设库.md` L59「| 三 | `distant` | 一条描述 —— **远处地形** | §4.2 远景 |」；`世界预设库.md` L60「| 四 | `water` | 一条描述 —— **水面**;可为"无" | §4.2 水面 |」；`世界预设库.md` L61「| 五 | `ground` | 一条描述 —— **开阔地面** | §4.2 开阔地面 |」；`世界标签库.md` L32「**`water`** —— 水面:**有**,而且很大。」；`世界标签库.md` L60「**`water`** —— 水面:**无。**」；`世界标签库.md` L61「潮汐那一条将从感知层抓取面上消失。」
- 落点：`app/src/core/world/nature-visuals.ts`：`:10` `NATURE_VISUAL_FIELDS`／`:13` `NatureVisualField`／`:16` `NATURE_VISUAL_SHAPE`／`:19` `NATURE_VISUAL_LANDINGS`／`:24` `WATER_MAY_BE_ABSENT`／`:27` `WATER_ABSENT_RULE`／`:30` `assertNatureVisuals`／`:49` `waterPresence`；桶导出 `app/src/core/world/index.ts:150–159`

**C · WT §一 ＋ WP §六：`season_hint` 四值**
- 资产原样句：`世界标签库.md` L22「| `season_hint` | **四季温和**,温差小 |」；`世界标签库.md` L52「| `season_hint` | **四季分明**,温差大 |」；`世界标签库.md` L81「| `season_hint` | **昼短夜长**;冬季极长 |」；`世界标签库.md` L109「| `season_hint` | **四季都有**,但温差随时段变 |」；`世界预设库.md` L62「| 六 | `season_hint` | **起始季节倾向** | 定 `h₀` 落在年内哪一段 |」
- 落点：`app/src/core/world/season-hints.ts`：`:18` `SEASON_HINTS`／`:21` `SeasonHint`／`:24` `SEASON_HINT_SET_SIZE`／`:27` `SEASON_HINT_ROLE`／`:30` `SEASON_HINT_LANDING`／`:33` `assertSeasonHint`；桶导出 `app/src/core/world/index.ts:160–167`

上述 A 的 6 处、B 的 6 处、C 的 5 处行号由机检 A9／B3／C2 **逐行钉住**（读该行、断言含原样串）——不是只 grep 全文。

## 2 · 改前 → 改后（**补**与**替换**分开记）

- **A**：改前＝`唤醒基线` 在 `app/src` **只出现在 `daypart.ts:11` 的注释里**（§0 检索），**无表、无守卫**。
  **补**（新件 `daypart-modulation.ts`，**60 行**、零 import、零数值）：三列名逐字同序 ＋ 记号词表（`↓↓`／`↓`／`↑`／`——`，**只由 L193–L199 出现过者归纳**）＋ **七行逐字同序**（`上午 / 中午` 按资产原样保留为**合并行**，不拆、不换序）＋ 表守卫（行数／时段列同序／记号在词表内）。
  **未落**：**任何幅度**（资产未载；`daypart.ts` 文件头已登记「调制度量属另一档、承接形状未定」）与**任何调制函数**；记号位一旦出现数字 ⇒ **真抛**（判据 A7）。
- **B**：改前＝`distant`／`water`／`ground` 只出现在 `preset-sides.ts` 的 **L109 字段归属**清单里，WP L59–L61 的**形态／落点**与「无」的后果 **0 命中**。
  **补**（新件 `nature-visuals.ts`，**53 行**，零 import）：三字段名逐字同序 ＋ 形态「一条描述」＋ 三条落点（`§4.2 远景`／`§4.2 水面`／`§4.2 开阔地面`）＋ 三字段守卫 ＋ 水面「有／无」判读（`waterPresence`，`无。`→`无`）。
  **未落**：各标签的**描述内容**（「地平线很低」等，属世界内容）**一律不落**；「水面状态如何随天气变」的**折算面**资产未载 ⇒ 不落。
- **C**：改前＝四值名在 `app/src`＋`app/data` **0 命中**。
  **补**（新件 `season-hints.ts`，**37 行**，零 import）：四个类别名逐字同序 ＋ 计数不变量 ＋ 作用句（`起始季节倾向`）与落点句 ＋ 四值守卫（未知名真抛）。
  **未落**：每个标签的补充句（「温差小」等）与「→ `h₀` 落年内哪一段」的**折算**（资产未载）。
- **一处「追加」而非「替换」**：`app/src/core/world/index.ts` **追加** 27 行导出（原 144 → 171 行；第 141–167 行新增，原有导出一字未改、未删；判据 D4 断言原导出仍在）。
- **未动数值**：三件**零数值常量**（A 的 `DAYPART_MODULATION_ROW_COUNT = 7` 是**行数不变量**——资产 L193–L199 恰七行；跨度 `00–05` 等是**资产时刻文本**，逐字带引号；判据 D3 断言**数据位（记号／字段名／落点／倾向名）0 命中数字**）。
- **未新增写入口**：三件**零 import、零写路径**（无 `fs`、无写函数、无 `Date.now`、无定时器）——仍恰 5 条写入口（`check-code-health.mjs` 判据 6 的对象未被触碰）。
- **本单未跑 tsc 的 emit 路径**：本单跑的 tsc 一律带 `--noEmit`（见 §4），**本单命令不写 dist**。**观察（非本单所写，归属未证）**：`ls -l app/dist/core/world/` 显示整目录产物同一时刻 21:18:08 被重写，其中含 `daypart-modulation.js`／`nature-visuals.js`／`season-hints.js` 三件，且 `grep -c "assertDaypartModulation\|assertSeasonHint" app/dist/core/world/index.js` ＝ 2 ⇒ **另有他方跑过整包构建**（全批重建单或并行单）；**本单不认领该产物、也不做「产物正确」的断言**（重建与验收以全批重建单为准）。

## 3 · 断言 ＋ 负控制（**≥2，且必须真报错**）

机检件＝`app/selfcheck/check-miss-world7.mjs`（**零写操作／零子进程** ⇒ 总闸不跳过它）。
**被测对象＝源件 `.ts`**（node 类型擦除直读；本单**未自建 dist**）。

| 判据 | 断言 | 读数 |
|---|---|---|
| A1 | 三列逐字同序 ＋ 记号词表逐字同序 | PASS |
| A2 | 七行时段列逐字同序 ＋ 行数常量 7 | PASS |
| A3 | 七行**逐行**对资产 L193–L199 钉住（时段＋跨度＋三个记号） | PASS（7/7） |
| A4 | 表体展开（`上午 / 中午` 拆成两段）＝§6.2 八段名（读 L526–L533） | PASS（8 段） |
| A5 | 合法表 ⇒ 不抛 | PASS |
| A6 | 未知记号（`↑↑`）⇒ **真抛** | PASS |
| A7 | 记号位填数字（`↓2`）⇒ **真抛**（文案含「未给幅度」） | PASS |
| A8 | 少一行（6 行）⇒ **真抛** | PASS |
| A9 | 资产 `世界系统.md:187/189/191/193/199/535` 原样句**按行在位** | PASS（6/6） |
| A10 | 落点句逐字（L189） | PASS |
| B1 | 三字段逐字同序 | PASS |
| B2 | 形态 ＋ 三条落点逐字（WP L59–L61 第三／四列） | PASS |
| B3 | 资产 `世界预设库.md:59/60/61/62`＋`世界标签库.md:32/60/61` 按行在位 | PASS（6/6） |
| B4 | 水面「有／无」判读三类正文各一（`无。`／`有,而且很大。`／`有,且长时间是固体的。`） | PASS（3/3） |
| B5 | 空描述 ⇒ **真抛** | PASS |
| B6 | 合法三字段块（含 `water: '**无。**'`）⇒ 不抛 | PASS（2/2） |
| B7 | 多字段（`sky`）／缺字段（`ground`）／空描述 ⇒ **各真抛** | PASS |
| B8 | 「可为"无"」＋「无的后果」两句逐字在位 | PASS |
| C1 | 四值逐字同序 ＋ 计数 4 | PASS |
| C2 | 资产 `世界标签库.md:22/52/81/109`＋`世界预设库.md:62` 按行在位 | PASS（5/5） |
| C3 | 合法四值 ⇒ 不抛 | PASS |
| C4 | 未知名（`四季如春`）⇒ **真抛** | PASS |
| C5 | 作用＋落点两句逐字（WP L62） | PASS |
| D1 | 三件零 import（自足） | PASS（3/3） |
| D2 | 22 个新增导出名在 `app/src` 内**各只有一处定义** | PASS（22/22） |
| D3 | 数据位零数字（记号／字段名／落点／倾向名） | PASS（4 组） |
| D4 | 桶导出在位且**原导出未被删**（`OUTDOOR_KINDS`／`LIVING_ZONES`／`INTERACTION_KINDS` 仍在） | PASS（4 名在桶） |

**负控制（5 条 · 在沙盒副本上跑**同一个**检验脚本，必须真报错）**：驱动器 `_tmp/miss-world7/run-nc.mjs`（拷三件进 `_tmp/miss-world7/sandbox-N/app/src/core/world/`，注入一处错，用 `MISS_WORLD7_SRC` 重跑）。

| 注入 | 期望 | 实测 |
|---|---|---|
| NC-1 `清晨` 唤醒基线 `↑`→`↑2`（记号位填数字） | FAIL | 退出码 **1**；`FAIL A3,A5,D3` |
| NC-2 表体删「夜晚」行 | FAIL | 退出码 **1**；`FAIL A2,A4,A5,A6,A7` |
| NC-3 可视字段多一个（加 `sky`） | FAIL | 退出码 **1**；`FAIL B1,B6,B7` |
| NC-4 「无」的后果句被改（潮汐那条不再消失） | FAIL | 退出码 **1**；`FAIL B8` |
| NC-5 第四值改名（`四季都有`→`四季如春`） | FAIL | 退出码 **1**；`FAIL C1,C3,C4` |

## 4 · 跑了什么（命令 ＋ 退出码）

| 命令 | 退出码 | 尾部 |
|---|---|---|
| `& $n app/selfcheck/check-miss-world7.mjs` | **0** | `[check-miss-world7] total=27 failed=0` |
| `& $n _tmp/miss-world7/run-nc.mjs` | **0** | `[run-nc] cases=5 bad=0` |
| `& $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js --noEmit -p app/tsconfig.build.json` | **0** | （无输出；**加了 `--noEmit`**：按全批约束本单不自建 dist） |
| `& $n _tmp/miss-world7/verify-my-citations.mjs` | **0** | `[verify-my-citations] report=app/reports/impl-miss-world7.md total=26 bad=0` |
| `test -s app/reports/impl-miss-world7.md` | **0** | 本件非空 |

`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`；命令均在工作区根执行。
**引用自查为什么不是 `app/selfcheck/check-citations.mjs`**：那一件**会写** `app/reports/citation-audit.md`，**落在本单写域之外**（本单写域见件首）⇒ 改用 `_tmp/miss-world7/verify-my-citations.mjs`：**同一套引用口径**（`文件名.md` ＋ `L/第/:` ＋ 行号 ＋ 「引文」，剥空白后逐字命中），只扫**本件**、**零写操作**。如实申报：全批若有其它单跑官方那件，以官方件为准。
（未跑 `docs`／总闸一类长命令；重建交由全批重建单。）

## 5 · 未决项（不裁）

1. **A 的「承接形状」仍待裁**：本件只落**记号表**（资产原样），**未落**幅度与调制函数；`daypart.ts` 文件头与 `design-diff-world.md` #10／#14 记的「调倾向的承接形状未定、宜与情绪模块合裁」**本单不裁**。
2. **A 的行形**：资产表体是**7 行**而 §6.2 是**8 段**（`上午 / 中午` 合并成一行、`深夜` 排在第二行）⇒ 本件**照抄行形**（判据 A4 用「拆 `/` 后集合相等」核对，不改序）；这一行形是否即所有者要的形状，**本单不裁**。
3. **B 的「无」判读面**：`waterPresence` 以「剥 Markdown 记号后首字是否 `无`」判定，**资产只给两类正文、未给判定面** ⇒ 该读法＝**我方推演**（代码注释已标注），**本单不裁**。
4. **B 的两套名字**：资产同时用 `distant`／`water`／`ground`（WP L59–L61）与「远景／水面／开阔地面」（WS §4.2 四类中的三类）两套名字；本件两套都逐字落，**两套的对应关系**是否即所有者口径，**本单不裁**。
5. **C 的折算面未落**：`世界预设库.md` L62 第三／四列（「**起始季节倾向**」与「定 `h₀` 落在年内哪一段」两格）只作**逐字常量**落；两格之间怎么折算，资产未载 ⇒ **不落**。
6. **四值是否可增删**：资产**未写**「`season_hint` 四值不许增删」（对比 `世界标签库.md` L13「**集合不许增删**」只针对天气）⇒ 本件守卫只拦**四值之外**、**不宣称**集合封闭；这一差异**本单不裁**。
7. **扫描面声明**：D2 只扫 `app/src/**/*.ts`；**未覆盖** `app/dist/**`、`harness/**`、`team/**` ⇒ 本件只声明扫描面，**不做「全系统不存在」的断言**。
8. **重建**：本单按全批约束**未自建 dist**（本单 tsc 一律 `--noEmit`，见 §2 末条）；类型侧以 `--noEmit` 跑通（退出码 0）。盘上 dist 已出现三件产物（21:18:08 整目录重写，**非本单命令所写、归属未证**）⇒ **最终以全批重建单产物为准**，本单不认领。
