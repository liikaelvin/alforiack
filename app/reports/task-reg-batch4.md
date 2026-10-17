# task-reg-batch4 · 入账：核验＋C 类第四批＋A1 剩余＋初值 27 提案

- 单号 `reg-batch4`｜角色：档案官（团队唯一旧资产入口与台账维护者）｜**只登不改、只追加**
- 写域：`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、`app/reports/task-reg-batch4.md`、`_tmp/reg-batch4/**`
- 时钟：本会话 `date` 实测＝`Fri Oct 16 2026`（`date` 输出 `Fri Oct 16 14:xx:xx UTC 2026` 同日前半）
- 编号：台账末号 `T-383` → 本条 `T-384`；write-log 末号 `B-424` → 本行 `B-425`（追认由 Lead／所有者定）

## §1 四件被入账物（路径＋行数＋指纹；`team/tools/ctx-probe.mjs` 当场复算，未改其文件一字）

| # | 件 | 行 | 字节 | `sha256_16` | 与派单自陈 |
|---|---|---|---|---|---|
| 1 | `app/reports/verify-advance.md` | 61 | 8810 | `d90039cbcf82658a` | **一致** |
| 2 | `app/reports/impl-init-partial.md` | 75 | 9165 | `423dca820e091217` | 派单只给源件 |
| 2a | `app/src/core/init/s3.mjs` | 86 | 4747 | `26c12a7454c48414` | 一致（派单记 84 行 ⇒ **差 1**） |
| 2b | `app/src/core/init/s3-checks.mjs` | 112 | 6572 | `3102c1b5f70acc30` | 一致（派单记 111 行 ⇒ **差 1**） |
| 2c | `app/selfcheck/check-init-partial.mjs` | 95 | 6403 | `ca930b58f4e47371` | 一致（派单记 94 行 ⇒ **差 1**） |
| 3 | `app/reports/spec-a1-rest.md` | 93 | 10421 | `4e4903cf99f7076d` | **一致** |
| 4 | `app/reports/spec-init-27values.md` | 71 | 13351 | `53a2b0587694adb5` | **一致** |

**行数口径**：本表用 `ctx-probe`（= `wc -l` ＋ 1，末尾空行计一行）；派单用 `wc -l` 口径 ⇒ 上述「差 1」系口径差，**照实并存、不调和**。

## §2 四件要目（照登，不搬正文）

1. **`verify-adv`（核验）**＝§1 逐件回查 **25 条：23 成立／2 不成立**；2 条不成立＝①「§1.2 悲伤 `F2_expe` 不成立（极性不一致）」②「L34–35 声称 L297 预期性＝高」与资产 L297 原样句矛盾。仪器 `_tmp/verify-adv/{instr-s3,instr-s4,instr-polarity,nc-ondisk,nc-ondisk2}.mjs` **自写、不引用被验方判据**。**本单不判这两条是否成立**（只登记读数）。
2. **`c-batch4`（C 类第四批）**＝三条：① `s3.mjs` `d1` 键名处理 **替换**（补 `POINT_KEY_FORMS`／`AXIS_KEY_MAP`／`pointCoords`，两式都收、整点必须同式、不静默兜底）②③ 另两条见件内。**全不取值、不新增写入口（仍恰 5 条）**。
3. **`a1-rest`（A1 剩余）**＝**已补 6 条（④1–④6；7 处系数标「未取值」）**／**交所有者 0 条 ＋ 4 个交所有者子项**／**剩余 A1 共 6 条**；零代码改动。
4. **`init-27`（初值 27 项）**＝§3 合计**本单当场复核**：**团队可定 `19`／必须所有者 `6`（表达六维基线；`self_concept` 条数上限同判）／不可分 `2`（`cache_attention`；初始记忆统一初始激活值）／合计 27 ✓**（19＋6＋2＝27）；团队可定再分 **15＋4＝19 ✓**。**口径差照实**＝`chain-5-merge.md:37` 乙组自计 **28**，本件按「记忆库＝四类」归并取 **27**，件内 §0 已登记、**本单不自行裁**。
5. **总闸**＝**57／43／0／14**（**转登，非本单自跑**；本单为账务单、未改检查件）。

## §3 三本账改动（本单自身动作）

| 件 | 改前（`sha256_16`／B／行） | 改后 | 说明 |
|---|---|---|---|
| `team/theory-ledger.md` | `2e64257dc94a3ffb`／1104421／7074 | `5f0be47bf58e692f`／1111226／7093 | 末尾追加 `T-384`（标题落第 **7075** 行）；`cmp -n 1104421` **PREFIX-INTACT=YES** |
| `team/write-log.md` | `1a9edd79ed4ecf5d`／854450／739 | `4d208a43685a0b10`／858954／741 | 末尾追加 `B-425`（落第 **741** 行）；`cmp -n 854450` **PREFIX-INTACT=YES** |
| `team/INDEX.md` | `70101ba1274ba07f`／181943／798 | `b8d2999173784d09`／182094／799 | §2 机器段重建；`T-384` 入表第 **733** 行；**只替换标记间整段** |

**旧行未改的机械证据**：`cmp -n <改前字节数> 备份 现文` ⇒ 两本账（`theory-ledger.md`／`write-log.md`）均 `PREFIX-INTACT=YES`（`_tmp/reg-batch4/bak/**`）。
**INDEX 不适用「前缀」证法（照实）**：§2 改动落在文件中部，故不构成前缀；改用**段外逐字**证法 ⇒ BEGIN 标记位置不变（53479）、**标记前文本逐字不变**（53479 字符）、**标记后文本逐字不变**（2332 字符）。

**唯一非纯追加动作（照实自陈）**＝本条首写时**误追加两份**（本单操作失误：两次追加均用了整段片段），当场**字节级修复**：以「首写前备份」为底、按修正版**恰一份**重建（`_tmp/reg-batch4/rebuild2.mjs`，含三重断言：备份必须是现文前缀／底座 0 份／片段恰 1 份）。修复后 `/^## T-384 /` 计数＝**1**、`/^\| B-425 /` 计数＝**1**。**被切除的仅本单自身写入的重复行，未触碰任何他单内容**（前缀 `cmp` 仍 YES）。此后对**本单自产条目**做了三处字面订正（写后终值照实，`_tmp/reg-batch4/patch3.mjs`）。

## §4 证据合约（本单自跑，逐条＋退出码）

| 命令（cwd＝工作区根；`node`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`） | 退出码 | 输出末行 |
|---|---|---|
| `test -s app/reports/task-reg-batch4.md` | `0` | `ARTIFACT_OK app/reports/task-reg-batch4.md` |
| `node team/tools/ledger-index.mjs --check`（读 1） | `0` | `CHECK only（未写盘）；写盘后段内容不变（已幂等）` |
| `node team/tools/ledger-index.mjs`（写盘） | `0` | `WROTE team/INDEX.md bytes=182094（内容与改前一致）` |
| `node team/tools/ledger-index.mjs --check`（读 2） | `0` | `CHECK only（未写盘）；写盘后段内容不变（已幂等）` |
| `node _tmp/reg-batch4/verify2.mjs`（自验 ＋ 2 负控制） | `0` | `PASS=14 FAIL=0` |

三次 `STAT` 行：`ledgerHeadings=551 rows=551 noStatus=3 … T=381 …`／`BLOCK lines=604 chars=46113`（三次相同 ⇒ 幂等）。读数原文：`_tmp/reg-batch4/index-read1.out`／`index-write.out`／`index-read2.out`；自验原文 `_tmp/reg-batch4/verify2.out`。

**负控制（必须真报错，本单自跑）**＝① 去掉 `T-384` 条目 ⇒ 份数 `0 ≠ 1` ⇒ 标题断言会红；② 把 `B-425` 改号 ⇒ 该行号份数 `0 ≠ 1` ⇒ 行首号唯一性断言会红。


## §5 残留与权限声明

- ① `verify-adv` 的 **2 条不成立**与 **4 处极性未落地**待所有者裁（本单只登记）；② `spec-init-27values.md` **必须所有者 6 项**（表达六维基线维名列与带全库未见）**本单无权补**；③ 该件 §0 **口径差（乙组 28 ↔ 必需 27）待一次认账**；④ `c-batch4` 三件行数两读数并存；⑤ 账本一改行号即漂，**引用前复算指纹与行号**。
- **权限声明**＝本单只有检索权与建议权，**解释权在所有者**。**未命中凭据类行段**；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域。
