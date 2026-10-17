# task-reg-parallel2 —— 本批入账：台账／write-log／INDEX（含两份新规格件挂行）（`reg-par2`）

- 单号 `reg-par2`｜执行 archivist｜并行批2 `run-mv9mv9ol-5075`｜本件为新件。
- 口径：行数＝`ctx-probe`（`split(/\r?\n/).length`；与 `wc -l` 差 1）；指纹＝sha256 前 16 小写；字节＝实读。**未整份读任何 >32K 件**（台账／`write-log`／`INDEX` 一律 `ctx-probe` ＋ `grep` ＋行段取数）。
- 写域＝`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、本件＋`_tmp/reg-par2/**`；**未改被登记件一字**；**未命中凭据类行段**。

## 1 · 回答（三行）

1. **报告路径＋指纹**：`app/reports/task-reg-parallel2.md`（**自指件**；本单回报时读数＝`2bc1e736dbbf0abb`／6449 B／**80 行**（`ctx-probe`）；**内嵌读数必被自身写入改掉 ⇒ 终值以本单最终回报为准**）。
2. **台账末号 `T-367`（标题落第 6771 行）／`write-log` 末号 `B-409`（落第 713 行）**。
3. **幂等＝三次读数 `exit` 全 0，末次「段内容不变（已幂等）」**（原文见 §4）。

## 2 · 本批四件（只登记路径；本单落笔时四单并行仍在跑）

| # | 单 | 件（预期路径，派单口径） | 读数状态 | 证据等级 |
|---|---|---|---|---|
| 1 | `asc-archive` | `team/spec-admin-ascension.md`（＋其报告件／`app/reports/spec-ascension-full.md`） | **已落**（§3 复算） | **查到** |
| 2 | `tick-sym` | 其报告件（**路径未载**） | **未载（照时点）** | **未载** |
| 3 | `refresh-ruling` | 其报告件（**路径未载**） | **未载（照时点）** | **未载** |
| 4 | `gap-ui` | 其报告件（**路径未载**） | **未载（照时点）** | **未载** |

- **照实**：本单落笔时 `asc-archive`／`tick-sym`／`refresh-ruling`／`gap-ui` 四单**均在同一批内并行执行中**（板面 `running`）⇒ 其交件报告件**尚未落盘、指纹无可复算** ⇒ **一律记「未载（照时点）」，不填虚构指纹、不代其报数、不判其完成**；待其交件后**另单补登**。
- 唯一旁证（**非交件**）＝`_tmp/tick-sym-static.log`（`tick-sym` 的临时日志，末行 `[summary] FAIL 项 = C2`）；**本单不据此判其结论**。

## 3 · 被登记件读数（本单当场复算，一字未改）

| 件 | 指纹前16／字节／行数（`ctx-probe`） | 证据等级 |
|---|---|---|
| `app/reports/spec-ascension-full.md` | `23c525a764a056be`／15096／**96** | **查到**（与 `_tmp/asc-full/receipt.md` 自陈「15096／95／同指纹」相符；**行数差 1＝`wc` 口径**） |
| `team/spec-admin-ascension.md` | `220326d91bb9409f`／19795／**151** | **查到**（同上收据自陈 150 ⇒ **差 1**） |
| `app/reports/fix-refusal-notes.md` | `22a1a5c8547c0f88`／8200／**79** | **查到** |
| `team/spec-refusal-visibility.md` | `a1c6635f84620c24`／6407／**72** | **查到**（**前批 `B-408` 记 `01527845783277d8`／3826 B／42 行 ⇒ 两读数不一致，归因未核**） |

- 「**前批两件已落**」＝`spec-ascension-full`（报告＋规格两件）与 `fix-refusal-notes`（报告＋规格两件）**均已落盘且复算到读数**；**不代表其验收状态**（验收归复核单／所有者）。

## 4 · `team/INDEX.md` §2 机器段三次读数照录（`team/tools/ledger-index.mjs`）

原文＝`_tmp/reg-par2/index-read{1,2,3}.out`（读 3 为**全部写入完成后**复跑，`exit` 全 **0**）：

```
读 1（--check）:
STAT ledgerHeadings=534 rows=534 noStatus=3 joinedTitles=0 groups=L=61,G=24,R=35,EXP=1,OBS=26,E=1,I=1,T=364,PN=0,K=0,FIX=1,其他=20
BLOCK lines=587 chars=44636
CHECK only（未写盘）；写盘后段内容会变化
--- 读 2（写盘）: 同 STAT／BLOCK ＋ WROTE team/INDEX.md bytes=179149
--- 读 3（再 --check）: 同 STAT／BLOCK ＋「段内容不变（已幂等）」
```

- `T-367` 落机器段第 **715** 行、状态 `已登记`。
- **三次 `exit`**：`$?`＝`0`／`0`／`0`（读 1 后 `EXIT1=0`、读 2 后 `EXIT2=0`、读 3 后 `EXIT=0`）。

## 5 · 三本账改动读数（改前 → 改后；本单当场复算）

| 件 | 改前 | 改后 | 旧行未改证据 |
|---|---|---|---|
| `team/theory-ledger.md` | `5e251a5059129f09`／1027637 B／6770 行 | `2fee9e413bb25e04`／1033591 B／**6820 行** | 改前备份逐字节为改后前缀 `PREFIX-INTACT=YES` |
| `team/INDEX.md` | `238dab0acab001e3`／178098 B／778 行 | （§1 挂行后 `2140a24357ab190a`／179017 B／780 行）→ `b4846de4da322b35`／179149 B／**781 行** | §1 插入点字节位 `93229`／插入长 `919 B`；`HEAD_IDENTICAL=true`／`TAIL_IDENTICAL=true` |
| `team/write-log.md` | `343be3bcb23e6d94`／794066 B／712 行 | `5623f87c77741b3f`／797949 B／**713 行** | 改前备份逐字节为改后前缀 `PREFIX-INTACT=YES`；**写后回读该行＝`B-409`** |

- 台账追加：**整条 `T-367`（标题落第 6771 行）** ＋ **其后一条「写后订正」行**（照录 §1 挂行后／§2 重建后两读数）。
- `team/INDEX.md` §1 新增两行＝**L149**`team/spec-admin-ascension.md`／**L150**`team/spec-refusal-visibility.md`（两件均在 `team/` 内 ⇒ 表内挂行）。
- **编号照实**：`T-367` ＝末号 `T-366` ＋ 1（`T-366` 属他单 `reg-batch`，落第 6754 行）；`B-409` ＝末号 `B-408` ＋ 1。**是否追认由 Lead／所有者定。**

## 6 · 证据合约

原样命令与读数（**最终改动之后**重跑）：

```
$ test -s app/reports/task-reg-parallel2.md && echo "ARTIFACT_OK" ; echo "EXIT=$?" ; wc -c app/reports/task-reg-parallel2.md
ARTIFACT_OK
EXIT=0
（末行＝`wc -c` 的自读数；**自指件：该数字晚于本文件最后写入，故照实只记「非空且 exit 0」**）
```

## 7 · 边界与残留（照实）

- **只登不改**：未改被登记件一字；未改 `app/src/**`／`app/dist/**`／`app/data/**`；**未碰** `team/spec-ui.md` §3 冻结文本；未改工作区根任何资产正文；**未命中凭据类行段**。
- **残留**：① 本批四件中 `tick-sym`／`refresh-ruling`／`gap-ui` 的报告件**路径与指纹均「未载」**（本单落笔时四单并行在跑）⇒ 待其交件后**另单补登**；② `team/spec-refusal-visibility.md` 前批与本单两读数不一致，**归因未核**。
- **权限声明**：本单只有检索权与建议权，**解释权在所有者**。
