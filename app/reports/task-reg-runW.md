# task-reg-runW —— 入账本轮（按核验结果）＋run-log 追加＋债务表

状态：已填（最终）｜执行：档案官（`reg-runW`；run `run-mvbz6pqh-zu03`）｜时钟：`date` 实测 `Sat Oct 17 13:59:41 2026`｜写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/run-log.md`／本件／`_tmp/reg-runW/**`｜**只入账、只追加、只登记指针、不搬正文**

## 一、入账对象（只登记指针＋指纹；本单当场复算，未改其文件一字；三份报告指纹与前置交接申报**逐位一致**）

| 件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/reports/verify-mem18b.md` | 6676 | 47 | `d1a95e2bcf905bb1` |
| `_tmp/verify-mem18b/instr.mjs` | 4350 | 55 | `e6d22103478b6abd` |
| `app/reports/verify-partial-5.md` | 7358 | 39 | `e480864fd074e237` |
| `_tmp/verify-partial-5/i-anchor.mjs`／`i-probe`／`i-revert`／`i-writes` | 5146／9074／2725／3010 | 73／117／36／49 | `a9aed9a2b8a84627`／`371cddc66fa53fe9`／`88cc4be4dfd097f1`／`18b4eb04e69bbe3c` |
| `app/reports/rebuild-gate24.md` | 3089 | 36 | `ca8aea8171c802d8` |

## 二、三态判读（**按核验结果记账**：通过＝完成；部分通过／未判定＝落回债）

| 条目 | 三态 | 关键读数 | 记账 |
|---|---|---|---|
| 未见记忆十八 A·§4.3 噪声 `s` 两端（L277–L279） | **通过** | MEM 片 **21 条**、交集 **0**；「检索噪声 s」仅在 PC 片；手核逐字 ⇒ 判据②「真没有⇒降级登记」 | 销账（完成）1 条 |
| 未见记忆十八 B·§一·五 内部通路（L143–L148） | **通过** | 交集 **1**＝仅 `L145` 单行，该格无「内部通路」字样 ⇒ 主题不符；手核逐字 | 销账（完成）1 条 |
| C 类第 5 条 `partial-5` | **部分通过** | 四条判据全核到且成立；**缺陷 3 处**（D1 陈旧声明／D2 主表 124 vs 实测 136／D3 混合维缺 β 仍 `resolved`） | **落回债 1 条** |
| `rebuild-gate24`（第二十四道闸） | **通过** | `tsc` 0（0 行诊断）；八件单跑 8×`exit 0`；总闸 `171／148／0／23`、`failures=[]`；**无独立核验件** | 完成 1 条（**待所有者追认**） |

附注照登（不代裁）：`verify-mem18b` 缺陷 0、风险 3（`锚上` 由**改前旧行格锚**撑起 ⇒ 不作覆盖证据；被验方仪器每格只取**首个** L 号段；125/11 与实测 124→136/12 记账不一致）；`verify-partial-5` **无法判定 1 项**（总闸自陈读数未跑）；`rebuild-gate24` 相对基线 `170／147／0` 的 **＋1／＋1 归属未核**。

## 三、计数与债额（§17 → §18）

| 量 | 本轮读数 | 依据／上版 |
|---|---|---|
| **真完成** | **3 条**（`miss-mem18` A／B 转通过＋`rebuild-gate24`） | 三态＝通过 |
| **落回债** | **1 条**（`partial-5` 部分通过） | 三态＝部分通过 |
| 销账 | **−2 条**（A／B 由上版「部分通过」转通过） | 本单加减 |
| 账面债务 | **601 条**（602−2＋1）；`partial-4` 债位维持、不重复计 | 待所有者追认 |
| 未判通过件／总闸 | **28 份（单列、不并入）**／**`171／148／0／23`** | 沿用 §6.1／转登 gate24 |

## 四、本单自跑读数（非转抄；均在最终改动之后）

- `"$n" app/selfcheck/check-ts-refs.mjs`（**无参数直跑**）⇒ 末行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、**`exit 0`**。
- `"$n" app/selfcheck/check-source-newer-than-dist.mjs` ⇒ `源 .ts=369；stale=0；missing=0`／`PASS`、**`exit 0`**（较 §17.3 的 368 **＋1**，与 `verify-partial-5` 对照读数 `文件=369` 一致）。
- 写入口只读复算 `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` ⇒ 实读 **5** 条（`POST /init/archive|compile|confirm|restart`／`POST /turn`）⇒ **无新增写入口**。
- 证据合约 `test -s app/reports/task-reg-runW.md` ⇒ `ARTIFACT_OK`、**`exit 0`**。

## 五、幂等与边界

- **INDEX §2 三步（`team/tools/ledger-index.mjs`）**：`--check`（写盘前 `exit 0`、`ledgerHeadings=598 rows=598`、T 组 **428**、`写盘后段内容会变化`）→ 写盘（`WROTE bytes=199954`、`exit 0`）→ `--check` ×2（**`段内容不变（已幂等）`、`exit 0`**）。
- **段边界完整性**（`_tmp/reg-runW/check-index.mjs`，exit 0）：`PREFIX_INTACT` 96488→96488 B／`SUFFIX_INTACT` 4047→4047 B／`SEGMENT_CHANGED` 98901→99419 B／BEGIN=1／END=1；`CHECKS total=5 fails=0`。
- **追加完整性（前缀 sha 复算，`apply.mjs` 实跑）**：`theory-ledger.md` 1434659→**1439925** B／7906→**7918** 行（`86d2c9dac7a60a76`→`f646ee0e097146fd`，`PREFIX-INTACT=YES`；`T-431` 标题落第 **7908** 行）／`write-log.md` 1113937→**1117393**／790→**791**（`bc79898e…`→`86a51a7f…`）／`debt-ledger.md` 55234→**60250**／553→**599**（`ff1943ef…`→`32efe17f…`）／`INDEX.md` 199436→**199954**／845→**846**。
- **`run-log.md`**：表内**新增 W 行**（V 行及以前逐字未改；表行 B–W 共 **22** 行）＋固定刷新区块重写；5655→**6442** B／34→**35** 行（`6c0c3b7f…`→`99960c04…`）；**如实记**：该行**插入表内**、非纯尾部追加（表结构所限），旧行未改一字。**另更正一处旧账**：`未载合计` 上版写「40 处」、实测（`grep -o 未载 | wc -l`）**44 处** ＝ 表内字段 **39**（未变）＋ 表外 5；已在原位加更正句、不删旧文。
- **边界**：未改被登记件一字；未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist**；**未跑总闸**（会重写 `citation-audit.md`，非本单写域）；未改 `app/src/**` ⇒ 无构建义务；**未命中凭据类内容**；改前备份 `_tmp/reg-runW/bak/*.pre`。
- 残留（照登、不代裁）：`partial-5` D1／D2／D3 **已成债、无处置单**；`partial-4` 仍**无独立核验件**（债位维持）；`rebuild-gate24` 无独立核验件、＋1／＋1 归属未核；**跳过 23 项 ≠ 通过**；未判通过 28 份／C 组 12 件逐件三态／行动表 23 行／未处置 15 行：本轮全部未变、由所有者裁。
