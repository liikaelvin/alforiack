# task-reg-sup2 · 入账：补全三件＋两新检件＋时间真漏修复

- 单号：`reg-sup2`；run `run-mvakg7i2-ba4l`；attempt `att-bc2fa1d4-77b3-45d1-a0ae-36504ce11623`；**档案官自办**；2026-10-16。
- 性质：**只入账、只追加**；四项被入账物系他单产出，**只登记指针与指纹，不搬正文、不改其文件一字**。

## 1 · 范围与写域
写域＝`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/task-reg-sup2.md`／`_tmp/reg-sup2/**`。**未新增写入口，未改任何源码／检查件／工作区根资产。**

## 2 · 被入账四项（指纹均为本单当场复算，与派单转述一致）

| 项 | 文件 | 行／字节 | sha256_16 |
|---|---|---|---|
| 补全① | `app/reports/spec-memory-three-quantities.md` | 107／17464 | `8875773368946344` |
| 补全② | `app/reports/spec-eval-emo-derivation.md` | 152／15973 | `4c033161830d15ea` |
| 补全③ | `app/reports/spec-affect-world-derivation.md` | 76／9537 | `c499d6a48bc4d7f9` |
| 新检件① | `app/selfcheck/check-mem-three-quantities.mjs` | 255／13951 | `b0795241ff0ecd56` |
| 新检件② | `app/selfcheck/check-eval-emo.mjs` | 142／11149 | `e8daf91e9e66dfd7` |
| 真漏修复 | `app/src/cli/turn-local.ts`（L194→L210） | —／16477 | `5a1197a93d19cb5b…e3f2f7c0ec3` |

- 两检件配套报告：`impl-mem-three-checks.md`（66 行／`20d38e7a3df03af9`）／`impl-eval-emo-checks.md`（65 行／`0169085b324fab3a`）。
- 修复侧配套：`app/dist/cli/turn-local.js` `8b8ba849b78ae1e2…d4a7f12c8e2`（16206 B）／`_tmp/leak-fix/assert-deadline.mjs` `5a1dbbb9e4473288…41d6da2c1bd0`（2510 B）／报告 `fix-time-leak-194.md`（83 行／`ecdc562cd5d100c2`）。
- 真漏复核（本单当场）：`nowSeconds + 120` **仅存注释留痕**（`turn-local.ts:68` 的 `*` 行）⇒ **剔注释后 0 命中**；活代码走 `requiredDeadline()`（L71）→ `deadlineSeconds`（L155）→ `epochSeconds: deadlineSeconds`（L210）。

## 3 · 单跑与总闸（本单当场自跑）
- `check-mem-three-quantities.mjs` ⇒ `exit 0`，末行「**断言 全过；检查件行数=255**」。
- `check-eval-emo.mjs` ⇒ `exit 0`，末三行 `SKIP`（`W` 72 数／`b`·`τ`·`κ_τ`·`w_τ` 11 数｜**未载**；情绪段硬约束清单 A2＝**无权补**）。
- `check-all.mjs` ⇒ **`{"total":55,"passed":42,"failed":0,"skipped":13,"exit":0}`**；基线 **53/40/0/13** ⇒ **+2 检件／+2 通过**。他单 `chk-eval` 曾见的 `failed=1`（并行写盘中的 `check-mem-three-quantities.mjs`）**本单复跑不复现**。

## 4 · 三本账改动与幂等
- `theory-ledger.md`：末尾**纯追加整条 `T-382`**（编号＝读末号 `T-381`＋1；`00e10bca55c5a481`／1091284 B／7032 行 → 7055 行）；**旧行未改证据＝`cmp -n 1091284` 前缀 `LEDGER_PREFIX-INTACT=YES`**。
- `write-log.md`：末尾**纯追加本行 `B-423`**（编号＝读末号 `B-422`＋1；`e3af77866572b823`／845642 B／736 行 → 737 行；`WRITELOG_PREFIX-INTACT=YES`）。
- `INDEX.md` §2 机器段三步：`--check`（`ledgerHeadings=549 rows=549`，exit 0）→ 写盘（`WROTE bytes=181791`，exit 0）→ `--check`（**「段内容不变（已幂等）」**，exit 0）；`24192abbff36e2a2`／181161 B／792 行 → 181791 B；`grep '^| T-382 |' team/INDEX.md` ⇒ 命中 1 行（L731）。
- **唯一非纯追加动作照实**：两处正文数字订正（`T-382`／`B-423` 内 `548→549`、补 INDEX 改后字节），**仅改本条自产字面、未触上游任何行**；订正后 `--check` 仍「已幂等」`exit 0`。
- **负控制 2 条（真报错，`exit 1`）**：NC-1 重复追加 ⇒ `ABORT … 现盘 ≠ 备份`；NC-2 标记改 `T-999`／`B-999` ⇒ `ASSERT-FAIL … match=0`（沙盒 `_tmp/reg-sup2/nc/**`，未碰真账）。

## 5 · 证据合约 · 边界 · 残留
- 证据合约（本单自跑）：`test -s app/reports/task-reg-sup2.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- 边界：未改被入账六件文件一字（`turn-local.ts`／`dist/**` 只读复算指纹）；未改工作区根资产；未改 `app/verify/**`／`app/selfcheck/**`（只运行）；未碰他单写域；**未命中凭据类行段**。
- 残留：① 三份 spec「未取值」项（`W` 72／`b`·`τ`·`κ_τ`·`w_τ` 11／`cᵢ` 7）**只留参数钩子**，待所有者取值；② 情绪段硬约束清单（`量化层设计.md:429`，A2）**本单无权补**；③ 三份 spec 与 `app/selfcheck/**` 回溯合规性**未扫（`未载`）**；④ 账本一改行号即漂，引用前复算指纹与行号。
- **权限声明**：本单只有检索权与建议权，**解释权在所有者**。
