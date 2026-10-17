# impl-miss-init6 —— 未见211 · 初始化/人格（第六组）：落三条结构实现

> 单号 `miss-init6`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init6.mjs`、本件、`_tmp/miss-init6/**`｜**只改初始化侧**。
> 口径：只落**形状／名单／真抛**，**不动数值**；资产未裁处留「待裁」并**真抛**，不发明默认值。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价／不影响别处」一类断言。
> 绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（`sha256_16`；行数为 `wc -l`）

| 文件 | 字节 | 行 | `sha256_16` |
|---|---|---|---|
| `app/src/core/init/evidence-to-values.ts`（新） | 3560 | 58 | `aa4f58a9dc14652a` |
| `app/src/core/init/baseline-snapshot.ts`（新） | 4205 | 56 | `b7d58ead599c54cb` |
| `app/src/core/init/memory-libraries-initial.ts`（新） | 3760 | 60 | `2b7509e11f5f626c` |
| `app/selfcheck/check-miss-init6.mjs`（新） | 12436 | 205 | `98985fefc81e7124` |

计法原样：`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+process.argv[1])" <文件>`

- **未改**任何既有件：`core/init/{sentinel-block,world-seed,core-memory-empty,first-utterance,naming-gate,list-self-status}.ts` **一字未动**；未触 `core/persona/**`、`core/world/**`、`core/memory/**`（他单写域）。
- **未新增写入口**：读侧探针实测 `app/src/adapters/ui-api.ts:100` 的 `WRITE_ACTIONS` 仍是那五条逐字 `['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn']`（**恰 5 条**）。本单三件**零 import、零 I/O**。
- **未自建 dist**：本单**未跑** `tsconfig.build.json`；机检件读 `src` 源（`transpileModule` 去型别），不读 `dist`。`dist` 侧现象见 §5-4。

## 1 · 选条前置：IL 行 8 条「N」的承接核账（先查后写）

依据件（**只读**）：对账格 `design-code-pending-master.md` L87「L95︱P｜§3.3 四类记忆库初值｜src/」（IL 行 `P 13／N 8` 所在表）＋ 波4 切片 `design-code-init-list.md`（三态表）。
机器核账 `_tmp/miss-init6/claims.mjs`（只读；逐行打印「行段 ＋ 承接件 ＋ 字节 ＋ 指纹」）⇒ **`[claims] rows=8 missing=0`**：

| IL 行的 8 条 N（对账格原文片段） | 承接件（历批） | 实测 |
|---|---|---|
| `L37·L70` 世界锚点 `(k₀,h₀,w₀)` | `app/src/core/world/anchor.ts`（miss-world2） | 4808 B／`ec12c464f62a3aad` |
| `L78` 种子是用户填的初始化输入 | `app/src/core/init/world-seed.ts`（miss-init2） | 2946 B／`875cf52bcefcc449` |
| `L81` 初始天气 `w₀` | `app/src/core/world/weather.ts`（miss-world2） | 5964 B／`38f6f876dac12902` |
| `design-code-pending-master.md` L88「L190~L202︱N｜§5.1 核心记忆表为空｜src/」 | `app/src/core/init/core-memory-empty.ts`（miss-init2） | 2448 B／`8b8fc6a103a1da5b` |
| `L151` §3.5 她开口说的第一句话 | `app/src/core/init/first-utterance.ts`（miss-init2） | 3059 B／`8aaa8d9f37d0da60` |
| `L284~L295` §5.5.1 定界符与解析规则 | `app/src/core/init/sentinel-block.ts`（miss-world） | 3372 B／`4ca365d5a1d920ba` |
| `L294~L295` §5.5.1 哨兵取最后一对 | 同上 | 同左 |
| `design-code-pending-master.md` L89「L386~L392︱N｜§六 本文状态：产物分几份待定、只剩两件事｜selfcheck/」 | `app/src/core/init/list-self-status.ts`（miss-init4） | 3397 B／`ce66a2388ac100f5` |

⇒ **IL 行的 8 条「N」全部已有承接件**；本单**不**二次落点（与 `impl-miss-init3.md` §1 的「同一条不二次落点」同纪律）。
因此本单落的是该行**标 `P`（部分）、但波4 切片明记「代码侧无落点」的三格**——**如实标状态：这三条不进「未见 211」分母**（是否认可由所有者裁，见 §5-1）。

## 2 · 逐条：改前 → 改后 ＋ 依据（文件＋行号＋原样句）

### 条目 1｜初始化**子任务四「映射表（证据→29 项）」**的形状（**补** `core/init/evidence-to-values.ts`）

- 依据（原样句）：`角色初始化.md` L120「# 三、六个子任务」；
- `角色初始化.md` L127「| **四** | **映射表** | 证据 | 29 项 | ⚠️ **依赖理论库** |」；
- `角色初始化.md` L451「| **映射表** | ❌ 未建(部分卡在理论库) |」；
- `角色初始化.md` L456「> **任务二是纯结构,不依赖理论库,而且它一确定,任务一和任务四的形状就都清楚了。**」；
- 单一份口径：`初始化清单.md` L281「**⇒ 所以形式是:本节的定界代码块就是唯一一份。实现人 `parse` 它,不要"转写"成第二份。**」。
- 未见记号：波4 切片 `design-code-role-init.md` §二 三态＝**未见**（其原文自陈「**无任何数值合成规则**」）；对账格 `design-code-pending-master.md` L90「L127︱N｜任务四 映射表（证据→29 项数值）｜/」（落点栏空白）。
- 改后：`INIT_SUBTASK_FOUR`（L127 五格逐字）＋`MAPPING_TABLE_STATUS`（L451 逐字）＋`SHAPE_FOLLOWS_SUBTASK_TWO`（L456 逐字）＋`assertMappingTableUsable()` 四条**真抛**（理论库未 `ready`／入参非证据数组／证据为空／产出项数 ≠ L127 的「29 项」）。
- 未取值：**无新数值** —— 不给权重、不给任何一项的数值、不建第二份表；「29」与「证据」都是 L127 的原样字面。

### 条目 2｜§3.4「**缓存落基线**」的四行落点 ＋ §5.4 的两个调用者（**补** `core/init/baseline-snapshot.ts`）

- 依据（原样句）：`初始化清单.md` L127「## 3.4 缓存落基线 ⚠️ 从没被写过」；
- `初始化清单.md` L131「> **缓存的当前值 = 基线值。**」；
- `初始化清单.md` L133「**⚠️ 而"落基线"这个动作,全库没有任何一份文档写过它。**」；
- 四行落点：`初始化清单.md` L137「| 感情六维的当前值 | 基础值(29 项里那六个) |」／`初始化清单.md` L138「| 情绪十维的当前值 | 静息值(29 项里那十个) |」／`初始化清单.md` L139「| 表达六维的当前值 | 表达基线 |」／`初始化清单.md` L140「| `cache_attention` | 空 / 中性 |」；
- 两名册：`初始化清单.md` L262「**它不是"初始化的最后一步",是一个可重复调用的机制。**」／`初始化清单.md` L264「**理由:它至少有两个调用者 ——**」／`初始化清单.md` L268「| **初始化** | 第 0 秒:把当前值写成基线值 |」／`初始化清单.md` L269「| **[熔断](术语表.md) `safe_breaker`** | 它会让**表达六维取基线** —— 那就是同一个动作 |」／`初始化清单.md` L271「**所以它应当写进 [三部分架构](三部分架构.md) 的**缓存那一层**,而不是藏在初始化里。**」。
- 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md` L88「L131·L266~L271︱P｜§3.4／§5.4」——该格标 **P（部分）**；波4 切片 `design-code-init-list.md` 记「代码侧**无缓存层结构**，只有熔断退基线（`core/fuse.ts:18`）」⇒ 本件落的是该格**「无代码落点」的那一半**。
- 改后：`BASELINE_TARGETS`（四行逐字）＋`BASELINE_SNAPSHOT_CALLERS`（两名册）＋`BASELINE_IS_REPEATABLE_MECHANISM`（L262 逐字）＋`BASELINE_LAYER`（L271 的「缓存那一层」）＋`assertBaselineSnapshot()` 三条**真抛**。
- 未取值：**无新数值** —— 基线值本身＝29 项里那六个／十个（L137／L138），本件**不复制、不重算**；也不导入 `core/fuse.ts`（同名动作、不同落点）。

### 条目 3｜§3.3「**她的记忆**」的四条初值登记（**补** `core/init/memory-libraries-initial.ts`）

- 依据（原样句）：`初始化清单.md` L89「## 3.3 她的记忆 ⚠️ 无人管」；
- `初始化清单.md` L95「| **四类记忆库的初值** | 用户选 + 档案展开(见 §四) |」／`初始化清单.md` L96「| **自传体记忆** | **用户决定** |」／`初始化清单.md` L97「| **关于用户的记忆** | 同上 |」／`初始化清单.md` L98「| **日记库** | **空** —— 她没有昨天 |」／`初始化清单.md` L99「| **`self_concept` 初值** |」；
- §一 同批表行：`初始化清单.md` L42「| **三 · 她的记忆** | **四类记忆库的初值** | 用户选 + 档案展开 | ❌ **无人管** |」。
- 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md` L87「L95︱P｜§3.3 四类记忆库初值｜src/」——该格标 **P（部分）**；波4 切片 `design-code-init-list.md` 记「**"四类库"分类**在 `app/src` **0 命中**（`自传体` 0）」⇒ 本件落的是该格**「分类无落点」的那一半**。
- 改后：`MEMORY_LIBRARY_INITIAL_GROUP`（L95 逐字）＋`MEMORY_LIBRARY_INITIAL_ROWS`（L96–L99 四行逐字）＋`assertLibraryInitialSource()` 两条**真抛**（库名不在四行／来源与该行登记不符）＋`assertDiaryLibraryEmptyAtInit()` 两条**真抛**（非数组／非空，引 L98）。
- 未取值：**无新数值** —— 不给条数、不给上限、不给任何具体条目（L95 的「用户选」未裁 ⇒ 无值可落）。

## 3 · 断言 ＋ 负控制（**必须真报错**）＋ 引用逐字面

`$n app/selfcheck/check-miss-init6.mjs` ⇒ **exit 0**，末行 `[check-miss-init6] failed=0（断言 12 条负控制真报错）`；倒数第二行 `Q1 引用逐字面命中 29/29`。

| 组 | 负控制（**12 条全部真报错**，摘录） |
|---|---|
| V（映射表） | 理论库未裁却当可用／传"第二份表"（对象）／证据为空／产出项数 30≠29 |
| B（落基线） | 调用者 `最后一次初始化` 不在两名册／「要落的」写成 `日记库`（不在四行）／写下去的值不是该行「落到」格 |
| M（记忆库） | 库名 `核心记忆表` 不在 §3.3 四行／`self_concept 初值` 写成「用户决定」／日记库初值非空／初值非数组 |
| Q（引用） | 改字引文「她没有明天」**不命中**（比对器会红）——对引用比对器本身的负控制 |

**引用逐字面（Q）**：本件三件文件头声明的资产引文（29 组「文件＋行号＋引文」）与资产原文逐字对照（归一化口径照抄 `check-citations.mjs`：剥空白＋剥 `\ | ｜ * _ ~ 、 “ ” „ ‟`）⇒ 机检件自打 **29/29 命中**；**官方引用审计器**在本件所在的对照根上自打 `total=30 exact=30 lineoff=0 textmismatch=0 undecided=0`（30＝本件正文中出现的引用次数，29 组中有一组在 §1／§2 各出现一次）。

**外部否证（对机检器本身，非源码）**：`$n app/selfcheck/check-miss-init6.mjs --nc` ⇒ **exit 0**，末行 `挖空后静默数=6（期望 6）`——把六处判据在源码文本变异体上挖空后，对应负控制**从「真报错」变成「静默通过」**（不是在真空里 PASS）：`nc-理论库未就绪`／`nc-产出非29项`／`nc-落基线值被改字`／`nc-调用者在两名册外`／`nc-日记库非空`／`nc-来源与该行登记不符`。

## 4 · 自验（命令 · 退出码 · 读数；均在最后一次改动之后）

1. `$n app/selfcheck/check-miss-init6.mjs` ⇒ **exit 0**（`failed=0`；12 条负控制真报错；引用 29/29）。
2. `$n app/selfcheck/check-miss-init6.mjs --nc` ⇒ **exit 0**（`挖空后静默数=6（期望 6）`）。
3. `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` ⇒ **exit 0**（全量类型检查；`noEmit` ⇒ 本单未产 `dist`）。
4. `$n app/selfcheck/check-all.mjs --filter miss-init6` ⇒ **exit 0**，`{"total":111,"passed":1,"failed":0,"skipped":110,"exit":0}` ⇒ 本件**被总闸执行、未被跳过**。
5. `$n app/selfcheck/check-all.mjs` ⇒ **exit 0**，末轮读数 `{"total":111,"passed":93,"failed":0,"skipped":18,"exit":0,"failures":[]}`（`failures` 为空；本轮前一次自跑为 `passed:92／skipped:19`——**并行单的机检件在两次之间进出的结果**，两次均 `failed:0`）。`skipList` 理由均为「自身／含 child_process／含写操作」，其中**无** `check-miss-init6.mjs`。
6. `$n _tmp/miss-init6/claims.mjs` ⇒ **exit 0**，`[claims] rows=8 missing=0`。
7. `$n app/selfcheck/check-citations.mjs _tmp/miss-init6/cite-root` ⇒ **exit 0**，官方器自打读数 `CITATIONS total=30 exact=30 lineoff=0 textmismatch=0 undecided=0`＋`HOTSPOTS (none)`（**另建对照根**：`_tmp/miss-init6/cite-root/{初始化清单.md,角色初始化.md,design-code-*}`＋`app/reports/impl-miss-init6.md`，避免写共享件 `app/reports/citation-audit.md`；该对照根内本单那份审计报告为对照根内产物）。
8. 写入口只读复算：`app/src/adapters/ui-api.ts:100` 五条逐字 ⇒ **仍恰 5 条**。

## 5 · 未决项（留给所有者／核验方）

1. **选条基线的口径偏差（本单最大未决）**：IL 行 8 条「N」**已全数被历批承接**（§1 核账），故本单落的三格在**对账格上标 `P`（部分）**、而波4 切片明记其**代码侧无落点**。**本单不把它们计入「未见 211」**；是否认可这种「落 P 格中未落的一半」的选条，由所有者裁。
2. **两表行集不同**（`初始化清单.md` §一 L42–L47 vs §3.3 L95–L99）：§一 另有「核心记忆表」一行、§3.3 另有「`self_concept` 初值」一行；本件**只登记 §3.3 的四行**，**不替所有者并表**。机检里「`核心记忆表` 不在 §3.3 四行」是一条负控制 ⇒ 若所有者裁定并表，该条与本件名单需同改。
3. **条目 1 的落点归属**：任务四（映射表）在文档里是「六个子任务」之一，本单按「初始化侧」落在 `core/init/`；其自然落点也可能被认为是编译链（`core/compile/**`，**不在本单写域**）。本件只落形状与真抛，**不触碰** `scope.ts:102–103` 已登记的「数值恒 `null`」缺口登记。
4. **`dist` 侧现象（如实登记，不判因）**：本单**未跑构建**；但 `app/dist/core/init/` 下已出现本单三件产物（`mtime 2026-10-16 21:18:08`，与本单源件的写入时刻同段）⇒ 记为**他单触发的全量构建**所产。其中 `baseline-snapshot`（源 mtime `21:18:42`）、`memory-libraries-initial`（源 mtime `21:18:33`）的源件在该次构建**之后**又被动过（本单其后的改动**均为注释与常量折行**）——**是否内容一致，本单不下断言**，交收尾重建单／核验方判。
5. **`self_concept` 是否属"记忆库"**：L99 把 `self_concept` 初值排在同一张表里，本件照抄该表、**不判定它算不算"库"**（L95 只说「四类记忆库的初值」）。
6. **共用的 `app/reports/citation-audit.md` 本单未写**：引用核验走 `_tmp/miss-init6/cite-root` 对照根，共享件指纹不因本单变化。

## 报告指纹

- 本文件（`app/reports/impl-miss-init6.md`）的大小与 `sha256_16` 见回报行（写在回报里，不写回本件，免得自指）。
