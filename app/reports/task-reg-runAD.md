# task-reg-runAD —— 入账本轮 ＋ run-log ＋ 债务表

执行：档案官 `reg-runAD`（run `run-mvc1mq4e-x2bj`）。写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/run-log.md`／`app/reports/owner-return-brief.md`／`app/reports/task-reg-runAD.md`／`_tmp/reg-runAD/**`。
本单**只入账、只追加、只登记指针**；未改被登记件一字。`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`；时钟 `date` 实测 `Sat Oct 17 15:03:47 2026`。

## 一、按核验结果记账（先查凭据、再落账）

| 单 | 三态 | 计入 | 依据（本单当场只读复算） |
|---|---|---|---|
| `verify-p11p12-fix`（C11 修复） | **部分通过** | 落回债 1（债位维持） | 6754 B／60 行／`50379331d0db7aeb`；仪器 `c11-check.mjs` 3143 B／41 行／`d7903d1264091724` |
| `verify-p11p12-fix`（C12 修复） | **部分通过** | 落回债 1（债位维持）＋残余 1 | 同上；仪器 `c12-check.mjs` 4097 B／57 行／`b060b2c53eb2cae0` |
| `rebuild-gate31` | **通过** | 核过 1（**无独立核验件**照登） | 4713 B／57 行／`4041f603cabd3560`；日志 2274 B／1 行／`3bb34ae220b1535f` |

- **真完成 0 条（缺陷侧）**：两处修复均判部分通过 ⇒ 按「修查成对、通过才算完成」不记完成。
- **落回债 2 条**（新增 0、债位维持）＋**残余登记 1**（新读数不实）。
- 缺陷 3 处（照登）：v1 冻结清单 L12/L15/L16/L17 与 `impl-partial-11.md` L36 未落地／`impl-partial-12.md` L7·L31·L85 三处「14 行」未改／`partial-12-fix` §一附 hash 口径错（`head -358` 复算 `eec730c3ce425044`，「无法复核」结论不实）。

## 二、账面

- 前账 **606** ⇒ 本轮 **607**（＋1＝C12 侧新读数不实残余；两条 fix 债位 AC 轮已计、不重复计）。
- 两读法照录待裁：**606**（若并入 `partial-12` 债位）／**608**（若三条缺陷各计 1）。
- 未核件 **0 份**／未判通过 **28 份**（单列）／行动表 23 行／未处置 15 行（推演）：**未变**。
- 总闸（转登 gate31，**未载我方复跑**）：`total=178 passed=151 failed=0 skipped=27 exit=0`、`failures=[]`；`tsc` 0／0 行；十件 10×0＋附跑 1×0。**跳过 27 项 ≠ 通过**。

## 三、落点与写入方式

| 件 | 写入方式 | 读数 |
|---|---|---|
| `team/theory-ledger.md` | 末尾追加 `T-438`（九行：①–⑥＋边界＋残留＋审批状态），旧行一字未改 | 前缀 sha 复算同值 ⇒ `PREFIX-INTACT=YES` |
| `app/reports/debt-ledger.md` | 只追加 §25（25.1／25.2／25.3／25.4） | 前缀 `PREFIX-INTACT=YES`（`head -c <改前字节>` sha 同值） |
| `team/write-log.md` | 末尾追加 `B-472` 一行 | 前缀未变 |
| `app/reports/run-log.md` | 表内 AC 行后插 **AD 行** ＋ 固定刷新区块改写；脚本 `_tmp/reg-runAD/runlog-append.mjs` 重跑 ≡ `ALREADY-PRESENT` | 行数 24→25（`^\| [A-Z]+ \| run-` 口径） |
| `team/INDEX.md` | §2 机器段由 `team/tools/ledger-index.mjs` 机械重建（**幂等**） | `ledgerHeadings=605 rows=605`、T 组 **435** |
| `app/reports/owner-return-brief.md` | 页首刷新块＋§一 第 100–101 行＋§二 批注＋§三 读数块（旧块标上一版） | — |

## 四、本单自跑读数（均在最终改动之后，非转抄）

1. `$n team/tools/ledger-index.mjs --check` ⇒ `exit 0`；写盘 ⇒ `exit 0`（`WROTE team/INDEX.md bytes=204326`）；再 `--check` ⇒ `exit 0`、`写盘后段内容不变（已幂等）`。
2. `$n app/selfcheck/check-ts-refs.mjs`（无参数直跑）⇒ `引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、`exit 0`。
3. 写入口只读复算 `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 实读 **5** 条 ⇒ 仍恰 5、无新增。
4. `$n _tmp/reg-runAD/runlog-append.mjs` 二次运行 ≡ `ALREADY-PRESENT (idempotent skip)`、`exit 0`；`append.mjs` 二次运行三件均 `ALREADY-PRESENT`、`exit 0`。
5. 证据合约：`test -s app/reports/task-reg-runAD.md` ⇒ `exit 0`。

## 五、边界与残留

- **未改** `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist**；**未跑总闸**（会重写 `citation-audit.md`，写域外）；未改被登记件一字；**未命中凭据类内容**；改前备份 `_tmp/reg-runAD/bak/*.pre`。
- 残余（照登不代裁）：① `rebuild-gate31` 无独立核验件；② `verify-p11p12-fix` 自认 2 项未核（构建未重跑／`check-code-health` 未跑＝写域外）；③ 三处缺陷本体仍在盘上（写域外，只报不改）；④ 账本一改行号即漂，引用前复算指纹与行号。
- **解释权在所有者，本单只有检索权与建议权**：607／606／608 三读法与「是否开单清残余」均由所有者裁。
