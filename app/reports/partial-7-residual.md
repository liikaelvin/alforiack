# partial-7 残余 2 条清理报告（`p7-residual`）

- 单：`p7-residual`；执行：dev-core；写域：`app/src/core/**`、`app/selfcheck/check-partial-7.mjs`、本件、`_tmp/p7-residual/**`。
- 残余来源：`app/reports/verify-partial-7.md` 第四节 1、3 ＋ 第五节「附带两件须落债」原话；记账见 `app/reports/debt-ledger.md` §20.2。
- 判据先冻结：`_tmp/p7-residual/criteria.md`（写码之前落盘）。
- $n＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## 一、残余逐条（是什么｜判据｜改法）

| # | 残余（验方原话） | 侧 | 判据 | 改法 | 态 |
|---|---|---|---|---|---|
| R1 | 「模块内 `timePerceptionViolations` 的期望值取自本模块常量（自参照），整表同步漂移时它不会红」 | 模块侧 | R1a 真值移出被测名册；R1b 自参照写法 0 命中；R1c 整表同步漂移必红；R1d 真值件与资产整行全等 | 新增 `app/src/core/world/time-perception-truth.ts`（只放期望值）；`time-perception-layers.ts` 的 `violations` 逐行比真值（`layer`／`source`／`quote`／`trigger`／`injects`），`TIME_PERCEPTION_LAYER_COUNT`／`STEP_ANCHOR*` 由真值派生，删去自参照的 `LAYER_SOURCES` 与 `names` 来源 | **已清**（自跑全绿） |
| R2 | 「主表 L76 区间 `L540~L544` 只覆盖 L544 一行，心跳节律在 L545、生命周期锚定在 L546 ⇒ 区间漏两行」 | 主表侧（`app/reports/design-code-pending-master.md` L76） | R2a L76 该片锚区间须覆盖 L544 与 L546（现 L540~L544 ⇒ 上界 544＜546 判红）；R2b 上界改 L546 后转绿 | **本单不改主表**（写域外，且需要三处跨域同步，见第四节）；交付判据 `_tmp/p7-residual/verify-range.mjs` ＋ 补丁 ＋ 抄本验证 | **未清**（如实记：写域外，未改一字） |

## 二、R1 自跑读数（改后跑，非改前）

命令与读数（均我自己跑，末行 + exit code）：

1. `$n app/selfcheck/check-partial-7.mjs` ⇒ `35/35 通过`、`负控制报错文本种类=10/10`、**exit 0**。
   新增项：`P9 真值件恰 3 行`／`P9 真值整行全等 L544/L545/L546`／`P9 真值步锚整行全等 L552`／`NC10 整表同步漂移必须报违例且点「整行不全等」`（违章=3）／`NC11 触发时机漂移必须报违例且点「表列不符」`。既有 P1–P8、NC1–NC9 的文字与写法未改、未放宽。
2. `$n _tmp/p7-residual/nc-proof.mjs` ⇒ `4/4 通过`、**exit 0**；关键两行：`PASS 旧算法对整表同步漂移 = 0 违例（缺陷存在性） —— old=0`、`PASS 新算法对同一漂移 > 0 且点「整行不全等」（修生效） —— new=3`。**同一坏样本上旧码绿、新码红** ⇒ 该负控制判别力已证。
3. `$n _tmp/verify-partial-7/verify.mjs`（验方仪器，只读复跑，未改它）⇒ `18/18 通过；失败=0`、**exit 0**。
4. `$n …/tsc.js -p app/tsconfig.build.json` ⇒ 0 行诊断、**exit 0**；`app/dist/core/world/time-perception-truth.js` 已产出。
5. `$n app/selfcheck/check-dist-sync.mjs` ⇒ `源 .ts=373;dist .js=373;…`、`PASS —— 一一对应=true`、**exit 0**。
6. `$n app/selfcheck/check-code-health.mjs` ⇒ `文件=373；函数=853；写入口=5`、`exit 0`；`$n app/selfcheck/check-ts-refs.mjs` ⇒ `HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、`exit 0`。

负控制（本单新增，均真报错、文本互不相同）：NC10 整表同步漂移、NC11 触发表列漂移；反空跑 NC9 仍在（真表违例 0）。

## 三、R2 的判据、补丁与抄本验证（**主表未改**）

- 判据命令：`$n _tmp/p7-residual/verify-range.mjs` ⇒ `FAIL R2a 主表 L76 区间 L540~L544 覆盖 L544–L546 —— covers=false`、**exit 1**（债真实存在的可执行证据）。
- 补丁（一行，抄本 `_tmp/p7-residual/master-copy.md`）：L76 该片 `L540~L544︱N｜§6.3 …` ⇒ `L540~L546︱N｜§6.3 …`；全文件 `L540~L544` 仅 1 处，改动行 1。
- 抄本验证：`$n _tmp/p7-residual/verify-range.mjs --copy` ⇒ `PASS R2a 抄本 L76 区间 L540~L546 覆盖 L544–L546 —— covers=true`、**exit 0**（改法可验、不改真件）。

## 四、R2 为何不由本单落地（跨域依赖，逐条点名）

1. 真件 `app/reports/design-code-pending-master.md` 不在本单写域（写域只有 `partial-7-residual.md` 一个报告件）。
2. 改区间会连带打红验方仪器：`_tmp/verify-partial-7/verify.mjs` 的 J4 用字面 `M76.includes('L540~L544')`；抄本上实测该字面 `false`（`§6.3 时间感知三层` 仍 `true`）。该仪器与其核验件属验方写域。
3. 本单自检 `P3 主表行可检索` 按 J4 冻结原文校验字面 `L540~L544︱N｜§6.3 …`，主表改区间后须同一处一并改为覆盖式判据（本单未改 P3，以免在主表未改前自打红）。
4. 销账动作归记账方（账本只由 `reg-runZ` 写）。

⇒ 交接单：`master L76 L540~L544 ⇒ L540~L546` ＋ `verify-partial-7` J4 字面同步改覆盖判据 ＋ `check-partial-7` P3 同步改 ＋ 账本销账。

## 五、指纹（sha256 前 16 位，我自己取）

| 件 | 行/B | sha16 |
|---|---|---|
| `app/src/core/world/time-perception-truth.ts`（新增） | 34／2370 | `78c1151d5b7d4a89` |
| `app/src/core/world/time-perception-layers.ts`（改） | 70／5170 | `20152836d94701f2` |
| `app/selfcheck/check-partial-7.mjs`（改） | 139／11934 | `2f350a39370ef7e1` |
| `app/dist/core/world/time-perception-truth.js`（新产出） | 12／1199 | `cadc16d2097f0cba` |
| `app/dist/core/world/time-perception-layers.js`（重建） | 68／4925 | `d1a9da648968941f` |
| `_tmp/p7-residual/criteria.md`（判据，先于代码） | 30／3181 | `2ee4d9a1d8d92bcb` |
| `_tmp/p7-residual/nc-proof.mjs` | 45／2782 | `6caaf3bbfc10c0e5` |
| `_tmp/p7-residual/verify-range.mjs` | 19／1445 | `34022d56b10d19ce` |
| `_tmp/p7-residual/master-copy.md`（抄本，非真件） | 137／52123 | `19d84a424029c5b3` |

## 六、三态结论

- **R1：通过**（模块侧自参照已除去；整表同步漂移在旧码 0 违例、新码 3 违例；真表仍 0 违例；既有 27 项／8 条负控制未退化；构建与 dist 同步 exit 0）。
- **R2：未清**（主表侧，写域外；交付判据＋补丁＋抄本验证绿，真件一字未改；须与验方仪器 J4、本单 P3、账本三处同步）。
- 缺陷残留（未修、如实记）：`time-perception-layers.ts` 的 `STEP_ANCHOR_QUOTE`／真值仍内嵌在源码常量里，资产原文与其一致性只由 `check-partial-7.mjs` P2/P9（读资产）守；模块自身不读 `世界系统.md`（模块不碰 fs，属设计选择，非本轮可判「无损」）。
