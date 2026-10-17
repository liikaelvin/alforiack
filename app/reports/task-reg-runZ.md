# task-reg-runZ —— 入账本轮（按核验结果）＋run-log 追加＋债务表

状态：已填（最终）｜执行：档案官（`reg-runZ`；run `run-mvc0bwiy-44eg`）｜时钟：`date` 实测 `Sat Oct 17 14:27:14 2026`｜写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/run-log.md`／本件／`_tmp/reg-runZ/**`｜**只入账、只追加、只登记指针、不搬正文**

## 一、入账对象（只登记指针＋指纹；当场复算，未改其文件一字；六项与前置交接申报**逐位一致**）

| 件 | 字节 | 行 | sha16 |
|---|---|---|---|
| `app/reports/verify-p7-residual.md` | 5546 | 50 | `d190dec6d81de9c8` |
| `_tmp/verify-p7r/verify.mjs`（28/28） | 7585 | 82 | `049d72e38267fea5` |
| `app/reports/verify-partial-8.md` | 5871 | 45 | `9ddc355652e40cd5` |
| `_tmp/verify-partial-8/verify.mjs`（20/20） | 3837 | 37 | `abca477c0dae474c` |
| `_tmp/verify-partial-8/nc/**`（负控制 3 份） | — | — | 只登记、不入账 |
| `app/reports/rebuild-gate27.md` | 2930 | 35 | `3219b022bc20ab61` |
| `_tmp/rebuild-gate27/**`（11 份日志） | — | — | 只登记、不入账 |

## 二、三态判读（**按核验结果记账**：通过＝完成；部分通过／不通过＝落回债）

| 条目 | 三态 | 关键读数 | 记账 |
|---|---|---|---|
| C 类第 7 条 `partial-7` **残余①自参照违例函数** | **通过**（R1a–R1d） | 真值件 `time-perception-truth.ts` 独立存在、被名册引入、import 数＝0（叶子）／旧写法源件与 dist **双 0 命中**而同一正则对**改前基线件命中 3**（非空转）／同一「三层同名＋引文同步」漂移样本 **旧件违例 0、新件违例 3 且含「整行不全等」**＋三层改名 5＋触发列 1＋**真表违例 0**（反空跑）／真值 3 行 `quote` 与资产 L544／L545／L546 **整行全等**、`L552` 整行＋「心跳节律」同 | **销账 −1**（完成 1 条） |
| C 类第 7 条 `partial-7` **残余②主表区间** | **不通过（未清）**（R2） | 主表 **L76 仍 `L540~L544`、`covers=false`**（上界 544＜546）；`verify-range.mjs` 复跑 **exit 1**；主表一字未改已核（sha16 `119d1e8a`、mtime 13:49）；抄本 `L540~L546` 转绿**只证改法可行** | **落回债 1 条**；**已在 §20 账内 ⇒ 债位维持、不重复计**；须**主表＋P3＋J4 三处同步** |
| C 类第 8 条 `partial-8`（§8.3 挂载点四值） | **通过** | J1–J8 由 `check-partial-8.mjs` **33/33 exit 0**（负控制报错文本 **8/8 互异**）／J9 `tsc -p app/tsconfig.build.json` **exit 0** 且 dist 前后 sha 不变＋`check-dist-sync` **373/373 一一对应 exit 0**／P9 插件桶 **7 值可达**／验方**另建仪器 20/20**（不 import 其脚本），三组坏样本经 `MOD=` 分别 **18/20、18/20、19/20 且 exit 1**（负控制真红）／写入口 **5 条**双路独立核／**清单 mtime 14:21:13 早于实现** | **完成 1 条**；主表锚 `L263~L274︱N｜§8.3` 逐字命中但**仍 `N`** ⇒ **残余登记 ＋1** |
| `rebuild-gate27`（第二十七道） | **通过** | `tsc` **0**／`rg27-build.log` **0 行**诊断；八件单跑 **8×exit 0**；总闸 `total=174 passed=151 failed=0 skipped=23 exit=0`、`failures=[]`；报告落盘后复跑同值；**无独立核验件** | 完成 1 条（**待所有者追认**） |

附注照登（不代裁）：`verify-p7r` **无法判定 2 项**——① `_tmp/p7-residual/criteria.md` 现件 **29 行／3259 B／`974b8878389c14b2`** 与被验方自报 **30／3181／`2ee4d9a1`** 不符，mtime **14:22:57** 晚于 `truth.ts` 14:21:35／`layers.ts` 14:21:47／机检件 14:22:08／被验方报告 14:22:55，且含「原写 9/9 为笔误」事后更正注 ⇒ **「先判据清单再写码」证据相反**（对照：`partial-8` 清单 mtime **早于**实现）；② 「P1–P8／NC1–NC9 未改未放宽」**无改前基线**（工作区非 git，`.pnpm-store` 内唯一副本与现件同哈希 `2f350a39`）。`rebuild-gate27` 相对简报基线 `173／150` 的 **＋1／＋1 归属未核**（其件明言只登记读数）。

## 三、计数与债额（§20 → §21）

| 量 | 本轮读数 | 依据／上版 |
|---|---|---|
| **真完成** | **3 条**（`partial-7` 残余①销账／`partial-8` C 类第 8 条／`rebuild-gate27`） | 三态＝通过 |
| **落回债** | **1 条**（`verify-p7r` 部分通过 ⇒ R2 主表区间；**已在 §20 账内、不重复计**） | 三态判读 |
| 账面债务 | **603 →（−1 销账）→（+0 维持）→（+1 `partial-8` 主表锚残余）→ 603 条** | 净变 0；待所有者追认 |
| 未判通过件／总闸 | **28 份（单列、不并入）**／**`174／151／0／23`** | 沿用 §6.1／转登 gate27 |

## 四、本单自跑读数（非转抄；均在最终改动之后）

- `"$n" app/selfcheck/check-ts-refs.mjs`（**无参数直跑**，日志 `_tmp/reg-runZ/tsrefs.log`）⇒ 末行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、**`exit 0`**。
- `"$n" app/selfcheck/check-source-newer-than-dist.mjs`（日志 `_tmp/reg-runZ/srcnewer.log`）⇒ `源 .ts=373；stale=0；missing=0`／`PASS`、**`exit 0`**（与 gate27 的 373 一致）。
- 写入口只读复算 `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` ⇒ `grep -o "'POST [^']*'" | wc -l` ＝ **5** ⇒ **无新增写入口**。
- 证据合约 `test -s app/reports/task-reg-runZ.md` ⇒ `ARTIFACT_OK`、**`exit 0`**。

## 五、幂等与边界

- **INDEX §2 三步（`team/tools/ledger-index.mjs`）**：`--check`（写盘前 `exit 0`；`ledgerHeadings=600 rows=600`、T 组 **430**、`groups` 见 `_tmp/reg-runZ/idx-pre.log`）→ 写盘（`WROTE team/INDEX.md bytes=201662`、`exit 0`；`ledgerHeadings=601 rows=601`、T 组 **431**、`BLOCK lines=654 chars=55982`）→ `--check` ×2（**均「写盘后段内容不变（已幂等）」、`exit 0`**，日志 `idx-post1.log`／`idx-post2.log`）。
- **追加完整性（前缀 sha 复算，`head -c <改前字节>` 实跑）**：`theory-ledger.md` 1452935→**1459940** B／7942→**7954** 行（`2f92bdf3dff92546`→`9d18f434321d9eb8`，**前缀 sha＝改前件哈希 ⇒ `PREFIX-INTACT=YES`**；`T-434` 标题落第 **7944** 行）／`write-log.md` 1122533→**1127101**／793→**794**（`048855d4cd9e6af8`→`6a2ec1ffee4be31f`，前缀同 ⇒ 完整；`B-468` 落第 **794** 行）／`debt-ledger.md` 71767→**78649**／685→**729**（`1458eb51bd4b58c0`→`3dcbb4ce9648f55b`，前缀同 ⇒ 完整；§21 落第 **686** 行）／`INDEX.md` 201068→**201662**／848→**849**（`e58a5be5b6305d30`→`74f90a08319fc74d`；**段内机械重写 ⇒ 前缀非全等，属预期**）。
- **`run-log.md`**：表内**新增 Z 行**（第 **31** 行；表行 B–Z 共 **25** 行）＋固定刷新区块重写；7931→**8956** B／37→**38** 行（`15e05f37e37a322e`→`437e80107a9f1f17`，**该行插入表内、非纯尾部追加**（表结构所限），Y 行及以前**逐字未改**）。**如实记**：旧行改动仅 **1 处**（未载注记 `表内字段 39（B–Y 共 24 行）`→`（B–Z 共 25 行）`）＋固定刷新区块换为 Z；`未载` 实测仍 **44 处**（表内 39、表外 5，`grep -o 未载 | wc -l` ＝ 44，与 §上一版一致）。
- **边界**：未改被登记件一字（三份报告与三件仪器只读复算指纹）；未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist**；**未跑总闸**（会重写他人产物，非本单写域）；未改 `app/src/**` ⇒ 无构建义务；**未命中凭据类内容**；改前备份 `_tmp/reg-runZ/bak/*.pre`（五件）。
- 残留（照登、不代裁）：`partial-7` 残余②主表区间**成债、无处置单**；`criteria.md` 指纹／mtime 与「先判据后写码」**相反**、P1–P8 未放宽**无基线**（2 项无法判定）；`partial-8` 主表锚仍 `N`（只登记未改主表）；`partial-5` D2 与 `partial-4`（无独立核验件）**债位维持**；`rebuild-gate27` 无独立核验件、＋1／＋1 归属未核；**跳过 23 项 ≠ 通过**；未判通过 28 份／C 组逐件三态／行动表 23 行／未处置 15 行：本轮全部未变、由所有者裁。
