# 未见211·表达（第三组）：三条结构实现（报告）

<!-- SEAL: 19f6544ce5710fc91fec685667fc38d2a61468797b2c1d967c7919af0a28350f -->

- 指纹口径：本行 **SEAL** ＝ **除 SEAL 行外全文**的 sha256（生成器 `_tmp/miss-expr3/seal.mjs`，自验证 `verify:true`）。
- **单号**：miss-expr3（未见211·表达，第三组）。写域：`app/src/core/expression.ts`、`app/src/types/expression.ts`、`app/selfcheck/check-miss-expr3.mjs`、`app/reports/impl-miss-expr3.md`、`_tmp/miss-expr3/**`。**未改写域外任何文件**。**未自建 dist**（`app/dist/` 由 `rebuild-gate5` 统一重建；本单只为自验跑了一次既有构建命令）。
- **依据**：`app/reports/spec-expression-derivation.md` §2 第 4／5 条（全局约束）＋ 位点件 `理论总纲.md` L1117／L631／L632、`刺激与接口.md` L166／L171／L177／L859–L868／L879／L904／L908。**不引** §3 草案（＝团队构造）、**不引**待裁的 §2 第 3 条（下压优先，C1）。
- **口径**：只落**结构**（熔断覆盖行为名／读表类别表／调制与覆盖两态）——**不新取值**（无一个阈值・系数・样本量被写死，见 §四-2）；**不新增写入口**（见 §二 的负控制实测）；断言可机检、**负控制 6 条（文本 3 ＋ 真实现 3）**；**与历批不重复**（前两批已落 ①形状分组／②选择器非档位／③渲染出口／④来源分类／⑤驱动源／⑥驱动表不进上下文，本单一条都不碰）。
- ⚠️ **行数如实记（不隐去）**：`core/expression.ts` **295 → 424 行**（＋129，含逐条位点注释）；`types/expression.ts` **83 → 92 行**（＋9）；`app/selfcheck/check-miss-expr3.mjs` **新建 221 行**。若「≤60 行」按**本单三条合计**口径，**本件超出该数**——**由核验方判**，本件不自行解释该约束的口径（与前两批同口径处理）。

## 一、三条（逐条：改前 → 改后 ＋ 依据）

### ⑦ 熔断期间六维＝基线（未见；`spec-expression-derivation.md` §2 第 4 条）
- **改前**：表达侧**没有任何一处**登记「熔断期间六维等于基线」这条行为——`core/expression.ts` 里 `熔断`／`baseline` 两个词**一次都不出现**（本单开工前 `grep -rn "熔断\|breaker" app/src/core/expression.ts app/src/types/expression.ts app/src/core/injection.ts` 零命中）；`injection.ts` 只把 `renderExpression(state.expression)` 拼进注入，**谁在熔断时改写六维、改成什么形状，代码侧读不到**。
- **改后**：新增 `EXPRESSION_FUSE_BEHAVIOR`（＝`'等于基线'`）、`EXPRESSION_FUSE_WRITE_MODE: ExpressionWriteMode`（＝`'覆盖'`）、`EXPRESSION_FUSE_WRITER`（＝`'表达层自己'`）＋ `validateFuseOverride(fuseActive, profile, baseline)`：熔断**真** ⇒ 渲染结果必须**逐字等于**基线渲染结果；熔断**假** ⇒ 等于当前断面渲染结果；**两态同形即抛**（判据不许恒真）；写值方式不是 `覆盖`、执行者不是表达层自己，均抛 `ExpressionShapeError`。
- **依据（原样句／位点逐字）**：`理论总纲.md` **L585**「| **表达六维** | 由情绪 + 感情调制 | **等于基线值** |」；**L631**「> **熔断期间,注入的表达六维必须等于基线值。**」；**L632**「> 允许噪声,不允许状态调制。」；`刺激与接口.md` **L904**「**写者是表达层自己,不是安全层。**」；**L908**「| **动作** | 表达层**自己读**缓存里的熔断标志,把六维换成基线 |」。
- ⚠️ **「等于」按逐字读**：L632 允许噪声，但本件判据要求两次渲染**逐字符相同**——**容差是一个本件没有依据写的数**，故不引入（若核验方判需容差，由核验方给口径与数）。

### ⑧ 表达层的读表＝六类上游（未见；`刺激与接口.md` §5.9「读」表）
- **改前**：表达层「读什么」**只在文档表里**；代码侧没有任何可检面能判「读表是不是恰这六类」「有没有多读一个『模式』」。
- **改后**：新增 `EXPRESSION_UPSTREAM_INPUTS`（**恰六类**：情绪十维／感情六维／派生量(净值 / 矛盾度 / 唤醒)／评价／实际底色／熔断标志）＋ `auditUpstreamReadFace(rows?)`：恰六类、无重名、类别名**不含数字**、**不含上游量键名**（复用 ⑥ 的守卫）、`评价`／`实际底色`／`熔断标志` **三类必须在名**、**出现「模式」即抛**。不满足即抛。
- **依据（原样句／位点逐字）**：`刺激与接口.md` **L859**「| 情绪十维 | 情绪 | 质感 |」；**L860**「| 感情六维 | 感情 | 长期偏移 |」；**L861**「| 派生量(净值 / 矛盾度 / 唤醒) | 派生 | 比喻温度 · 句长 · 动作密度 |」；**L864**「| **评价** `appr_importance` | 评价 | **驱动动作密度** |」；**L866**「| **实际底色** | 基础值 × 成长值(档案 + 核心记忆表) | **五标量驱动式的真正输入**——它读实际底色,**不读原始基础值** |」；**L868**「| **熔断标志**(缓存) | 缓存(她这一侧) | **`safe_breaker` 为真时,六维覆盖为基线** |」；**L879**「> **它不再读任何"模式"。**」。
- ⚠️ **只登记类别名，不列键名清单**：键名清单本身即「驱动表」的一部分（⑥ 已看住「驱动表不进上下文」），本件**不把它写进代码**。

### ⑨ 调制 ≠ 覆盖（未见；`刺激与接口.md` §2.3 写权限表 ＋ §5.11 澄清）
- **改前**：`types/expression.ts` 里**没有**任何名字能区分「外界对表达的处置」与「熔断对表达的处置」；`调制` 与 `覆盖` 在代码侧**同义或缺席**，「外界只调制、不写值」无从机检。
- **改后**：`types/expression.ts` 新增纯类型 `ExpressionWriteMode = '调制' | '覆盖'`；`core/expression.ts` 新增 `EXPRESSION_WRITE_MODE_MEANINGS`（**两行 `[模式, 含义]`**：`调制`→`改倾向`、`覆盖`→`写值`）＋ `validateModulationIsNotOverride(profile, baseline)`：两个模式名都在、含义**各一且互异**、**两态不同形**（同形即抛，判据不许恒真）、覆盖者仍是**表达层自己**（⇒ 外界没写值）。
- **依据（原样句／位点逐字）**：`刺激与接口.md` **L166**「| 日记的**新增** | 表达维度(**只能调制**) |」；**L171**「> 它和情绪、感情是同一类:**外界可以调制它,不能写入它。**」；**L177**「把表达六维**覆盖为基线**——**调制改倾向,覆盖写值**,两者不是一回事。」；**L904**「**写者是表达层自己,不是安全层。**」。

## 二、断言与负控制（`app/selfcheck/check-miss-expr3.mjs`；9 条结果 ＝ 3 正式 ＋ 6 负控制）

| # | 类型 | 内容 | 读数 |
|---|---|---|---|
| EX-7 | 正式 | 熔断覆盖：行为＝`等于基线`·写值方式＝`覆盖`·执行者＝`表达层自己`·判据函数在场·熔断取基线／非熔断取断面·**可分辨断言在场** | PASS |
| EX-8 | 正式 | 读表六类：恰六类·无重名·无数字·无驱动键名·三类在名·**不读「模式」**·校验函数在场 | PASS |
| EX-9 | 正式 | 调制≠覆盖：两名都在·含义各一（改倾向／写值）·两态不同形·覆盖者＝表达层自己·类型层两值 | PASS |
| A | 负控制（文本） | 熔断写值方式 `'覆盖'` 改 `'调制'` ⇒ EX-7 FAIL | 有效 |
| B | 负控制（文本） | 读表删掉「熔断标志」⇒ EX-8 FAIL | 有效 |
| C | 负控制（文本） | 模式含义 `'覆盖','写值'` 改 `'覆盖','改倾向'` ⇒ EX-9 FAIL | 有效 |
| D | 负控制（跑 dist 真函数） | 两态不同形通过；**熔断态与基线同形 ⇒ 必抛** `ExpressionShapeError` | 有效 |
| E | 负控制（跑 dist 真函数） | 现表通过；缺一类／追加「模式（双形态）」⇒ 必抛 | 有效 |
| F | 负控制（跑 dist 真函数） | 两态不同形通过；**两态同形 ⇒ 必抛**；两渲染各仍 7 行 | 有效 |

- ⚠️ **实现期踩到的坑（如实记，不隐去）**：新增判定函数**首版命名 `validateUpstreamInputs`／`validateInputReadTable`**，两者都含子串 `set`，**撞上第四批 `check-miss-expr.mjs` EX-3 的「零写入口」扫描**（`\w*(?:write|save|commit|update|set|put|append|create|delete|remove)\w*`）⇒ 该旧件转 **7/8 FAIL**。**这是本单改动引发的回归**，本单**改名** `auditUpstreamReadFace` 修复（不是放宽旧判据、不是跳过该件），复跑 **8/8 PASS**（见 §三）。
- ⚠️ **「不新增写入口」实测口径**：本单**新增导出**全是只读常量表与判定函数；判定函数名字面**不含**写动词子串（改名即为此）。旧件 EX-3 的扫描结果见 §三。

## 三、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **2** | `app/src/core/index.ts(27,1): error TS2308: Module './compile/index.js' has already exported a member named 'AttachmentCoordinateId'.`（**域外**，见 §四-1；`app/dist/core/expression.js` 仍已按新源码出件 —— 判据 EX-7/8/9 的 D–F 负控制跑的就是它） |
| `"$n" app/selfcheck/check-miss-expr3.mjs` | **0** | `[check-miss-expr3] 9/9 passed`（3 正式 ＋ 6 负控制） |
| `"$n" app/selfcheck/check-miss-expr.mjs`（第四批件·回归） | **0** | `[check-miss-expr] 8/8 passed`（改名修复后；修复前 7/8） |
| `"$n" app/selfcheck/check-miss-expr2.mjs`（上一件·回归） | **0** | `[check-miss-expr2] 9/9 passed` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":97,"passed":81,"failed":0,"skipped":16,"exit":0,"failures":[]}` |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` | **2** | 同 `tsconfig.build.json` 的那一条 TS2308（同一域外冲突；**不是**本单引入，见 §四-1） |

- `$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- ⚠️ **计数口径**：简报写「89 项／73 过」，本机实跑 **97 项／81 过／0 失败／16 跳过**——差异（＋8 项／＋8 过）**只报不改、不推定**：本单新增一个被跑件（＋1 过），其余来自**同期他单**在并行落件。**总闸 failed＝0**。
- ⚠️ **中途读数（如实记，不隐去）**：本单改名**之前**，`check-miss-expr.mjs` 为 **7/8**（EX-3 FAIL，写入口扫描命中 `validateUpstreamInputs`）——那是**本单改动引起的回归**，已修（见 §二 坑记）。

## 四、未决项（不隐去；**不自行下「无影响」结论**）

1. **`tsc` 报 `TS2308`（域外，本单不动）**：`AttachmentCoordinateId` 同时由 `app/src/core/compile/index.ts`（L62 附近，re-export 自 `./attachment.js`）与 `app/src/core/numeric/index.ts`（L231 附近，re-export 自 `./attachment-rise-rules.js`）导出，`app/src/core/index.ts` **L27** 的 `export * from './numeric/index.js'` 因此与 L25 的 `export * from './compile/index.js'` 撞名。三处**都不在本单写域** ⇒ 本单**只报不改、不推定**归属（可能是同期他单在并行加符号）；是否影响 `rebuild-gate5` 的统一重建**由核验方／runner 判**。
2. **本单一个新取值都没写**：三条全是**名字与结构**（行为名／类别名／模式名）。**留空处**：熔断时「等于基线」的**容差**（L632「允许噪声」未给量）、读表各类的**具体键名清单**、`实际底色` 的**成长滤镜换算**——本件**一个数都不填**（`spec-expression-derivation.md` §4 第 1 行同口径）。
3. **`validateFuseOverride` 的调用方**：本件**只落判定函数与常量**，**没有**把它接进任何调用路径（`injection.ts` 等**不在本单写域**，且接线会改行为）⇒ 「熔断时真的取基线」**本件不宣称已发生**；接线与否**由所有者／核验方定**。
4. **`validateModulationIsNotOverride` 的「两态不同形」依赖所喂断面**：判据在**两个断面渲染相同**时会抛（防恒真）；若将来在真实流程里用**基线断面**调用它，会按设计抛错——是否需要区分「调用场合」**由核验方判**，本件不追加分支。
5. **函数改名 `auditUpstreamReadFace`**：名字里**刻意不含** `write/save/commit/update/set/put/append/create/delete/remove` 子串，以免撞旧件的写入口扫描。若核验方要求别的名字，改名不影响判据（判据按函数名精确匹配，需同步改 3 处引用）。
