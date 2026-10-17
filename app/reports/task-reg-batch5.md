# task-reg-batch5 · 入账：唯一待所有者登记簿 ＋ 返回一页 ＋ C 类第五批

- 单号 `reg-batch5`｜角色：档案官（团队唯一旧资产入口与台账维护者）｜**只登不改、只追加**
- 写域：`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、`app/reports/task-reg-batch5.md`、`_tmp/reg-batch5/**`
- 时钟：本会话 `date` 实测＝`Fri Oct 16 14:41:11 2026`
- 编号：台账末号 `T-384` → 本条 `T-385`；write-log 末号 `B-425` → 本行 `B-426`（追认由 Lead／所有者定）
- **骨架先落盘**：本件首版只有标题＋五行占位（§1–§5「待填」），读数随后填入；追加动作全部在本件首版落盘之后

## §1 三件被入账物（路径＋行数＋指纹；`team/tools/ctx-probe.mjs` 当场复算，未改其文件一字）

| # | 件 | 行 | 字节 | `sha256_16` | 与派单自陈 |
|---|---|---|---|---|---|
| 1 | `team/pending-owners.md` | 74 | 8682 | `49da5f7634873d6b` | 一致（派单记 73 行 ⇒ **口径差 1**） |
| 2 | `app/reports/owner-return-brief.md` | 38 | 3328 | `023af4a82b5c24b7` | 一致（派单记 37 行 ⇒ **口径差 1**） |
| 3 | `app/reports/impl-mem-emo-partial2.md` | 173 | 14966 | `2feba2b4207bc023` | 派单只给源件 |
| 3a | `app/selfcheck/check-mem-emo-partial2.mjs` | 254 | 14377 | `98e824c83c081008` | **一致**（新机检件） |

**行数口径**：本表用 `ctx-probe`（＝`wc -l` ＋ 1）；派单用 `wc -l` 口径 ⇒「差 1」系口径差，**照实并存、不调和**。

## §2 三件要目（照登，不搬正文）

1. **`owner-register`（唯一登记簿）**＝**待所有者 16 条**：裁定 4（PO-01～04）／追认 4（PO-05～08）／给值 4（PO-09～12）／选路线 4（PO-13～16）；另**已闭但仍散见报告 7 条**（PO-C1～C7，**只计数不逐条登**）。**本单当场复核**：表行（PO- 前缀）**实计 23＝16＋7 ✓**。件自陈口径＝标记词 `待所有者审`／`待裁`／`必须所有者`／`待所有者`／`候裁`，范围 `app/reports/**`（347 命中）与 `team/**`（354 命中），`grep -n` **未通读任何整份文档**；**一数据一登记**（同一事项合一行、出处并列；例 PO-09 由 6 行源合 1）。
2. **`return-brief`（返回一页）**＝已干完 **10 件**（每行一件＋一句结果，出处到文件级，未核实者标「未转述」）／要所有者拍 **8 条**（源上件；另 8 条指路不重复）／**末行总闸读数 `59/44/1/14` → `exit=1`**，唯一失败 `check-mem-emo-partial2.mjs`（**转登，本单未重跑总闸**）。
3. **`c-batch5`（C 类第五批）**＝改的三条：**扩散激活**（`记忆系统.md` L262／L264 → `app/src/core/types/memory.ts` L76／L101／L106 ＋ `app/src/core/memory/library.ts` L173–225 `spreadActivation`）／**检索概率 sigmoid**（`记忆系统.md` L266–272 → `library.ts` L227–251 `retrievalProbability`，`retrieve` **未动**）／**衰减速率反推**（`参数清单.md` L943／L961／L967–970 → `app/src/core/numeric/decay.ts` L228–302 `deriveDecayRateFromSeries`）；另 `numeric/undetermined.ts` 追加 **3 条未定输入 id**、`types/memory.ts` **纯追加 +56 行**（**写域偏离未获授权，见其报告第〇节；本单只登记、不裁**）。回归读数（转登）＝`tsc -p app/tsconfig.build.json` `exit 0`。

## §3 三本账改动（本单自身动作）

| 件 | 改前（`sha256_16`／B／行） | 改后 | 说明 |
|---|---|---|---|
| `team/theory-ledger.md` | `5f0be47bf58e692f`／1111226／7094 | `b6d005ee3950983e`／1116840／7110 | 末尾追加 `T-385`（标题落第 **7094** 行）；`cmp -n 1111226` **PREFIX-INTACT=YES**；`T-385` 标题恰 **1** 处 |
| `team/write-log.md` | `4d208a43685a0b10`／858954／742 | `4ba7f13d26670e68`／863253／743 | 末尾追加 `B-426`（落第 **742** 行）；`cmp -n 858954` **PREFIX-INTACT=YES**；`B-426` 行首恰 **1** 处 |
| `team/INDEX.md` | `b8d2999173784d09`／182094／799 | `16088a723df4baf3`／183351／801 | **§1 挂行**（`team/pending-owners.md`，落第 **152** 行，表内 5 列不破）+ **§2 机器段重建**（`T-385` 入表第 **735** 行、状态 `已登记`） |

**旧行未改的机械证据**（`_tmp/reg-batch5/append.mjs` 当场打印）：`theory-ledger.md`／`write-log.md` 改前备份逐字节为改后前缀 ⇒ `PREFIX-INTACT=YES`（备份 `_tmp/reg-batch5/bak/**`）。
**INDEX 不适用「前缀」证法（照实）**：§1 插入在文件中段 + §2 段内重建，故改用**段外逐字**证法 ⇒ 剔除本单插入行后，`BEGIN` 标记前与 `END` 标记后两段逐字不变（`headOutsideSegmentIdentical=YES`／`tailOutsideSegmentIdentical=YES`，`_tmp/reg-batch5/verify-index.mjs`）。

## §4 §2 机器段幂等（本单自跑，`team/tools/ledger-index.mjs`）

| 步 | 命令 | 读数 | exit |
|---|---|---|---|
| 读 1（写盘前） | `--check` | `ledgerHeadings=552 rows=552 T=382`／`BLOCK lines=605 chars=46189`／「写盘后段内容会变化」 | **0** |
| 写盘 | （无参） | 同 `STAT`／`BLOCK` ＋ `WROTE team/INDEX.md bytes=183344` | **0** |
| 读 3（再 `--check`） | `--check` | 同 `STAT`／`BLOCK` ＋「**段内容不变（已幂等）**」 | **0** |
| 读 4（行尾键名修正后复跑） | `--check` | 同 `STAT`／`BLOCK` ＋「**段内容不变（已幂等）**」 | **0** |

原文存 `_tmp/reg-batch5/index-read{1,2,3,4}.out`；`552 = 550（T-384 前）+ 1（T-384）+ 1（T-385）`。

## §5 证据合约（本单自跑）

```bash
test -s app/reports/task-reg-batch5.md   # ARTIFACT_OK，exit 0
```

## §6 边界与残留

- **边界**＝只入账、只追加：未改被入账三件的文件一字（只读复算指纹）；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**。
- **残留**＝① 登记簿 16 条待所有者**仍全部未拍**（本单只登记，**解释权在所有者**）；② 总闸 `failed=1`（`check-mem-emo-partial2.mjs`）与 `c-batch5` 自陈自验 `exit 0` **两读数并存**，待一次认账；③ `c-batch5` **写域偏离未获授权**，待所有者／Lead 裁；④ 账本一改行号即漂，引用前复算指纹与行号。
- **权限声明**＝本单只有检索权与建议权，**解释权在所有者**。
