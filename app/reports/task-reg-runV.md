# task-reg-runV —— 入账本轮（按核验结果）＋run-log 追加＋债务表

状态：已填（最终）｜执行：档案官（`reg-runV`；run `run-mvbyqpdc-h7b8`）｜时钟：`date` 实测 `Sat Oct 17 13:45:40 2026`｜写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/run-log.md`／本件／`_tmp/reg-runV/**`｜**只入账、只追加、只登记指针、不搬正文**

## 一、入账对象（只登记指针＋指纹，未改其文件一字；与交接申报逐位一致）

| 件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/reports/verify-mem18.md` | 8044 | 67 | `96dc0c97cfecddce` |
| `_tmp/verify-mem18/instr.mjs`／`LEDGER.txt` | 7711／1931 | 50／17 | `8fd179c6bd80c02f`／`未载`（未取） |
| `app/reports/partial-4-fix.md` | 8036 | 92 | `56dc9208610fa40f` |
| `app/reports/rebuild-gate23.md` | 3462 | 36 | `e59f63658a394aff` |
| `_tmp/rebuild-gate23/rg23-*.log`（10 件） | — | — | `未载`（本单只读 build 日志 0 行） |

## 二、三态判读（**按核验结果记账**：通过＝完成；不通过／未判定＝落回债）

| 条目 | 三态 | 关键读数 | 记账 |
|---|---|---|---|
| 未见记忆十八 A·§4.3 噪声 `s` 两端（L277–L279） | **部分通过** | 断言真报错／写入口 5／未放宽 皆通过；**锚回主表零交集**（D1 锚空） | 落回债 1 条 |
| 未见记忆十八 B·§一·五 内部通路（L143–L148） | **部分通过** | 主表仅 **L145 单行交集**、条目主题＝「核心记忆表 ≤5 条」**不构成锚**（D2） | 落回债 1 条 |
| C 类第 4 条 `partial-4` 处置单 `partial-4-fix` | **未判定** | **无独立核验件** ⇒ 修查未成对；自检件 `check-partial-4.mjs` 实跑 `27/27 通过`、`exit 0`（**被验方自检，不作核验**）；自陈三处已修 | 落回债 1 条（债位维持、不重复计） |
| `rebuild-gate23`（第二十三道闸） | **通过** | `tsc` 0（日志 0 行）；八件单跑 8×0；总闸 `170／147／0／23`、`exit 0`、`failures=[]`；**无独立核验件** | 完成 1 条（先例同 gate22，**待所有者追认**） |

附注照登（不代裁）：`miss-mem18` **D3＝两件零消费者**（仅 barrel 导出、`app/src/**` 内 0 处 import／调用）；**无法判定 1 项**——首版 406 行 FAIL 属历史态、非 git 仓库（`git status` ⇒ `exit 128`）⇒ 无 git 可核；总闸较基线 `169／146／0` 的 **＋1／＋1 归属未核**。

## 三、计数与债额（§16 → §17）

| 量 | 本轮读数 | 依据／上版 |
|---|---|---|
| **真完成** | **1 条**（`rebuild-gate23` 一道闸） | 读数 `exit 0`；无独立核验件照登 |
| **落回债** | **3 条**（`miss-mem18` A／B＋`partial-4-fix` 修查未成对） | 三态＝部分通过／未判定 ⇒ 不算做 |
| 未核实现件 | **0 份** | 沿用 §6 |
| 账面债务 | **602 条**（600＋2；`partial-4` 不重复计） | 本批红线「核不过即入账」、待所有者追认 |
| 未判通过件／总闸 | **28 份（单列、不并入）**／**`170／147／0／23`** | 沿用 §6.1／转登 gate23 |

## 四、本单自跑读数（非转抄；均在最终改动之后）

- `"$n" app/selfcheck/check-ts-refs.mjs`（**须无参数直跑**）⇒ 末行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、**`exit 0`**。
- `"$n" app/selfcheck/check-source-newer-than-dist.mjs` ⇒ `源 .ts=368；stale=0；missing=0`／`PASS`、**`exit 0`**。
- `"$n" app/selfcheck/check-partial-4.mjs` ⇒ `[check-partial-4] 27/27 通过`、**`exit 0`**（**被验方自检件，只取读数**）。
- 写入口只读复算 `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 实读 **5** 条 ⇒ **无新增写入口**。
- 证据合约 `test -s app/reports/task-reg-runV.md` ⇒ `ARTIFACT_OK`、**`exit 0`**。

## 五、幂等与边界

- **INDEX §2 三步**：`--check`（写盘前 `exit 0`、`ledgerHeadings=597 rows=597`、T 组 **427**）→ 写盘（`bytes=199436`、`exit 0`）→ `--check`（**段内容不变（已幂等）**、`exit 0`）；只替换 `<!-- LEDGER-INDEX:BEGIN/END -->` 标记间整段。
- **追加完整性（前缀 sha 复算）**：`theory-ledger.md` 1428421→**1434659** B／7892→**7906** 行（`3c3f0e42730b3a89`→`86d2c9dac7a60a76`，`PREFIX-INTACT=YES`；`T-430` 标题落第 **7894** 行）／`write-log.md` 1106866→**1113937**／789→**790**（`bd333496…`→`bc79898e…`）／`debt-ledger.md` 49624→**55234**／508→**553**（`62b7c162…`→`ff1943ef…`）／`INDEX.md` 198894→**199436**／844→**845**。
- **`run-log.md`**：表内**新增 V 行**（U 行及以前逐字未改；表行 B–V 共 **21** 行）＋固定刷新区块重写；5032→**5655** B／33→**34** 行（`f6b5b2f60841d87f`→`6c0c3b7fe8894d44`）；追加脚本重跑 ≡ `ALREADY-PRESENT (idempotent skip)`。**如实记**：该行**插入表内**、非纯尾部追加（表结构所限），旧行未改一字。
- **边界**：未改被登记件一字；未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist**；**未跑总闸**（会重写 `citation-audit.md`，非本单写域）；未改 `app/src/**` ⇒ 无构建义务；**未命中凭据类内容**。
- 残留（照登、不代裁）：`partial-4` 三缺陷**仍无独立核验件**；`miss-mem18` 两条锚**不成立**＋D3 零消费者；首版历史态无 git 可核；总闸 `＋1／＋1` 归属未核；**跳过 23 项 ≠ 通过**；未判通过 28 份／C 组 12 件逐件三态／行动表 23 行／未处置 15 行：本轮全部未变、由所有者裁。
