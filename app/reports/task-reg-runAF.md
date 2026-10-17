# task-reg-runAF · 入账本轮（模块批）＋ run-log ＋ 债务表

任务＝`reg-runAF`｜run＝`run-mvc2d7w4-3jqk`｜写者＝档案官（单一写者）｜日期＝2026-10-17（`date` 实测 `Sat Oct 17 15:29:26 2026`）
口径：**只入账、只追加、只登记指针**；被登记件一字未改（指纹本单当场复算）；判据以核验方为准，本单只有检索权与建议权。

## 一、入账对象（指针＋指纹，逐位与前置交接申报一致）

| 件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/reports/batch-memory.md` | 15479 | 109 | `5b39cde3bc205d84` |
| `app/reports/batch-world.md` | 10873 | 97 | `78a4dd7bebd2d8dd` |
| `app/reports/batch-init.md` | 9354 | 96 | `90c1e83b68402561` |
| `app/reports/batch-safety.md` | 10856 | 71 | `cc489ded451ada4a` |
| `app/selfcheck/check-batch-memory.mjs` | 19571 | 218 | `4f78d279283d512c` |
| `app/selfcheck/check-batch-world.mjs` | 11443 | 147 | `0916848c80bfcf20` |
| `app/selfcheck/check-batch-init.mjs` | 12759 | 307 | `52d3e2f599a390e3` |
| `app/selfcheck/check-batch-safety.mjs` | 14743 | 155 | `4d4bb7545fe867d7` |
| `app/reports/verify-batches.md` | 13622 | 110 | `c842436d557b14aa` |
| `_tmp/verify-batches/instrument.mjs` | 11183 | 91 | `2219f589b8812baa` |
| `app/reports/rebuild-gate33.md` | 5652 | 64 | `99a38e56c2f55ea8` |

## 二、模块级记账（本批口径：模块为一单、条目为其子）

| 模块 | 枚举条数 | 有脚本断言 | 覆盖 | 三态（核验方） | 记账 |
|---|---|---|---|---|---|
| memory | 5 | E1–E5 46＋E0 4＝`PASS 50/50`、NC 14/14 | 5/5 | 通过 | **真完成（模块级）** |
| world | 28 | W1–W7 共 24、只覆盖本批补的 10 条 | 10/28 | 部分通过 | **落回债** |
| init | 13 | P1–P13＝锚＋断言＋负控制，`13/13` | 13/13 | 通过 | **真完成（模块级）** |
| safety | 6（补 3／已落 1／缺口 2） | BS-1..3＋NC A–M 13 条 | 3 补条全覆盖 | 通过（三分口径） | **真完成（模块级）** |

- **通过模块数＝3**（memory／init／safety）；**落回债模块数＝1**（world）。
- 四模块枚举 **52 条**：**31 条有断言**（5＋10＋13＋3）、**21 条无断言**（world 17 只核文件存在＋world 缺口 1＋safety 已落 1＋safety 缺口 2）；52−31＝21 自洽。

## 三、记账落点

1. `app/reports/debt-ledger.md` **只追加 §27**（`wc -l` 909→959，+50 行；旧内容前缀 sha 复算 `5636af1b3b260110` 未变 ⇒ `PREFIX-INTACT=YES`）。账面 **612＋3＝615**（D1 world 覆盖／D2 safety 66≠69／D3 闸不通过）；兼读 **617**（两红各计）／**634**（world 缺口按 18 条逐条计）**待所有者裁**；未核件 0／未判通过 28 份／行动表 23 行／未处置 15 行**未变**。
2. `team/theory-ledger.md` **只追加 `T-440`**（条数 606→607；前缀未变 ⇒ `PREFIX-INTACT=YES`）。
3. `app/reports/run-log.md` 表内新增 **AF 行**（AE 行及以前逐字未改）＋「最新轮（固定刷新区块）」重写为 `reg-runAF`；脚本重跑 ≡ `ALREADY-PRESENT (idempotent skip)`。
4. `team/write-log.md` 追加 **B-474**（`wc -l` 800→801；`^| B-` 行 472→473；`PREFIX-INTACT=YES`）。
5. `team/INDEX.md` §2 机器段重建：`--check` → 写盘（205281 B）→ `--check` 三步全 `exit 0`，末次「**段内容不变（已幂等）**」，`ledgerHeadings=607＝rows=607`；`T-440` 落索引第 790 行。

## 四、本单自跑读数（均在最终改动之后，非转抄）

- `$n team/tools/ledger-index.mjs` 三步全 `exit 0`（读数见 §三.5）。
- `$n app/selfcheck/check-ts-refs.mjs` ⇒ `HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、`exit 0`。
- 写入口只读复算 `app/src/adapters/ui-api.ts` `WRITE_ACTIONS` 实读 **5** 条 ⇒ **仍恰 5、无新增**。
- 证据合约 `test -s app/reports/task-reg-runAF.md` ⇒ 非空、`exit 0`。

## 五、边界

未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist、未跑总闸**（会重写 `citation-audit.md` 等写域外件）；未改 `app/src/**` ⇒ 无构建义务；未碰他单写域；**未命中凭据类内容**；改前备份 `_tmp/reg-runAF/bak/*.pre`（五件）。

## 六、残留（照登，不代裁）

① `verify-batches`／`rebuild-gate33` 均单件、无第二份对照；② 工作区无 git 仓 ⇒「改前（部分）」态**不可核**；③ world **18 条**本批未推进无处置单；④ 总闸两红（INV-034／035、D4）未修、落点写域外；⑤ **跳过 25 项 ≠ 通过**；⑥ 账本一改行号即漂，引用前复算指纹与行号。

## 七、结论（三行）

1. 报告＝`app/reports/task-reg-runAF.md`（本件）。
2. 模块级：**真完成 3 模块**（memory／init／safety）；**落回债 1 模块**（world，覆盖 10/28）。
3. 幂等与 run-log：`ledger-index` 三步 `exit 0`／末次「段内容不变」；`run-log` 新增 **AF 行**（`run-mvc2d7w4-3jqk`）；账面 **615**（兼读 617／634 待裁）。
