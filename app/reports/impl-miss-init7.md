# impl-miss-init7 —— 未见211 · 初始化/人格（第七组）：落三条结构实现

> 单号 `miss-init7`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init7.mjs`、本件、`_tmp/miss-init7/**`｜**只改初始化侧**。
> 口径：只落**形状／必填性／真抛**，**不动数值**；资产未裁处一律**真抛**，不发明默认值。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价／不影响别处」一类断言。
> 绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（`sha256_16`；行数为 `wc -l` 口径＝按 `\n` 切）

| 文件 | 字节 | 行 | `sha256_16` |
|---|---|---|---|
| `app/src/core/init/world-preset-products.ts`（新） | 7242 | 120 | `27f7fdd7617fac93` |
| `app/selfcheck/check-miss-init7.mjs`（新） | 8476 | 169 | `f4b13e97679704b2` |

计法原样：`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' lines='+b.toString('utf8').split('\n').length+' sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+process.argv[1])" <文件>`

- **只新增、未改既有件**（`ls -la` 观测量）：`core/init/` 下 12 件旧的 mtime 均为 2026-10-16 21:18 及更早；本单只多出 `world-preset-products.ts`（mtime `22:45`）。本单**未触碰** `core/world/**`、`core/persona/**`、`core/compile/**`（他单写域）。
- **未新增写入口**：`app/src/adapters/ui-api.ts:100` 逐字仍为
  `['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn']`；
  `check-code-health.mjs` 本轮自打「⑥ 写入口恰 5 条 — 条数=5;期望=5」**PASS**。本单两件**零 import、零 I/O**（源件无 `import`；机检件只读文件）。
- **未自建 dist**（按全批约束）：本单**未跑** `tsconfig.build.json`；类型检查走 `app/tsconfig.json`（`noEmit`）；机检件读 `src` 源（`transpileModule` 去型别），不读 `dist`。

## 1 · 选条口径与「与历批不重复」核对（先查后写）

- 依据件（**只读**）：波4 切片 `design-code-init-list.md` L19–L46（IL 三态表）＋对账格 `design-code-pending-master.md` L87–L88（IL 行 `P 13／N 8`）＋资产直读 `初始化清单.md` L70–L87。
- 选条口径（**本单自定，非所有者口径**）：态＝**对账格上无代码落点的那一半**（波4 切片记「`app/src` **0 命中**」）∧ **不需要新取值** ∧ 落点在本单写域（`core/init/**`）∧ **与历批不重复**。
- 不重复核对（历批报告 + `app/src` 检索）：
  - `miss-init`（`core/persona/**` 三件）／`miss-init2`（IL `L78`／`L190~L202`／`L151`）／`miss-init3`（IL `L340·L348` 等）／`miss-init4`（IL `L386~L392` 等）／`miss-init6`（IL `L95`／`L127`／`L131·L266~L271`）／`miss-init-world`（IL `L284~L295`）／`miss-world2`（IL `L37·L70`／`L81`）⇒ **本单都不取**；
  - 本单三条＝**IL 行 §3.2 的 `L79`／`L82`／`L83`**：历批报告与 `app/src` 均**无**「预设库＝一套三件」「住所＋过渡空间＝恰两件」「景观配置＝住所之外」的落点。
- 动手前检索（本单口径，记读数）：`预设库` 在 `app/src` 命中＝**引文/注释**（`ui-api-debug-dict.ts:55`、`compile/world.ts:32,39`、`init/world-seed.ts:5`、`core/world/*` 的出处行）——**无一处**是「一个预设给出一套三件」的判据；`区域配置`／`景观配置`／`天气集合` 三词 `app/src`＋`app/data` **各 0 命中**。
- **状态如实登记（不当"未见"用）**：对账格 IL 行原文为 `L82~L84︱P｜§3.2 区域配置／景观配置／天气集合｜src/`——该格标 **P（部分）**，波4 切片 L21 记「部分：世界两维（`env_nature`／`env_civ`）落 `ui-api-mobile-form.ts:42–43`…**区域表／景观表／天气集合**在 `app/src` **0 命中**」⇒ 本件落的是该格**「无代码落点」的那一半**。`L79`（预设库那行）在 IL 表里**无独立挂账行** ⇒ 本件按 L79 原样句落点，如实标为**补格**。**是否认可这种选条，由所有者裁**（见 §5-1）。

## 2 · 逐条：改前 → 改后 ＋ 依据（文件＋行号＋原样句）

### 条目 1｜§3.2「**预设库**」＝每个预设给出**一套三件**（**补** `core/init/world-preset-products.ts`）

- 依据（原样句）：`初始化清单.md` L79「| **预设库** | **几个预设**,每个预设给出一套区域 / 景观 / 天气集合 |」；
- 链上位置：`初始化清单.md` L70「用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)」；
- 预设名**未定**：`初始化清单.md` L72「        │                    └── 几个预设：海洋性 / 内陆 / 高纬 / …（我们来写）」。
- 改后：`PRESET_PRODUCTS`（三件逐字）＋`PresetProducts{region,landscape,weatherSet}`＋`assertPresetProducts()`**真抛**四条（非对象／多出键／缺件／区域不合形／两集合非非空集合）。
- 未取值：**无新取值** —— L72 的预设名清单原文自标「我们来写」⇒ **本件不收任何预设名、不建第二份预设表**；`天气集合` 的**种类名**由 `core/world/weather.ts` 既有七名集合负责，本件**不复制**（L84 只登记「有哪几种」这个槽位）。

### 条目 2｜§3.2「**区域配置**」＝**恰两件**：一个住所 ＋ 一个过渡空间（**补** 同一件）

- 依据（原样句）：`初始化清单.md` L82「| **区域配置** | 一个**住所** + 一个**过渡空间** —— 各自叫什么、有什么 |」；
- 归位口径：`初始化清单.md` L87「> 而它们的**归位处**就是这里:**它们是档案/预设的产物,不是理论的一部分。**」；
- 抽象化说明：`初始化清单.md` L86「> ⚠️ **区域与景观的具体值,是"去染色"时被抽象化掉的那一批** ——」。
- 改后：`REGION_CONFIG_PARTS`（两件逐字）＋`RegionPart{name,has}`＋`assertRegionConfig()`**真抛**四条（整体非对象／缺件／多出件／「叫什么／有什么」为空）。
- 未取值：**无新取值** —— L82 只给两件的**名字**与两格（叫什么／有什么）；**具体叫什么、有什么一律不由本件定**（L86 自陈那批值已被抽象化掉）。

### 条目 3｜§3.2「**景观配置**」＝住所之外有什么（**补** 同一件）

- 依据（原样句）：`初始化清单.md` L83「| **景观配置** | 住所之外有什么 |」；
- 同表相邻的第四格（本件只作**槽位**登记，不落种类名）：`初始化清单.md` L84「| **天气集合** | 她的世界有哪几种天气 |」。
- 改后：`LandscapeOfPreset`（一张开放描述清单）＋由 `assertPresetProducts()` 的集合判据承接**真抛**（非数组／空数组）。
- 未取值：**无新取值** —— 本件不给景观条目、不给条数上限；「住所**之外**」这个边界由 L83 逐字给出，**不另有解释**。

## 3 · 断言 ＋ 负控制（**必须真报错**）＋ 引用逐字面

`$n app/selfcheck/check-miss-init7.mjs` ⇒ **exit 0**，末行 `[check-miss-init7] failed=0（断言 9 条负控制真报错）`；倒数第二行 `Q1 引用逐字面命中 7/7`。

| 组 | 负控制（**主检 9 条全部真报错**，摘录） |
|---|---|
| P-2（区域两件） | 缺过渡空间／多出第三件／「有什么」为空／整体传数组 |
| P-3（一套三件） | 缺「天气集合」／景观配置为空／天气集合为空／景观配置传字符串 |
| Q（引用比对器本身） | 改字引文「一套→一份」**不命中**（比对器会红） |

**引用逐字面（Q）**：本件文件头声明的资产引文（`初始化清单.md` L70／L72／L79／L82／L83／L84／L87 七组）与资产原文逐字对照（归一化口径照抄 `check-citations.mjs`：剥空白＋剥 `\ | ｜ * _ ~ 、 “ ” „ ‟`）⇒ 机检件自打 **7/7 命中**。

**外部否证（对机检器本身，非源码）**：`$n app/selfcheck/check-miss-init7.mjs --nc` ⇒ **exit 0**，末行 `挖空后静默数=6（期望 6）`——把六处判据在源码文本变异体上挖空后，对应负控制**从「真报错」变成「静默通过」**（不是在真空里 PASS）：`nc-区域缺件`／`nc-区域整体不是对象`／`nc-区域多件`／`nc-区域内容为空`／`nc-预设产物缺件`／`nc-天气集合为空`。
> 施工记录（如实报）：头两轮 `--nc` 只静默 3/6 与 4/6——原因是 `a || b && false` 只挖掉整条条件的**最后一项**，且「缺件」与「形状」两处判据**叠在同一个输入上**时后一条会顶替前一条报错。⇒ 机检侧把挖空改成**逐项**（`Array.isArray(region)`／`bag[name] === undefined`），源件侧把「缺件」判据**提前成独立一条**（不再用 `missing` 数组推导），六条才逐条失去承重。这属**对本单自检的修**，不是放宽判据（判据条数与判据语义未减）。

## 4 · 自验（命令 · 退出码 · 读数；均在最后一次改动之后）

1. `$n app/selfcheck/check-miss-init7.mjs` ⇒ **exit 0**（`failed=0`；主检 9 条负控制真报错；引用 7/7）。
2. `$n app/selfcheck/check-miss-init7.mjs --nc` ⇒ **exit 0**（`挖空后静默数=6（期望 6）`）。
3. `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` ⇒ **exit 0**（全量类型检查；`noEmit` ⇒ 本单未产 `dist`）。
4. `$n app/selfcheck/check-all.mjs --filter miss-init7` ⇒ **exit 0**，`{"total":120,"passed":1,"failed":0,"skipped":119,"exit":0,"failures":[]}` ⇒ 本件**被总闸执行、未被跳过**（skipList 内无 `check-miss-init7.mjs`）。
5. `$n app/selfcheck/check-code-health.mjs` ⇒ **exit 0**，「⑥ 写入口恰 5 条 — 条数=5;期望=5」PASS（口径行：`app/src/**/*.ts` 文件=268、函数=667、写入口=5）。
6. `$n app/selfcheck/check-miss-init6.mjs` ⇒ **exit 0**（`failed=0（断言 12 条负控制真报错）`）——本单在其写域外，读数原样留档。
7. 新增件隔离读数：`grep -rn "world-preset-products" app/src app/selfcheck -l` ⇒ **仅**两处（源件自身 ＋ 本单机检件）⇒ 本单未改任何既有 import 图（`import-graph` 侧现象本单不下断言）。

## 5 · 未决项（留给所有者／核验方）

1. **选条基线的口径偏差（本单最大未决）**：本单三条取自 IL 行**标 `P`（部分）**的两格（`L82~L84` 与 `L79`），波4 切片对该格记的是「世界两维已落、**区域表／景观表／天气集合 0 命中**」⇒ 本单落的是**该格未落的那一半**；`L79` 更在 IL 表里**无独立挂账行**。**本单不把这三条计入「未见 211」**，是否认这种选条，由所有者裁。
2. **与 `core/world/**` 的边界（本单只读、不触碰）**：`世界预设库.md` 侧已有 `civ-rooms.ts`（`rooms`／`threshold`／`threshold_fixtures`）、`nature-visuals.ts`（`distant`／`water`／`ground`）、`weather.ts`（七名集合）。本件只登记**初始化输入端**的槽位与必填性，**不复制其名单、不改其文件**；`天气集合` 的**种类合法性**检验仍属世界侧守卫，本单**不重复建**。
3. **L72 的预设名清单未裁**：`初始化清单.md` L72 原文自标「（我们来写）」⇒ 预设**个数与名字**本件未落（**无值可落**）；若所有者给出名单，本件需增「名单闭集」判据。
4. **`dist` 侧现象（如实登记，不判因）**：本单**未跑构建**；`app/dist/core/init/` 下**本单未见** `world-preset-products.*`（构建产物由收尾重建单统一重建）。
5. **本单未写共享件**：引用核验走机检件内联的逐字比对（读资产原文，不写 `app/reports/citation-audit.md`）⇒ 共享件指纹不因本单变化。**是否需另建对照根跑官方 `check-citations.mjs`，由核验方定。**

## 报告指纹

- 本文件（`app/reports/impl-miss-init7.md`）的大小与 `sha256_16` 见回报行（写在回报里，不写回本件，免得自指）。
