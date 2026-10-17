# impl-miss-init8 —— 未见211 · 初始化/人格（第八组）：落三条结构实现

> 单号 `miss-init8`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init8.mjs`、本件、`_tmp/miss-init8/**`｜**只改初始化侧**。
> 口径：只落**形状／必填性／真抛**，**不动数值**；资产未载处一律**真抛**，不发明默认值、不发明派生式。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价／不影响别处」一类断言。
> 绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（`sha256_16`；行数为按 `\n` 切的计数）

| 文件 | 字节 | 行 | `sha256_16` |
|---|---|---|---|
| `app/src/core/init/start-time-anchor.ts`（新） | 3320 | 52 | `8634eeff89f45811` |
| `app/src/core/init/initial-memory-marks.ts`（新） | 2749 | 46 | `e24e34fa577d9926` |
| `app/src/core/init/first-recall-route.ts`（新） | 3275 | 49 | `6d9abf48b0d46daa` |
| `app/selfcheck/check-miss-init8.mjs`（新） | 9565 | 156 | `5c72d49bc0cdba62` |

计法原样：`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' lines='+b.toString('utf8').split('\n').length+' sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+process.argv[1])" <文件>`

- **只新增、未改既有件**：`core/init/` 下既有 13 件的 mtime 均早于本单；本单只多出上述三件。**未触碰** `core/world/**`、`core/persona/**`、`core/memory/**`、`core/diary/**`、`adapters/**`（他单写域）。
- **未新增写入口**：`app/selfcheck/check-code-health.mjs` 本轮自打「⑥ 写入口恰 5 条 — 条数=5;期望=5」**PASS**；本单机检件另自打 `W1 写入口= 5 条`（只读 `adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
- **未自建 dist**（按全批约束）：本单**未跑** `tsconfig.build.json`；类型检查走 `app/tsconfig.json`（`noEmit`）；机检件读 `src` 源（`transpileModule` 去型别），**不读** `dist`。

## 1 · 选条口径与「与历批不重复」核对（先查后写）

- 依据件（**只读**）：对账格 `design-code-pending-master.md` 的 IL 行（行号见 §2 逐条），波4 切片 `design-code-init-list.md`，资产直读 `初始化清单.md` L70／L80／L213–L223。
- 选条口径（**本单自定，非所有者口径**）：态＝对账格上**标 `P`（部分）而波4 切片明记其一半无落点** ∧ **不需要新取值（含派生式）** ∧ 落点在本单写域（`core/init/**`）∧ **与历批不重复**。
- 不重复核对（历批报告 + `app/src` 检索，本单读数）：`miss-init`（`core/persona/**`）／`miss-init2`（IL `L78`／`L190~L202`／`L151`）／`miss-init3`（IL `L340·L348` 等）／`miss-init4`（IL `L386~L392` 等）／`miss-init6`（IL `L95`／`L127`／`L131·L266~L271`）／`miss-init7`（IL `L79`／`L82`／`L83`）／`miss-init-world`（IL `L284~L295`）／`miss-world2`（IL `L37·L70`／`L81`）⇒ **本单三条都不在其中**。
- **状态如实登记（不当"未见"用）**：本单三条在对账格 IL 行上均标 **`P`（部分）**，不是 `N`；本件**不把这三条计入「未见 211」**，是否认这种选条由所有者裁（见 §5-1）。

## 2 · 逐条：改前 → 改后 ＋ 依据（文件＋行号＋原样句）

### 条目 1｜§3.2「起始日期与时刻」＝`k₀`／`h₀` 的**输入端**（**补** `core/init/start-time-anchor.ts`）

- 依据（原样句）：`初始化清单.md` L80「| **起始日期与时刻** | 决定 `k₀` 与 `h₀` |」；链上位置 `初始化清单.md` L70「用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)」。
- 改前（切片读数，卷标行原样）：`design-code-init-list.md` L22 记该行＝「部分：`adapters/ui-api.ts:304、308` 收 `atEpochSeconds` 存 `session.confirmedAtEpochSeconds`，**只作确认时刻，不派生 `k₀/h₀`**」；对账格 `design-code-pending-master.md` L87 该格原文＝「L80︱P｜§3.2 起始日期与时刻 ⇒ k₀／h₀｜/」（落点栏空白）。
- 改后：`START_TIME_INPUT_LABEL`（L80 格名逐字）＋`START_TIME_DERIVES=['k₀','h₀']`＋`START_TIME_FIELDS=['起始日期','时刻']`＋`assertStartTimeInput()` **真抛**四类（整体非两格对象／缺格／空格或非字符串／多出第三格）。
- 未取值：**无新取值、无派生式** —— L80 只写「决定」，**不写怎么算** ⇒ 本件不给式子、不给任何时刻值；拆成两小格＝**我方推演**（源件头已标），`h₀` 的既有承接件是 `core/world/anchor.ts`（他单写域：**只读、不导入**）。

### 条目 2｜§5.2 初始记忆**带什么／不带什么**（**补** `core/init/initial-memory-marks.ts`）

- 依据（原样句）：`初始化清单.md` L213「### 裁决:**C —— 第一次被想起时才算**」／L217「| **初始记忆带的** | **一个统一的初始激活值**」／L218「| **初始记忆不带的** | **情绪指纹** |」。
- 改前（切片读数，卷标行原样）：`design-code-init-list.md` L29 记该行＝「部分：`types/memory.ts` `MemoryEntry` 确无情绪指纹字段（⇒ 不带）；但**"第一次想起时才算"的生成动作**无落点」。
- 改后：`INITIAL_MEMORY_CARRIES`／`INITIAL_MEMORY_NOT_CARRIES`（两格逐字）＋`assertInitialMemoryMarks()` 三条**真抛**（非对象／缺「初始激活值」槽位／带了「情绪指纹」）。
- 未取值：**无新取值** —— 「统一初始激活值的**数**」自标标定期 ⇒ 本件**只校验槽位存在**，不校验、不产生、不默认任何激活值。

### 条目 3｜§5.2「第一次想起」＝日记的**重读**（**补** `core/init/first-recall-route.ts`）

- 依据（原样句）：`初始化清单.md` L219「| **情绪指纹何时产生** | **她第一次真正想起它的那一刻** |」／L222「**它和库里已有的一个机制是同一个动作**」／L223「刷新激活值 + 产生新情绪 → 走评价通路」（同行原文记「重读」与「第一次想起」是同一条路）。
- 改前（切片读数，卷标行原样）：`design-code-init-list.md` L30 记该行＝「部分：`cli/stage5.ts:9、195`『一次重读＝刷新激活值、条目数不变』有实跑，但那是**CLI 演示**，不与初始化条目挂钩」。
- 改后：`FIRST_RECALL_ROUTE='重读'`＋`FIRST_RECALL_TRIGGER`（L219 逐字）＋`REREAD_STEPS=['刷新激活值','产生新情绪']`＋`REREAD_EXIT='走评价通路'`；`assertFirstRecallRoute()` **真抛**（把指纹产生挂到「初始化」/别路/未给）＋`assertRereadSteps()` **真抛**（少步／步名被换／出口不对）。
- 未取值：**无新取值** —— 不给「刷新激活值」怎么算、不给新情绪的算法与评价通路式子；**不改** `core/diary/**`、`core/memory/**`（只登记这条路的**名字与两步**，不导入它们）。

## 3 · 断言 ＋ 负控制（**必须真报错**）＋ 引用逐字面

`$n app/selfcheck/check-miss-init8.mjs` ⇒ **exit 0**，末行 `[check-miss-init8] failed=0（断言 13 条负控制真报错）`；倒数第三行 `W1 写入口= 5 条`；`Q1 引用逐字面命中 8/8`。

| 组 | 负控制（**13 条全部真报错**，摘录） |
|---|---|
| P（起始时刻） | 缺「时刻」／传数组／「起始日期」为空白／多出第三格／「时刻」是原始时间戳（非字符串） |
| M（初始记忆） | 缺激活值槽位／带了情绪指纹／传数组 |
| R（产生路径） | 指纹挂到「初始化」上／路由未给／两步少一步／出口不是「走评价通路」 |
| Q（引用比对器本身） | 改字引文（L217「带激活值」→「带情绪指纹」）**必须不命中** |
| W（写入口） | 只读复算 `WRITE_ACTIONS`＝5 条 |

**引用逐字面（Q）**：源件文件头声明的 8 组资产引文（`初始化清单.md` L70／L80／L213／L217／L218／L219／L222／L223）与资产原文逐字对照（归一化口径照抄 `check-citations.mjs`：剥空白＋剥 `\ | ｜ * _ ~ 、 “ ” „ ‟`）⇒ **8/8 命中**。

**外部否证（对机检器本身，非源码）**：`$n app/selfcheck/check-miss-init8.mjs --nc` ⇒ **exit 0**，末行 `挖空后静默数=7（期望 7）` —— 把七处判据在源码文本变异体上各挖一处后，对应负控制**从「真报错」变成「静默通过」**：`nc-起时多出第三格`／`nc-起时值为空串`／`nc-初始记忆缺激活值`／`nc-初始记忆带情绪指纹`／`nc-指纹挂到初始化上`／`nc-两步之一被换字`／`nc-出口不是评价通路`。挖空法是**逐条独立守卫**（不与后续判据叠在同一输入上），故每条都能读出因果。

## 4 · 自验（命令 · 退出码 · 读数；均在最后一次改动之后）

1. `$n app/selfcheck/check-miss-init8.mjs` ⇒ **exit 0**（`failed=0`；13 条负控制真报错；引用 8/8；写入口 5）。
2. `$n app/selfcheck/check-miss-init8.mjs --nc` ⇒ **exit 0**（`挖空后静默数=7（期望 7）`）。
3. `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` ⇒ **exit 0**（全量类型检查；`noEmit` ⇒ 本单未产 `dist`）。
4. `$n app/selfcheck/check-all.mjs --filter miss-init8` ⇒ **exit 0**，末次读数 `{"total":125,"passed":1,"failed":0,"skipped":124,"exit":0,"failures":[]}` ⇒ 本件**被总闸执行、未被跳过**（`skipList` 里该件只因 `--filter` 不匹配其它件而列出）。`total` 在并行单进出时会变（本轮先后读到 123／125，两次均 `failed:0`）。
5. `$n app/selfcheck/check-code-health.mjs` ⇒ **exit 1**，唯一 FAIL 行＝`① 单文件 ≤ 400 行（例外表可读）  —  文件=273;越线=["adapters/ui-api-mobile.ts:426","core/protection/registry.ts:408"];例外表可读=true`。**两处越线文件都不在本单写域**（本单新增件为 52／46／49 行），本单**未改**这两件 ⇒ 该读数原样留档，**不判因、不代改**（见 §5-4）。同轮 ②③④⑤⑥ 五项均 PASS，含「⑥ 写入口恰 5 条」。
6. `$n app/selfcheck/check-citations.mjs _tmp/miss-init8/cite-root` ⇒ **exit 0**，官方器自打读数 `CITATIONS total=7 exact=7 lineoff=0 textmismatch=0 undecided=0`＋`HOTSPOTS (none)`（**另建对照根**：`_tmp/miss-init8/cite-root/{初始化清单.md,app/reports/{impl-miss-init8.md,design-code-init-list.md,design-code-pending-master.md}}`，避免写共享件 `app/reports/citation-audit.md`；该对照根内的审计报告为对照根内产物）。首轮该器曾报 `lineoff=1`（一条引文被绑到 `design-code-init-list.md`），根因是本件 §1 那句里行号后紧跟一个反引号文件名 ⇒ 机检把它当成了引文；改句后归零（**属本件措辞的自修，不是放宽口径**）。

## 5 · 未决项（留给所有者／核验方）

1. **选条基线的口径偏差（本单最大未决）**：本单三条在 IL 行上均标 **`P`（部分）**，落的是该格**「无代码落点」的那一半**；`L218`／`L222~L223` 在 IL 表里**无独立挂账行**（只出现在切片行与散文里）⇒ 本件按资产原样句落点，如实标为**补格**。**本单不把三条计入「未见 211」**；是否认这种选条，由所有者裁。
2. **条目 1 的两小格名＝我方推演**：L80 只写「起始日期与时刻」这一段，**未给字段名**。本件拆成「起始日期／时刻」两格并据此判必填；若所有者裁定用「一个时间戳」表达同一格，则该格判据（`assertStartTimeInput` 的四条）需同改 —— 本件**不替所有者定表达形**。
3. **派生式仍空**：L80 只说「决定 `k₀` 与 `h₀`」，**怎么算全库未载**（`core/world/anchor.ts` 里 `h₀` 也标「由调用方给」）⇒ 本件**没有**任何派生实现，也不改 `adapters/ui-api.ts` 的 `atEpochSeconds` 现状（他单写域）。
4. **`check-code-health.mjs` ① 项越线（非本单引入、非本单写域）**：`adapters/ui-api-mobile.ts:426`、`core/protection/registry.ts:408` 两件 >400 行。本单**只报读数**：不判是否并行单新引入、不判其对总闸的影响、不代改（两件都在本单写域外）。
5. **官方引用审计器只对对照根跑过**：`check-citations.mjs` 会写共享件 `app/reports/citation-audit.md`（在本单写域外）⇒ 本单用 `_tmp/miss-init8/cite-root` 对照根跑，读数 7/7 exact；工作区根的共享件指纹**不因本单变化**。是否需以工作区根重跑，由核验方定。
6. **`dist` 侧现象（如实登记，不判因）**：本单**未跑构建**；`app/dist/core/init/` 下**本单未见**这三件产物（构建由收尾重建单统一做）。

## 报告指纹

- 本文件（`app/reports/impl-miss-init8.md`）的大小与 `sha256_16` 见回报行（写在回报里，不写回本件，免得自指）。
