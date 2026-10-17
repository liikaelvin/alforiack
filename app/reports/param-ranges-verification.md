# 独立核报告：④按「乙」的 29 项区间（G1–G9）—— task-68

**判据冻结版＝ G1–G9（Lead 动手前冻结，`task-68`）；被检产物指纹（本单实测，R-015）：**
| 对象 | SHA-256 |
|---|---|
| `app/src/core/compile/param-ranges.ts`（190 行） | `cd6143a3ba87f0f20c3a1739ec4c82d5a1ee7c027de576cb62f3e8cc8b866942` |
| `app/src/core/compile/index.ts` | `6c30637cc3d4883d6c17bff7d9d76de555db6ce3846ee2805ebc7504c8b45254` |
| `app/selfcheck/check-param-ranges.mjs`（dev-core 自检，**仅作被检对象**） | `476c89997d40a99d45c624186ae6e40b35ac3dd9690f4a3b9fe33bb3ef476cbd` |
| `app/data/param-ranges-draft.prompt.txt` | `22fbc046c2f595158f835d5fd26ec78f8eba08e9f10e6c7d6e731c62eb30059b` |
| `app/data/param-ranges-draft.raw.txt` | `ef61c9e6caf07c9ebd0b3c1c9c81d1c7ed8eb785b8684b0dbb899b420cb8f47d` |
| `team/spec-param-29.md`（依据面一） | `0b0c2ed822a3398ea48035318553258bb13a57665c43a42c137074feafa7a747` |
| `app/data/parameters.json`（依据面二） | `1f80726f7905e4efa696dc52b07394360f1b6d2fca5122848cd4a2d2242918d3` |
| `team/spec-param-basis.md`（G9 依据面；与 Lead 给的 `36674226…` 一致） | `36674226cc61d4b126e363729d8399d483255b204f63f5969f1201a7f0351f82` |

**仪器**：`app/verify/check-param-ranges.mjs`（verifier 自建；**不引** `app/selfcheck/check-param-ranges.mjs` 的实现、不共用真相源；单进程零 spawn，R-005）。
**复跑**：`node app/verify/check-param-ranges.mjs`（0 全过／1 有 FAIL／3 有步骤无效）。
**实跑 vs 推读（DF-010）**：本报告**无推读**——全部为对源码/JSON/Markdown 的**实跑机械解析**；解析口径逐条印在输出里（含 `同上` 继承口径与 `range` 数组口径）。

## 0 · 结论行（三态）

| 判据 | 三态 | 依据摘要 |
|---|---|---|
| **G1** 形态合法 | **通过** | 26 条带五字段齐；`basisKind` 枚举**恰好三种**，无第四种 |
| **G2** `low ≤ high` | **通过** | 26 项逐项列出读数，**无违例** |
| **G3** 值域内含（双侧） | **通过** | 有值域项 **22**（documented 19＋band_only 3）**逐项同时落在 spec 与 json 两侧值域内**；**无值域 7 项只核自洽、不判通过** |
| **G4** 参照带只贴 #5／#6 | **通过** | `external-norm-band` 命中**仅** `#5 aff_attach_anx`／`#6 aff_attach_avo` |
| **G5** documented 不得装 | **通过** | 20 项标 `documented-direction`，**其中无一项** `rangeStatus=undetermined` |
| **G6** 团队构造有理由 | **通过** | `team-constructed` ＝ #25／#26／#27／#28，**4 条均有"理由"句** |
| **G7** 未定项处置 | **通过** | 7 项 undetermined：#20／#21／#29＝**gap＋触发条件**；#25–#28＝**team-constructed＋理由** ⇒ **无留空** |
| **G8** 不得越界声称 | **通过** | 三份文本逐行扫：**非否定式**命中"默认值已定／抽取稳定"＝**0** |
| **G9** 依赖前置可追 | **通过** | 26 条 `basisRef` **全含** `spec-param-basis.md`；该文件 §2 解析到锚点 **1–29 共 29 个**，无悬空引用 |

**判定数：通过 9 项／不通过 0 项／无法判定 0 项；FAIL 数＝0；负控制＝有效（3/3 真报错）＋正样本通过（R-035）。**
**分账**：本单结论**不回改 task-66／67**；只对本页指纹成立。

## 1 · G2／G3 逐项读数（须与结论同读）

```
G2： #1[-1,1] #2[-1,1] #3[-1,1] #4[0,1] #5[0.24,0.614] #6[0.122,0.518] #7[0,1] #8[0,1] #9[0,1]
     #10..#19[0,1] #22[0.02,0.05] #23[0.02,0.05] #24[0.02,0.05] #25..#28[0.5,1.5]
G3： 抽到数 spec=22／json=22；#1… #19 ⊆ spec=json；#5[0.24,0.614]⊆[0,1] ✓；#6[0.122,0.518]⊆[0,1] ✓；
     #22..#24[0.02,0.05]⊆spec=json[0.02,0.05] ✓；#25..#28（两测均未载数值值域 ⇒ 只核与 basisKind 自洽，不判通过）
```
- **口径**：① spec 侧「值域」列里 `同上` 按前一行**已解析值**继承（#11–#19 继承 #10 的 `0 – 1`）；② json 侧 `range` 是**二元数组** `[low,high]`（`undetermined` 项为 `null`）⇒ #22–#24 的 json 侧无数值，**只由 spec 侧判**（已在读数中写明）；③ 两侧同项若都有值域，**必须相等**（不一致即 FAIL）——本轮全部相等。
- **G3 的"未载不判通过"**：7 项 undetermined **未被记入通过**（它们只检查与 `basisKind` 自洽）。

## 2 · G4／G5／G6／G7 逐项读数

- **G4**：`external-norm-band` ＝ `["#5:aff_attach_anx","#6:aff_attach_avo"]` ⇒ 恰两项 ✓。
- **G5**：`documented-direction` 项 ＝ `[1,2,3,4,7,8,9,10,…,19,22,23,24]`（20 项）；与 `rangeStatus=undetermined` 的交集 ＝ **空** ✓。
- **G6**：`team-constructed` ＝ `[25,26,27,28]`；四条的 note 内含理由「**中性＝1.0** ⇒ 取对称包络以免偏向任一侧」✓。
- **G7**：`#20:gap+触发`／`#21:gap+触发`／`#25..#28:team-constructed+理由`／`#29:gap+触发` ⇒ 7/7 有处置、**0 留空** ✓。
- **G8**：三份文本（`param-ranges.ts`／`draft.prompt`／`draft.raw`）逐行扫；含"默认值已定／抽取稳定"字样的行**均为否定式**（如"不声称'默认值已定'"）⇒ 非否定命中 **0** ✓。

## 3 · 负控制（3/3 真报错）＋ 正样本

| 用例 | 样本（`app/verify/out/param-nc/`） | 预期 | 实测 |
|---|---|---|---|
| **NC-1** `low > high` | `nc-1-low-gt-high.ts`（#1 `low: -1→2`） | G2 FAIL | **FAIL**：`#1[2,1]` ⇒ exit=1 |
| **NC-2** 参照带贴第三项 | `nc-2-third-norm-band.ts`（#7 改 `external-norm-band`） | G4 FAIL | **FAIL**：命中三项 `#5／#6／#7` ⇒ exit=1 |
| **NC-3** 未载项标 documented | `nc-3-undetermined-as-documented.ts`（给 #20 加一条 `documented-direction` 带） | G5 FAIL | **FAIL**：`documented-direction` 项里出现 `20` ⇒ exit=1（**附带**：`解析覆盖` 报 bands=27、G9 因"band 数≠26"一并报出——**附带项已在读数中可见**，目标项是 G5） |
| **正样本**（R-035） | 真实 `param-ranges.ts` | 全过 | `[summary] 项=10 PASS=10 FAIL=0`，exit=0 |

## 4 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）——**本单 4 处，其中 1 处是"假 PASS"**

1. **切片锚点命中注释里的提前出现**：`src.indexOf('PARAM_RANGE_GAPS')` 先命中 L51 的**注释**（在 `PARAM_RANGE_BANDS` 之前）⇒ `slice(a,b)` 得空串 ⇒ `bands=0`（解析无效）。修法＝锚改用 `export const …`。
2. **★ `[–-]` 是"反序字符类"**（无 `/u`）：U+2013 到 U+002D 是**逆序区间** ⇒ **什么都不匹配** ⇒ 值域数字一个都抽不到 ⇒ **G3 的包含性检查整段没跑，却报了 PASS（真空 PASS）**。修法＝写成 `[-–]`；**并加"解析护栏"**（两侧抽到的数值值域须 ≥ 各自应有条数，否则 G3 **判无效**）。**这正是 R-008 硬化／OBS-014 要防的形态**：不是检查坏了，是检查没东西可查。
3. **`band_only（只有带）` 未归一化**：状态列带括号说明 ⇒ 该行既不入"有值域"也不入"未载"⇒ 计数 21＋7＝28≠29。修法＝取状态首词。
4. **`parameters.json` 的 `range` 是二元数组**（`null` 表示未载），我首版按字符串解析 ⇒ json 侧抽到 0。修法＝按数组解析（并保留字符串分支兜底）。

## 5 · 效力边界与纪律

- **边界**：本报告**只对上表 8 个指纹成立**；被检文件或两份依据面**一变即须重跑**（R-020）。
- **未做／未核**：**未改 `app/src/**`**、**未改 `team/**` 规格**、**未改判据**（I-001）、**未读资产**；**未复跑本地端点**，**也未让任何模型参与判定**（`usage 852+391`／残留 0 属 dev-core 自报，**本单未采用**）。
- **三态纪律**：无「无法判定」项；**7 项 undetermined 未被记入通过**；解析口径（`同上` 继承、`range` 数组、`band_only` 归一化）已与读数同列。
