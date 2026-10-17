# impl-miss-init4 —— 未见211 · 初始化/人格（第四组）：落三条结构实现

> 单号：`miss-init4`｜写域：`app/src/core/init/**`、`app/src/core/persona/**`、`app/selfcheck/check-miss-init4.mjs`、本件、`_tmp/miss-init4/**`｜**只改初始化侧**。
> 口径：只落**形状／关闭集／必填性**，**不动数值**；资产未裁处一律留 `待定`／`undecided` 并**真抛**，不发明默认值。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价／不影响别处」一类断言**（那属核验方）。
> 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记 `$n`）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（`sha256_16`）

| 文件 | 字节 | 行数 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/list-self-status.ts`（新） | 3397 | 54 | `ce66a2388ac100f5` |
| `app/src/core/persona/flexible-attribution.ts`（新） | 4027 | 52 | `b047d31697c96759` |
| `app/src/core/persona/take-type-stability.ts`（新） | 2753 | 41 | `0877e51d611c067b` |
| `app/selfcheck/check-miss-init4.mjs`（新） | 8146 | 164 | `331d45fc982accf3` |

计法原样：`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+process.argv[1])" <文件>`

- **未改**任何既有件：`core/init/{sentinel-block,world-seed,core-memory-empty,first-utterance,naming-gate}.ts`、`core/persona/{dimension-gate,prototype-contract,zero-time-constant}.ts`、`core/compile/stability.ts` **一字未动**。
- **未新增写入口**：读侧探针实测 `条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`（`app/src/adapters/ui-api.ts:100`，本单未触碰 `adapters/**`）。
- **未建 dist**（按全批约束）：本单**未跑** `tsconfig.build.json`；机检件读的是 `src` 源（`transpileModule` 去型别），不读 `dist`。新增三件的 `dist` 由 `rebuild-gate6` 统一重建。

## 1 · 选条口径与「与历批不重复」核对（先查后写）

- 依据件（**只读**）：`design-code-init-list.md`（IL 片）＋ `design-code-role-init.md`（RI 片）＋ 对账格 `design-code-pending-master.md` L87–L90＋资产直读 `初始化清单.md` L386–L392／`角色初始化.md` L164–L206。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（挂账格标 `N`，落点栏为 `src/` 或 `selfcheck/`）∧ **不需要新取值** ∧ 落点在本单写域（`core/init/**` 或 `core/persona/**`）∧ **与历批不重复**。
- 不重复核对：
  - `miss-init`（第一组）落 `core/persona/**` 三件＝PL 判据一（L372–381）／判据二（L383–389）／PRA「原型只做两件」（L334–338）⇒ **本单不取这四条行段**（含 RI L389–398 那对**同源**硬判据，避免二次落点）；
  - `miss-init2` 落 IL 的 `L78`／`L190~L202`／`L151`；`miss-init3` 落 IL `L340·L348`／DY `L555~L565`／DY `L102`；`miss-init-world` 落 IL `L284~L295`（`sentinel-block.ts`）；`miss-world2` 落 IL `L37·L70` 锚点／`L81` `w₀` ⇒ **本单都不取**；
  - `impl-miss-init4` 落 **IL `L386~L392`**／**RI `L196~L206`**／**RI `L171`** 三条，历批报告（`grep` 三组关键词）**均无对应落点**。

## 2 · 逐条：改前 → 改后 ＋ 依据（文件＋行号＋原样句）

### 条目 1｜§六「本文状态」的声明面（**补** `core/init/list-self-status.ts`）

- 依据（原样句）：`初始化清单.md` **L388**「| **它是什么** | **一张清单** —— 从第 0 秒到能对话,要写入哪些东西 |」／**L389**「| **它不是什么** | **不是规格** —— 各项机制在各自文档里,本文不重复 |」／**L390**「| **产物分几份** | ⚠️ **待定** —— 先有清单,再决定是否拆成"世界初始化"一份 |」／**L391**「只落了一处:**"落基线"写进 三部分架构.md**;其余只登记」／**L392**「| **本轮之后还剩** | **她的第一句话**(产品级)· **统一初始激活值的数**(标定期) |」。
- 未见记号：`design-code-init-list.md` L45 三态＝**未见**（「无对应代码断言／门」）；挂账格 IL 行「`L386~L392`︱N｜§六 本文状态：产物分几份待定、只剩两件事｜selfcheck/」。
- 改后：`INIT_LIST_SELF_STATUS`（两格照抄 L388／L389）＋`OUTPUT_SPLIT_UNDECIDED='待定'`（L390 的唯一取值）＋`REMAINING_AFTER_THIS_ROUND`（恰两项）＋ 两个校验器各**真抛**（把待定当已裁／送白 ⇒ 抛；L392 少一项／自加项／传字符串 ⇒ 抛）。
- 未取值：**无新取值** —— 「产物分几份」**仍待定**（本件不给份数、不给拆分方案名）；`统一初始激活值的数`**仍未落**（L392 自标**标定期**）。

### 条目 2｜§4.3「柔性归属」＝归属分布（**补** `core/persona/flexible-attribution.ts`）

- 依据（原样句）：`角色初始化.md` **L196**「**建议的机制**:**不输出"她是第 3 型",而输出"她在 1 型与 3 型之间,偏向 3 型"。**」／**L200**「| 输出 | 一个类型 | **一个归属分布**(重心 + 权重) |」／**L201**「| 查表 | 取那一型的预设 | **按权重混合若干原型的预设** |」／**L206**「**代价**:映射表要能读权重,而不只是读一个下标」。
- ⚠️ 状态原样（**不得读成已裁**）：同件 **L191**「⚠️ **本条是工程推断,不是文献结论,也没有落库为决议。**」／**L192**「**它写成"建议",待裁。**」⇒ 本件把它落成常量 `FLEXIBLE_ATTRIBUTION_RULING`，**不当已裁口径用**。
- 未见记号：`design-code-role-init.md` L40 三态＝**未见**（`grep` 柔性归属／归属分布／按权重／混合 **均 0 命中**）；挂账 `role-init-01`「**代码 0 命中**」；对账格 RI 行「`L196~L206`︱N」。
- 改后：`AttributionWeight{prototypeId, weight}`＋`AttributionDistribution{center, weights}`＋`assertAttributionDistribution` 五条**真抛**：传「一个类型／一个下标」⇒ 抛（L196／L206）；非 `{center,weights}` 形状 ⇒ 抛；权重表为空 ⇒ 抛（L201「**若干**原型」）；重心不在权重表里 ⇒ 抛（L200「重心 + 权重」是同一份分布的两格）；权重非非负有限数 ⇒ 抛。
- 未取值：**无新取值** —— **权重值、原型预设值、温度一律未落**（本件不含任何数值常量）；「按权重混合」的**混合算法**不在本单（L206 的「映射表要能读权重」落点在映射表侧，属他单）。

### 条目 3｜§4.1「整体稳定性 ＝ 1 − 偏移的影响占比」的可算式（**补** `core/persona/take-type-stability.ts`）

- 依据（原样句）：`角色初始化.md` **L164**「**稳定性不来自 AI,来自"把 AI 的活换成了一次查表"。**」／**L166–L169** 表「**基础** | **分类 → 查表** | **高**(确定性) ／ **偏移** | AI | 低(有噪声)」／**L171**「> **整体稳定性 = 1 − 偏移的影响占比。**」／**L177** 护栏一「**偏移必须有界——只能改类型内的差异,不能跨类型**」。
- 未见记号：`design-code-role-init.md` L36 三态＝**未见**（「`grep -rn '稳定性' app/src harness/src`＝17 命中，**全部**属 `stability.ts`（抽取器稳定性）与注释，**无一处**是"1 − 偏移占比"的可算式」）；挂账 `role-init-03`「**同名不同义**…检索时极易误认为已落地」。
- 改后：`STABILITY_IS_NOT_AI`（L164 逐字）＋`STABILITY_LAYERS`（L166/L169 两行原样名）＋`overallStability(impactShare)`＝`1 - impactShare`；非数／非有限数 ⇒ **真抛**；占比为负或大于「1」⇒ **真抛**（引 L171 的「1」与 L177 护栏一）。
- 未取值：**不写 `D_max`、不写任何阈值或影响占比的具体数** —— 式子里的 `1` 是资产 L171 **逐字**的「1 −」；域的两个端点由公式自身给出（占比＝部分占整体的份额）；本件**未导入也未改** `core/compile/stability.ts`（同名不同义，已在文件头标注）。

## 3 · 断言 ＋ 负控制（≥2，且**必须真报错**）

`$n app/selfcheck/check-miss-init4.mjs` ⇒ **exit 0**，末行 `[check-miss-init4] failed=0(断言 15 条负控制真报错)`。
**15 条负控制逐条真报错**（正样本 4 条读数见下），要点：

| # | 负控制 | 报错（截断） |
|---|---|---|
| 1 | 把「产物分几份」当已裁（给份数） | `产物分几份在资产侧是 ⚠️ 待定（初始化清单.md L390…)` |
| 2 | 待定这一格留白 | 同上 |
| 3 | L392 少一项 | `L392 恰两项，收到 1 项：…` |
| 4 | L392 自加一项 | `「世界初始化一份」不在 L392 的两项里…` |
| 5 | 传字符串（会被逐字迭代） | `入参须是字符串数组：初始化清单.md L392…` |
| 6-7 | 硬归属（下标 `3`／类型名 `'P3'`） | `硬归属（一个类型／一个下标）不是归属分布：L196…L206…` |
| 8 | 权重表为空 | `归属分布的权重表不得为空：…L201「按权重混合若干原型的预设」` |
| 9 | 重心不在权重表里 | `重心「P9」不在权重表里：…L200…` |
| 10-11 | 权重为负／为 `NaN` | `原型「P1」的权重不是非负有限数（…L201）` |
| 12-13 | 占比 `1.5`／`-0.1` | `偏移的影响占比「1.5」越出公式的域：…L171 的「1」是那个整体…` |
| 14-15 | 占比 `'0.5'`／`NaN` | `偏移的影响占比须是有限数：…L171…` |

**外部否证（对机检器本身，非源码）**：`$n app/selfcheck/check-miss-init4.mjs --nc` ⇒ **exit 0**，`[check-miss-init4 --nc] 挖空后静默数=5(期望 5)` —— 把五处判据在源码文本变异体上挖空后，对应负控制**从「真报错」变成「静默通过」**（不是在真空里 PASS）：`nc-产物分几份待定`／`nc-L392恰两项`／`nc-权重不得为负`／`nc-重心须在表内`／`nc-占比越域`。
⚠️ **不冒充 NC 的两条**：「空权重表」挖空后仍被「重心不在表内」遮住、「硬归属」挖空后仍被形状那一条遮住 ⇒ **遮住≠判据不承重**，故不列为 NC（已在机检件注释里写明）。

## 4 · 自验（命令 · 退出码 · 读数）

1. `$n app/selfcheck/check-miss-init4.mjs` ⇒ **exit 0**，`failed=0(断言 15 条负控制真报错)`。
2. `$n app/selfcheck/check-miss-init4.mjs --nc` ⇒ **exit 0**，`挖空后静默数=5(期望 5)`。
3. `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` ⇒ **exit 0**（全量类型检查；`noEmit`）。
4. 读侧探针（写入口条数）⇒ **exit 0**，`条数=5 期望=5`。
5. 总闸 `$n app/selfcheck/check-all.mjs` ⇒ 汇总 `{"total":99,"passed":82,"failed":1,"skipped":16,"exit":1}`。
   唯一失败件＝`check-dist-sync.mjs`（**未建 dist 的后果，非断言失败**）：`[dist-sync] 源 .ts=231;dist .js=225`，
   `缺失 .js(6): core/init/list-self-status.js, core/persona/flexible-attribution.js, core/persona/take-type-stability.js, core/world/interaction-updates.js, core/world/living-space.js, core/world/outdoors.js`。
   其中 `core/world/*` 三件**不属本单写域**（并行单新增）⇒ 一并等 `rebuild-gate6` 统一重建。`check-miss-init4.mjs` **未被跳过**（`skipList` 中无它）。
   - ⚠️ 本单**不下**「重建后必然归零」这类断言 —— 那是核验方的事。

## 5 · 未决项（留给所有者／核验方）

1. **「产物分几份」仍待定**（IL L390）与 **`统一初始激活值的数` 仍待标定**（IL L392）—— 本单只落形状与必填性，未取值。
2. **柔性归属仍是「建议,待裁」**（RI L191–L192）—— 本件把它落成**声明面**并原样登记裁定状态；「映射表要能读权重」（L206）那一半落在映射表侧，**未落**。
3. **`D_max`／偏移占比的具体数**仍无出处 —— `overallStability` 只给式子，未导入任何阈值。
4. `check-dist-sync.mjs` 现报 6 件缺 `dist`（本单 3 件 ＋ 并行单 3 件）—— 由 `rebuild-gate6` 统一重建后复跑。

## 报告指纹

- 本文件（`app/reports/impl-miss-init4.md`）大小与 sha256 见回报行（写在回报里，不写回本件，免得自指）。
- `_tmp/miss-init4/**` 本单**未落任何文件**（探针／负控制全以 `$n -e "…"` 与机检件的 `--nc` 模式一次性执行，不落地）。
