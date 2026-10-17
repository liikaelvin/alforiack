# impl-miss-params2 —— 未见211 · 参数登记与一数据一登记（第二组）

> 单号 `miss-params2`｜写域＝`app/src/core/compile/**`、`app/selfcheck/check-miss-params2.mjs`、本件、`_tmp/miss-params2/**`。
> 口径：只落**登记结构／机检**，**不动数值**、**不新增写入口**、**不改被扫件一字**；本件自陈只报「改了什么／跑了什么／未决项」。

## 1 · 选取（3 条，均自 `team/spec-datum-discipline.md` 且**不需取值**）

| # | 资产条款（文件＋行号＋原样句） | 三态 | 本轮落什么 |
|---|---|---|---|
| D1 | `team/spec-datum-discipline.md:17`「\| 权威位 \| 每个数据**恰一处**权威登记位（正典件／台账／参数表，三者之一） \|」＋同件 `:20`「\| 判据 \| 机检＝搜同一个数值/字段名是否在 >1 处出现为「定义」形态（非引用形态） \|」 | 未见（`spec-datum-discipline.md:60`「**待建（本件只登记指针，不实现代码）**：`app/selfcheck/check-datum-discipline.mjs`」） | **补**：判据 A1–A5——参数表内 id／index 各恰一处；从属登记面（`PARAM_RANGE_BANDS`／`GAPS`／`ENUMS`）同一 index 不得进 >1 桶、且须与参数表逐 index 对账、同 index 两处 id 必须一致 |
| D2 | `team/spec-datum-discipline.md:18`「\| 其余处 \| **只许引用**（给编号或路径＋指针），**不得另写值** \|」 | 未见（同上，器件未建） | **补**：判据 B1——`PARAM_RANGE_GAPS` 三项（文档「不给数」项）的 id 不得在取值面 `app/data/approved-values-stage3.json` 以定义形态出现（＝缺口项不得在别处被另写值） |
| D3 | `team/spec-datum-discipline.md:18`（同上，括号内「给编号或路径＋指针」）＋`app/src/core/compile/param-ranges.ts:34`「/** **必须能追到** `team/spec-param-basis.md` 的行或编号（G9 判据）。 */」 | 未见（同上） | **补**：判据 C1／C2——28 条 `basisRef` 里出现的**文件路径必须真实存在**、且「第 N 行」**不得越出该文件行数** |

器件名受本单写域限制 ⇒ 落在 `app/selfcheck/check-miss-params2.mjs`（**未**建 `check-datum-discipline.mjs`：那不在写域）。

## 2 · 改前 → 改后

- **改前**：`app/selfcheck/check-miss-params2.mjs` **不存在**（目录内 `ls` 无此件）；三条约束只有**散落文本**——`spec-datum-discipline.md:17–20`（口径）、`:60`（器件待建）、`param-ranges.ts:34`（G9 判据只写在接口注释里，**无执行体**）。
- **改后**：**新增** `app/selfcheck/check-miss-params2.mjs`（**60 行**；单进程 · 零 spawn · 只读）：现读四个登记面（`app/data/parameters.json`／`app/src/core/compile/param-ranges.ts`／`app/data/approved-values-stage3.json`），**不复制任何数值／文案**；判据 A1–A5／B1／C1–C2 ＋**负控制 4 条**（NC1–NC4，各自真报错）。
- **未动**：`app/src/core/compile/**`（写域内，本单无需要新件）；**未加**任何写入口（`WRITE_ACTIONS` 实读仍 5）。

## 3 · 跑了什么（原样读数）

| 命令 | 退出码 | 读数（尾部） |
|---|---|---|
| `node app/selfcheck/check-miss-params2.mjs` | **0** | `PASS NC1…NC4`（4 条全真报错）；`参数表 31 行／桶 26+3+2／指针 28 条；A+B+C 三条零违例` |
| `node app/selfcheck/check-all.mjs --filter miss-params2` | **0** | `{"total":80,"passed":1,"failed":0,"skipped":79,"exit":0,"failures":[]}`（本单该件＝唯一被跑者） |
| `node app/selfcheck/check-all.mjs`（回归） | **1** | `{"total":80,"passed":63,"failed":1,"skipped":16,"exit":1,"failures":[{"file":"check-dist-sync.mjs","code":1,"error":""}]}`；该件自跑读数＝`[dist-sync] 源 .ts=191;dist .js=190`／`**缺失 .js**(1):core/protection/forbidden-paths.js`／`FAIL —— 一一对应=false` ⇒ **红在 `check-dist-sync`**（缺 `dist` 产物，**不在本单写域**）；本件**只报数、不判回归**、不声称「未影响别处」 |
| `node app/selfcheck/check-code-health.mjs` | **1** | ⑥ **写入口＝5**（期望 5，**未变**）；③④⑤ PASS；① FAIL＝`cli/ui-shell.ts:439`（**改前既有**）；② 债额 3 未变 |

## 4 · 未决项（如实记）

1. **`check-datum-discipline.mjs` 仍未建**（`:60` 待建项，四项）——本单只在**参数侧**落 3 条，**未**建该器件（写域外）；其 ②「报告内『完成』句是否带文件＋行号」／④「断点行『未载』收尾扫描」**本单未落**。
2. **D1 的「权威位」口径**：本单把权威位取为**参数表** `app/data/parameters.json`（`spec-datum-discipline.md:17` 三者之一），**未**跨面核「正典件／台账」两说；跨面（如 `undetermined` 的 `emo.decay_rate` 与取值面 `emo.decay_rate.<dim>`）**本单未扫**。
3. **`app/src/core/compile/**` 本单未动**——不声称「该目录无须改」。
4. 本单**未跑** `check-param-ranges`／`check-miss-params`（既有件；本单未改其数据面）——不声称它们仍绿。
5. 「与历批不重复」：三条**均取自 `spec-datum-discipline.md:17–20／:60` 与 `param-ranges.ts:34`**，与 `check-miss-params.mjs` 的 A/B/C（两栏并存／未取值出处／登记行数对账）**判据不同**；是否计为「不重复」由核验方判。
