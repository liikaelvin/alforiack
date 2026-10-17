# 入账：8 条已批默认落实（`reg-po`）

> **骨架先落盘**（本件第一步即建此骨架，随后只追加小节内容）。单号 `reg-po`｜角色：档案官｜**只入账、只追加**，不改被入账件一字、不改产品逻辑。
> 工作区根 `C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；捆绑 Node `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记 `$n`）。解释权在所有者。

## 0 · 前置事实（转登，不采信被验方自检）

本批（run `run-mvatfqpp-8uu4`；所有者 2026-10-16 已批 8 条默认 PO-09／10／17／18／19／20／21，PO-12 归提示词工程）被入账物五件，**指纹本单当场复算**（`sha256sum`／`wc -l`）：

| 件 | 字节／行 | sha256[0:16] | 与交接自陈 |
|---|---|---|---|
| `app/reports/record-owner-defaults.md`（落文单，已由 `T-401` 登记） | 4219／43 | `7656576ea0609f9f` | 相符 |
| `app/reports/impl-po9-po10.md` | 5056／34 | `82737218b0bccfe9` | 相符 |
| `app/reports/impl-po17-20.md` | 9789／77 | `3d90faf49ea7a759` | 相符 |
| `app/reports/impl-po21.md` | 5739／66 | `bdb51f5642cf8395` | 相符 |
| `app/reports/verify-po-batch.md`（核验件） | 11580／105 | `2681fd5ffb9fdae7` | 相符 |

核验总判＝**部分通过**：抽 7 条**数值本身 7/7 与已批相符**；对账「只动了已批数值」查出 **3 例**＝**PO-19 默认未切换**（不传 `capScope` ⇒ `20` 旧式；传 `'decrement'` ⇒ `66.3`）／**PO-20 区间闸已实现未接线**（`cli/{debug-page:110,mobile-client-smoke:78,stage107:90,ui-shell:112}.ts` 仍写死 `1／0.5／1／1`）／**PO-21 机检被总闸 skip**（覆盖偏差、非数值）；其余项顺手改动 **0 例**。**只登记、不代改。**

## 1 · 本单改动（逐件读数）

| # | 文件 | 性质 | 改前 → 改后 | 证据 |
|---|---|---|---|---|
| 1 | `app/reports/task-reg-po.md` | 新增（**先落骨架** 544 B，后填） | 无 → 本件 | `test -s` OK |
| 2 | `team/theory-ledger.md`（`## T-402` 落 **L7447**） | 末尾**追加整条 `T-402`** | 1243380 B／7445 行 → 1249444 B／7459 行／`c613cf65bb368167` | `cmp -n 1243380` 逐字节 = **PREFIX-INTACT=YES**（备份 `_tmp/reg-po/bak/team_theory-ledger.md`） |
| 3 | `team/write-log.md`（`\| B-442 \|` 落 **L760**） | 追加一行 | 962610 B／759 行 → 967249 B／760 行／`5963eac8c21a2285` | `cmp -n 962610` = **PREFIX-INTACT=YES** |
| 4 | `team/INDEX.md`（§2 机器段 `<!-- LEDGER-INDEX:BEGIN/END -->`） | 重建索引段（只换标记间整段） | 187766 B／815 行 → 188386 B／817 行／`b13031ef7640e725` | 三步 `--check`→写盘→`--check`，**三 `exit` 全 0**、末次「段内容不变（已幂等）」；`ledgerHeadings=569 rows=569`（追加前 568） |
| 5 | `app/reports/owner-return-brief.md` | **只替换档案官自有块** | 13155 B／58 行 → 14352 B／61 行／`876612850dd91413` | §一新增第 **30** 件／§二批注「7 条已闭、只剩 PO-12」／§三总闸读数／页首「本页刷新」行 |
| 6 | `_tmp/reg-po/**` | 新增 | — | 备份 `bak/**`＋自写仪器 `own-checks.mjs`／负控制 `nc.sh`／各读数 `.txt` |

**编号口径**：台账 `T-402`＝读末号 `T-401`＋1；写日志 `B-442`＝读末号 `B-441`＋1。

## 2 · 机检读数（本单当场自跑，非转抄）

- **自写仪器**（不引用被验方脚本）`$n _tmp/reg-po/own-checks.mjs` ⇒ **`读数 断言=20 passed=20 failed=0`、`exit 0`**：台账末号 `T-402`／写日志末号 `B-442`／INDEX 段内 `T-402` 恰 1 行且段外 0 命中／五件指纹全对／一页第 30 件在位／`WRITE_ACTIONS` **恰 5**／两件前缀逐字节未变。
- **负控制（≥2，自建，只在 `_tmp/reg-po/sb/**` 沙盒内损坏副本，工作区零改动）**＝`NC1` 台账末号改字／`NC2` 写日志末号改字／`NC3` 报告清空／`NC4` 一页第 30 件改字／`NC5` 写入口 5→6 ⇒ **5/5 真报错 `exit=1`**；破坏前与复原后 `PC-sb` 均 **`exit=0`** ⇒ 红由注入引起（读数 `_tmp/reg-po/nc.txt`）。
- **引文机检**＝`"$n" app/selfcheck/check-citations.mjs .` ⇒ **本单落笔前** `CITATIONS total=1113 exact=350 lineoff=472 textmismatch=0 undecided=291`、**全部改动后终扫** `total=1116 exact=350 lineoff=474 textmismatch=0 undecided=292`，**两跑均 `exit 0`**（台账 `T-402` ⑤ 记的是**落笔前**读数）。**自指**：本报告自身也在被扫范围 ⇒ `total`／`lineoff` 随报告字数浮动（`+3／+2` 即此故），**非库内新增错位**；`textmismatch=0` **不得读作库内无措辞改字**（见 `T-400` 残留）。
- **总闸**＝`"$n" app/selfcheck/check-all.mjs` ⇒ `{"total":104,"passed":86,"failed":0,"skipped":18,"exit":0,"failures":[]}`、`exit 0`（**跳过 18 项 ≠ 通过**；含 `check-po21.mjs`）。
- **写入口**＝`app/src/adapters/ui-api.ts` L100 `WRITE_ACTIONS` 实读 **5** 条（`24885` B／`a1fe2f1ff525a6af`，窗口内未改动）⇒ **仍恰 5 条**。
- **证据合约（于最终改动之后自跑）**＝`test -s app/reports/task-reg-po.md` ⇒ `ARTIFACT_OK`、`exit 0`。

## 3 · 残留（照登；解释权在所有者）

1. PO-19 默认未切换／PO-20 未接线／PO-21 被 skip **只登记、不代改**，落实与修复归各自派单。
2. 派单称「8 条」而逐条列示 **7 个 PO**（PO-12 归提示词工程、`team/pending-owners.md` 无该行）⇒ 口径差照登。
3. 窗口内 `app/reports/fix-citations-sweep.md`（9726 B／82 行／`5c0897da1f00adc3`）**未带 run 号 ⇒ 是否属本批「未载」**；`team/spec-breakpoints-rulings.md`（29:20）由同 run 第 1 单 `rec-defaults` 改过 ⇒ 属其写域、**不判越域**。
4. 总闸跳过 18 项、本批五件核验件**不下「无损失／等价」结论**、接线层仍缺 ⇒ 未核到部分不写成通过。
5. 账本一改行号即漂：本件写的行号／指纹以 2026-10-16 18:3x 为准，**引用前复算**。
6. 未改 `app/src/**`（除只读复算）／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`，**未自建 `dist`**，**未命中凭据类行段**。
