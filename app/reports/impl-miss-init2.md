# impl-miss-init2 —— 未见211 · 初始化链（第二组）：落三条结构实现

> 单号：`miss-init2`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init2.mjs`、本件、`_tmp/miss-init2/**`｜**只改初始化侧**。
> 口径：只落**结构／必填性／关闭集**，**不动数值**；资产未裁处一律留 `undecided` 并**真抛**，不发明默认值。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价／不影响别处」一类断言**（那属核验方）。
> 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记作 `$n`）。
> 本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0 · 交付物与指纹（`sha256_16`）

| 文件 | 字节 | 行数 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/world-seed.ts`（新） | 2946 | 51 | `875cf52bcefcc449` |
| `app/src/core/init/core-memory-empty.ts`（新） | 2448 | 41 | `8b8fc6a103a1da5b` |
| `app/src/core/init/first-utterance.ts`（新） | 3059 | 53 | `8aaa8d9f37d0da60` |
| `app/selfcheck/check-miss-init2.mjs`（新） | 7047 | 106 | `26823119fa1001d3` |
| `_tmp/miss-init2/neg-control.mjs`（新 · 探针） | — | 92 | — |

计法原样：
`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' B  sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+process.argv[1])" <文件>`

- **未改** `app/src/core/init/sentinel-block.ts`（既有件，一字未动）。
- **未新增写入口**：五条仍恰为 `["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`（`check-code-health` ⑥ 实测 5／5）。
- `app/dist/core/init/{world-seed,core-memory-empty,first-utterance}.{js,d.ts,js.map}` 由 `tsc -p app/tsconfig.build.json` 生成（**非手改**）；机检件读的是 `src` 源（类型剥离），不读 `dist`。

## 1 · 选条口径与「与历批不重复」核对（先查后写）

- 依据件（**只读**）：波4 切片 `app/reports/design-code-init-list.md`（sha256_16=`f036edbf9d1a9a4e`，IL 片：P 13／N 8）
  ＋ 对账格 `app/reports/design-code-pending-master.md` **L87–L88**（IL 行 `L78︱N`／`L190~L202︱N`／`L151︱N`）
  ＋ 资产直读 `初始化清单.md`（L12／L66／L73／L78／L186／L188／L190–L202）。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（IL 片三列表＋对账格 `｜/` 落点栏）∧ **不需要新取值** ∧
  形态落点在本单写域（`core/init/**`）∧ **与历批不重复**。
- 不重复核对：
  - `impl-miss-init.md`（`miss-init`）落 **PL／PRA 三条**（判据一／判据二／原型「只有两件」），全在 `core/persona/**`，**与 `core/init/**` 无关**；
  - `impl-miss-world2.md` 落 `core/world/anchor.ts`（IL 的 `L37·L70` 锚点）与 `L81 w₀`（`core/world/weather.ts`）⇒ **本单不碰这条链的落点**；
  - `impl-miss-diary.md` 落 `core/diary/**`（划掉／重开／批注），未落 IL 的 `L98`「日记库为空」⇒ 本单**也不取该条**（避免与其写域邻接歧义）；
  - ⇒ 本单取 **IL `L78`（种子是用户填的初始化输入）／`L190~L202`（核心记忆表为空）／`L151`（她开口说的第一句话）** 三条，**历批报告均无**。

## 2 · 逐条：改前 → 改后 ＋ 依据（文件＋行号＋原样句）

### 条目 S｜初始化链**起点**：种子是**用户填的初始化输入**（**补** `core/init/world-seed.ts`）

- 依据（原样句）：
  - `初始化清单.md` **L78**「| **种子** | 用户填,或随机。**同一个种子必须得到同一个世界** |」
  - `初始化清单.md` **L73**「用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)」
  - `初始化清单.md` **L76**「> **设计者原话**:「**世界生成借鉴 minecraft,种子随机或者由用户填。用种子对应预设,我们给几个预设库。预设库我们来写**。」」
- 未见记号：对账格 **L87** `L78︱N｜§3.2 种子是用户填的初始化输入｜/`；IL 片 **L20** 三态＝未见（「`ui-api-mobile.ts`／`ui-api-mobile-form.ts` 内 `seed` **0 命中**；初始化页两维是 4 选 1、**无种子字段**」）。
- 改后（`world-seed.ts:15`／`:18`／`:29`／`:44`）：`SEED_SOURCES = ['user-entered','random'] as const`（L78 两来源，**闭**）；
  `WorldSeedInput{source,value}`（两槽）；`assertWorldSeed()` 三条各自**真抛**：非对象／来源表外／`value` 空白；
  `sameSeed()` 只判「同一个种子」（L78 后半句的**一半**）。
- **未取值**：种子的**值**是 `string` **原样**（用户给或随机给）；**本件不生成随机数、不含任何数值常量**；
  `prng.ts` 的口径**不在此处**（只在注释里指向 `core/world/prng.ts`，本件**不 import 它**）。
- **不是写入口**：本件无 I/O、不落盘、不接 HTTP。

### 条目 C｜初始化第 0 秒：**核心记忆表为空**（**补** `core/init/core-memory-empty.ts`）

- 依据（原样句）：
  - `初始化清单.md` **L190**「## 5.1 ✅ 一 · 核心记忆表为空」
  - `初始化清单.md` **L192**「**记忆库有初始条目;而核心记忆表(≤ 5 条那条)为空。**」
  - `初始化清单.md` **L196**「**所以她一出生就是字面上的「未被过去塑造过」。**」
  - `初始化清单.md` **L198**「**核心记忆表为空 ⇒ 成长值机制在初始化那一刻不产出任何东西。**」
  - `初始化清单.md` **L202**「**它不是"初始化的一部分",是"初始化之后才可能出现的东西"。**」
- 未见记号：对账格 **L88** `L190~L202︱N｜§5.1 核心记忆表为空｜src/`；IL 片 **L28** 三态＝未见（「`app/src` 内 `core_memory\|coreMemory\|CORE_MEMORY` **0 命中**；`核心记忆` 只在 `param-ranges-derived.ts:217` 的 `basisRef` 引文里」）。
- 改后（`core-memory-empty.ts:19`／`:22`／`:30`）：`CoreMemoryAtInit = readonly never[]`（**空是唯一合法形态**）；
  `EMPTY_CORE_MEMORY_AT_INIT = []`；`CORE_MEMORY_IS_NOT_INIT`（L202 逐字）；`assertCoreMemoryEmptyAtInit()` 两条**真抛**：非数组／长度≠0。
- **未取值**：「≤ 5 条」是资产 L192 的**括注说明**，**本件不把它落成上限常量**；本件只收「长度＝0」。**不建条目表、不动成长值**。

### 条目 F｜初始化链末尾：**她开口说的第一句话（仍待定）**（**补** `core/init/first-utterance.ts`）

- 依据（原样句）：
  - `初始化清单.md` **L151**「| **她开口说的第一句话** | 谁先说?她?还是等用户先说? |」
  - `初始化清单.md` **L188**「| **五** | **她的第一句话** | ⚠️ **仍待定**(产品级) |」
- 未见记号：对账格 **L88** `L151︱N｜§3.5 她开口说的第一句话｜src/`；IL 片 **L32** 三态＝未见（「`app/src` 内 `第一句话\|开场\|firstUtterance` **0 命中**（资产 L186 亦标"仍待定"）」）。
- 改后（`first-utterance.ts:17`／`:24`／`:31`／`:38`）：`FIRST_UTTERANCE_MODES = ['she-first','user-first','undecided'] as const`（L151 的问句**三支**，**闭**）；
  `FirstUtteranceDecision{mode,text?}`；`FIRST_UTTERANCE_UNDECIDED = {mode:'undecided'}`（**不发明占位句**）；
  `assertFirstUtteranceDecision()` 三条**真抛**：`mode` 表外／`she-first` 而 `text` 空／**`undecided` 却带了 `text`**（L188「仍待定」不许被悄悄填上）。
- **未取值**：**不填任何开场白、不给默认句、不选谁先说**。「谁先说」的裁定权**只在所有者**（L188「(产品级)」）。

## 3 · 断言 ＋ 负控制（≥2，且**必须真报错**）

内联负控制 **6 条**（`check-miss-init2.mjs`；每条都断言对应动作**必须抛**，抛不出该判据即 FAIL）：
N1 种子空值（`S4`）· N2 种子来源表外（`S4`）· N3 核心记忆表非空（`C3`）· N4 核心记忆表不是数组（`C3`）·
N5「她先说」而那句是空的（`F4`）· N6 未裁却带了话（`F4`）。

外部否证（对**机检器本身**）：`_tmp/miss-init2/neg-control.mjs` 把源码副本改坏 ⇒ 对应判据**从 true 翻 false**：
| 变异 | 抓它的判据 |
|---|---|
| A 空核心记忆表断言被挖空（`length !== 0` → `false`） | `C3` |
| B 种子来源表混入表外值（加 `'preset'`） | `S1` |
| C 「她先说」空句不再报错（清掉那句抛） | `F4` |
| D 种子空值不再报错（`trim() === ''` → `false`） | `S4` |

## 4 · 回归读数（本轮实跑；命令与退出码）

1. `$n app/selfcheck/check-miss-init2.mjs` ⇒ **exit 0**，`[check-miss-init2] failed=0`；逐条 `PASS S1–S4／C1–C4／F1–F5／X1`（**共 14 条**，含 **6 条负控制**）。
   指纹行：`world-seed=875cf52bcefcc449 core-memory-empty=8b8fc6a103a1da5b first-utterance=8aaa8d9f37d0da60`。
2. `$n _tmp/miss-init2/neg-control.mjs` ⇒ **exit 0**，`baseline=0（期望 0）`／A·B·C·D 四条 `期望 false` **全部翻 false**／`[neg-control] verdict=OK`。
3. `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` ⇒ **exit 0**（全量类型检查，`noEmit`）。
4. `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ **exit 0**；
   `$n app/selfcheck/check-dist-sync.mjs` ⇒ **exit 0**（`源 .ts=190;dist .js=190;.d.ts=190;.js.map=190`，一一对应=true）。
5. `$n app/selfcheck/check-all.mjs` ⇒ **exit 0**，读数 `{"total":80,"passed":64,"failed":0,"skipped":16}`；`check-miss-init2.mjs` **未被跳过**（`skipList` 中无它）、`failures=[]`。
   - 中间读数（建 `dist` 前）：`{"total":80,"passed":63,"failed":1,...}`，唯一失败件＝`check-dist-sync.mjs`「缺失 `core/init/{world-seed,core-memory-empty,first-utterance}.js`」⇒ 由本条 4 的构建补齐后归 0。
   - 任务书基线 73／57／0／16 → 本轮 80／64／0／16 的增量含**并行单新增的机检件**（不属本单写域；本单只报读数、**不下影响断言**）。
   - **末次重跑（本单收尾后又跑一遍）**：`{"total":80,"passed":63,"failed":1,"skipped":16}`，`failures=[check-dist-sync.mjs]`，
     详情＝`源 .ts=191;dist .js=190`「缺失 `core/protection/forbidden-paths.js`」。
     该 `.ts` 的 mtime＝**16:07:10**（＝本单收尾时刻，**与上面那次 64／0／0 的读数同一分钟内出现**），
     **不属本单写域**（本单只新增 `core/init/**` 三件，其 `dist` 三件经 `ls` 逐件确认在场：
     `world-seed`／`core-memory-empty`／`first-utterance` 各 `.js`／`.d.ts`／`.js.map` 齐全）。
     本单**未**为它重跑构建（构建会把并行的在写文件一并编进 `dist`）⇒ 如实记为**外部并发件**，**不自裁归属、不下影响断言**。
6. `$n app/selfcheck/check-code-health.mjs` ⇒ **exit 1**，唯一失败＝①「单文件 ≤ 400 行」`越线=["cli/ui-shell.ts:439"]`
   —— **不在本单写域、本单未触碰该文件**；与本单同源的 ⑥「写入口恰 5 条」**PASS**（`条数=5`）。
7. `$n app/selfcheck/check-ui-shell.mjs` ⇒ **exit 0**（`判据：7/7 通过`）。

## 5 · 未决项（只报，不自裁）

1. **种子值从哪来**（L78「用户填,或随机」的两条来路里，**随机那一支怎么抽**）：本件只落必填与来源枚举；
   「随机」的生成方式与调用点**未落**（属取值／界面侧，本单不裁）。
2. **「随机」来源是否也要求可复现**：L78 说「同一个种子必须得到同一个世界」——对「随机」来源，**用户看不到那个种子**，
   本单只比「值相同 ⇒ 同一种子」，**不裁**「随机来源要不要把种子回显给用户」。
3. **核心记忆表 ≤ 5 条**：资产 L192 的括注，本件**未落为上限常量**（本单不含任何数值）；上限与成长值机制的落点不在本单写域。
4. **「谁先说」的裁定**：L188 标「(产品级)仍待定」⇒ 本件保留 `undecided` 初值；**裁定后**才允许落 `she-first`＋那一句。
5. **三条形态均未接线**：本单**未**把它们接进 `/init/*` 的既有四条写入口（那属 `adapters/**`，**不在本单写域**）；
   本单也**未**新增任何写入口（`check-code-health` ⑥ 实测仍 5 条）。
6. **`app/dist` 已重建**：`dist/core/init/` 三件为 `tsc` 产物；本单不下「与源码等价／不影响别处」一类断言（属核验方）。
