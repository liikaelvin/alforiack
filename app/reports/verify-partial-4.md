判据（动手前冻结，不加试／不换词表）：核验 partial-4 是否真从「部分」变「完整」（自跑改前／改后对比）／断言真能报错（负控制 ≥2，坏样本必须红）／能锚回主表／未新增写入口；结论三态。

# verify-partial-4

## 仪器（verifier 自写，不引用被验方脚本）
- `_tmp/verify-partial-4/probe.mjs`（40 行，`sha256_16 146b9f41e1b2e94a`）：只读 `app/dist`；P1–P4 正样本、NC1–NC5 五条负控制、NC6 反空跑、变异控制。
- `_tmp/verify-partial-4/audit.mjs`（48 行，`d5567ec5a8dd95d0`）：接线／改后场景／主表锚／写入口／指纹。

## 实测读数（本人在本单末尾实跑；`$n`＝捆绑 node v24.21.0）
| # | 命令 | 退出码 | 末尾读数 |
|---|---|---|---|
| 1 | `$n _tmp/verify-partial-4/probe.mjs` | **0** | `[verify-probe] 12/12 通过`；NC1–NC5 报错文本互不相同；变异控制：挖掉 `reached<current` 判据后 NC1 变绿 ⇒ 我的负控制真报错、非空跑 |
| 2 | `$n _tmp/verify-partial-4/audit.mjs` | **1** | `[verify-audit] 6/9 通过；缺陷维=3`；FAIL＝B1／B2／B3（改后场景） |

## 读数与同刻指纹
- 被测件 `app/src/core/numeric/stage-reached.ts` 54 行 `06df433cf2f51589`；判据件 `app/selfcheck/check-partial-4.mjs` 82 行 `ec6d05a7dec2f795`；impl 报告 85 行 `2dc06bc23f0d243b`（三项与交接一致）。
- 改后场景（实跑，B 行）：`previousStage=4`＋三轴 0／边界 0.5（`stageFromAxes` 应得 1）⇒ `stage={"attachSecurity":1,"stage":4,…,"familyByAmbiguity":false}`；**无 `current`／`reached`** ⇒ 算出来的 1 仍被棘轮吃掉，两值不可并存。
- 接线（实跑）：`app/src/**` 内 import `stage-reached` 的文件数＝**0**；`eight-steps.ts`（`51ed792d80b2a18f`）第 6 步 `outputs` 仍 `["attachSecurity","stage","asymmetry"]`、仍 `stage: ratchetStage(previousStage, …)` 单出口。
- 持久化（实跑）：`app/src` 内除新件外无 `reached` 命中；新件无 store／state 接线、无 fs／持久化 API ⇒「单独持久化」无落点。
- 锚（实跑）：`app/reports/design-code-pending-master.md`（`007eb068a557e008`）L56 逐字含 `L282~L283·L369︱P｜「到达过」必须单独持久化、与当前分区可并存｜/`。
- 写入口（实跑）：`ui-api.ts`（`a6e4c0cedd793729`）`WRITE_ACTIONS`＝5（期望 5）；新两件写 API 命中 0。
- 交叉复跑（非本报告证据）：被验方 `check-partial-4.mjs` 实跑 `16/16`、exit 0，与交接一致。
- 推读未跑：`tsc -p app/tsconfig.build.json` 会写 `app/dist`（超出本单写域）——未跑；总闸 `169/146` 未复跑。

## 三态
**部分通过**：负控制（≥2，真红，变异控制有效）／主表锚／未新增写入口 三面过；「部分→完整」不过——目标行为未交付。

## 缺陷（3 处）
1. **未接线**：新模块在 `app/src` 内 0 引用，第 6 步仍单出口 `stage`；条目要求的「与当前分区可并存」在真实输出里不存在。
2. **无持久化落点**：只给 `StagePair` 形态与判据，未接任何 store／state／文件；「到达过单独持久化」未交付。
3. **改前／改后未成对**：只有改前实测（`_tmp/partial-4/pre-measure.txt`），改后未用同一场景跑；`check-partial-4.mjs` 只测新模块函数、不覆盖第 6 步场景 ⇒「自跑改前／改后对比」不成立。
