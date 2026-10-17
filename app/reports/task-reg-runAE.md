# task-reg-runAE —— 入账本轮＋run-log＋债务表（档案官）

run `run-mvc1z50k-s17e`｜2026-10-17｜写域：本件＋`team/{theory-ledger,write-log,INDEX}.md`＋`app/reports/{debt-ledger,run-log}.md`＋`_tmp/reg-runAE/**`
性质：**只入账、只追加、只登记指针**；被登记件一字未改（指纹均为本单只读复算）。

## 1 · 逐单三态（按核验结果记账）

| 单 | 三态 | 计入 | 依据（本单复算／自跑） |
|---|---|---|---|
| `c11-as-script` | **部分通过** | 落回债 1（债位维持）＋残余 3 | `check-partial-11.mjs` 9730 B／100 行／`e8d816138c9a19df`；`c11-as-script.md` 7033 B／73 行／`de375f539ab9523b` |
| `c12-as-script` | **部分通过** | 落回债 1（债位维持）＋残余 3 | `check-partial-12.mjs` 14130 B／133 行／`8a4327619b3f7f21`；`c12-as-script.md` 6931 B／81 行／`c7d80aa204524eee` |
| `verify-c11c12-script` | 核验件（三态来源） | 缺陷侧真完成 **0** | `verify-c11c12-script.md` 5817 B／60 行／`6c02fe39dd5f7d2c`＋仪器 `probe.mjs` 4671 B／52 行／`22801a6693880661` |
| `rule-criteria` | **通过**（无独立核验件，照登） | 核过 1 | `spec-datum-discipline.md` 15663 B／128 行／`9381af2ebbc85c1b`；报告 4216 B／72 行／`708c1bac321d4553`；自跑 `PASS 3/3 · 负控制 3/3 真报错` `exit 0` |
| `rebuild-gate32` | **通过**（无独立核验件，照登） | 核过 1 | `rebuild-gate32.md` 4884 B／60 行／`8f5d9b1846e0aafc`；`tsc` 0／0 行、十件 10×0＋附跑 1×0、总闸 `178／153／0／25 exit=0` |

- **真完成 2 条**（`rebuild-gate32`／`rule-criteria`）；**缺陷侧真完成 0**；**落回债 2 条**（C11／C12 脚本化）。
- 残余 6 处（照登不代裁）：D1 `M5` 字面量比对／D2 `M2` 覆盖 27-31／D3 100 行超 ≤60；D4 `J9` 无脚本内断言／D5 `impl-partial-12.md` L7·L31·L85 仍「14 行」（AD 轮同位、不重复计）／D6 第二套文字清单并存。
- **新登记不实 1 处**：`rule-criteria-as-script.md` §1 报 `check-delivery.mjs` **37 行**，实测 **30 行**（`ca84b2103ec076a6` 同值 ⇒ 同一件、行数错）。
- 无法判定 3 项（核验方自认）：U1 旧 29 条无基线／U2 旧 `skipped` 不可重放／U3 未跑全量总闸。

## 2 · 落点（全部追加；改前备份 `_tmp/reg-runAE/bak/*.pre`）

- `app/reports/run-log.md`：表内新增 **AE 行**（AD 及以前逐字未改）＋固定刷新区块重写；42 行／13624 B；脚本重跑 ≡ `ALREADY-PRESENT`。
- `app/reports/debt-ledger.md`：只追加 **§26**；873→909 行；`PREFIX-INTACT=YES`；**账面 607＋5＝612 条**（兼读 613 待所有者裁）。
- `team/theory-ledger.md`：末尾追加 `T-439`；`PREFIX-INTACT=YES`。
- `team/write-log.md`：末尾追加 `B-473`；`PREFIX-INTACT=YES`。
- `team/INDEX.md`：§2 机器段由 `ledger-index.mjs` 机械重建，三步全 `exit 0`、末次「段内容不变（已幂等）」；§2 内 `T-439` 已在册。

## 3 · 自跑读数（最终改动之后）

- `$n team/tools/ledger-index.mjs --check｜写盘｜--check` ⇒ `0／0／0`（末次「段内容不变（已幂等）」）。
- `$n app/selfcheck/check-ts-refs.mjs` ⇒ 尾行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、`exit 0`。
- 写入口只读复算：`app/src/adapters/ui-api.ts:112` `WRITE_ACTIONS` 实读 **5** 条（`POST /init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）⇒ **仍恰 5、无新增**。
- 证据合约：`test -s app/reports/task-reg-runAE.md` ⇒ `exit=0`（38 行）。

## 4 · 边界与残留

- 未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；未自建 dist、**未跑总闸**（会重写他单产物）⇒ 无构建义务；**未命中凭据类内容**。
- 残留：C11／C12 残余 6 处无处置单；`rebuild-gate32`／`rule-criteria` 均无独立核验件；**跳过 25 项 ≠ 通过**；账本旧读数 `29／41` 与本次 `31／31`、`46／46` **不同源**，引用须注轮次。审批状态：**待 Lead／所有者追认**。
