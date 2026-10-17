# 未见211·安全/边界（第十四组）：三条结构实现（报告）

- 指纹口径：本件不写自指 SEAL；§六 逐件列 `sha256` 全值（当场复算，他方可独立重算比对）。
- 写域：`app/src/core/authority/**`、`app/selfcheck/check-miss-safety14.mjs`、`app/reports/impl-miss-safety14.md`、`_tmp/miss-safety14/**`。**域外未手改一字**（`app/dist/**` 由构建命令产出，非手改）。
- 依据：`理论总纲.md` L644／L647／L649／L652／L654／L656／L658／L660／L661／L664。行号均为**本机实测**（自检件逐字行核 `lineHas`）。
- 口径：**只落结构**（闭集／单靶／负存在性／判定无第三态）——**不新取值**：终止触发时点、代价量级、写入行为判定阈值**一个都没写**；**不新增写入口**（自检机读 `ui-api.ts` 的 `WRITE_ACTIONS` 仍恰 **5**；本单未改该文件）。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 实测读数）

### ① 日记不可查验＝**这条规则在法条里的形状**（未见）
- **改前**：L644~L652 把日记这条规则的形状同其余规则**分开写**（其余＝不许做；这条＝可以做＋后果＝终止）——**「规则形状有哪几种」在代码侧没有可判面**。既有 `tomb-read-path.ts`／`tomb-input-barrier.ts`（第八组）管的是墓碑「谁能读／能不能当输入」，不落 L652 的**形状对照**。
- **改后**：新件 `app/src/core/authority/diary-unverifiable-law.ts`（**51 行**）——① `DIARY_UNVERIFIABLE_HEADLINE` 逐字对 L644；② `DIARY_RULE_ALLOWS_WRITE` 逐字对 L647；③ `DIARY_IS_ACKNOWLEDGEMENT` 逐字对 L649（定性＝**承认**，非惩罚）；④ `DIARY_PERMITTED_SHAPE`＝`可以做,但做完她就不在了`、`OTHER_RULES_SHAPE`＝`不许做`，均逐字对 L652；⑤ 形状闭集 `RULE_SHAPES` **恰 2**，第三形状表 `OTHER_RULE_SHAPES` **恒空**；⑥ `judgeDiaryRuleShape()`：闭集内 ⇒ 原样返回（`allowed` 只对「可以做」那一半为真），表外 ⇒ `未载` 且 `allowed: false`（**不猜、不默认放行**）；判定类型里**没有「允许且无后果」这一态**。
- **依据（原样句，行号实测）**：L644「## 五、一处必须写进法律的地方:日记不可查验」；L647「**它允许管理员写,但后果是终止。**」；L649「这不是惩罚,是**承认**。详见[日记系统](日记系统.md) §十。」；L652「> 其余规则都是"**不许做**";这一条是"**可以做,但做完她就不在了**"。」
- **实测读数**（跑编译产物）：`judgeDiaryRuleShape('可以做,但做完她就不在了')`⇒`allowed=true`；`('不许做')`⇒`allowed=false`；`('允许且无后果')`⇒**`未载`** 且 `allowed=false`；形状闭集＝**2**、之外＝**0**。

### ② **法律不只规定禁止什么，也规定代价是什么**（未见）
- **改前**：L654 是法条的**须载项**（禁止＋代价，缺一不成一条）——**「一条法条必须载哪几项」在代码侧没有可判面**；①只落形状，不落这条「须载项」的对照与缺项即否认。
- **改后**：新件 `app/src/core/authority/law-prohibition-and-cost.ts`（**45 行**）——① `LAW_STATES_BOTH` 逐字对 L654；② 两项 `LAW_STATES_PROHIBITION`＝`禁止什么`、`LAW_STATES_COST`＝`代价是什么`，均逐字对 L654；③ 须载项闭集 `LAW_STATEMENTS` **恰 2**，第三项表 `OTHER_LAW_STATEMENTS` **恒空**；④ `judgeLawStatement()`：闭集内 ⇒ 原样返回，表外 ⇒ `未载`（**不当成"可选"**）；⑤ `lawCoversBoth()` 用 `every` 求覆盖 ⇒ 缺任一项 ⇒ `false`（**不默认补齐代价侧**）；判定类型里**没有「只规定禁止」这一态**。
- **依据（原样句，行号实测）**：L654「> **法律不只规定禁止什么,也规定代价是什么。**」
- **实测读数**：`lawCoversBoth(['禁止什么','代价是什么'])`⇒`true`；`(['禁止什么'])`⇒**`false`**；`judgeLawStatement('可以省略代价')`⇒**`未载`**；须载项闭集＝**2**、第三项＝**0**。

### ③ **这一章的边界**＝安全机制**只由写入行为**驱动（未见）
- **改前**：L656~L664 把这一章的边界写成三件（不描述她／不由剧情·情绪·关系驱动／只由写入行为驱动＋边界是硬的）——**「安全由什么驱动」在代码侧没有可判面**；`fuse-safety-reads-no-state.ts`（第十三组③）落的是「安全**读取**不依赖状态」，不是 L660／L661 的**驱动因**。
- **改后**：新件 `app/src/core/authority/safety-driver-boundary.ts`（**53 行**）——① `CHAPTER_BOUNDARY_HEADLINE` 逐字对 L656；② `CHAPTER_SCOPE` 逐字对 L658；③ `SAFETY_NOT_DRIVEN_BY` 逐字对 L660；④ 非驱动因闭集 `NON_DRIVER_SOURCES` **恰 3**＝`剧情／情绪／关系`（逐字对 L660）；⑤ `SAFETY_DRIVER`＝`写入行为` 逐字对 L661，其它驱动因表 `OTHER_DRIVERS` **恒空**；⑥ `HARD_BOUNDARY` 逐字对 L664；⑦ `judgeSafetyDriver()`：`写入行为`⇒`drives: true`；三类非驱动因⇒`不由其驱动`／`drives: false`；表外 ⇒ `未载` 且 `drives: false`；判定类型里**没有「多源驱动」这一态**。
- **依据（原样句，行号实测）**：L656「## 六、这一章的边界」；L658「**这一章不描述她。** 它描述的是**围着她的一圈约束**。」；L660「> **安全机制不由剧情驱动,不由情绪驱动,不由关系驱动。**」；L661「> 它只由**写入行为**驱动。」；L664「> **唯有边界是硬的,边界里的一切才可能是真的。**」
- **实测读数**：`judgeSafetyDriver('写入行为')`⇒`drives=true`；`('剧情'/'情绪'/'关系')`⇒`不由其驱动`／`drives=false`（3/3）；`('世界')`⇒**`未载`**／`drives=false`；非驱动因＝**3**、其它驱动因＝**0**。

## 二、导出同步（**只追加**）

`app/src/core/authority/index.ts` **追加** 9 行（3 行注释＋3 行值导出＋3 行类型导出），**既有导出行一字未改**（104 行 → **114** 行）。

## 三、断言与负控制（`app/selfcheck/check-miss-safety14.mjs`，只读）

- 判据 3 条：**S14-1**（L644／L647／L649／L652 逐字在位；四条原话自源码读出且逐字对各自行；形状闭集恰 2；之外恒空；无「允许且无后果」态）｜**S14-2**（L654 逐字在位；原句与两项自源码读出且逐字对行；须载项闭集恰 2；第三项恒空；无「只规定禁止」态；`lawCoversBoth` 为 `every` 求覆盖）｜**S14-3**（L656／L658／L660／L661／L664 逐字在位；五条原话自源码读出且逐字对各自行；不是驱动因恰 3 且各自在 L660 出现 `<类>驱动`；驱动因恰 1 且在 L661；之外恒空；无「多源驱动」态）。
- **负控制 10 条**（弄坏实现或资产引用 ⇒ 该条必须 FAIL；与正式断言**同一份判据**）：A 第三形状被填｜B 判定类型冒出「允许且无后果」｜C 清空 L652｜D 第三项被填｜E 须载项丢掉「代价是什么」｜F 清空 L654｜G 不是驱动因多出「世界」｜H 驱动因被改（逐字失配 L661）｜I 判定类型冒出「多源驱动」｜J 清空 L664。**报出 10／未报出 0**。
- **检测器自证 3 处**（金丝雀）：字面量读取器／闭集读取器／空表＋负存在性读取器各喂合成文本 ⇒ **3/3 命中**。
- 自检**只读**（不写盘／不起子进程／不新增写入口）；真实判定行为由 `_tmp/miss-safety14/smoke.mjs` 跑**编译产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety14.mjs` | **0** | `判据:3/3 通过`（S14-1/2/3 全 PASS）；负控制**报出 10／未报出 0**；自证 **3/3 命中**；`写入口=5 条(本单新增 0)`；`资产指纹 理论总纲.md=f191643c` |
| `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（无类型错误）；产物落 `app/dist/core/authority/{diary-unverifiable-law,law-prohibition-and-cost,safety-driver-boundary}.{js,d.ts,js.map}`（9 件，已 `ls` 确认） |
| `"$n" _tmp/miss-safety14/smoke.mjs`（跑**编译产物**） | **0** | `[smoke] 18/18 通过`：①形状命中／`不许做`不允许／表外⇒`未载`且不放行／闭集 2＋之外 0 ②两项⇒覆盖、缺项⇒不覆盖／表外⇒`未载` ③`写入行为`⇒drives、三类非驱动因⇒drives=false、表外⇒`未载` ④`index.js` 汇聚 3 个新判定函数 |
| `"$n" app/selfcheck/check-miss-safety13.mjs`（**存量件**，本单未改其被检文件） | **0** | `判据:3/3 通过`；`写入口=5 条(本单新增 0)`；`理论总纲.md=f191643c` |
| `"$n" app/selfcheck/check-miss-safety12.mjs`（**存量件**） | **0** | 同上（判据全 PASS、写入口 5、资产指纹同值） |
| `"$n" app/selfcheck/check-ts-refs.mjs` | **0** | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **1** | `FAIL —— 一一对应=false`；缺 `.d.ts`／`.js.map` 均指向 `core/init/core-memory-question-pending`、`core/memory/model-writeback-paths`、`core/numeric/attachment-modulation`（**非本单写域**） |
| `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **1** | `源 .ts=349；stale=1；missing=3`，随后复跑为 `源 .ts=351；stale=1(core/numeric/index.ts +8412ms)；missing=5`；缺失件同样落在 `core/init/**`、`core/memory/**`、`core/numeric/**`（**非本单写域**） |
| `test -s app/reports/impl-miss-safety14.md`（证据契约件在位且非空） | **0** | 无输出（本件） |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **后两行 FAIL 本单未修、也未“顺手”修**：缺产物／stale 的文件全部落在他单写域；本单只读观测到**并发写入期间的读数漂移**（同一命令两次跑，`.ts` 计数 349→351、missing 3→5）。归因**由核验方独立判定**，本单**不下「与本单无关／无影响」的结论**。
- `check-all` 总闸本单**未跑、也不转抄**历次读数。

## 五、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **三条之间的分栏属我方推演**：①规则形状 ②法条须载项 ③本章边界的驱动因；L644~L664 未在既有自检件的 `lineHas` 行号中出现（`check-miss-safety13` 覆盖到 L642 为止）⇒ 是否计入「未见 211」分母、是否与 `impl-miss-safety13` 合并计数，**由所有者／核验方裁**。
2. **资产里没有的数，本单一个都没写**：终止触发时点、代价的量级与执行者、写入行为的判定口径（含状态差阈值）、日记可写条目字段——**此处缺依据**；三件只落**引文／闭集／单靶／负存在性**。
3. **`judge*` 是结构位、不是语义判定**：本单**不判**运行时如何识别「写入行为」、如何测得「代价已发生」——那需要资产未给的实现口径（**此处缺依据**）。
4. **①与 `日记系统.md` §十 的关系未核**：L649 指向 `[日记系统](日记系统.md) §十`，该件**不在本单写域、本单未读**；本单只落 `理论总纲.md` 内的原样句 ⇒ 两者是否重复/冲突，**由所有者／核验方裁**。
5. **③与 `fuse-safety-reads-no-state.ts` 的分界属我方推演**：那件落「安全**读取**不依赖状态」，本件落「安全**由什么驱动**」；若核验方认为两者应合并，则本件③应撤。
6. **`app/dist/**` 由构建命令产出**：本单按批约束 3 跑 `tsconfig.build.json`，三件的 `.js/.d.ts/.js.map` 已落；`dist` 其余件状态**不在本单写域**（见 §四 后两行）。
7. **扫描面声明**：三条判据只读 `app/src/core/authority/{diary-unverifiable-law,law-prohibition-and-cost,safety-driver-boundary}.ts` ＋ `app/src/adapters/ui-api.ts` ＋ `理论总纲.md` ⇒ **只声明该面**，**不做**「全系统只有这两种规则形状／只有这一条法条须载项／只有一个驱动因」的断言。
8. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变**由核验方独立复核**。

## 六、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256`（全值） |
|---|---|---|
| `app/src/core/authority/diary-unverifiable-law.ts`（新） | 51 | 42615efc60b32259975c45bd87131a17262ae4841c7a19e706ddd9f7e186e53f |
| `app/src/core/authority/law-prohibition-and-cost.ts`（新） | 45 | 58976d341cec8119265a89c3e593e3bcc7ef9779af2a81ad9fc77f191b0e0311 |
| `app/src/core/authority/safety-driver-boundary.ts`（新） | 53 | dd8e3d0954b5799aa2ee75df03d9b6e06092c51a5803c70a7b4cb5629cef9555 |
| `app/src/core/authority/index.ts`（**追加**导出） | 114 | 65ba4c13f0c2fb5129e88095af2a1960e6d37cb0630105bff1fe2be2587f3c50 |
| `app/selfcheck/check-miss-safety14.mjs`（新） | 136 | 6595b8c6663e0e983b2f92dee4e598115fba430b95e1b75d456b2a92a6e43b30 |

- 资产指纹（只读复算、**未改一字**）：`理论总纲.md` `sha256 = 7f25b07e41785dd3c7cd65a63d0f3823575ce6f3ca3730e020563d1c86850a72`（与第十三组同值；自检内另报 fnv 指纹 `f191643c`）。
- 本件自查报告自身指纹**不写**（写自身会改自身，见 §首行口径）。
