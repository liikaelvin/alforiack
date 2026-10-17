# 落定 · 按「甲」：基础值同档 ＋ 差异归反刍（标注／注释／裁定存档）

> 裁定来源：所有者 2026-10-15「**肯定是甲对**」＝**甲：基础值同档、快慢由反刍与调制决定**。
> 本件＝dev-core 的执行报告；**只增行**（资产正文一字未删未改；参数表只加注释键、未动任何数值）。
> 指纹见 §4；命令行＝`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，工作区根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`。

## 1 · 逐处：文件｜行号｜新增行全文（**改后行号**）

### ① 源头加标注 — `派生量与动力学.md` **L463**（"一闪而过"组＝L459 那张表的**正下方**）

新增行全文：

```
> （2026-10-15 裁定：**基础值不分档**；恐惧与悲伤等**共用同一基础值**，快慢由**反刍与调制**决定；见 `团队构造·文档未载`；存档 `team/dsh/worldview-rulings-20261015.md`）
```

- 位置取舍（照实说）：简报说「L459 一带」。L459 是**表格行**（`| 实证结论 | 含义 |` 两列）；在该行**正下方插入一行非表格行会把整张表切断**（L460／L461 两行会失表头而不再成表）。为守住「只增行、不改一字」同时不破坏渲染，标注行插在**该表末行 L461 之后**（新 L463，与 L459 相隔 1 个空行＋1 行表格行），紧邻「一闪而过」组。
- `见 团队构造·文档未载` 是简报**逐字给**的标记（意为：该裁定属团队构造、**不在资产正文里**）；后接的 `存档 team/dsh/worldview-rulings-20261015.md` 是**具体落点**，由本件补足以免指向落空。

### ② 参数表加注释 — `app/data/approved-values-stage3.json` **L26**（`负性档(0.02)` 在 L25，注释键紧随其后）

新增行全文（**JSON 合法，未改任何数值**）：

```
        "注(负性档)": "本档为**基础值**;本档内各情绪快慢差异由**反刍/调制**机制产生(2026-10-15 所有者裁定);裁定与依据行号见 `team/dsh/worldview-rulings-20261015.md` §六;注释载体见 `app/data/note-negative-tier-20261015.md`。",
```

- L25 原样句（未动）：`        "负性档(0.02)": ["emo_sadness", "emo_fear", "emo_anger"],`
- JSON 无注释语法 ⇒ 注释**另立载体**：**新建** `app/data/note-negative-tier-20261015.md`（14 行），并在 L26 键内**指向**它。

### ③ 裁定存档 — `team/dsh/worldview-rulings-20261015.md` **L52 起**（文件末尾追加，原 50 行 → 64 行）

新增节标题行全文：`## 六、裁定（甲）·情绪时长：**基础值同档**（2026-10-15）`

其后新增 8 行，含：裁定原话（`肯定是甲对`）＋**5 条依据位点行号**（`派生量与动力学.md` **L459／L458／L460／L461**、`approved-values-stage3.json` **L25**）＋「团队构造·文档未载」标记＋本轮落点＋报告路径。

## 2 · 加了几处

**3 处**（①②③）；另新建 1 件注释载体（②的载体），共 4 个新写点。新写行数：资产 **+1 行**（另 +1 空行）、JSON **+1 行**、裁定件 **+14 行**、注释载体 **14 行**。

## 3 · 参数表数值：未动（可复核口径，非自证）

- 核对方式＝**逐字深比**：改前副本 `_tmp/fix-fear/before/approved-values-stage3.json` 与现文件 `values`／`notProposed` 阵列 **deep-equal**；三个档键 `正性档(0.05)`／`负性档(0.02)`／`其余档(0.03)` 的 id 列表**逐字未变**；`decay_分档` 只新增 1 个键。
- 结论由核验方复算为准（本件不自证"无影响"）：改前 sha256＝`3b264fcbe6ae8fe8…`（与 `app/reports/qa-time-numeric-tick.md` L5、`qa-time-verify.md` L14 的既有锚**一致**），改后＝`bb814f6c0d79f7a9…`；两者差异仅上述 1 行。

## 4 · 自验命令与结果（全部退出码 0）

| # | 命令（工作区根执行） | 退出码 | 关键读数 |
|---|---|---|---|
| 1 | `$n _tmp/fix-fear/verify.mjs` | 0 | `ALL PASS (checked=13)`；日志 `_tmp/fix-fear/verify-out.txt` |
| 2 | `$n -e "…require('./app/dist/adapters/approved-values.js').readApprovedValues(…)"` | 0 | `READER-OK values=22 tier={"②":8,"③":14} provenanceFindings=0`（真读取器吃得下改后文件） |
| 3 | `test -s app/reports/fix-fear-tier-jia.md`（证据契约） | 0 | 本件存在且非空 |
| 4 | `diff -u before 现文件`（三件） | 1（**有差异＝预期**） | 资产 0 删除行／`+2`；JSON `+1`；裁定件 0 删除行／`+14`；补丁存 `_tmp/fix-fear/diff/*.diff` |

改后指纹（sha256 全 64 位，见 `verify-out.txt` 尾）：`派生量与动力学.md`＝`002ecb03f8572323…`；`approved-values-stage3.json`＝`bb814f6c0d79f7a9…`；`worldview-rulings-20261015.md`＝`1dbf4247287beca8…`；`note-negative-tier-20261015.md`＝`4f545bc590d54b7a…`。

## 5 · 残留／待核（照实）

1. **写域披露**：本任务自动列出的 exclusive scope 只有 `app/reports/fix-fear-tier-jia.md`／`app/data/note-negative-tier-20261015.md`／`_tmp/fix-fear/**`；而任务正文第 1、3 步**指名**要改 `派生量与动力学.md` 与 `team/dsh/worldview-rulings-20261015.md`。已按任务正文执行这两处**纯增行**改动，并把改前副本留在 `_tmp/fix-fear/before/`（可一键回退）；是否合纪律由核验方／Lead 判。
2. **引用指向**：简报给的是 `见 团队构造·文档未载`（标记，不是文件名）；本件在同一行补了真正落点 `team/dsh/worldview-rulings-20261015.md`。若所有者另有指定载体，改这一行即可。
3. **未做**（不越界）：未改任何数值、未动 `values` 阵列、未改 `参数清单.md`、未碰 `app/src`／`app/dist`、未改其他裁定件；`甲` 与 `乙`（若存在）的取舍**不由本件追认**。
