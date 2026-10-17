# task-reg-fixes · 登记报告：三处欠账订正落实（B12 报告／B14 报告／`roles` 卡）

- **本单**：`reg-fixes`（档案官自办）｜run `run-mv89f3pq-hizj`｜**性质＝登记单**（只登读数、不搬正文）
- **写域**：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／本报告／`_tmp/reg-fixes/**`（**未改被订正三件、未改 `app/src/**`、未碰根目录资产**）
- **口径**：行数一律 **`ctx-probe`**（＝`read` 口径 ＋1）；时钟＝本会话 `date` 实测 `Wed Oct 14 23:26:29 2026`
- **留档**：`_tmp/reg-fixes/{theory-ledger.md,write-log.md,INDEX.md}.pre`（三本账改前镜像）＋ `before-readings.txt` ＋ 三个追加/插入脚本

## 1 · 三处订正：改前 → 改后（`ctx-probe` 口径 · 本单当场复算）

| # | 件 | 改前（开工前备份复算） | 改后（本单复算） | 增量 |
|---|---|---|---|---|
| 1 | `app/reports/task-b12-consistency.md` | `5f2cb60dbcab9865`／15015 B／98 行 | `ac73dd4013e7bf33`／17608 B／**116 行** | ＋2593 B／＋19 行 |
| 2 | `app/reports/task-b14-hanglist.md` | `59c72ae3e0d59c5c`／16285 B／61 行 | `23d22b402dbca156`／18119 B／**75 行** | ＋1834 B／＋14 行 |
| 3 | `team/roles/README.md` | `3c77b26334e7c828`／17582 B／144 行 | `2434ee3be761a051`／18001 B／**145 行** | ＋419 B／＋1 行 |

**只追加证据（本单自跑，不采信他单自检）**——三件各对其改前备份做前缀比对：

```
cmp -n 15015 app/reports/task-b12-consistency.md _tmp/fix-b12/before.bak  -> PREFIX-INTACT YES
cmp -n 16285 app/reports/task-b14-hanglist.md     _tmp/fix-b14/before.md  -> PREFIX-INTACT YES
cmp -n 17582 team/roles/README.md  _tmp/fix-roles/README.before.md        -> PREFIX-INTACT YES
```

- 三值全部相符 ⇒ **原句一字未改**；三件 `cmp -s` 全 **非** identical ⇒ 确有追加（非空写）。
- 追加位点：①`task-b12-consistency.md` 尾部追加节（4 项＋证据等级行＋口径校正附注）；②`task-b14-hanglist.md` 尾部 `## 订正登记（Lead 裁 · 2026-10-15）`；③`team/roles/README.md` 尾部 `C③ 独立核验的抽验采样量`（落 **L144**）。
- 依据（照录、不代裁）：独立核验 `run-mv88zil3-gqkm`（核验件 `app/reports/task-verify-b12b14-independent.md`，`19f22c1d92907ac1`／14001 B／95 行）**总判＝部分通过**。

## 2 · 三本账登记：改前 → 改后 ＋ 回读证据

| 账本 | 改前 | 改后（回读） | 回读证据 |
|---|---|---|---|
| `team/theory-ledger.md` | `54505da7b4bc5a90`／956322 B／6279 行 | `16ce57a5eff97000`／960486 B／**6309 行** | 追加 **`T-352`**，`grep -n '^## T-352'` ＝ **L6280**；末行＝`- 影响任务：…`（L6308） |
| `team/write-log.md` | `57bcab5341c464b4`／739488 B／685 行 | `82ec53d586277977`／741991 B／**688 行** | 追加 **`B-397`**（末号 `B-396`＋1），回读 `grep -n '^\| B-397'` ＝ **L685** |
| `team/INDEX.md` | `0c94e91cecb332df`／150966 B／734 行 | `c824fd0a18693c70`／152187 B／**736 行** | §1 挂一行 `app/reports/task-reg-fixes.md` ＝ **L122**（§1 末行）；§2 机器段 `T-352` 落 **L670**、状态 `已登记` |

**§2 机器段三次读数（`team/tools/ledger-index.mjs`，照录）**：

1. `--check`（写盘前）：`STAT ledgerHeadings=519 rows=519 noStatus=3 joinedTitles=0 groups=…,T=349,…` ＋ `BLOCK lines=572 chars=42980` ＋ `CHECK only（未写盘）` ⇒ **exit 0**
2. 写盘：同上 `STAT` ＋ `WROTE team/INDEX.md bytes=152187` ⇒ **exit 0**
3. `--check`（写盘后）：同上 `STAT` ＋ `BLOCK lines=572 chars=42980` ＋ **`写盘后段内容不变（已幂等）`** ⇒ **exit 0**

## 3 · 证据契约（本单终值实跑）

```
test -s app/reports/task-reg-fixes.md   -> exit 0（本报告非空；行数见 §5）
```

## 4 · 三态（逐条 · 不混）

| 项 | 三态 | 说明 |
|---|---|---|
| 三处订正「改前→改后」读数 | **查到** | 本单当场 `ctx-probe` 复算；改前值取自各单开工前备份，前缀 `cmp` 相符 |
| 三件「只追加、原句未改」 | **查到** | `cmp -n <改前字节>` 三次 **PREFIX-INTACT YES**（本单自跑） |
| §2 机器段三次读数／幂等 | **查到** | 本单自跑三轮，`exit` 全 0，末次打印「已幂等」 |
| 核验件「部分通过」条数 | **查到**（4 条）／简报称「三条」＝**未转述** | 件内实为 4 条（①指纹真实性②引用抽验③三态表④B14 归类复核）；**差额未代裁** |
| 三处订正「内容是否成立」 | **未转述** | 本单只登读数，**未回查**被引原文（`evidence.ts`／§5.2／§5.0／`design-gaps.md` L148） |
| 被订正三件「判据是否该改判」 | **未载** | 台账内无此裁定；**改判须另开单** |

## 5 · 边界与残留（照实）

- **边界**：未改被订正三件；未改 `team/roles/{verifier,archivist}.md`；未改 `app/src/**`；未改工作区根任何资产；未改 `team/` 内其它文件；**未命中凭据类内容**。
- **读取留痕**：未整份读任何 >32K 文件（台账／`write-log`／`INDEX.md` 一律 `ctx-probe` ＋ `grep` ＋行段取数）；未跑 `app/**` 检查（纯文档登记）。
- **本报告行数＝67 行**（`ctx-probe` 口径，卡在 **≤80 行**上限内）；**本报告自身指纹自指，以本单回报为准**（回报给出写入完成后的当场复算值）。
- **残留 ①**：结论的解释权在 Lead／所有者，本单只有检索权与建议权。
- **残留 ②**：`C①`／`C②`（`T-351` §d）与 `C③`（本批）三条规矩**正典落点仍待 Lead 裁定**。
- **残留 ③**：被订正三件若再被改动，本报告与 `INDEX` §1 该行读数即漂——**引用前复算**。
