# 落地台账 · 记忆三量检查件（`chk-mem3`）

单件｜**只加检查件，不改产品代码**｜写域＝`app/selfcheck/check-mem-three-quantities.mjs`、本文件、`_tmp/chk-mem3/**`。
依据＝`app/reports/spec-memory-three-quantities.md`（§1 谁改／何时改 ＋ §4 同轴六要素 ＋ §5 判据 ＋ §2.2 草案形）。

## 0. 交付物与指纹

| 件 | 行数 | sha256（前 12） | 全指纹 |
|---|---|---|---|
| `app/selfcheck/check-mem-three-quantities.mjs` | 254（`wc -l`）／255（件内自报，含末行空行） | `b0795241ff0e` | `b0795241ff0ecd5604a7eb0e1fd42794081914a729da618803786068c64c9a33` |
| 依据 spec `app/reports/spec-memory-three-quantities.md` | 107 | `887577336894` | `887577336894634468b20a8b47c7ecc1406b7fdf0786a6b74db58548884a700e` |

## 1. 判据覆盖（本轮 PASS 的 17 条 = 15 条判据 ＋ 2 条正样本）

| 组 | 判据 | 机检口径（可重跑） |
|---|---|---|
| D1-a | 三量名**从 spec 现推**（`A_i`／`F_i`／`Cap_i`） | 正则扫 spec 全文取三量名，**不写死** |
| D1-b | 同轴：§4 六要素逐个在场 ＋ 自变量＝现实秒 | 逐词 `includes` ＋ epoch／现实秒计数 >0 |
| D2-a | 正样本：写 **`activation`**（检索-使用路径）⇒ 放行 | Proxy `set` 裁决（允许集=[]） |
| D2-b | 写**禁改字段** `cap` ⇒ **真报错**（violation＋捕获可读） | 同上，使能集=[`cap`] |
| D3 | `core/memory` 下 **4 件无禁改字段赋值位点**（`oblivion`／`cap`／`capLevel`；`activation` 是允许的改分路径） | 剥注释后按字段名正则扫赋值位点 ＝ 0 |
| D5-a | 「未取值」在参数表里**显式可见**（`range:null` ∧ `rangeStatus:"undetermined"`） | `app/data/parameters.json` 实测 5 条 |
| D5-b | 遗忘**速率**位点已登记为区间（只读刻度，不用其值） | `PARAM_RANGE_DERIVED.mem_forgetting_speed_dfdt.high>0` |
| D5-c | spec 内「无值／未载」标记**显式在场**（含 `#NN ⚠️无值` 形态） | 文本计数（5 处）＋ `#\d+…无值` 形态匹配 |
| D5-d | 系数位 `usageBoost`：spec 载位点 ∧ 参数表／区间登记 **0 命中** | spec 命中 5 处；`JSON.stringify(parameters)` 命中 false |
| D6-a | 形状三参（`F_max`／`t_c`／`α`）在 spec 内**以钩子形态出现、无点值** | 出现 24 处 ＋ 钩子标未取值 |
| D6-b | **只测形状与单调性**：`F` 严格↑ ∧ `F′` 严格↓（起初最快、末段趋平） | 抽样 `t∈[1, 20min]`（步 ×1.17），二阶中心差分估 `F′` |
| D6-c | 形状对**参数取值不敏感**（两组参数均严格↑）⇒ 判据不依赖未取值的数 | α=0.295／0.312 两组合 |
| D6-d | 三参标 **未取值**（钩子在场）：示例组合只作抽样，**不当产品数值** | 钩子常量 true ＋ spec `F_max=75` 出现 1 处（团队构造区间） |
| NC3 | 使能集去掉 `cap` ⇒ 同一写变 `allowed` | 同一次写的两态对照 |
| NC1／NC2／NC4 | 三条负控制（下述 §3） | 注入坏形状／坏比较器／越界写 |

## 2. 未实现（**照实列，不放过**；2 项）

1. **D3-b「`Cap` 只由巩固等级改」**——`app/src/core/memory/**` 内 `cap`／`oblivion`／`forget` 命中 0 件
   ⇒ 巩固-上限路径**未实现**，没有产品写点可比 ⇒ **判不了**（不是通过、也不是失败）。
2. **D4「产品 `F(t)` 随现实 Δt 严格单增」**——`app/src` 内 `\bt_c\b|\bF_max\b|\balpha\b|forgettingShape`
   在 **150 件里 0 命中**（`app/src/core/memory/activation.ts:13` 自陈遗忘度尚未接线）
   ⇒ 无产品形状可测；本件只对 **spec §2.2 草案形**测形状与单调性（D6-b）。

**口径澄清（防止误读）**：D6 组 PASS 的是**草案形的形状性质**（`fMax·(1−(1+t/tC)^(−α))` 的可机检部分），
**不是**产品实现；这两项的「产品侧」状态就是上面两条 `未实现`。

## 3. 负控制（3 条，均**真报错**）

| 编号 | 注入的坏东西 | 读数 |
|---|---|---|
| NC1 | 把 `F` 在某点后**折半**（非单调） | 「严格↑」= `false` ⇒ 必红 |
| NC2 | 把 `F` 换成 `t²`（递增但**斜率递增**＝凸形） | 「`F′` 严格↓」= `false` ⇒ 必红 |
| NC4 | 写 `capLevel`（上限等级） | 裁决 = `violation`，捕获「写 capLevel 被拒（禁改字段）」 |
| （NC3） | 使能集去掉 `cap` | `allowed`（对照态，证裁决**按字段/使能集**走，不是恒真） |

## 4. 回归（本单实跑，命令与退出码）

- `node app/selfcheck/check-mem-three-quantities.mjs` ⇒ **exit 0**，`PASS 17 · FAIL 0 · 未实现 2`（原始输出留档 `_tmp/chk-mem3/run.log`）。
- `node app/selfcheck/check-all.mjs` ⇒ **exit 0**，`{"total":55,"passed":42,"failed":0,"skipped":13}`。
  **改前口径（派单所载）＝53 项／40 过／0 失败／13 跳过** ⇒ 增量 **+2 项／+2 过／失败仍 0**
  （＋2 而非 ＋1：本单新件 ＋ 另一并行单的件；本单只新增 `check-mem-three-quantities.mjs` 一件）。
- 涉及「不得新增写入口」：本单**未改任何产品代码**，写入口条数不动（`check-mememo.mjs` C10 那条在总闸里仍过）。

## 5. 交所有者／未决项（**本单不替你裁**）

- **O-A**：`F_max`／`t_c`／`α` 三参仍未取值 ⇒ 本件只测形状；**要测数值**须先给点值或区间（spec §6-O5）。
- **O-B**：`usageBoost` 有码无账（参数表 0 命中）⇒ 是否补编号（spec §6-O3），本件只**如实登记为未取值**。
- **O-C**：D3-b／D4 两条判据**要等 F／Cap 接线**才可机检；接线前它们既不通过也不失败（本报告 §2 已列）。
- **未自证项**：本件不断言「不影响别处」——写域外一行未改，但**影响面由核验方判**。
