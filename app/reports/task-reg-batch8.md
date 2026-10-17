# task-reg-batch8 —— 入账：C 类第七批核验＋C 类第八批

- 单号：`reg-batch8`；执行：archivist（团队唯一旧资产入口与台账维护者）；run `run-mvambm2b-alu0`。
- **本单性质**＝**只入账、只追加**。被入账两件系他单产出：本单只登记指针与指纹、不搬正文、不改其文件一字。
- 写域：`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、本件、`_tmp/reg-batch8/**`。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
- **「一字未改」的机械证据**＝**只读复算指纹**（`sha256sum`／`wc -l`／`stat -c%s`）＋**只运行自检**；未对被登记件开任何写入。

## 一、被入账两件的指针与指纹（本单当场只读复算）

| 件 | 行 | 字节 | `sha256_16` | 与派单自陈 |
|---|---|---|---|---|
| `app/reports/verify-batch7.md`（核验第七批） | 39 | 6314 | `afa6870e5e472fbf` | 一致（mtime 2026-10-16 15:03:08） |
| `app/reports/impl-c-batch8.md`（C 类第八批） | 160 | 15833 | `8eb91de70a7b5133` | 一致 |
| `app/selfcheck/check-c-batch8.mjs`（第八批新检件） | 224 | 10743 | `39c7202adac93011` | 一致 |

**第八批三新件＋`core/index.ts`（本单当场复算、与该件自陈指纹表逐条一致）**：
`app/src/core/observational-layer.ts` 59／3121／`5a8d630d117a10c9`；`app/src/core/representation-meaning.ts` 60／3929／`0a5b960318aa05f5`；
`app/src/core/table-invariants.ts` 61／3911／`c5c4bcf28c9a34fe`；`app/src/core/index.ts` 78／3175／`d6d057e2a44e7b8d`（＋21 行纯追加，原 57）。

**第七批三新件（本单当场复算、与 `reg-batch7` 登记逐条一致）**：
`derived-discipline.ts` 59／3297／`e6c01a1f0cf77307`；`definition-template.ts` 60／3585／`e7ceb97b2919cdcb`；`step-anchor.ts` 44／2430／`dfb5c872c58c6aa5`；`check-c-batch7.mjs` 160／8109／`d8ce92ccb34f4847`。

**要目照登（非本单自跑）**：
- **第七批核验三态**＝**通过**（抽 6 条回查全命中／写入口仍恰 **5** 条：`ui-api.ts` L100 声明清单与 L236–L276 路由表逐条一致／`check-c-batch7.mjs` 22/22 `exit 0`；核验方另造独立负控制 ⇒ `12/22 通过`、`FAIL 行=10`、**`exit 1`** 真报红）／**部分通过**（`check-all` 当下 `{"total":63,"passed":47,"failed":2,"skipped":14}`，两 failed＝`check-c-batch8.mjs` 骨架未填 `exit 2` ＋ `check-dist-sync` 缺第八批 3 个 dist ⇒ 被验方 `62/48/0/14` **当下不可复现**）／**无法判定**（全仓级「不改任何既有数值」核定不到：**工作区无 git**、`_tmp/c-batch7/backup/` 非改动前快照）。**附记**＝`impl-c-batch7.md` L115 称证据件「1521 字节」，实测 **13446 字节**（误记）；动既有数值 0 例／放宽口径 0 例。
- **第八批三态**＝三条**全为「补」**（原落点为 `/`、无一处「替换」；既有文件正文一字未改、`core/index.ts` 只末尾纯追加 +21 行）＝`obs_` 观测量层（`定义层.md` L209–L696／L686／L698、`术语表.md` L40）／「表现」逐类含义与合格判据（`定义层.md` L221–L225／L231–L233、L217、L175–L179）／四类机器可查检查（`变量关系表.md` L405／L407／L411–L414、L416）。**机检**＝自跑 `12/12 通过`（6 判据＋6 负控制）`exit 0`；**真回退**（三处源码改回错形状 → 重建 dist → 同一件）⇒ `8/12`、`FAIL P1b/P2b/P3/P3b`、**`exit 1`**，还原后 `12/12`、三源件 `临时回退` 命中 **0／0／0**。**新增常量/阈值/样本量 0 个**、**写入口仍恰 5 条**。

## 二、台账 / write-log 追加（本单自身动作）

- `team/theory-ledger.md`：末尾追加整条 **`T-388`**（标题落第 **7145** 行）。改前 **1130092** B／**7144** 行 → 改后 **7160** 行。**纯追加**；旧行未改证据＝改前备份逐字节为改后前缀，`PREFIX-INTACT=YES`（`head -c 1130092` 与备份 `sha256sum` 同值 `467d1138e0800362…`）。备份 `_tmp/reg-batch8/bak/theory-ledger.md.pre-reg8`。编号＝读末号 `T-387` ＋ 1。
- `team/write-log.md`：末尾追加 **`B-429`**（落第 **745** 行）。改前 **873345** B／**744** 行 → 改后 **745** 行。`PREFIX-INTACT=YES`（`head -c 873345` 与备份同值 `6a041195a8c239d9…`）。备份 `_tmp/reg-batch8/bak/write-log.md.pre-reg8`。编号＝读末号 `B-428` ＋ 1。

## 三、`team/INDEX.md` §2 机器段三步（`team/tools/ledger-index.mjs`）

| 步 | 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|---|
| 1 | `$n team/tools/ledger-index.mjs --check` | 0 | `STAT ledgerHeadings=555 rows=555 … T=385`／`BLOCK lines=608 chars=46460`／`CHECK only（未写盘）` |
| 2 | `$n team/tools/ledger-index.mjs` | 0 | 同上 STAT／`WROTE team/INDEX.md bytes=183772` |
| 3 | `$n team/tools/ledger-index.mjs --check` | 0 | **`CHECK only（未写盘）；写盘后段内容不变（已幂等）`** |

读数原文 `_tmp/reg-batch8/index-read1.out`／`index-write.out`／`index-read2.out`。`ledgerHeadings=rows=555`＝台账 `^## ` 标题数（自洽断言通过）。改后 `INDEX.md` **803** 行／**183772** B／`sha256_16=3136d9be50b979ac`。
**标记外未改证据**＝`BEGIN` 前逐字节相同（`PREFIX_INTACT=YES`）；`END` 后逐字节相同（`SUFFIX_INTACT=YES`，改后 L770 起 ↔ 改前 L769 起）。`T-388` 在段内命中 **1** 行。

## 四、证据合约与总闸（本单自跑）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `test -s app/reports/task-reg-batch8.md && echo ARTIFACT_OK` | 0 | `ARTIFACT_OK`（本件自身：**60** 行／**7055** B／`sha256_16=598a02f088acb8ea`，定稿时点） |
| `$n app/selfcheck/check-all.mjs` | 0 | `{"total":63,"passed":49,"failed":0,"skipped":14,"exit":0,"failures":[]}` |

**基线口径（照实记）**＝派单所载 `62 项／48 过／0 失败／14 跳过`；当下 `63／49／0／14`（`+1` 项＝第八批新增检件、`+1` 过＝同一件）。**本单未改任何检查件**。

## 五、边界与残留

- **边界**＝只入账、只追加：未改被入账两件一字（只读复算指纹）；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**。
- **残留**＝① **21 条待所有者仍全部未拍**（`team/pending-owners.md`；**解释权在所有者**）；② `verify-b7` **1 条「无法判定」**＋**1 处误记**（`impl-c-batch7.md` L115 的 1521 B）待一次认账；③ `c-batch8` **检件 224 行／`table-invariants.ts` 61 行超「≤60」＋`app/dist/**` 重建／`app/data/code-health.json` 自我重写（写域偏离）未获授权**，待所有者／Lead 裁；④ `c-batch8` 三条**均未接消费方**、`obs_` 八量名单与「可计数/可二分」语义判据**无落点**（归属所有者）；⑤ 账本一改行号即漂，引用前复算指纹与行号。

---

本单只做上述几件事，**不加试、不换词表、不改样本量**；条款解释权在所有者。
