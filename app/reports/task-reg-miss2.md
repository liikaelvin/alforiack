# task-reg-miss2 —— 入账：未见211 第二批＋刷新一页

> 单号 `reg-miss2`（run `run-mvanohj3-y3m1`）｜档案官：**只入账、只追加**；解释权在所有者，本单只有检索权与建议权。
> 写域＝`team/theory-ledger.md`、`team/write-log.md`、`app/reports/owner-return-brief.md`、本件、`_tmp/reg-miss2/**`；**未改写域外任何文件一字**。

## 一、入账对象（五件均为他单产出，只登记指针与指纹，不搬正文）

| 件 | 行／字节／`sha256_16`（本单当场读数） | 内容（结论级） |
|---|---|---|
| `impl-miss-init.md` | 76／9859／`5c5da6a50fe719f1` | 初始化/人格三条：判据一入库前声明面／判据二零点或时间常数／原型封闭面契约 |
| `impl-miss-diary.md` | 97／9429／`9bbd2c6b1be61451` | 日记三条：`strikeEntry`（划掉＝标记非第四态）／`reopenEntry`／`annotateEntry`（只追加批注） |
| `impl-miss-expr.md` | 56／9360／`8d8680b6c717ef26` | 表达三条：六维＝形状分组／称呼＝三路选择器（非有序档位）／渲染出口过检 |
| `impl-miss-params.md` | 50／6065／`e9973faa031585b3` | 参数三条：登记行两栏＋并排判据／未取值必带出处／登记行数与数据面对账 |
| `verify-miss-batch2.md` | 154／17985／`06c83f6ef2321bfa` | 独立核验（另建仪器）：31 条回查 HIT 29／MISS 2（均核验方仪器误报，已直调真函数补正）；动数值 0／放宽 0／引已取代项 0；写入口仍恰 5；负控制 8 条；1 项「无法判定」＋1 处出处行号偏差照登 |

**源码与机检件（本单当场只读复算，六项＋四项与核验件所载逐项相同）**：`core/expression.ts` 185／9387／`64e906f9e9b6f758`；`types/expression.ts` 71／3311／`90587db3428b54cd`；`core/persona/dimension-gate.ts` 54／2897／`73d6846d9ac21ab7`；`zero-time-constant.ts` 37／2314／`32df45de8715e96a`；`prototype-contract.ts` 57／3060／`5d3a4f9f68fed804`；`types/params.ts` 54／3667／`cd00a20e6586627e`；`check-miss-init.mjs` 108／8098／`67cbcc229e8f9776`；`check-miss-diary.mjs` 166／11141／`7f46decea1c50a15`；`check-miss-expr.mjs` 196／12150／`9c48daa45a183430`；`check-miss-params.mjs` 152／10244／`52164804a7ef887d`。

## 二、本单自身动作

1. `team/theory-ledger.md`：末尾追加整条 `T-391`（编号＝读末号 `T-390`（标题落第 7178 行）＋1；标题落**第 7201 行**；纯追加，改前 1150950 B／7199 行；`cmp -n 1150950` 前缀逐字节 **`PREFIX-INTACT=YES`**；备份 `_tmp/reg-miss2/bak/theory-ledger.md.pre-t391`）。
2. `team/write-log.md`：末尾追加一行 `B-432`（编号＝读末号 `B-431`（落第 747 行）＋1；落**第 748 行**；纯追加，改前 890190 B／747 行；`cmp -n 890190` 前缀逐字节 **`PREFIX-INTACT=YES`**；备份 `_tmp/reg-miss2/bak/write-log.pre-b432`；另将行内自述的标题行号由 7200 校正为实测 7201）。
3. `app/reports/owner-return-brief.md`：只替换档案官自有块（页首「本页刷新」行／§一「已干完」20→21 件并新增第 21 行／§三总闸读数改用本单自跑）。§二「要你拍」条数**未变**（`team/pending-owners.md` 仍 21 条待拍，本单只登记、不代为处置）。改前 5635 B／49 行 ⇒ 改后 **6217 B／50 行／`sha256_16=323fbd92fee203b4`**（本单当场读数），备份 `_tmp/reg-miss2/bak/owner-return-brief.md.pre`。
4. 新增本件（先落骨架、后填）＋ `_tmp/reg-miss2/**`（三件改前备份 `bak/**`、`entry-t391.md`、`row-b432.md`、`append.mjs`）。

## 三、证据（本单自跑，非转抄）

- 证据合约：`test -s app/reports/task-reg-miss2.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- 总闸：`$n app/selfcheck/check-all.mjs` ⇒ `{"total":73,"passed":57,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`。`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`。
- 前缀未改：两件 `cmp -n`（按改前字节数）逐字节 `PREFIX-INTACT=YES`。

## 四、残留（照登，不代为处置）

1. 「`app/src/core/compile/**` 是否被本批改动」**核不到**（核验方：mtime 落在作业窗口内、无备份可比对）——待一次认账或补证。
2. 出处行号偏差 1 处（`check-miss-params.mjs` 写 `人格分类.md:62–78`，实测该句在 `:224`）：只登记，**不改被入账件**。
3. 四件**接线层（消费者／调用点）仍缺**；四件自陈不下「无损失／影响／等价」结论，本单不代下。
4. `app/dist/core/diary/library.js` 不含日记三函数（日记单写域不含 `dist`），下游取 `dist` 者需重建（归属派单）。
5. 四件与核验件**回溯合规性未扫（`未载`）**。
6. `team/pending-owners.md` 待所有者条目仍全部未拍（解释权在所有者）。
7. 账本一改行号即漂：引用前复算指纹与行号。判序一律以行首号 `T-391`／`B-432` 为准。
