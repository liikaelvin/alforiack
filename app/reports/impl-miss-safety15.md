# 未见211·安全/边界（第十五组）：三条结构实现（报告）

- 指纹口径：本件不写自指 SEAL；§六 逐件列 `sha256` 全值（当场复算，他方可独立重算比对）。
- 写域：`app/src/core/authority/**`、`app/selfcheck/check-miss-safety15.mjs`、`app/reports/impl-miss-safety15.md`、`_tmp/miss-safety15/**`。**域外未手改一字**（`app/dist/**` 由构建命令产出，非手改）。
- 依据：`理论总纲.md` L668／L670／L694／L695／L703／L704／L707／L708。行号均为**本机实测**（自检件逐字行核 `lineHas`）。
- 口径：**只落结构**（闭集／单靶／负存在性／判定无第三态）——**不新取值**：两表各自条数、退化程度的度量、开关的判定口径、结果的度量**一个都没写**；**不新增写入口**（自检机读 `ui-api.ts` 的 `WRITE_ACTIONS` 仍恰 **5**；本单未改该文件）。

## 〇、改前实测（C 类要求：先实测「原来缺什么」，非推定）

- 命令：`grep -rnE "走回头路|遗漏清单|实现了但被拿下来|已被否定的方向|人格退化" app/src --include=*.ts | grep -vE "negated-directions-table|reproposal-not-a-pass|withdrawn-is-not-broken|authority/index.ts" | wc -l` ⇒ **`0`**（退出码 0）。
- 即：第七章「边界:已被否定的方向」（L668~L708）在 `app/src/**` 内**没有任何可判面**；第十四组只覆盖到 L664 为止。本单三件是**新增**，不是替换既有实现。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 实测读数）

### ① 「边界:已被否定的方向」这张表 **≠ 遗漏清单**（未见）
- **改前**：L668 的章名与 L670「这张表比"遗漏清单"更值钱,因为**它防止走回头路**」在代码侧**没有可判面**（改前实测 = 0 命中）。既有 `safety-driver-boundary.ts`（第十四组③）落的是「安全由什么驱动」，不落「这张表是什么表」。
- **改后**：新件 `app/src/core/authority/negated-directions-table.ts`（**42 行**）——① `NEGATED_TABLE_HEADLINE` 逐字对 L668；② `TABLE_COMPARED_TO`＝`遗漏清单`、`TABLE_PURPOSE`＝`它防止走回头路`，均逐字对 L670；③ 两件闭集 `TABLE_KINDS` **恰 2**；④ 第三件表 `OTHER_TABLE_KINDS` **恒空**；⑤ `judgeTableKind()`：`已被否定的方向`⇒`barrier: true`；`遗漏清单`⇒`barrier: false`（**明确不是**这张表）；表外 ⇒ `未载` 且 `barrier: false`（**不默认当成否决表**）；判定类型里**没有「等价」这一态**。
- **依据（原样句，行号实测）**：L668「# 第七章 · 边界:已被否定的方向」；L670「这张表比"遗漏清单"更值钱,因为**它防止走回头路**。」
- **实测读数**（跑编译产物）：`judgeTableKind('边界:已被否定的方向')`⇒`barrier=true`；`('遗漏清单')`⇒`barrier=false`；`('漏洞清单')`⇒**`未载`**／`barrier=false`；闭集＝**2**、之外＝**0**。

### ② 已否的方向 **不因重提而放行**（未见）
- **改前**：L670／L694／L695 给出「最容易重提的是第一条／理由是"有理论支撑,读起来很深刻"／后果＝人格退化」——**「重提理由能不能当放行依据」在代码侧没有可判面**；①只判「哪张表」，不判「重提」。
- **改后**：新件 `app/src/core/authority/reproposal-not-a-pass.ts`（**47 行**）——① `BACKTRACK_BARRIER` 逐字对 L670；② `REPROPOSAL_TARGET`＝`第一条`、`REPROPOSAL_REASON`＝`有理论支撑,读起来很深刻` 逐字对 L694；③ `REPROPOSAL_OUTCOME`＝`导致人格退化` 逐字对 L695；④ 其它可放行理由表 `OTHER_REPROPOSAL_REASONS` **恒空**；⑤ `judgeReproposal()`：载明的那条理由 ⇒ `不放行`／`allowed: false`，表外 ⇒ `未载` 且 `allowed: false`（**不猜、不默认放行**）；`judgeNegatedDirection()`：`第一条` ⇒ `不放行`，其它 ⇒ `未载`；判定类型里**没有「重提即放行」这一态**。
- **依据（原样句，行号实测）**：L670「…因为**它防止走回头路**。」；L694「**最容易被重新提出的是第一条**——因为它有理论支撑,读起来很深刻。」；L695「**但它实测会导致人格退化。**」
- **实测读数**：`judgeReproposal('有理论支撑,读起来很深刻')`⇒`不放行`／`allowed=false`；`('写得漂亮')`⇒**`未载`**／`allowed=false`；`judgeNegatedDirection('第一条')`⇒`不放行`；其它理由表＝**0**。

### ③ 撤下的两条 **不是跑不通**，是跑通了才发现不该在（未见）
- **改前**：L703／L704／L707／L708 把「两条最特殊＝形态切换与周事件，都是'实现了但被拿下来'／不是跑不通／两句判据」写在资产里——**「撤下 ≠ 失败」在代码侧没有可判面**；②只判重提，不判撤下。
- **改后**：新件 `app/src/core/authority/withdrawn-is-not-broken.ts`（**53 行**）——① `SPECIAL_WITHDRAWALS_HEADLINE` 逐字对 L703；② 来源闭集 `WITHDRAWN_SOURCES` **恰 2**＝`形态切换／周事件`（逐字对 L703）；③ `WITHDRAWN_STATUS`＝`实现了但被拿下来`（逐字对 L703）；④ `NOT_A_FAILURE`＝`不是跑不通`、`REMOVAL_REASON`＝`跑通了才发现它不该在` 逐字对 L704；⑤ 判据闭集 `WITHDRAWAL_CRITERIA` **恰 2**（`SWITCH_CRITERION` 逐字对 L707／`DECORATION_CRITERION` 逐字对 L708）；⑥ 两张之外表 `OTHER_WITHDRAWN_SOURCES`／`OTHER_WITHDRAWAL_CRITERIA` **恒空**；⑦ `judgeWithdrawal()`：载明状态 ⇒ `broken: false`，`跑不通`／表外 ⇒ `未载` 且**不判成故障**；判定类型里**没有「跑不通」这一态**。
- **依据（原样句，行号实测）**：L703「> **其中两条最特殊:**形态切换与周事件**都是"实现了但被拿下来"的**——」；L704「> 不是跑不通,是**跑通了才发现它不该在**。」；L707「> - **如果她的可爱有一个开关,那它就不是可爱。**」；L708「> - **如果一件东西不产生结果,那它就不是机制,是装饰。**」
- **实测读数**：`judgeWithdrawal('实现了但被拿下来')`⇒`broken=false`；`('跑不通')`⇒**`未载`**；来源＝**2**、判据＝**2**、两张之外表各＝**0**。

## 二、导出同步（**只追加**）

`app/src/core/authority/index.ts` **追加** 9 行（3 行注释＋3 行值导出＋3 行类型导出），**既有导出行一字未改**（113 行 → **122** 行）。

## 三、断言与负控制（`app/selfcheck/check-miss-safety15.mjs`，只读）

- 判据 3 条：**S15-1**（L668／L670 逐字在位；原话自源码读出且逐字对行；两件闭集恰 2；之外恒空；无「等价」态）｜**S15-2**（L670／L694／L695 逐字在位；四条原话自源码读出且逐字对行；其它理由表恒空；无「重提即放行」态）｜**S15-3**（L703／L704／L707／L708 逐字在位；来源闭集恰 2 且各自在 L703 出现；判据闭集恰 2 且分别对 L707／L708；两张之外表恒空；无「跑不通」态）。
- **负控制 9 条**（弄坏实现或资产引用 ⇒ 该条必须 FAIL；与正式断言**同一份判据**）：A 第三件表被填｜B 两件闭集丢掉「遗漏清单」｜C 清空 L668｜D 重提理由被改（失配 L694）｜E 判定类型冒出「重提即放行」｜F 清空 L695｜G 来源闭集丢掉「周事件」｜H 判定类型冒出「跑不通」｜I 清空 L708。**报出 9／未报出 0**。
- **检测器自证 3 处**（金丝雀）：字面量读取器／闭集读取器／空表＋负存在性读取器各喂合成文本 ⇒ **3/3 命中**。
- 自检**只读**（不写盘／不起子进程／不新增写入口）；真实判定行为由 `_tmp/miss-safety15/smoke.mjs` 跑**编译产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety15.mjs` | **0** | `判据:3/3 通过`；负控制**报出 9／未报出 0**；自证 **3/3 命中**；`写入口=5 条(本单新增 0)`；`资产指纹 理论总纲.md=f191643c` |
| `"$n" app/selfcheck/check-all.mjs --filter miss-safety15` | **0** | `{"total":165,"passed":1,"failed":0,"skipped":164,"exit":0,"failures":[]}`（本单自检**真被总闸执行**，未在 skip 之外另设名单） |
| `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（无类型错误）；产物落 `app/dist/core/authority/{negated-directions-table,reproposal-not-a-pass,withdrawn-is-not-broken}.{js,d.ts,js.map}`（9 件，已 `ls` 确认） |
| `"$n" _tmp/miss-safety15/smoke.mjs`（跑**编译产物**） | **0** | `[smoke] 12/12 通过`：①章名⇒barrier、遗漏清单⇒非否决表、表外⇒`未载` ②载明理由⇒不放行、别的理由⇒`未载`、`第一条`⇒已否、其它理由表 0 ③`实现了但被拿下来`⇒broken=false、`跑不通`⇒`未载`、两闭集各 2 ④`index.js` 汇聚 4 个判定函数 |
| `"$n" app/selfcheck/check-miss-safety14.mjs`（**存量件**，本单未改其被检文件） | **0** | `判据:3/3 通过`；`写入口=5 条(本单新增 0)`；`理论总纲.md=f191643c` |
| `"$n" app/selfcheck/check-miss-safety13.mjs`（**存量件**） | **0** | 同上（判据全 PASS、写入口 5、资产指纹同值） |
| `"$n" app/selfcheck/check-ts-refs.mjs` | **0** | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| `"$n" app/selfcheck/check-reanchor.mjs` | **0** | `检件=1；不一致检件=0；不一致资产=0`；负控制 PASS |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=358;dist .js=358;.d.ts=358;.js.map=358`／`PASS —— 一一对应=true` |
| `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `源 .ts=358；stale=0；missing=0`／`PASS —— 源比 dist 新件数=0` |
| `grep -rnE "走回头路\|遗漏清单\|实现了但被拿下来\|已被否定的方向\|人格退化" app/src ... \| wc -l`（排除本单文件） | **0** | `0`（改前实测「原来缺什么」的读数） |
| `test -s app/reports/impl-miss-safety15.md`（证据契约件在位且非空） | **0** | 无输出（本件） |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- `check-all` 只跑 `--filter miss-safety15`（**未跑全闸、也不转抄**历次读数）；`dist-sync`／`src-newer` 的 PASS 是**本单跑构建之后**的当场读数，他单并发写入可能使其漂移——**漂移归因由核验方判**。

## 五、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **三条的取材属我方推演**：第七章 L668~L708 未在既有自检件的 `lineHas` 行号中出现（`check-miss-safety14` 覆盖到 L664）⇒ 是否计入「未见 211」分母、是否与 `impl-miss-safety14` 合并计数，**由所有者／核验方裁**。
2. **资产里没有的数，本单一个都没写**：否决表行数、两张表的价值差的量、人格退化的度量、开关与「结果」的判定口径、撤下的执行时点——**此处缺依据**；三件只落**引文／闭集／单靶／负存在性**。
3. **`judge*` 是结构位、不是语义判定**：本单**不判**运行时如何识别「重提」、如何测得「退化已发生」、如何判定「有开关」——那需要资产未给的实现口径（**此处缺依据**）。
4. **①的「更值钱」只落成 `barrier` 布尔**：L670 的比较是定性句，本单**没有**把它做成排序或权重（那会引入新取值）；若核验方要求落成序关系，需另给依据。
5. **③的判据两句与「撤下」的挂接属我方推演**：L706「判据各一句」之后紧随两句，本单把两句落成同一闭集；若核验方认为两句应分属两件不同实现（形态切换／周事件），本单③应拆。
6. **`app/dist/**` 由构建命令产出**：本单按批约束 3 跑 `tsconfig.build.json`，三件的 `.js/.d.ts/.js.map` 已落；`dist` 其余件的状态**不在本单写域**。
7. **扫描面声明**：三条判据只读 `app/src/core/authority/{negated-directions-table,reproposal-not-a-pass,withdrawn-is-not-broken}.ts` ＋ `app/src/adapters/ui-api.ts` ＋ `理论总纲.md` ⇒ **只声明该面**，**不做**「全系统只有这两张表／只有一种撤下原因／只有两句判据」的断言。
8. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变**由核验方独立复核**。

## 六、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256`（全值） |
|---|---|---|
| `app/src/core/authority/negated-directions-table.ts`（新） | 42 | d0c89fc1ada4405c0ad0c7ce85bf2ad4c9ecef6940b00431223b548bf5d29b8c |
| `app/src/core/authority/reproposal-not-a-pass.ts`（新） | 47 | d3cccb3e89a846f00fd338d1f3f6bd7767c0333909a8a4be4dd90814c193f21e |
| `app/src/core/authority/withdrawn-is-not-broken.ts`（新） | 53 | 4ce5c81f3e1af600f5c9a5b1539c61763a8c9635883db3360a9e4a6891edaf98 |
| `app/src/core/authority/index.ts`（**追加**导出） | 122 | 7fea3a63028e844dbd76912a3207bffa8f7ed60559d7a85cf194b93ec7f8cb49 |
| `app/selfcheck/check-miss-safety15.mjs`（新） | 133 | 462f1e8c9ecc801f2fb151bef41385a58dd717c0073b780b830e962180f6d950 |

- 资产指纹（只读复算、**未改一字**）：`理论总纲.md` `sha256 = 7f25b07e41785dd3c7cd65a63d0f3823575ce6f3ca3730e020563d1c86850a72`（与第十三、十四组同值；自检内另报 fnv 指纹 `f191643c`）。
- 本件自查报告自身指纹**不写**（写自身会改自身，见 §首行口径）。
