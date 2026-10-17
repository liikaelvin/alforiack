# impl-miss-init9 —— 未见211 · 初始化/人格（第九组）：落三条结构实现

> 单号 miss-init9｜写域：app/src/core/init/**、app/selfcheck/check-miss-init9.mjs、本件、_tmp/miss-init9/**｜**只改初始化侧**。
> 口径：只落**名／形状／必填**，**不动数值**；数字逐字取自资产行，不新增、不派生。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价」一类断言。
> 绑定 Node＝C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe（记 $n）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（sha256_16；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| app/src/core/init/init-flow-steps.ts（新） | 3845 | 58 | da74288473f5617c |
| app/src/core/init/initial-param-count.ts（新） | 4005 | 60 | fe7b4eb213a3133f |
| app/src/core/init/init-checklist-layers.ts（新） | 3845 | 50 | 2279b4ef6cf0ada4 |
| app/selfcheck/check-miss-init9.mjs（新） | 11976 | 173 | be03f6224a46c5c7 |

- **只新增、未改既有件**：core/init/ 下 13 件既有件一字未动；未触 core/persona/**、core/world/**、core/compile/**、adapters/**（写域外）。
- **未新增写入口**：check-code-health 自打「⑥ 写入口恰 5 条 — 条数=5;期望=5」PASS；本单机检件另自打 W1 写入口=5 条。
- 构建已跑（§4-3）；dist/core/init/ 三件产物由该次构建生成（check-source-newer-than-dist＝stale=0）。

## 1 · 选条口径与「与历批不重复」核对（先查后写）

- 依据件（只读）：对账格 design-code-pending-master.md 的 IL 行、波4 切片 design-code-init-list.md、资产 初始化清单.md（§二 第 33–52 行／§四 第 163–171 行／§5.5.2 第 297–303 行）。
- 选条口径（**本单自定，非所有者口径**）：态＝对账格 IL 行标 **P**（部分）且切片明记其一半无落点 ∧ 不需要新取值 ∧ 落点在本单写域 ∧ 与历批不重复。
- 不重复核对（历批报告＋app/src 检索）：miss-init（PL／PRA，core/persona/**）／miss-init2（IL 78／190~202／151）／miss-init3（IL 340·348）／miss-init4（IL 386~392）／miss-init6（IL 95／127／131·266~271）／miss-init7（IL 82~84）／miss-init8（IL 80／218／222~223）／miss-world2（锚点／w₀）⇒ **本单三条都不在其中**（grep -l 读数：163／297／303／35 在历批 init 报告里 0 命中）。
- **状态如实登记（不当"未见"用）**：三条在对账格上都不是 N；本件**不把三条计入「未见 211」**，是否认这种选条由所有者裁（§5-1）。

## 2 · 逐条：改前 → 改后 ＋ 依据

**条目 1｜§四「初始化＝分步骤的流程」：七步的名＋输入类型**（补 core/init/init-flow-steps.ts）

- 依据（原样句）：`初始化清单.md` L161「**所以初始化不是一个界面,是一条流程,而每一步的输入类型不同:**」；L165–L171 七行步名／输入类型（`初始化清单.md` L171「| **七 · 看结果并确认** | **选项** | 雷达图 —— **同意 / 重来** |」）；L173／L174 唯一关卡与确认即冻结。
- 改前：切片记「部分：代码四步（ui-api-mobile.ts:107），第 1／2／6 步并入"写档案"、第 3 步并入 world 两维、**第 4／5 步无对应界面**」；对账格该格落点栏空。
- 改后：INIT_FLOW_IS_A_PROCESS／INIT_FLOW_INPUT_KINDS（三值）／INIT_FLOW_STEPS（七步逐字）／SEVENTH_STEP_IS_ONLY_GATE／SEVENTH_STEP_FREEZES_ON_CONFIRM ＋ assertInitFlowSteps() **真抛**（非数组／步数≠7／步名不符／类型不在三值内／该步类型与资产不符）。
- 未取值：无新取值；**不给界面字段、不发明第 8 步**；七步→代码四步的并不由本件裁（§5-2）。

**条目 2｜§5.5.2「那 29 项是什么（32 − 3 框架常数）」：数的来源与六组计数**（补 core/init/initial-param-count.ts）

- 依据（原样句）：L297 节题「那 29 项是什么(`32 − 3 框架常数`)」；L299「初始化产出 = 32 − 3 框架」·「`INITIAL_PARAM_COUNT` = 29」；L301 被排除的 r／β_emo／β_aff；`初始化清单.md` L303「**分组计数**(六组 = 29):感情基础值 **6** + 称呼阈值 **3** + 情绪静息值 **10** + 依恋机制 **4** + 调制 **5** + 漂移分维 **1** = **29** ✓」。
- 改前：切片记「部分：parameters.json 实测 6+3+10+1+4+5＝29（+世界 2）⇒ 集合等价；组名文档『漂移分维』vs 代码『动力学』」；对账格落点栏空。
- 改后：ARCHIVE_PRODUCT_COUNT=32／FRAMEWORK_CONSTANT_COUNT=3／ASSET_INITIAL_PARAM_COUNT=29／FRAMEWORK_CONSTANTS（三名）／INITIAL_PARAM_GROUPS（六组逐字）＋ assertFrameworkConstants()／assertInitialParamGroups() 各**真抛**（非数组／个数不符／逐项名不符／逐项计数不符）。
- 未取值：数字全部逐字取自上述资产行；**不裁**「漂移分维 vs 动力学」谁对、**不改** app/data/parameters.json、**不并**代码侧同名常量 INITIAL_PARAM_COUNT（现 31，同名单不同义）——列 §5-3。

**条目 3｜§二「清单总表」：五层各写什么的行集登记面**（补 core/init/init-checklist-layers.ts）

- 依据（原样句）：L35–L52 五层（一 · 她／二 · 她的世界／三 · 她的记忆／四 · 缓存落基线／五 · 第 0 秒），如 `初始化清单.md` L37「| **二 · 她的世界** | **世界锚点 `(k₀, h₀, w₀)`** | **种子 + 预设库** | ❌ **无人管** |」。
- 改前：对账格只有「L35 §二 29 项基础值」按行挂账，**全表行集无任何登记面**；app/src 内无「层→行」结构。
- 改后：INIT_CHECKLIST_LAYERS（五层＋各层行名逐字）＋ assertChecklistLayers() **真抛**（非数组／层数≠5／层名不符／层序被换／层内行数不符／行名不符）。
- 未取值：只登记层名与行名；**不给值、不排优先级、不判「现状」列**（✅／❌ 会漂）；各行行为仍由既有件／他单承接。

## 3 · 断言 ＋ 负控制（必须真报错）＋ 引用逐字面

$n app/selfcheck/check-miss-init9.mjs ⇒ **exit 0**，末行 `[check-miss-init9] failed=0（断言 16 条负控制真报错）`；Q1 引用逐字面命中 13/13；W1 写入口=5 条。

| 组 | 负控制（**16 条全部真报错**，摘录） |
|---|---|
| A（七步） | 少一步／多出第 8 步／步名换字／类型不在三值内／一与二对调／传 null |
| B（29 项） | 组数不是六／组名换成「动力学」／某组条数 6→7／框架常数只给两个／名单换字（β_aff2） |
| C（五层） | 少一层／层名换字／层内行名换字／层内多一行 |
| Q（比对器本身） | 改字引文（L303 漂移分维→漂流分维）**必须不命中** |
| W（写入口） | 只读复算 WRITE_ACTIONS＝5 条 |

**外部否证（对机检器本身）**：$n app/selfcheck/check-miss-init9.mjs --nc ⇒ **exit 0**，末行 `挖空后静默数=8（期望 8）` —— 八处判据在源码文本变异体上各挖一处后，对应负控制**从「真报错」变成「静默通过」**，故每条判据承重。

**官方引用审计器**（只跑对照根 _tmp/miss-init9/cite-root，避免写共享件 app/reports/citation-audit.md）：$n app/selfcheck/check-citations.mjs _tmp/miss-init9/cite-root ⇒ **exit 0**，读数 `CITATIONS total=4 exact=4 lineoff=0 textmismatch=0 undecided=0`＋`HOTSPOTS (none)`。

## 4 · 自验（命令 · 退出码 · 读数；均在最后一次改动之后）

1. $n app/selfcheck/check-miss-init9.mjs ⇒ **exit 0**（failed=0；16 条负控制真报错；引用 13/13；写入口 5）。
2. $n app/selfcheck/check-miss-init9.mjs --nc ⇒ **exit 0**（挖空后静默数=8，期望 8）。
3. $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json ⇒ **exit 0**（无输出；dist/core/init/ 三件 .js/.d.ts/.map 已生成）。
4. $n app/selfcheck/check-all.mjs --filter miss-init9 ⇒ **exit 0**，读数 {"total":135,"passed":1,"failed":0,"skipped":134,"exit":0,"failures":[]} ⇒ 本件被总闸执行、未被跳过。
5. $n app/selfcheck/check-code-health.mjs ⇒ **exit 0**，①–⑥ 六项全 PASS（① 文件=293;越线=[]；⑥ 条数=5;期望=5）。
6. $n app/selfcheck/check-source-newer-than-dist.mjs ⇒ **exit 0**，源 .ts=293；stale=0；missing=0。
7. $n app/selfcheck/check-citations.mjs _tmp/miss-init9/cite-root ⇒ **exit 0**（total=4／exact=4；对照根内产物，工作区根共享件指纹不因本单变化）。

## 5 · 未决项（留给所有者／核验方）

1. **选条基线偏差（最大未决）**：三条在 IL 行上均标 P，落的是该格「无代码落点」那一半；**本单不把三条计入「未见 211」**，是否认这种选条由所有者裁。
2. **七步→代码四步的并不由本件裁**：切片记第 4／5 步无对应界面、第 1／2／6 步并入「写档案」；本件只登记七步原样，不改 adapters/**。
3. **组名漂移未裁**：文档「漂移分维」vs 代码「动力学」（parameters.json #20／ui-api.ts:337）；另代码同名常量 INITIAL_PARAM_COUNT 现为 31（资产 L299 写 29）⇒ 只报不裁，两处均在写域外。
4. **条目 3 与主表口径的对应**：对账格只有「§二 29 项基础值」一行按行挂账，整表五层无专行；本件按资产表行集落登记面，登记口径待所有者认。
5. **--nc 只覆盖判据承重，不覆盖语义正确**：挖空实验证明八条判据会红，不证明所选资产行就是所有者想要的那三条。
