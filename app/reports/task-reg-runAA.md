# task-reg-runAA —— 入账本轮（按核验结果）＋run-log 追加＋债务表

状态：已填（最终）｜执行：档案官（`reg-runAA`；run `run-mvc0nvij-gchs`）｜时钟：`date` 实测 `Sat Oct 17 14:37:04 2026`｜写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/run-log.md`／本件／`_tmp/reg-runAA/**`｜**只入账、只追加、只登记指针、不搬正文**

## 一、入账对象（只登记指针＋指纹；当场复算，未改其文件一字；六项与前置交接申报**逐位一致**）

| 件 | 字节 | 行 | sha16 |
|---|---|---|---|
| `app/reports/verify-p7r2.md` | 2222 | 23 | `25b71e46376df4c1` |
| `_tmp/verify-p7r2/verify.mjs` | 2416 | 41 | `759176cf37177a4e` |
| `app/reports/verify-partial-9.md` | 10056 | 86 | `4024efad65349cb7` |
| `_tmp/verify-partial-9/verify.mjs` | 4766 | 61 | `907994762d266448` |
| `app/reports/rebuild-gate28.md` | 3861 | 44 | `784d0cd43b14b7bc` |
| `_tmp/rebuild-gate28/**`（11 份日志） | — | — | 只登记、不入账 |

## 二、三态判读（**按核验结果记账**：通过＝完成；部分通过／不通过＝落回债）

| 条目 | 三态 | 关键读数 | 记账 |
|---|---|---|---|
| C 类第 7 条 `partial-7` **残余②主表区间** | **通过** | 正样本 `PASS interval=L540~L546 covers=true measured=L540~L546 rows=544/545/546` exit 0；负样本 544 ⇒ `FAIL covers=false` exit 1；负样本 547 ⇒ `FAIL`「区间≠实测」exit 1（**两条负控制真红**）；手核 L540 标题＋L544／L545／L546 三行表体逐字 | **销账 −1**（完成 1 条） |
| C 类第 9 条 `partial-9`（`刺激与接口.md` §2 两条结构检查） | **通过**（完整性＝部分） | J1–J10 **10/10**、`fails=0` exit 0；四条破坏变异真红；被核物 `guide-self-containment.ts`＝`ce52f54932606ec7`／dist 件＝`e16f9837885ffdba` | **完成 1 条**；主表锚仍 `N` ⇒ **残余登记 ＋1** |
| 统一重建第二十八道 `rebuild-gate28` | **不通过（总闸红）** | `tsc` **0**／`rg28-build.log` **0 行**；八件单跑 **8×exit 0**；总闸 `total=175 passed=150 failed=1 skipped=24 exit=1`，唯一红＝`check-partial-7.mjs`（单跑 **34/35**，`FAIL P3 主表行可检索`；该件 :66 硬编码 `L540~L544`，主表 L76 已 `L540~L546`）；按「红则只报不改」未修 | **落回债 1 条**（自检件与主表口径不同步、**非产品回归**，无处置单） |

附注照登（不代裁）：`partial-9` 四项未决＝① 选条「本条＝C 类第 9 条」**不可由证据判定**（主表表态 `N`＋落点 `src/`）；②「材料命中」只做**字面子串**，同义改写／指代不判（验方自认判据未闭合）；③ 深路径无 `index.ts` ⇒ **无桶面导出**；④ 主表 L67 锚**可检索、标记未变**（`N`），主表 mtime 早于新件、改动**无法归因**。`rebuild-gate28` **无独立核验件**（口径同 gate22–gate27 先例）。

## 三、计数与债额（§21 → §22）

| 量 | 本轮读数 | 依据／上版 |
|---|---|---|
| **真完成** | **2 条**（`partial-7` 残余②销账／`partial-9` C 类第 9 条） | 三态＝通过 |
| **落回债** | **1 条**（`rebuild-gate28` 不通过 ⇒ `check-partial-7.mjs:66` 期望陈旧；**新增**） | 三态判读 |
| 账面债务 | **603 →（−1 销账）→（+1 `partial-9` 主表锚残余）→（+1 gate28 落回债）→ 604 条** | 净变 ＋1；待所有者追认 |
| 未判通过件／总闸 | **28 份（单列、不并入）**／**`175／150／1／24`** | 沿用 §6.1／转登 gate28 |

## 四、本单自跑读数（非转抄；均在最终改动之前作读数核对）

- `"$n" _tmp/verify-p7r2/verify.mjs` ⇒ 末行 `PASS interval=L540~L546 covers=true measured=L540~L546 rows=544/545/546`、**`exit 0`**。
- `"$n" _tmp/verify-partial-9/verify.mjs` ⇒ 末行 `PASS J9 写入口=5 且新件无写盘` → `fails=0`、**`exit 0`**。
- 总闸读数**转登**（日志 `_tmp/rebuild-gate28/rg28-check-all.log` 实读）：`total=175 passed=150 failed=1 skipped=24 exit=1`；本单未跑总闸。
- 证据合约 `test -s app/reports/task-reg-runAA.md` ⇒ `ARTIFACT_OK`、**`exit 0`**。

## 五、幂等与边界

- **INDEX §2 三步（`team/tools/ledger-index.mjs`）**：`--check`（写盘前 `exit 0`；`ledgerHeadings=602 rows=602 T=432`）→ 写盘（`WROTE team/INDEX.md bytes=202200`、`exit 0`）→ `--check` ×2（**均「写盘后段内容不变（已幂等）」、`exit 0`**，日志 `_tmp/reg-runAA/idx-*.log`）。
- **追加完整性（前缀 sha 复算，`head -c <改前字节>` 实跑）**：`theory-ledger.md` 1459940→**1465402** B／7954→**7966** 行（`9d18f434321d9eb8`→`2ae109eb2a84c4b5`，**前缀 sha＝改前件哈希 ⇒ `PREFIX-INTACT=YES`**；`T-435` 落第 **7956** 行）／`write-log.md` 1127101→**1128608**／794→**795**（`6a2ec1ffee4be31f`→`6417aab90f2452ac`，前缀同 ⇒ 完整；`B-469` 落第 **795** 行）／`debt-ledger.md` 78649→**85705**／729→**776**（`3dcbb4ce9648f55b`→`a85582f8de0fc01a`，前缀同 ⇒ 完整；§22 落第 **731** 行）／`INDEX.md` 201662→**202200**／849→**850**（`74f90a08319fc74d`→`38a702a45b647887`；**段内机械重写 ⇒ 前缀非全等，属预期**）。
- **`run-log.md`**：表内**新增 AA 行**（第 **32** 行；表行 B–AA 共 **26** 行）＋固定刷新区块重写；8956→**9730** B／38→**39** 行（`437e80107a9f1f17`→`9330135accb3eb09`，**该行插入表内、非纯尾部追加**（表结构所限），Z 行及以前**逐字未改**）。**如实记**：旧行改动仅 **2 处**（未载注记 `（B–Z 共 25 行）`→`（B–AA 共 26 行；AA 行五个字段均有明载）`＋固定刷新区块换为 AA）；`未载` 实测仍 **44 处**（表内 39、表外 5，`grep -o 未载 | wc -l` ＝ 44，与上一版一致）。
- **边界**：未改被登记件一字（三份报告与两件仪器只读复算指纹）；未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist**；**未跑总闸**（会重写他人产物，非本单写域）；未改 `app/src/**` ⇒ 无构建义务；**未命中凭据类内容**；改前备份 `_tmp/reg-runAA/bak/*.pre`（五件）。
- 残留（照登、不代裁）：`rebuild-gate28` 红项（`check-partial-7.mjs:66` 硬编码 `L540~L544`）**成债、无处置单**且该闸**无独立核验件**；`partial-9` 四项未决只登记；`partial-5` D2／`partial-4`（无独立核验件）／`partial-8` 主表锚仍 `N` **债位维持**；**跳过 24 项 ≠ 通过**；未判通过 28 份／C 组逐件三态／行动表 23 行／未处置 15 行：本轮全部未变、由所有者裁。
