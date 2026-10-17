# 未见211·初始化/人格 —— 三条结构实现（`task-miss-init`）

- 写域：`app/src/core/init/**`、`app/src/core/persona/**`、`app/selfcheck/check-miss-init.mjs`、`app/reports/impl-miss-init.md`、`_tmp/miss-init/**`
- 冻结清单：`app/reports/design-code-pending-master.md`；波4 切片件＝`design-code-init-list.md`（IL）／`design-code-role-init.md`（RI）／`design-code-personality-class.md`（PL）／`design-code-prototype-a.md`（PRA）／`design-code-prototype-b.md`（PRB）／（FM＝功能模块，不属本单"初始化/人格"）
- 口径：只落**结构／字段／枚举／只读面**；**不自定数值**；未取值的槽一律标 `未取值`；**未新增写入口**（写入口仍恰 5 条，本单未触碰 `adapters/ui-api.ts`）。
- 修改文件：`app/src/core/persona/dimension-gate.ts`（新增 · 54 行）、`app/src/core/persona/zero-time-constant.ts`（新增 · 37 行）、`app/src/core/persona/prototype-contract.ts`（新增 · 57 行）、`app/selfcheck/check-miss-init.mjs`（新增 · 108 行）；**未改** `app/src/core/init/**` 任何既有件（`sentinel-block.ts` 已在，本次未动）。
- 构建产物：`app/dist/core/persona/{dimension-gate,zero-time-constant,prototype-contract}.{js,d.ts,js.map}` 由 `tsc -p app/tsconfig.build.json` 生成（原本 `check-dist-sync` 报「缺失 zero-time-constant.js」⇒ 构建后 176/176 一一对应）。

## 落三条（改前 → 改后 ＋ 依据原样句）

### 条目 1｜判据一「跨理论不重复计数」的入库前声明面（新增 `core/persona/dimension-gate.ts`）

- **依据（文件＋行号＋原样句）**：`人格分类.md` **L372**「## 判据一:跨理论不重复计数」／**L374**「同一根轴不许在两套理论里各取一次。」／**L380–L381**「**操作形式**:类型库每进一个新维度,必须能回答 **"它与已在库里的哪一根轴的相关是多少"**——答不出,就不进。」
- **出处格**：`design-code-pending-master.md` **L97**（PL 行）「`L372~L381`︱N｜§三·六 判据一：跨理论不重复计数…」。
- **改前**：`design-code-personality-class.md` 记「**无入库前关卡**」；`app/src` 内 `重复计数` 0 命中 ⇒ 候选维度无任何可判的声明面。
- **改后**（`dimension-gate.ts:27`／`:39`／`:60`）：
  ```ts
  export const ADMISSION_CRITERIA: readonly AdmissionCriterion[] = [
    { id: 'cross-theory-uniqueness', ask: '它与已在库里的哪一根轴的相关是多少', source: '人格分类.md L380–L381' },
    { id: 'zero-or-time-constant', ask: '她停在哪（零点 / 基线）／她多久回到那儿 / 多久变过去（时间常数 / 速率）', source: '人格分类.md L383–L389' },
  ];
  // checkCriterionOne：crossTheory 缺格、axisId 空、answer 空 ⇒ throw DimensionAdmissionError
  ```
- **未取值**：**一条都没有新取值** —— `ask` 是资产原样句；「相关是多少」**只收声明文本**（`answer: string`），本文件**不存数值**、**无阈值**、**无判分线**（用 `ADMISSION_CRITERIA` 的数值扫描断言 X1 机检「无 number 值」）。
- **不改**：不建准入登记表、不改任何参数表（判据适用面归所有者裁）。

### 条目 2｜判据二「写不出时间常数或零点 ⇒ 不许进那 29 项」的声明面（新增 `core/persona/zero-time-constant.ts`）

- **依据（文件＋行号＋原样句）**：`人格分类.md` **L383**「## 判据二:写不出「时间常数或零点」含义的维度,不许进那 29 项」／**L385**「**如果一个维度写不出它的「时间常数或零点」含义,就不许进那 29 项。**」／**L387–L389**「一个维度若既不描述**她停在哪**(零点 / 基线),也不描述**她多久回到那儿 / 多久变过去**(时间常数 / 速率),那它**落不到任何一个式子上**」／**L397** 表行「**入库前**查**候选维度**」。
- **出处格**：`design-code-pending-master.md` **L97**（PL 行）「`L383~L402`︱N｜§三·六 判据二：写不出「时间常数或零点」含义的维度不许进那 29 项…」。
- **改前**：`design-code-personality-class.md` 记「**入库前准入校验（时间常数/零点）在代码侧完全不存在**」。
- **改后**（`zero-time-constant.ts:14`／`:31`）：`ZeroTimeConstantCandidate{zeroOrBaseline?, timeConstantOrRate?}` 两格**皆可缺**；
  `checkCriterionTwo()` 只在**两格皆空**时 `throw ZeroTimeConstantError`（L387–L389 的否命题：**有其一即算答出**）。
- **未取值**：**无新取值**（两格都是 `string` 文本；「她多快回到那儿」的**数值未裁**，本文件不落任何数）。
- 与条目 1 的关系：两条判据各一文件（判定面互不依赖），登记面在条目 1 的文件里（`ADMISSION_CRITERIA` 两行 id＋原样句）。

### 条目 3｜原型对动力学切面「**只有两件**」的封闭面（新增 `core/persona/prototype-contract.ts`）

- **依据（文件＋行号＋原样句）**：`人格原型库.md` **L334**「**[工程推断]**:因为上述两条,原型库能对动力学切面做的**只有两件**:」／**L335**「**① 给 `#83` / `#84` 的档位方向**(焦虑 / 回避两维的速率);」／**L336**「**② 给"哪些原型波动更大"的方向**(漂移分维差异)。」／**L337**「**其余各维的速率由框架定,不随原型变**——」／**L338**「**若替原型填它们,就是给一个框架常数建了一个假自由度**」。
- **出处格**：`design-code-pending-master.md` **L99**（PRA 行）「`L334~L338`︱N｜§3.4 原型只做两件：给 `#83`／`#84` 档位方向、给「谁波动更…」」。
- **改前**：对账片 PRA 记「**未见**：无原型→速率档位表、无原型→漂移档位表（`prototypes.ts` 仅缺口标记）」。
- **改后**（`prototype-contract.ts:27`／`:41`／`:47`）：
  ```ts
  export const PROTOTYPE_INFLUENCE_KINDS: readonly PrototypeInfluenceSpec[] = [
    { kind: 'rate-band-direction', gives: '① 给 `#83` / `#84` 的档位方向（焦虑 / 回避两维的速率）', source: '人格原型库.md L335' },
    { kind: 'volatility-direction', gives: '② 给"哪些原型波动更大"的方向（漂移分维差异）', source: '人格原型库.md L336' },
  ];
  export const FRAME_OWNED_DYNAMICS = '其余各维的速率由框架定，不随原型变';
  // validatePrototypeInfluences：登记了表外影响类 ⇒ throw PrototypeContractError（引 L337–L338 理由）
  ```
- **未取值**：**无新取值** —— 只收**影响类的枚举名**；**档位方向的值／速率值／原型预设值一律未落**（档位取值仍在 `core/numeric/approved-config.ts` 的已批准数值文件；原型预设值仍由 `core/compile/prototypes.ts` 的 `G-008` 标为文档未载）。

## 未取值清单（本次未自定任何数值）

- 判据一「相关是多少」的**数值**：未取值（只收声明文本，`dimension-gate.ts:32–35`）。
- 判据二「多久回到那儿」的**时间常数／速率数值**：未取值（`zero-time-constant.ts:14–20` 只有两个 string 槽）。
- 原型档位方向的**方向和档位值**、原型**预设值**：未取值（`prototype-contract.ts` 只有类名与目标 id）。
- 本单三个新文件里**没有任何数值常量**；判定面里的 number 值扫描断言＝`X1`（机检「无 number 值」）。
- 未新增写入口：本单只改 `core/persona/**`＋`selfcheck/**`＋`reports/**`＋`_tmp/**`；`adapters/ui-api.ts` 的写入口**未触碰**。

## 自验（命令 · 退出码 · 读数）

1. `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` ⇒ **exit 0**（全量类型检查；`noEmit`）。
2. `$n app/selfcheck/check-miss-init.mjs` ⇒ **exit 0**，`[check-miss-init] all passed`；逐条：`PASS G1…G7 / Z1…Z5 / P1…P7 / X1…X4`（**共 23 条**，含 **5 条负控制**）。
   负控制（**均真报错且类型正确**）：N1 缺判据一声明 ⇒ `DimensionAdmissionError`；N2 判据一「答不出」（空格串）⇒ 同；N3 判据二两格全空 ⇒ `ZeroTimeConstantError`；N4 表外影响 `decay-rate-per-dimension` ⇒ `PrototypeContractError`；N5 表外影响 `emotion-10-dim-decay` ⇒ 同。
3. `$n _tmp/miss-init/neg-control.mjs` ⇒ **exit 0**，`[neg-control] baseline=0（期望 0） mutA=1（期望 1） mutC=1（期望 1） mutB=1（期望 1） verdict=OK`
   —— **对机检器本身的外部否证**：把源码副本里的判据一抛点／判据二抛点／第三件影响类分别改坏后，机检器**从 exit 0 变 exit 1**（不是在真空里 PASS）。
4. `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ **exit 0**；`$n app/selfcheck/check-dist-sync.mjs` ⇒ **exit 0**（`源 .ts=176;dist .js=176` 一一对应）。
5. 总闸 `$n app/selfcheck/check-all.mjs` ⇒ **exit 0**，读数 `{"total":73,"passed":57,"failed":0,"skipped":16}`；`check-miss-init.mjs` **未被跳过**（`skipList` 中无它）、`failures=[]`。
   - 与任务书「现状 69／54／0／15」的差：`total 73`＝并行单新增的 `check-miss-diary.mjs`／`check-miss-expr.mjs`／`check-miss-params.mjs` 等件已落盘（这些件不属本单写域，本单只报读数、不下影响断言）。
   - 中间读数（构建前）：`{"total":73,"passed":56,"failed":1,"skipped":16}`，唯一失败件＝`check-dist-sync.mjs`「缺失 `core/persona/zero-time-constant.js`」⇒ 由本单 `tsc -p app/tsconfig.build.json` 补齐后归 0。

## 报告指纹

- 本文件（`app/reports/impl-miss-init.md`）大小与 sha256 见回报行（写在回报里，不写回本件，免得自指）。
- `_tmp/miss-init/**` 只放探针（`probe.ts`／`probe.mjs`／`neg-control.mjs`／`sandbox/`／`check-all*.out`），**不留**最终产物。
