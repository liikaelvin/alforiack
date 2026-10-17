# task-reg-runAC —— 入账本轮（`verify-partial-11`／`verify-partial-12`／`rebuild-gate30`）＋ `run-log` AC 行 ＋ 债务表 §24 ＋ `INDEX` §2

- 轮次：**AC**｜run `run-mvc1ai8q-zi5f`｜本单 `reg-runAC`（档案官）｜2026-10-17
- 口径：**只入账、只追加、只登记指针**；被登记件一字未改；未改 `app/src/**`、未自建 `dist`、未跑总闸（会重写 `citation-audit.md`，写域外）。
- `$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`

## 一、入账对象（本单当场复算指纹，与前置交接申报逐位一致）

| 件 | 字节 | 行 | sha16 | 三态 | 计入 |
|---|---|---|---|---|---|
| `app/reports/verify-partial-11.md` | 9562 | 71 | `3d0bbedf34607bee` | **部分通过**（J1–J8 实体全绿；缺陷 D1–D3＝判据清单保真度） | 落回债 **1** |
| `app/reports/verify-partial-12.md` | 6267 | 35 | `0ee99b9ce87d9990` | **部分通过**（J1–J9 全绿；D1 读数不实 14↔11；D2／D3 编号失准） | 落回债 **1** |
| `app/reports/rebuild-gate30.md` | 3986 | 48 | `0f72272db0d1ed75` | **通过**（`tsc` 0／0 行；十件 10×0＋附跑 1×0；总闸 `178／151／0／27 exit=0`） | 真完成 **1**（闸类**无独立核验件**照登） |
| 仪器 `_tmp/verify-partial-11/verify.mjs` | 4132 | 50 | `215e60d2619c3a3c` | — | — |
| 仪器 `_tmp/verify-partial-11/mut-test.mjs` | 1861 | 22 | `675121f418ae2d60` | — | — |
| 仪器 `_tmp/verify-partial-12/verify.mjs` | 6017 | 67 | `b571c20d537987af` | — | — |

## 二、记账（按核验结果，不按自报）

- **真完成 1 条**：`rebuild-gate30`（build exit 0、日志 0 行；单跑十件 10×`exit 0`＋`check-partial-7` 附跑 `exit 0`；总闸 `total=178 passed=151 failed=0 skipped=27 exit=0`、`failures=[]`）。**闸类无独立核验件**，口径沿 gate22–gate29 先例、待所有者追认。
- **落回债 2 条**：`verify-partial-11`（D1 指针 `P2b` 不存在／D2 清单 4 类 NC 而实跑 5 类、J6 照清单会测不到空表／D3 写盘符号检查归口写错）＋`verify-partial-12`（D1「桶追加 14 行」实测 **11 行**＝`359→369`／D2 NC 编号与最终仪器不符／D3「多余行」无专用 NC）。
- **账面**：**604 ＋2 ＝ 606 条**。未核件 **0 份**／未判通过 **28 份**（单列、不并入）／行动表 23 行／未处置 15 行：本轮**未变**。
- 附注照登（不代裁）：`verify-partial-12` 明记 **2 项无法判定**（改前 9 探针 0 命中为历史态；「写域外一字未改」无 VCS 基线）；`verify-partial-11` 明记同批 `partial-12` 模块在窗口内有改动、与本条不同模块相容。

## 三、本单自跑读数（均在最终改动之后；非转抄）

- `check-ts-refs.mjs`（**无参数直跑**）⇒ 末行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、`exit 0`
- `check-source-newer-than-dist.mjs` ⇒ `源 .ts=377；stale=0；missing=0`／`PASS`、`exit 0`
- `team/tools/ledger-index.mjs` 三步（`--check`／写盘／`--check`）⇒ 三 `exit 0`；`ledgerHeadings=604 rows=604`（T 组 **434**）、写盘 `bytes=203532`、末次「**段内容不变（已幂等）**」
- `_tmp/reg-runAC/runlog-append.mjs`／`append-writelog.mjs` **各重跑一次** ⇒ 均 `ALREADY-PRESENT (idempotent skip)`、`exit 0`（run-log 指纹重跑前后同为 `296313d16f212a5e`）
- 写入口只读复算 `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` ⇒ **5** 条（无新增）
- 证据合约 `test -s app/reports/task-reg-runAC.md` ⇒ `ARTIFACT_OK`、`exit 0`

## 四、落地与指纹

- 改前（`_tmp/reg-runAC/pre.fp.txt`）⇒ 改后（字节／行／sha16）：
  - `team/theory-ledger.md` **1469172／7977／`d6fa1986a199860d`** ⇒ **1473898／7988／`3cb8b94052924ae1`**（纯追加；`head -c 1469172` 前缀 sha 同值 ⇒ `PREFIX-INTACT=YES`）
  - `team/write-log.md` **1130402／796／`425dae808757eb1c`** ⇒ **1132639／797／`4feae95f2c6d5fc1`**（＋`B-471`；`B-470` 仍在）
  - `team/INDEX.md` **202815／851／`12919c157126828a`** ⇒ **203532／852／`88f529443d610523`**（§2 标记间机械重建）
  - `app/reports/debt-ledger.md` **88372／807／`8005418bfcb93f57`** ⇒ **91884／840／`a6e95dc4970515f0`**（＋§24；前缀 sha 同值 ⇒ `PREFIX-INTACT=YES`）
  - `app/reports/run-log.md` **10623／40／`1d0e634f8c6106ff`** ⇒ **11478／41／`296313d16f212a5e`**（＋ AC 行，B–AC 共 28 行＋表头；AB 行逐字未改）
- 新增：`app/reports/task-reg-runAC.md`（本件）＋ `_tmp/reg-runAC/**`（备份 `bak/*.pre`、读数、三个追加／重建脚本）
- **跳过 27 项 ≠ 通过**；账本一改行号即漂，引用前复算指纹与行号；解释权在所有者，本单只有检索权与建议权。
