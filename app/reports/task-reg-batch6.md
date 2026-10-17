# task-reg-batch6 · 入账本批 ＋ 刷新待所有者登记簿

**本单**：档案官自办（`reg-batch6`；run `run-mvalpv7j-bv9c`）｜**性质＝只入账、只追加**。
**被入账三件**（他单产出；本单只登指针与指纹、**不改其文件一字**）：`impl-cap` / `impl-a1` / `c-batch6`。

## 0. 读数（本单当场复算，`sha256sum` 前 16 ＋ `wc -l`）

| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/reports/impl-consolidation-cap.md`（`impl-cap`） | 56 | 7194 | `ef0a6ad1282dc95a` |
| `app/reports/impl-a1-rest.md`（`impl-a1`） | 73 | 7439 | `199c280be4c89075` |
| `app/reports/impl-world-sec-partial2.md`（`c-batch6`） | 121 | 14030 | `b31ea834d001b835` |

**口径差照实**：① `impl-cap` 派单自陈 `ef0a6ad1282dc95a`／56 行 ⇒ **本单复算一致**；② `impl-a1` 派单自陈「4692 B」↔ 本单 `wc -c` = **7439 B**（**两读数并存、不调和**，指纹未冲突）；③ `c-batch6` 派单自陈 14030 B ⇒ 一致。

## 1. 入账动作（全部纯追加）

1. `team/theory-ledger.md`：末尾追加整条 **`T-386`**（编号＝读末号 `T-385`（标题落第 7094 行）＋1；改前 `b6d005ee3950983e`／7110 行 → 改后 `273e2fa1f86f545f`／7128 行，`ctx-probe` 口径）。
2. `team/pending-owners.md`：末尾追加 **§F 新节 5 条**（`PO-17`～`PO-21`）；**A–E 旧条目与旧汇总行一字未改**、旧「合计 16 条」**不重算**。
3. `team/write-log.md`：末尾追加本行 **`B-427`**（编号＝读末号 `B-426`（落第 742 行）＋1；改前 `4ba7f13d26670e68`／743 行 → 改后 `00456974c77d1b06`／744 行）。
4. `team/INDEX.md` §2 机器段：`ledger-index.mjs --check`（`exit 0`）→ 写盘（`WROTE team/INDEX.md bytes=183493`，`exit 0`）→ 再 `--check`（`exit 0`，**末次「段内容不变（已幂等）」**）；读数三次原文 `_tmp/reg-batch6/index-read1.out`／`index-write.out`／`index-read2.out`（三次同值 `ledgerHeadings=553 rows=553`）。改前 801 行 → 改后 802 行。

**旧行未改的机械证据**：写前逐字节前缀校验 `PREFIX-INTACT=YES`（台账／待所有者簿／write-log 三件，见 `_tmp/reg-batch6/append.mjs` 打印）；INDEX 只换标记间整段 ⇒ `_tmp/reg-batch6/index-check.mjs` 打印 `HEAD-INTACT=true TAIL-INTACT=true T386-ROW=true`、`exit 0`。

## 2. 本批新产生的「必须所有者」项（追加登记，未拍板）

| 编号 | 事项 | 类型 | 出处 |
|---|---|---|---|
| PO-17 | Cap「只降不升」（`spec §6-O4` 暂定项；现实现默认拒绝升格） | 裁定 | `app/reports/impl-consolidation-cap.md:51,53` |
| PO-18 | 巩固路径数值未取值：η（`mem.consolidation_retrieval_eta`）＋`F_max`／`t_c`／`α` | 给值 | `impl-consolidation-cap.md:52`；`app/src/core/numeric/undetermined.ts:172` |
| PO-19 | A1 ④2 封顶口径冲突 `CONF-1`／`CONF-2`（夹总量 vs 只夹下降量） | 裁定 | `app/reports/impl-a1-rest.md:38,44,73` |
| PO-20 | A1 ④4 `τ`／`s`、④6 `A_min`／`span` 未取值 ＋ ④6 上游口径冲突 | 给值 | `app/reports/impl-a1-rest.md:69,70` |
| PO-21 | 拒绝信号用户可见文案：`REFUSAL_ONE_SENTENCE` 是否替换既有 `REFUSAL_SIGNAL_TEXT` | 裁定 | `app/reports/impl-world-sec-partial2.md:115` |

**合计新增 5 条**（裁定 3／给值 2）⇒ 本簿**待所有者＝旧 16 ＋ 5 ＝ 21 条**（旧汇总行未改，两处数字并列、**照实不调和**）。**登记 ≠ 解决；解释权在所有者。**

## 3. 证据合约与边界

- **证据合约（本单自跑）**：`test -s app/reports/task-reg-batch6.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- **边界**：未改被入账三件一字（只读复算指纹）；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**。
- **残留**：① 新 5 条待所有者**仍全部未拍**；② **三读数并存、本单不复跑、不调和**（`impl-cap` 全量 `tsc` exit≠0 归他单 `dimension-wall.ts`／`c-batch6` `tsc` exit 0 且总闸 `61/47/0/14`／`impl-a1` 曾见总闸 `failed=1`）；③ A1 ④4／④6／④2 **只 SKIP、不记通过**；④ 账本一改行号即漂，引用前复算指纹与行号。
