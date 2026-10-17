# task-reg-batch-parallel —— 总表「两栏报数」＋ 本批入账（`reg-batch`）

- 单号 `reg-batch`｜执行 archivist｜并行批 `run-mv9lusi3-3xip`｜本件为新件。
- 口径：行数＝`ctx-probe`（`split(/\r?\n/).length`）；指纹＝sha256 前 16 小写；字节＝实读。**未整份读任何 >32K 件**（台账／`write-log`／`INDEX` 一律 `ctx-probe` ＋ `grep` ＋行段取数）。
- 写域＝`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、`app/reports/asset-validity-table-v2.md`、本件＋`_tmp/reg-batch/**`；**未改被登记件一字**。

## 1 · 两栏报数（当场机械复算，写入总表 §8，纯追加）

- **整件级：现行 40／不作依据 1**（合计 41）。
- **附带约束：含局部作废 7 件／依据受限（归档）6 件／变更日志 1 件。**
- 复算命令与读数（`$n` ＝捆绑 Node）：
  1. `$n _tmp/reg-batch/count.mjs app/reports/asset-validity-table-v2.md` ⇒ `表行数=41`／`状态分布={"现行":40,"不作依据":1}`／`适用范围非整件=7`／`含局部作废(不得引/只许引未被标注的节)=6`。
  2. `ls -1 归档/ | wc -l` ⇒ `6`。
- 归并与口径：
  - 「含局部作废 7」＝§1「适用范围」栏非「整件」的 **7 行**（第 **6**／**22**／**23**／**24**／**27**／**40**／**41** 行＝`世界系统`／`感情更新机制`／`收束报告`／`文档索引`／`术语表`／`错题本`／`项目现状`）；其中前 **6** 件系「某节／某句／一个数被标作废」，第 **7** 件 `项目现状` 系「本件无时效标注、两说相左 ⇒ 不作为选边依据」。**口径同总表 §2 注**（该注亦记 7 件）。
  - 「依据受限（归档）6」＝`归档/**` 实存 6；**总表 §7 已把该区口径改为「不许引用」（件数不变）⇒ 判读以 §7 为准**，本单**只登记不代裁**。
  - 「变更日志 1」＝`修订档案.md`（§1 第 **11** 行，状态「不作依据」）。

## 2 · 本批四件（路径＋指纹；本单当场复算，一字未改）

| # | 单 | 件 | 指纹前16／字节／行数（`ctx-probe`） | 备注 |
|---|---|---|---|---|
| 1 | `refusal-vis` | `app/reports/qa-refusal-visibility.md` | `81cfea1ff77284b7`／18263／**109** | 交件方自陈 108 行＝`wc` 口径 ⇒ 差 1 |
| 1b | `refusal-vis` | `team/spec-refusal-visibility.md`（配套） | `01527845783277d8`／3826／**42** | 自陈 41 行 ⇒ 差 1 |
| 2 | `impl-debug` | `app/reports/impl-debug-page.md` | `99de937cd39bdbac`／7687／**66** | **照时点**：该单落笔时仍在跑，见 §5 注 |
| 3 | `rebuild-gap` | `app/reports/rebuild-gapfill.md` | `23d0f05a5023dc51`／10467／**94** | 与交件方自报逐字相符 |
| 4 | `reg-batch`（本单） | `app/reports/task-reg-batch-parallel.md` | **自指**（写入即变，不自嵌） | 读数以本单回报为准 |

## 3 · 三本账改动读数（改前 → 改后）

| 件 | 改前 | 改后 | 旧行未改证据 |
|---|---|---|---|
| `app/reports/asset-validity-table-v2.md` | `50b4f9b5bbd4765f`／16020 B／107 行 | `87627e8a8c0573a4`／17685 B／**116 行** | `cmp -n 16020` ⇒ `PREFIX-INTACT=YES` |
| `team/theory-ledger.md` | `88b70efd71c87be8`／1022981 B／6753 行 | `9de924f49741b433`／1027558 B／**6770 行** | `cmp -n 1022981` ⇒ `PREFIX-INTACT=YES` |
| `team/INDEX.md` | `60a4a7bf88240bbd`／177467 B／775 行 | `238dab0acab001e3`／178098 B／**778 行** | `BEGIN` 前 52741 B／`END` 后 2307 B 两段 `HEAD-IDENTICAL=true`／`TAIL-IDENTICAL=true` |

- 台账追加 **`T-366`（标题落第 6754 行）**＋其内一条写后补正行（记 `impl-debug` 落盘读数）；中间读数 `f55f10ac849bf5c0`／1026846 B／6769 行。
- **编号照实**：`T-366` ＝末号 `T-365` ＋ 1（`T-365` 属他单 `admin-concepts`，落第 6740 行）；是否追认由 Lead／所有者定。

## 4 · `team/INDEX.md` §2 机器段（命令 C，`team/tools/ledger-index.mjs`）三次读数照录

**轮一**（读 1 → 写盘 → 读 3；原文 `_tmp/reg-batch/index-read{1,2,3}.out`，轮二覆盖写盘后的终值）：

```
STAT ledgerHeadings=533 rows=533 noStatus=3 joinedTitles=0 groups=L=61,G=24,R=35,EXP=1,OBS=26,E=1,I=1,T=363,PN=0,K=0,FIX=1,其他=20
BLOCK lines=586 chars=44572
CHECK only（未写盘）；写盘后段内容会变化
--- 写盘 ---
WROTE team/INDEX.md bytes=178098
--- 再 --check ---
段内容不变（已幂等）
```

**轮二**（台账补正行后复跑；三次 `exit` 全 **0**）：读 1＝同 `STAT`／`BLOCK` ＋「段内容不变（已幂等）」 → 读 2＝`WROTE team/INDEX.md bytes=178098（内容与改前一致）` → 读 3＝同 `STAT`／`BLOCK` ＋「段内容不变（已幂等）」。`T-366` 落机器段第 **712** 行、状态 `已登记`。

## 5 · 回答（三行）

1. **报告路径＋指纹**：`app/reports/task-reg-batch-parallel.md`（自指，读数以本单回报为准）。
2. **两栏报数**：整件级＝**现行 40／不作依据 1**；附带约束＝**含局部作废 7 件／依据受限（归档）6 件／变更日志 1 件**。
3. **台账末号 `T-366`／`write-log` 末号 `B-408`；幂等＝三次读数 `exit` 全 0、末次「段内容不变（已幂等）」**。

## 6 · 边界与残留（照实）

- **只登不改**：未改被登记四件一字；未改任何资产正文；未改 `app/src/**`；`team/INDEX.md` §1 本单未加行（派单只要求 §2）；未碰 `team/spec-ui.md` §3 冻结文本（`b7efcab8…`）；**未命中凭据类行段**。
- **残留**：① `impl-debug` 交件时点晚于本单登记时点 ⇒ 其读数标「照时点」，**本单不判其完成**；② 「依据受限」vs §7「不许引用」用词统一归所有者。
- **权限声明**：本单只有检索权与建议权，解释权在所有者。
