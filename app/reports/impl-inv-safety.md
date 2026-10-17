# 档A：安全/写入路径机械不变量 → 检查件（含负控制）

- 检查件：`app/selfcheck/check-invariants-safety.mjs`（60 行；只读、单进程、不改盘、**新增写入口＝0**）
- 依据：`app/reports/god-block-invariants-v2.md` §1「机械可判」（42 条；判级抄自 v1 `god-block-invariants.md`）；口径 `team/spec-god-behavior.md`（越界＝上帝行为；拦住＋给提示）。
- 本件**只做断言与读数**：发现真违反**只报告不修**（见末节）。**本批不写账本。**

## 一、覆盖的 INV 编号（8 条，逐条判据）

| 编号 | 断言是什么（可机检面） | 读数 |
|---|---|---|
| INV-002 | `core/safety/**` 的 import 面不含角色状态侧模块（emotion／memory／state／world／plugin／persona／injection／bias／adapters） | 导入=`./rules.js`｜`../compile/fingerprint.js`；违规 0 |
| INV-001 | 求值入口 `evaluateRules` 恰 3 形参且不含状态形参 | `[input: string ; rules: readonly SafeRule[] ; maxLength: number]` |
| INV-003 | 送进次元壁的入参块只含行为面字段（category／payload／atEpochSeconds／passphrase），无 state／persona／mood／emo／aff／memory／diary | 入参块＝`crossDimensionWall( { category: intake.category, payload: intake.emission.appendText, atEpochSeconds…` |
| INV-004 | 判据调用行号早于落地写（`writeMemory`／`writePresentDay`）＋「被拒」分支里无写、`landed: false`、两库原样返回 | 判据行 8130 < 落地行 9509／10028；被拒分支不落地=true |
| INV-010 | 已有条目分数的**改写点**恰一处（`core/memory/library.ts` 的 `activation: entry.`，落在 `markUsed` 内）＋全仓无 `.activation =` 直接赋值；`retrieve` 内不出现分数改写面量 | 全仓直接赋值=0；改写点=1（markUsed 内=1）；检索只读=true |
| INV-011 | 「外界」三目录（adapters／core/plugin／core/protection）内无情绪值／感情值向量赋值（调制＝纯函数返回，不是写入） | 外界向量写点=0 |
| INV-012 | 全仓无 `persona =` 赋值；运行时侧（plugin／protection）不出现 `persona`；读入侧只有 `adapters/file-inputs.ts` | 赋值=0；运行时侧出现=0；读入侧=`src/adapters/file-inputs.ts` |
| INV-065 | 两份条文源各自在场且不混：墙源三条键（passphraseRule／boundaryRule／semanticRule）＋安全侧 `FAIL_CLOSED_RULE` ＋ `registry.ts` 里 `god_block` 与 `safe_rules_eval` 两条登记项独立存在；墙源内不出现 `fail-closed` | 墙三条源键=true；安全自源=true；登记两条=true；源不混=true |

判据粒度如实声明：**全是面量／路径覆盖／枚举级**（v2 对「机械可判」的定义），不含语义判断；「安全模块有没有读懂角色状态」这类语义问题本件不判。

## 二、负控制（8 条，每条对应一个判据；必须真报错）

手段：对**同一份判据**喂入「故意弄坏的实现」（在内存里改文本，不落盘），要求该判据转为 FAIL。

| 负控制 | 弄坏什么 | 结果 |
|---|---|---|
| A（INV-001） | 求值入口多收一个 `state: unknown` 形参 | FAIL（形参 4 个）✅ 有效 |
| B（INV-002） | 安全模块 `import … from '../emotion.js'` | FAIL（违规 `../emotion.js`）✅ |
| C（INV-003） | 入参块塞进 `moodNow: intake.mood` | FAIL（入参块含 mood）✅ |
| D（INV-004） | 判据调用挪到落地写之后 | FAIL（判据行 15057 > 落地行 9492）✅ |
| E（INV-010） | 外界（`ui-api-self.ts`）`entry.activation = 0.9` | FAIL（全仓直接赋值=1）✅ |
| F（INV-011） | 外界（`ui-api.ts`）`aff[0] = 1` | FAIL（外界向量写点=1）✅ |
| G（INV-012） | 运行时模块（`registry.ts`）`persona = '负控制'` | FAIL（赋值=1、运行时侧出现=1）✅ |
| H（INV-065） | 摘掉「上帝阻止」登记项 | FAIL（登记两条=false）✅ |

负控制未报错 ⇒ 进程退出码 1（把「判据失效」当失败，不得静默）。

## 三、读数（本轮实跑）

- 单跑：`"$n" app/selfcheck/check-invariants-safety.mjs` ⇒ **exit 0**；`判据:8/8 通过`；8 条负控制全部「报出 FAIL（有效）」；被检文件 39 个。
- 总闸：`"$n" app/selfcheck/check-all.mjs` ⇒ **exit 0**，`{"total":47,"passed":36,"failed":0,"skipped":11}`（本件在 passed 内，未因写操作／子进程被跳过；用 `--filter invariants-safety` 单独确认过：passed 1／failed 0）。
- `$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\node\bin\node.exe`（本机 `node` 不在 PATH；用绝对路径跑，结果与位置无关）。
- 原始输出留档：`_tmp/inv-impl-safety/check-all.out.txt`。

## 四、未覆盖项与本单边界（不隐去）

1. **同档（机械可判）里属安全/写入路径但本件未断言的**：
   - INV-006（违反只有拒绝／降级／终止三种）：代码里找不到这三值作**结果枚举**的落点（`降级／终止` 只出现在权限拒绝码与编译降级文案，不是该枚举）⇒ **此处缺依据**，不自行造断言。
   - INV-015（上游不读下游状态）：属架构方向，需独立判据；本批未做。
   - INV-019（派生量不可写）：写点在数值侧，属相邻单写域。
   - INV-039（模型七条写回路径无一条写数值）：前置「七条写回路径」的落点未载 ⇒ **此处缺依据**。
   - INV-054／INV-055（熔断基线／不对称）、INV-056（日记·管理员）、INV-068（通讯单向）：属情绪侧／世界侧，非本件写域。
   - INV-073（拒绝消息只有固定一句）：代码中**搜不到该消息的实现体**（`被世界拒绝了`／`越界了` 全仓 0 命中）⇒ **未载，缺依据**，不造断言。
   - INV-092（判据须在写理论时定好）：元口径，无可机检落点。
2. **「只能证伪」档里属安全/写入路径的清单（本批只列，交只证伪单）**：INV-005（没有开关／不可配置关闭）、INV-007（外界不得直写①情绪值②感情值③已有记忆分数④安全状态）、INV-008（角色层任何路径不可写档案）、INV-009（角色层不能写 `safe_*`）、INV-013（安全规则表只读）、INV-014（安全状态不被角色模块写入）。这些是**负存在性**，本件不冒充「已证」。
3. **前查事实（未改）**：`app/src/core/protection/registry.ts` 里 `god_block` 条目仍**仅有登记、无实现体**（`side: '未载'`）；本件不动该文件，不改任何写入口。

## 五、真违反：0 处；待处置／待裁（只报告，不修）

- **真违反 0 处**：8 条断言在**未改坏的实现**上全部 PASS（读数见上），未发现与判据冲突的写入路径。
- **待裁 1 条（口径，不是违反）**：INV-010 的出处句是「只有检索能改变分数」，而代码里改**已有条目**分数的是 `markUsed`（显式「使用」标记），`retrieve` 本身只读。两者是否算同一条（「使用」是否属「检索」这一动作的一部分）**属口径问题，归所有者**；本件只按「改写点唯一且可指认」断言，**不自证等价**。
- **缺口 2 条（缺依据，故不设断言）**：INV-006 的三值结果枚举、INV-073 的拒绝消息实现体——两处**代码里没有可检落点**，需先落规格或实现，再补判据。
- 若后续有人在上述任一被检面**新增写入口或放宽断言**，本件应在总闸里转红；**不建议**为了让红变绿去改断言。
