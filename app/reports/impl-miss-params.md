# impl-miss-params —— 未见 211 · 参数与变量登记：落三条结构实现

> 单号：`miss-params`｜写域：`app/src/types/params.ts`、`app/selfcheck/check-miss-params.mjs`、本件、`_tmp/miss-params/**`（`app/src/core/compile/**` 本单**未动**）
> 口径：只落**结构**（形状／并排校验／登记对账），**不动数值**、**不新增写入口**。
> 本件自陈：只报「改了什么／跑了什么／未决项」；**不下**「无损失／无影响／等价」一类断言。

## 1 · 选取（3 条，均自「未见 211」且**不需新取值**）

| # | 资产条款（行号＋原样句） | 片内三态 | 本轮动什么 |
|---|---|---|---|
| P1 | `人格分类.md:62–78`（§1.3）「**参数走的是同一条路:它也不能被"升",不能被"降"。** 所以模板里"给代码"的那两项(`升 / 降`)在参数上**落空**; 参数要补的那一栏,只能是另一件事——**"它在哪个式子里被读、当什么用"**。」 | 未见（`design-code-personality-class.md` L12：「**两栏的并排校验器不存在**」） | **补**：登记行的**两栏形状**（`app/src/types/params.ts`）＋并排判据 A2/A3/A4（函数格出现「升／降」即判错） |
| P2 | `人格分类.md:226–233`（§3.1）「**三条缺任何一条 → 这一项现在给数就是拍的。**」＋`参数清单.md:728`「> **按规矩,真缺口登记下来,不替设计者决定。**」 | 未见（登记面分散在 `param-ranges.GAPS`／`undetermined.UNDETERMINED_INPUTS`，**无"未取值必带出处"机检**） | **补**：B1/B2/B3/B4 四条判据（未取值＋出处＋依据；**数字冒充依据即判错**） |
| P3 | `人格分类.md:250–270`（§3.3）「**按登记行数(14 行):**」「**✅ 完整** 1 行 #7」「**不完整** 13 行 #2 / #21 / #23–28 / #44 / #69 / #82 / #83 / #84」 | 未见（同报告 L31：「**无对应机检**」「逐项打分器不存在」） | **补**：登记行与数据面对账（`app/data/parameters.json` 逐行核 id／group／是否未取值）＋**待定行号照实报**（见 §3） |

**为什么是这三条**：三条都属「结构能做、取值不做」——P1 只说"那一栏该写什么"（**没有数**）；
P2 只说"未取值必须显式登记"（**不许填数**）；P3 是**计数口径**（数的是行数，**不是数值**）。

## 2 · 改前 → 改后（不是"同一个东西换个写法"）

- **改前**：`app/src/types/params.ts` **不存在**（`ls app/src/types/` 无此件）；
  `check-miss-params.mjs` **不存在**。两条约束只有零散落点：
  `core/numeric/undetermined.ts:1–30`（未载项不许默认值）／`core/compile/param-ranges.ts:161–180`（3 项只登记触发条件）。
- **改后**：
  - **新增** `app/src/types/params.ts`（54 行；**纯类型**）：`ParamValueStatus`／`ParamEntityKind`／
    `ParamRegistryEntry`（两栏 `语义格`／`函数格`＋`未取值`／`取值状态`／`取值依据`／`未取值出处`／`派生量`／`由什么算出`）。
  - **新增** `app/selfcheck/check-miss-params.mjs`（151 行；单进程 · 零 spawn · 只读）：
    登记表**现读**既有三面（`data/parameters.json`、`dist/core/compile/param-ranges.js`、`dist/core/numeric/undetermined.js`），
    **不复制任何数值／文案**；判据 A0–A4／B1–B4／C1–C2 ＋ 负控制 **NC1–NC5**（≥2）。
- **未动**：`app/src/core/compile/**`（写域内但本单不需要新件）；**不改**任何既有导出形状、**不加**写入口。

## 3 · 跑了什么（原样读数；**单跑 exit 0**）

| 命令 | 退出码 | 读数（尾部） |
|---|---|---|
| `node app/selfcheck/check-miss-params.mjs` | **0** | `断言 全过；负控制 5 条全有效；自指纹 52164804a7ef`；`登记 31 行；未取值 5 行；待定 [20,21,29,30,31]` |
| `node app/selfcheck/check-all.mjs --filter miss-params` | **0** | `{"total":73,"passed":1,"failed":0,"skipped":72,"exit":0}`（本轮该件＝唯一被跑者） |
| `node app/selfcheck/check-all.mjs`（回归） | **0** | 末次实测 `{"total":73,"passed":57,"failed":0,"skipped":16,"exit":0}`；⚠️ **同会话前两跑不是这个数**（`passed 56 failed 1`＝`check-dist-sync` 缺 `core/persona/zero-time-constant.js`；更早 `passed 54 failed 3`＝表达侧 `check-injection-form`／`check-miss-expr`／`check-stage1-loop` 同一条"分组表与维度表不同序同名"）⇒ 三条红**均非本单写域**、且**随并行写者在动**；本件**只报数、不判回归**、不声称"未影响别处" |
| `node app/selfcheck/check-code-health.mjs` | **1** | ⑥ **写入口＝5**（期望 5，**未变**）；③④⑤ PASS；① FAIL＝`cli/ui-shell.ts:439`（**改前既有**，非本单）；② 债额 3 未变 |
| `tsc -p tsconfig.build.json`（`app/`） | **0** | 新增类型件编译通过 |

## 4 · 未决项（**本单未落**，如实记）

1. **「哪一项是派生量」清单未落**：既有登记面**无该字段可读** ⇒ 本单**不推定**，`派生量` 一律 `false`；
   该维判据（C1「标了派生量却没写『由什么算出』」）**只由负控制 NC5 证其真报错**，
   **不作为产品侧断言**。依据侧的候选：`人格分类.md:205`（#44 降为派生量）、`派生量` 片。
2. **P3 的"14 行／28 个数值"口径**：本单对的是**登记行**（31 项参数表行），**不是** `人格分类` §3.3 的
   14 行口径 ⇒ 两套数**不是一回事**；若要把"完整 1 行／不完整 13 行"落成断言，需先定这两套口径的映射。
3. **`app/src/core/compile/**` 本单未动**（写域在内但无需要）——不声称"该目录无须改"。
4. **`check-all` 的红随并行写者在动**（同一会话内三跑：`failed 0` / `failed 1`（`check-dist-sync`）/ `failed 3`（表达侧））⇒ 本件**只报数、不判回归**，**不声称"未影响别处"**（那属核验方）。
5. 本单**未跑** `check-param-ranges`（既有件；本单未改其数据面）——不声称它仍绿。
