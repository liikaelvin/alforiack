# task-reg-runAB · 入账本轮＋run-log＋立「内容锚」规矩

- 单号 `reg-runAB`｜run `run-mvc10rw6-4mvm`｜档案官自办｜时钟 `Sat Oct 17 14:45:05 2026`
- 依赖（他单产出，本单只读、只登记）：`verify-partial-10`／`rebuild-gate29`

## 一 登记指针（本单当场复算，与前置交接申报逐位一致）

| 件 | 字节 | 行 | sha16 |
|---|---|---|---|
| `app/reports/verify-partial-10.md` | 5181 | 41 | `49f685f399cb396f` |
| `_tmp/verify-partial-10/verify.mjs` | — | 36 | `2186a3ede7e4b5ea` |
| `app/reports/rebuild-gate29.md` | 3044 | 41 | `4ea1e9096f89c74c` |

## 二 按核验结果记账（通过＝完成；不通过／部分通过＝落回债）

- **真完成 2 条**：① `verify-partial-10`＝**通过**（J1–J8 全绿；内容锚**双向可证伪**——镜像删主表锚 ⇒ P3 FAIL 24/25、改资产锚行 ⇒ P2 FAIL；写入口仍 5；`tsc` exit 0 未污染 dist）；② `rebuild-gate29`＝**通过**（`tsc` 0／九件 9×`exit 0`／总闸 `total=176 passed=151 failed=0 skipped=25 exit=0`；**闸类无独立核验件**，口径同 gate22–gate28、**待所有者追认**）。
- **销账 −1**：AA 轮「`rebuild-gate28` 落回债」的红因＝`check-partial-7.mjs` 期望串写死行号区间 `L540~L544`；该检件已改为**内容锚**（唯一子串，行号仅注释），本单自跑 ⇒ `35/35 通过`、`exit 0`，总闸 `failed` **1→0** ⇒ 债位销账（**无独立核验件，销账待追认**）。
- **残余登记 ＋1**：`verify-partial-10` 自认**覆盖缺口 2 项**（不核名册与真实调用点一致／不核可达性与桶导出），按 §22 先例记「通过后的残余」1 条。
- **账面**＝**604 −1＋1 ＝ 604 条**（净变 0）。**两读法照录待裁**：若所有者裁「覆盖缺口不登记残余」⇒ **603**。

## 三 新规矩落文（本轮核心）

- 规矩八**已写进** `team/spec-datum-discipline.md` **§10**（`content-anchor-rule`，2026-10-17）：检件引用**主表／资产**时**优先用内容锚＝唯一子串**（须 `hits===1`＋负控制真报错），**行号只作注释、不得参与判据**；判据串内**禁嵌 `L<数字>`**；**内容锚不是放宽**（双向可证伪已实测）。
- 入账：`team/theory-ledger.md` `T-436`（标题落第 **7968** 行）／`team/write-log.md` `B-470`。

## 四 债务表与 run-log

- `app/reports/debt-ledger.md` **只追加 §23**（旧行一字未改，`head -c 85705` 前缀 sha `a85582f8de0fc01a` 复算同值 ⇒ `PREFIX-INTACT=YES`）。
- `app/reports/run-log.md` **表内新增 AB 行**（AA 行及以前**逐字未改**，前 32 行 sha 同值）＋**固定刷新区块重写**为 `reg-runAB`；改前 **9730 B／39 行／`9330135accb3eb09`** ⇒ 改后 **10623 B／40 行／`1d0e634f8c6106ff`**；追加脚本 `_tmp/reg-runAB/runlog-append.mjs` 重跑 ⇒ `ALREADY-PRESENT (idempotent skip)`、`exit 0`。
- `team/INDEX.md` §2 机器段由 `team/tools/ledger-index.mjs` 重建：`ledgerHeadings=603 rows=603`（T 组 433）、`--check`×2 均 `exit 0`、写盘后「段内容不变（已幂等）」；INDEX 由 202200→202815 B。

## 五 本单自跑读数（非转抄；均在最终改动之后）

| 命令 | 退出码 | 尾读数 |
|---|---|---|
| `$n app/selfcheck/check-partial-7.mjs` | **0** | `负控制报错文本种类=10/10`｜`35/35 通过` |
| `$n team/tools/ledger-index.mjs`（写盘） | **0** | `WROTE team/INDEX.md bytes=202815` |
| `$n team/tools/ledger-index.mjs --check` ×2 | **0**／**0** | `写盘后段内容不变（已幂等）` |
| `$n _tmp/reg-runAB/runlog-append.mjs`（第二次） | **0** | `ALREADY-PRESENT (idempotent skip)` |
| `test -s app/reports/task-reg-runAB.md` | **0** | `ARTIFACT_OK` |

## 六 边界与残留

- **边界**：只入账、只追加；未改被登记件一字；未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；未自建 dist；**未跑总闸**（会重写他单产物）；未改 `app/src/**` ⇒ 无构建义务；**未命中凭据类内容**；改前备份 `_tmp/reg-runAB/bak/*.pre`。
- **残留（照登，不代裁）**：① `rebuild-gate29` 无独立核验件，其 2 条完成按闸类先例计读数、待追认；② `partial-10` 覆盖缺口 2 项未核；③ 三项「过程不可回溯」保留（`check-code-health` 推读／改前 0 命中不可复跑／先骨架后补不可回溯）；④ **跳过 25 项 ≠ 通过**；⑤ 未判通过 28 份／行动表 23 行／未处置 15 行未变；⑥ 账本一改行号即漂——本条即规矩八之实证，引用前复算指纹与行号。
