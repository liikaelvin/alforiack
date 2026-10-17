# 核验：check-world-weather 新断言是否真报错（含放宽排查）

判据（动手前冻结·原文）：① 自己跑 `check-world-weather` 与 `check-all`，给退出码与原样行；② 逐条对旧断言与新断言，看有没有「把断言改松／删掉／改成永远成立」；③ 负控制：自己再造 1 条 ⇒ 必须报错；④ 无法判定项写清。产出 `app/reports/verify-cww.md`（非空）。
独立仪器（**本单自写，未引用被验方脚本**）：`_tmp/verify-cww/run.sh`，台架＝`_tmp/verify-cww/sb`（`app/{dist,src,data,selfcheck}`＋两个资产的**副本**）；真盘只读、一字未改。

## 0 指纹（核验开工时 / 收工时两次读数，全同）
- 被测件 `app/selfcheck/check-world-weather.mjs`：md5 `9d10de1abd87f178917f937901cbcafa`、sha256 `f5f1470917d426dd…`、400 行、23648 B、mtime 2026-10-15T20:05:21。
- 前置交付 `app/reports/fix-check-world-weather.md`：md5 `3f1bae3261ecb4d78d3d4f895c47d800`（＝交接单所报，**相符**）、125 行。
- 资产 `世界系统.md`：md5 `f5b4f4639cd4e4349dda615b1c7e7cd1`（＝fix 报告 L19 所报，**相符**）、sha256 `dabd51c8ca05bc85…`、mtime 19:18:07（**早于**被测件 mtime ⇒ 本批未动资产）。`世界标签库.md`：sha256 `db40188ae3e5d1b9…`、mtime 10-11。夹具 `app/selfcheck/fixtures/world-window.json`：sha256 `ed97c13f1f120df5…`、1872 B。
- 自建台架里的仪器副本 sha256 与真件**全等**（`f5f1470917d426dd…`＝`f5f1470917d426dd…`）⇒ 负控制打的是**产品**，不是仪器。

## 1 自己跑（原样行·退出码）
- `"C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" app/selfcheck/check-world-weather.mjs` ⇒ **exit 0**
  `[check-world-weather] 判据＝11 条（P1–P9 ＋ NC-A／NC-B 负控制）；通过 11／失败 0；被测根=C:\Users\lenovo\Documents\deepseek-harness\default-workspace\app\`
  全 11 行 PASS；关键读数：`PASS P7 …冻结位点=454–460；定位位点=455–461（与实测位点全等=true）；天气行=["晴/35%","多云/25%","雨/15%","雾/10%","雪/5%","风暴/5%","阴/5%"]`、`PASS P9 …事件条数=12；逐格时刻全等=true／Δt 全等=true；窗口总 Δt 实测=4300007／入口链推算=4300007`。
- `…\node.exe app/selfcheck/check-all.mjs` ⇒ **exit 0**，尾行：`[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[],…}` ⇒ 与交接单 `{"total":42,"passed":32,"failed":0,"skipped":10}` **逐字相符**（改前 failed=1 属历史，本单不可复现，见 §4-A）。
- 另核资产位点（自读，非采信）：`awk 'NR>=453&&NR<=461'` ⇒ 453 `| 天气 | 概率 | 环境描述 |`、454 `|---|---|---|`、455–461 七行数据；`461:| 阴 | 5% | 同上 |` ⇒ 交接单「表头 453／分隔 454／数据 455–461」**成立**。

## 2 放宽排查（逐条：旧 → 新）
- **逐字节相同（diff 空）的 6 条**：P1（旧 L103–107／新 L126–130）、P2（L110–119／L133–142）、P3（L122–138／L145–161）、P5（L196–209／L212–225）、P6（L212–235／L228–251）、P8（L257–269／L301–313）⇒ **无改松**。
- **P7（唯一真被改动的判据）**：内容判定**不变**——旧 `cells[1]===CANON_NAMES[i] && cells[2]===百分数` 逐行严判，新 `weatherTableVerdict` 同式（并**新增**「行数≠7 即 false」）。变的是**定位期望**：旧件 L52 `const SYSTEM_WEATHER_ROWS = [454, 455, …, 460];` 直接 **断言** spec 冻结行号；新件 L59/61 `SYSTEM_WEATHER_ROWS = [454, 460]`／`SYSTEM_WEATHER_ROWS_ACTUAL = [455, 461]`，L288 金丝雀只钉 `[455,461]`，L295 的「冻结位点」**只打印不判定**。
  ⇒ **这是本单唯一的「苛刻度位移」**：spec 位点从「必须成立」降为「仅读数」，期望值改钉现盘实测位点。**但它不是把断言改松到永远成立**：M4（表整体下移一行）实测 `定位位点=456–462（与实测位点全等=false）` ⇒ **仍 FAIL**；且该位移**被 fix 报告 §5.2 主动披露**（L119–121），非静默。
- **P4**：`ok` 合项由旧 L182–187 的 5 项（含 `guardType === 'function'`）改为新 L203 的 4 项。**形式上是删了一个合项**，但由 `guardBad.every(…includes('不许增删'))` 覆盖：M5b（把守卫从桶里摘掉）实测 `FAIL P4 …"message":"gua…` ⇒ **真报错**，不是漏洞；判为**无害删减**，非放宽。
- **永远成立的项（自查）**：未发现整条恒真的判据；但有两处**弱项**（如实报）：① P9 的 `monotone` 只对**输入链**（夹具）成立，不检验产品；② `runWorld` 是把入口值**原样搬运**（`app/dist/core/world/world.js` L63–64 `atEpochSeconds: event.atEpochSeconds,`／`elapsedSeconds: event.elapsedSeconds,`）⇒ P9 的「逐值相同」部分是**同源回显**，它验的是**口径接线**（无 tick 自走、不重算、顺序与条数不丢），**不验入口 Δt 的算术**；算术只有 `windowOk`（对夹具原始数 `initialEpochSeconds`）与 NC-B `entryOk` 兜底。M3 证明它**并非永远成立**（Δt 写死 3600 ⇒ 立即 FAIL）。

## 3 负控制（核验方自造，6 条；每条都有正样对照）
台架：`bash _tmp/verify-cww/run.sh`（每轮从 `pristine` 重置，只改副本）。
| 编号 | 造法 | 要求 | 实测 |
|---|---|---|---|
| M0 正样 | 副本未改动 | exit 0 | **exit 0，FAIL 行数=0（11/11）** ⇒ 台架不会把绿的弄红 |
| M1 | 资产 `| 阴 | 5% |`→`| 阴 | 6% |`（行数仍 7） | 必须红 | **exit 1，FAIL=2**：`FAIL P7 …天气行=[…,"阴/6%"]`＋`FAIL NC-A …真盘判真=false` |
| M2 | 删 `app/dist/core/world/world.js` L58 守卫接线 | 必须红 | **exit 1，FAIL=1**：`FAIL P4 守卫挂进调用链…` |
| M3 | 复活 tick：同件 L64 改 `elapsedSeconds: 3600,` | 必须红 | **exit 1，FAIL=1**：`FAIL P9 …逐格时刻全等=true／Δt 全等=false；窗口总 Δt 实测=4303110／入口链推算=4300007` |
| M4 | 资产表整体下移一行（表头 453→454） | 必须红 | **exit 1，FAIL=1**：`FAIL P7 …定位位点=456–462（与实测位点全等=false）` |
| M5a/M5b | 守卫变空壳（`{ return;`）／从桶摘掉导出 | 必须红 | **exit 1，FAIL=1（各）**：`FAIL P4 …`（M5b 消息 `guard is not a function`） |

## 4 无法判定项（核不到就不写通过）
- **A. 改前状态不可复核**：工作区**无版本库**（`git log` ⇒ `fatal: not a git repository`），前置件未留存。最接近的「旧断言」见证＝tick 时代副本 `_tmp/verify-beta/nc-root/app/selfcheck/check-world-weather.mjs`（280 行、md5 `86abebe6d41aba5072168a3dfc7714ce`、L52 `SYSTEM_WEATHER_ROWS = [454,…,460]`、L170 `windowTicks: 3`、L143–148 四坏样本）——它是**tick 时代祖先，不是**紧邻的改前版。故：fix 报告自称改前 **283 行**与见证 **280 行**不符，且其 §2 表中 P4「自造数值」的**改前原样句无法独立验证** ⇒ **无法判定**（不影响 §2/§3 的结论：新件的现状已自跑核实）。
- **B. 未核（不采信、也不否定）**：fix 报告的 V3（`check-code-health` 写入口＝5）**我未复跑**——该件自述「含写操作」，跑它可能落到我的写域之外。写入口条数本条**无法判定**（本单只读核验）。
- **C. P7 位移的归属未裁**：spec §1 冻结 L454–460 与现盘 L455–461 谁对，属资产侧/所有者裁定，**不在本单写域**；本单只核实「内容严判未放松、漂移仍会 FAIL、位移已披露」。

## 三核结果
① 自跑：`check-world-weather` exit 0（11/11）、`check-all` exit 0（42/32/0/10）——**与交接单相符**。
② 负控制：自造 6 条**全部真报错**（M0 正样全绿对照）⇒ 新断言（P9／P7 金丝雀／P4 接线）**不是惰性、不是永远成立**。
③ 放宽：**无「改松数值／删断言／恒真」**；6 条逐字节未动，内容严判未动，1 处**形式删减**（P4 的 typeof 合项）实测无洞，**唯一位移＝P7 定位期望由 spec 位点改钉现盘位点（已披露，漂移仍 FAIL）**。
