# impl-init-partial —— C 类第四批：初始化链／人格侧「部分实现」修正三条（不动数值 · 不新增写入口）

- 单号：`c-batch4`；执行：dev-core。骨架先落（本件＋`app/selfcheck/check-init-partial.mjs`），后改代码，再跑回归。
- 写域：`app/src/core/init/**`、`app/selfcheck/check-init-partial.mjs`、本件、`_tmp/c-batch4/**`；**未越界**（写域外文件一字未改）。
- 写入口纪律：`app/src/core/init/**` 内 `node:fs` 写 API 命中 **0**（`grep -cE "writeFileSync|mkdirSync" ` 两文件各 0）；新检件沿用既有惯例，只在「前置不满足」时 `process.exit(2)`，退出码 0/1/2 与 `check-init-s3.mjs` 同制。
- 数值纪律：本单**未改任何既有数值、未新增任何常量/阈值**；新落的只有**字符串键名与名单**（照抄数据件与设计件，逐条给原样句）。凡「未载」处留白，报告内标 `未取值`。
- 依据件（**只读**）：`app/reports/design-code-init-list.md`（IL 片：部分 13／未见 8）／`design-code-personality-class.md`（PL 片）／`design-code-pending-master.md` L88–L89（IL·RI 行）＋落点实件 `app/src/core/init/s3.mjs`／`s3-checks.mjs`／`app/data/init-s3-prototypes.json`／`app/reports/impl-init-s3.md`。
- 选条口径（**本单自定，非所有者口径**）：`三态＝部分实现` ∧ `判定＝修代码` ∧ `不需要新取值` ∧ `落点在本单写域内`。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 指纹（`sha256_16`＝前 16 位十六进制；写前一刻当场复算）

| 文件 | 行 | sha256_16 |
|---|---|---|
| `app/src/core/init/s3.mjs` | 84（原 52） | `26c12a7454c48414` |
| `app/src/core/init/s3-checks.mjs` | 111（原 89） | `3102c1b5f70acc30` |
| `app/selfcheck/check-init-partial.mjs`（新） | 94 | `ca930b58f4e47371` |

（本报告自身不在此表内自指；`app/data/init-s3-prototypes.json` 在本单只读、**未改**。）

## 〇、写域内的一处**口径自决**（如实报，请核验方优先看这一节）

条① 的**第一版**（`d1` 只认 `u/v`）会让**写域外**的既有检件 `app/selfcheck/check-init-s3.mjs:54–55` 变红（该处把原始值当 u/v 传：`d1({anx:0.5,avo:0.5},{u:0,v:0})`）。
本单**无权改写域外文件**，子会话也不能向所有者提问（`ask_user_question` 被运行时拒绝，如实记）。故**在写域内**把条① 落成：
**两式都收**（`u/v`＝归一化后；`anx/avo`＝原始值）**但整点必须同式**（缺键／多键／混填 ⇒ 抛错，不静默兜底）；`u/v` 式**按定义就是已归一化坐标**（不再二次归一化 —— 这正是原 `d1` 把 `{u:0,v:0}` 当 `[0,1]` 原始值再归一化、于是把「象限中心」读成 `−1` 的那处病）。
⇒ 写域外检件**行为不变**（实测仍 `exit 0`）。**「该不该让 `d1` 只认一式」属口径选择，本单不替所有者定。**

## 一、三条（改前 → 改后 ＋ 依据；「补」与「替换」分开写）

### 条① · `app/src/core/init/s3.mjs` `d1`（**替换**键名处理；`normalize`／`L1_IDS`／`boundaryU` 一字未改）
- **依据（原样句）**：`app/data/init-s3-prototypes.json` 的 `normalization` 逐字 `"form": "u = (anx - 0.5) / 0.5, v = (avo - 0.5) / 0.5"`；`axes` 逐字 `{"symbol":"x","paramIndex":5,"id":"aff_attach_anx"}`／`{"symbol":"y","paramIndex":6,"id":"aff_attach_avo"}`；`impl-init-s3.md` L19 逐字「`d1` 归一化欧氏（默认，已实现）」。
- **改前（原样句，原 `s3.mjs` L40–44）**：`export function d1(x, q) {`／`  if (!x || !q) throw new Error('d1 缺参数');`／`  const ux = normalize(x.anx);`／`  const vx = normalize(x.avo);` ⇒ **键名硬编码**，两轴 `symbol`（x／y）与 `id`（`aff_attach_anx`／`aff_attach_avo`）在代码里**无一处出现**。
- **改后（补）**：`POINT_KEY_FORMS`（两式＋出处）／`AXIS_KEY_MAP`（`x→u/anx`、`y→v/avo`）／`pointCoords(x, who)`（整点同式校验）；`d1` 改为经 `pointCoords` 取值。**`normalize` 的输入域仍是 [0,1]，未放宽**。
- **改前读数**（`_tmp/c-batch4/probe-orig-d1.mjs` 当场跑，改前件＝`_tmp/c-batch4/orig/src/core/init/s3.mjs`）：`{foo,bar}` ⇒ `normalize 输入越界：undefined`；混填 `{u:0.5,avo:0.5}` ⇒ 同一句；`{u:0,v:0}`（象限中心）⇒ 同一句（**被当成 [0,1] 的 0 再归一化＝−1**）⇒ **三类坏输入无法区分**。**改后**：三类各得具名报错（`键名不符`／`键名混填`），`{u:0,v:0}` ⇒ `0`。

### 条② · `app/src/core/init/s3-checks.mjs` ②段（**补**轴数与轴符号守卫；既有逐轴回查一字未改）
- **依据（原样句）**：数据件 `axes` 两行（同上）；`s3-checks.mjs` 原 L25 逐字「② 量纲：两轴取自 `parameters.json`，`rangeStatus` 必须 `documented`、区间 `[0,1]`、索引对得上」。
- **改前（原样句，原 `s3-checks.mjs` L26–27）**：`const axes = Array.isArray(data.axes) ? data.axes : [];`／`readings.axes = axes.map((a) => ...)` ⇒ **轴数 0／1 或 `symbol` 缺失时逐轴回查空转、无一条失败**。
- **改后（补）**：`AXIS_SPEC`（`symbol`／`paramIndex`／`id`／顺序照抄数据件）＋轴数不符、逐位不符两条断言。
- **读数**：改前 `axes: []` ⇒ `ok=true fails=[]`（**静默通过**）；改后 ⇒ `["轴数不符：设计 §2 写 2 轴（aff_attach_anx,aff_attach_avo），实得 0"]`。

### 条③ · `app/src/core/init/s3-checks.mjs` ⑥段＋①段（**补**未取值读数与 L1 坐标标记守卫）
- **依据（原样句）**：数据件四只 L1 逐字带 `"q": null, "qStatus": "未取值"`；`impl-init-s3.md` L24 逐字「阈值三项在册，**数值未取值**」；同件 L18 逐字「`q_i` 数值一个都没有 ⇒ 记 `未取值`」。
- **改前（原样句，原 `s3-checks.mjs` L80–L86）**：`readings.pending = ...` **只写在 `else`（B 未取值）分支里**；`q`／`qStatus` **无任何校验**。
- **改后（补）**：`readings.pending` 提到 ⑥ 段之前**始终计算**；新增 ① 段 `l1Pending` 与「q 无取值却无 `qStatus` 标记」断言。
- **读数**：改前四只 `q:null` 且 `qStatus` 全删 ⇒ `ok=true`（**静默通过**），`B` 给值时 `readings.pending` 为 `undefined`；改后 ⇒ 前者报「原型 secure 的坐标 q 既无取值也无「未取值」标记」，后者 ⇒ `["delta_proto","delta_assign"]`。

**数值申报**：本单新落标识符与键名**逐字取自**数据件 `init-s3-prototypes.json`（`u`／`v`／`x`／`y`／`aff_attach_anx`／`aff_attach_avo`）与 `impl-init-s3.md`。**未新增任何数值常量**；未取值项一律留白（`未取值`）。

## 二、断言与负控制（`app/selfcheck/check-init-partial.mjs`，新件；只读；被测＝写域内 `.mjs` 源件）

| 判据 | 正样本断言 | 负控制（**必须真报错**） |
|---|---|---|
| A（条①） | `d1({u:0,v:0},中心)===0`、`d1({anx:0.5,avo:0.5},中心)===0`、`pointCoords` 两式取值对 | NC1 混填 `{u:0.5,avo:0.5}` ⇒ 已红「键名不符」 |
| B（条②） | 数据件轴数＝2 且逐位对上 `symbol`／`id`／`paramIndex` | NC2 少一轴 ⇒ 已红「轴数不符」 |
| C（条③） | 三项阈值未取值都在读数名单里；四只 L1 的 `q` 未取值时带 `qStatus` | NC3 阈值名单清空 ⇒ 已红「阈值缺失」；NC4 四只 `qStatus` 全删 ⇒ 已红「既无取值也无「未取值」标记」 |

- **负控制探针自检**（防「断言空跑」）：NC2 失败 **1** 条（首条＝轴数不符）／NC3 **3** 条（首条＝阈值缺失）／NC4 **4** 条（首条＝qStatus 标记）⇒ 三条判据各自抓到自己的坏样本，不是被别的判据兜住。
- 条① 的负控制以**改前件对比**给出（§一 条① 读数）。

## 三、回归读数（本单当场跑；命令＋退出码＋末行）

| 命令 | 读数 |
|---|---|
| `$n app/selfcheck/check-init-partial.mjs` | `exit 0`；末行 `[check-init-partial] PASS｜轴 2 条／点键名两式 u/v+anx/avo：断言全过` |
| `$n app/selfcheck/check-init-s3.mjs`（**写域外既有件，回归用**） | `exit 0`；末行 `[check-init-s3] PASS｜原型 L1 4 只／距离 2 个：断言全过`（改前同一读数，**行为不变**） |
| `$n app/selfcheck/check-all.mjs` | `exit 0`；`{"total":58,"passed":44,"failed":0,"skipped":14,"exit":0,"failures":[]}` |
| 开工前基线（落骨架后、改码前） | `{"total":58,"passed":44,"failed":0,"skipped":14,"exit":0}`（与收工读数同） |

## 四、未决项（不自行定）

1. **条① 的口径**：`d1` 该只认一式还是两式（§〇）——本单选「两式、整点同式」，请核验方按越界或追认处理。
2. `q_i`（4 只原型坐标）／`B`／`δ_proto`／`δ_assign` —— 一律 `未取值`（沿用 `impl-init-s3.md` §5 的缺口清单，本单未动）。
3. L2 命名原型 10 只的**名称表**（数据件只登记 `count: 10` ＋ `source`，无逐个名）——属**未见**类，本单未落。
