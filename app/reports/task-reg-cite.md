# 立规：引文必过机检＋入账（`cite-rule`）

> **骨架先落盘**（本件第一步即建此骨架，随后只追加小节内容）。
> 单号 `cite-rule`｜角色：档案官｜**只追加、只立规**，不改资产正文、不改产品逻辑、不写业务代码。
> 工作区根 `C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；捆绑 Node `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记 `$n`）。
> 依据：历批核验反复报「报告里的『文件:行号』引用对不上」——批次 3＝4 条、4＝11 条＋引文改字 1、9＝2 条、10＝若干（**共 18 次**）；前置单 `cite-audit-verify` 总判**部分通过**。
> 解释权在所有者；档案官只有检索权与建议权。

## 0 · 前置事实（转登，不采信为自检）

- 前置单 `cite-audit-verify`：报告 `app/reports/citation-audit-verify.md`（**46** 行／**6685** B／sha256[0:16]`c7779a399b5efdbd`）；总判**部分通过**（宽档负控制 3/3 全报；严格档 2/3，「引文改字」分支不可达；手核 5＝一致 3／误报 2／漏报 0）。
- 被检件（本单只读复算，未改一字）：`app/selfcheck/check-citations.mjs`（**229** 行／`adf51cac070e2f3e`）｜`app/reports/citation-audit.md`（本单首扫前 `144d8e75e4e3060f`）。

## 1 · 本单改动（逐件：文件＋行号＋改前→改后读数）

| # | 文件（落点行） | 性质 | 改前 → 改后 | 证据 |
|---|---|---|---|---|
| 1 | `app/reports/task-reg-cite.md`（L1） | 新增（**先落骨架**，后填内容；骨架时 1199 B，终值见交付行） | 无 → 本件 | `test -s` OK；骨架含 §0–§3 四节 |
| 2 | `team/spec-datum-discipline.md`（L**72** `## 6 ·`） | 追加**一条纪律** | 4752 B／70 行 → **5946 B／79 行**／`5680bda5cfb7c9df` | 前缀 `2752` B **逐字节相同**（`APPENDED=1194`） |
| 3 | `team/theory-ledger.md`（L**7417** `## T-400`，标题下见 L7431 审批状态） | 末尾**追加整条 `T-400`** | 1234886 B／7413 行 → **1239167 B／7432 行**／`5334cf8f6d9b5838` | `APPENDED=4281`、`PREFIX_INTACT=true` |
| 4 | `team/write-log.md`（L**758** `\| B-441 \|` 为末条新行） | 追加一行 | 959432 B／757 行 → **962610 B／759 行**／`90afdcbcb628485a` | `APPENDED=3064`（落行时）＋**同批 1 处同行读数订正**（+114 B，见 §3 残留 6）、`PREFIX_INTACT=true` |
| 5 | `team/INDEX.md`（§2 机器段 L163–L782） | 重建索引段 | 187539 B／814 行 → **187766 B／815 行**／`97e6065fd092b056` | `--check`→写盘→`--check` 三 `exit 0`，末次「段内容不变（已幂等）」；段内 `\|T-400\|` 恰 1 行且**段外 0 命中** |
| 6 | `_tmp/cite-rule/**` | 新增 | — | 备份 `bak/{spec-datum-discipline,theory-ledger,write-log,INDEX}.md`＋片段 `entry-t400.md`／`row-b441.md`／`spec-append.md`＋脚本 `append.mjs`／`check-append.mjs`／`check-index.mjs`＋读数 `audit-baseline.txt`／`audit-1.txt`／`audit-2.txt` |

- **立规原文（`team/spec-datum-discipline.md` §6，L72 起）**：「**引文必过机检**：任何报告里的『文件:行号＋引文』必须能被 `app/selfcheck/check-citations.mjs` 验为逐字命中；报告交付前须附审计读数。」**依据＝历批引用错位共 18 次**。
- **编号口径**：台账 `T-400`＝读末号 `T-399`＋1；写日志 `B-441`＝读末号 `B-440`＋1（末行落 L758）。
- **自查纠错 1 处（只改自写新行，不动旧行）**：`T-400` ② 行原写核验件「**5465** 量级」，复算实为 **6685 B** ⇒ 当场改回实测值（此错即本单要治的那类「数字对不上」；登记于此，不隐去）。

## 2 · 机检读数（本单当场自跑，非转抄）

- 命令：`"$n" app/selfcheck/check-citations.mjs .`（在根目录执行）。
- **改动前首扫**：`CITATIONS total=1103 exact=341 lineoff=471 textmismatch=0 undecided=291`、`exit 0`。
- **全部改动后终扫**：`CITATIONS total=1102 exact=341 lineoff=470 textmismatch=0 undecided=291`、`exit 0`；审计报告由该器重写为 `app/reports/citation-audit.md`（1256 行／`2292e49e280cc7c5`，mtime 同批）。
- **读数解释（照登，不得读作「无错」）**：① 审计器每次运行都重写 `app/reports/citation-audit.md`，且**本报告自身也在被扫范围**（自指）⇒ `total` 会随报告字数轻微浮动（1103→1102 即此故）；② `textmismatch=0` **不等于**库内无措辞改字（该类分支不可达，核验件 D3）；③ `lineoff=470`／`undecided=291` **只登记、不逐条订正**（订正属另单写域）。
- **INDEX 三步（`team/tools/ledger-index.mjs`）**：`--check` ⇒ `ledgerHeadings=567 rows=567 T=397`、`exit 0`；写盘 ⇒ `WROTE team/INDEX.md bytes=187766`、`exit 0`；再 `--check` ⇒ 同读数＋「段内容不变（已幂等）」、`exit 0`。
- **只追加性**：三件与改前备份比对＝`PREFIX_INTACT=true`（`theory-ledger` `APPENDED=4281`／`write-log` `APPENDED=3064`／`spec` `APPENDED=1194` B）。
- **证据合约自跑（于最终改动之后）**：`test -s app/reports/task-reg-cite.md` ⇒ 成立、`exit 0`。

## 3 · 残留（照登；解释权在所有者）

1. **审计器硬缺陷未修**（修它属他单写域）：D1 CRLF 件「被检文件:行」列系统性错（12 行可证）、D2 总数含重复登记、「引文改字」类不可达、D5 一引多行只验首行号 ⇒ **新规矩目前只对非 CRLF 件可靠；按错行号改引用会改错行**。
2. **覆盖缺口**：引文可跨行取到下一行（D4）；`undecided=291` 中「核不到 126」等未见逐条复核。
3. **本规矩的效力**：属**团队纪律追加**，`是否生效／是否追认` 由所有者裁；本单只立规、只入账。
4. **引用漂移**：账本一改行号即漂（本件写的行号以 2026-10-16 18:1x 为准，引用前复算指纹与行号）。
5. **未触及**：`app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**` 未改一字；**未自建 `dist`**；未碰他单写域；**未命中凭据类行段**。
6. **过程偏差（照登，不隐）**：`B-441` 行内「改后 962496 B／`91fbb926015ffdd3`」是**落行当时**读数；同批随后对该行自身做 1 处读数订正（补 `spec` 落点 L72 与改后字节／指纹）⇒ 本文件终值 **962610 B／`90afdcbcb628485a`**，行内旧读数不逐字相符，**属口径差非内容差**（同行同一事实）。另 `T-400` ② 行曾误写核验件字节 **5465**（实为 **6685**），当场改回。
7. **审计器每次运行都重写** `app/reports/citation-audit.md`（本单未手工改它；该件为本器自有产物）。
