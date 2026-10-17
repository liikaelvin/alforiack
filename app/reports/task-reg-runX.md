# task-reg-runX —— 入账本轮（按核验结果）＋run-log 追加＋债务表

状态：已填（最终）｜执行：档案官（`reg-runX`；run `run-mvbzoxnn-k3y4`）｜时钟：`date` 实测 `Sat Oct 17 14:10:33 2026`｜写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/run-log.md`／本件／`_tmp/reg-runX/**`｜**只入账、只追加、只登记指针、不搬正文**

## 一、入账对象（只登记指针＋指纹；当场复算，未改其文件一字；三份报告与前置交接申报**逐位一致**）

| 件 | 字节 | 行 | sha16 |
|---|---|---|---|
| `app/reports/verify-partial-5b.md` | 4976 | 44 | `bed2cb71b46263b0` |
| `_tmp/verify-partial-5b/i-mine.mjs` | 9070 | 102 | `bf8d19df72566eb3` |
| `app/reports/verify-partial-6.md` | 5078 | 46 | `fa12491f57cc0399` |
| `_tmp/verify-partial-6/verify.mjs` | 13998 | 125 | `6695ddeaa82ccb10` |
| `app/reports/rebuild-gate25.md` | 3232 | 35 | `a6d4d684ea463bb5` |
| `_tmp/rebuild-gate25/rg25-check-all.log` | 1967 | 1 | `2473a4f2d96c9753` |

## 二、三态判读（**按核验结果记账**：通过＝完成；部分通过／不通过＝落回债）

| 条目 | 三态 | 关键读数 | 记账 |
|---|---|---|---|
| C5 `partial-5` D1 声明与件一致 | **通过** | 全维齐实测 `1.3`＝手算 `1·3·(1/(1+0.5·2)) − 2·0.1`；`L167` 逐字、总 368 行 | 完成 1 条 |
| C5 `partial-5` D3 缺 β 时行为 | **通过** | 缺 β ⇒ 整步 `undetermined`、无 `emo8`、逐维具名；空集 `undetermined`；NC3／NC4 真红 | 完成 1 条 |
| C5 `partial-5` D2 124/136 口径 | **部分通过** | 主口径实测 **136**（`wc -l` 亦 136）；另扫口径无一得 124；**残留**：`impl-partial-5.md` **L80** 的 `124` 仍在（本单实读） | **债位维持**（不新增条数） |
| C6 `partial-6` | **部分通过** | 四判据全绿（前 334 行＝`dcb0112928ce084e`／主表 L77 锚逐字／8 负控制真抛且各异／`WRITE_ACTIONS` 5 条）；**缺陷 3 处** | **落回债 1 条（新增）** |
| `rebuild-gate25`（第二十五道） | **通过** | `tsc` 0／0 行诊断；八件单跑 8×`exit 0`；总闸 `172／149／0／23`、`failures=[]`；**无独立核验件** | 完成 1 条（**待所有者追认**） |

附注照登（不代裁）：`verify-partial-5b` 件内作「另扫 **7** 种口径」、本单自算 **6** 种（**差 1、只登记**）；其自陈报告 43 行、实测 44 行；仪器 102 行（其自陈「≤50 行只约束报告」）。`verify-partial-6` 记主表区间 `L631~L653` 而 Step5 在 **L654**（偏差属实、只登记不改主表）；其明言**总闸未跑**。`rebuild-gate25` 相对基线 `171／148` 的 **＋1／＋1 归属未核**。

## 三、计数与债额（§18 → §19）

| 量 | 本轮读数 | 依据／上版 |
|---|---|---|
| **真完成** | **3 条**（`partial-5` D1／D3＋`rebuild-gate25`） | 三态＝通过 |
| **落回债** | **2 条**（`partial-5` D2 残留＝债位维持；`partial-6`＝新增 1） | 三态＝部分通过 |
| 账面债务 | **601 → 602 条**（仅 ＋1） | 待所有者追认 |
| 未判通过件／总闸 | **28 份（单列、不并入）**／**`172／149／0／23`** | 沿用 §6.1／转登 gate25 |

## 四、本单自跑读数（非转抄；均在最终改动之后）

- `"$n" app/selfcheck/check-ts-refs.mjs`（**无参数直跑**）⇒ 末行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、**`exit 0`**。
- `"$n" app/selfcheck/check-source-newer-than-dist.mjs` ⇒ `源 .ts=370；stale=0；missing=0`／`PASS`、**`exit 0`**（较 §18.3 的 369 **＋1**，与 gate25 code-health `文件=370` 一致；**增量归属未核**）。
- 写入口只读复算 `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` ⇒ 实读 **5** 条（`POST /init/archive|compile|confirm|restart`／`POST /turn`）⇒ **无新增写入口**。
- 证据合约 `test -s app/reports/task-reg-runX.md` ⇒ `ARTIFACT_OK`、**`exit 0`**。

## 五、幂等与边界

- **INDEX §2 三步（`team/tools/ledger-index.mjs`）**：`--check`（写盘前 `exit 0`；`ledgerHeadings=598 rows=598`、T 组 **428**、「段内容不变（已幂等）」）→ 写盘（`WROTE bytes=200480`、`exit 0`；`ledgerHeadings=599 rows=599`、T 组 **429**）→ `--check` ×2（**`段内容不变（已幂等）`、`exit 0`**）。
- **追加完整性（前缀 sha 复算，`_tmp/reg-runX/apply.mjs` 实跑）**：`theory-ledger.md` 1439925→**1447369** B／7918→**7931** 行（`f646ee0e097146fd`→`5aea2ae18901deb6`，`PREFIX-INTACT`；`T-432` 标题落第 **7919** 行）／`write-log.md` 1117393→**1121713**／791→**792**（`86a51a7f…`→`a1210362…`；`B-466` 落第 **792** 行）／`debt-ledger.md` 60250→**65821**／599→**641**（`32efe17f…`→`40efe48c…`；§19 落第 **600** 行）／`INDEX.md` 199954→**200480**／846→**847**（`c5d3363c…`→`72e83841…`）。
- **`run-log.md`**：表内**新增 X 行**（W 行及以前逐字未改；表行 B–X 共 **23** 行）＋固定刷新区块重写；6442→**7110** B／35→**36** 行（`99960c04…`→`95526225…`）。**如实记**：该行**插入表内**、非纯尾部追加（表结构所限），旧行未改一字；`未载` 实测仍 **44 处**（表内 **39**、表外 5），仅把注记里的行数区间 `B–W 共 22 行` 改成 `B–X 共 23 行`（X 行内无 `未载`，计数不变）。
- **边界**：未改被登记件一字（含 `impl-partial-5.md` 的 124 残留——照登不改，属他单写域）；未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist**；**未跑总闸**（会重写 `citation-audit.md`，非本单写域）；未改 `app/src/**` ⇒ 无构建义务；**未命中凭据类内容**；改前备份 `_tmp/reg-runX/bak/*.pre`。
- 残留（照登、不代裁）：`partial-5` D2 与 `partial-6` 三缺陷（D1／D2／D3）**已成债、无处置单**；`partial-4` 仍**无独立核验件**；`rebuild-gate25` 无独立核验件、＋1／＋1 归属未核；**跳过 23 项 ≠ 通过**；未判通过 28 份／C 组 12 件逐件三态／行动表 23 行／未处置 15 行：本轮全部未变、由所有者裁。
