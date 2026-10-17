# fix-cover · 修覆盖证明相冲（`fix-cover`）

状态：已改＋自验完｜写域：本件 ＋ `app/reports/design-sliders.md` ＋ `app/data/preset-library.json`（如有误）＋ `_tmp/fix-cover/**`
依据：`app/reports/preset-v2-verify.md` §2 ①（全量对账）＋ §1 ①（15 条抽查 12/15 相符、3/15 相冲）｜口径来源＝**核验件读数**（非我方推演），数值口径仍＝**乙**（只给档／位置，不给点值）。

## 0 · 指纹
| 件 | 改前 | 改后 |
|---|---|---|
| `app/reports/design-sliders.md` | `a3c4a0ed4dc263f3`（100 行） | **`10a0750525b41ef4`**（102 行／13717 B） |
| `app/data/preset-library.json` | `f61237490c332d30` | `f61237490c332d30`（**未动**） |
| 本件 / 仪器 | — | 仪器 `_tmp/fix-cover/check-cover.mjs` `77c590eee4e6e626` |

## 1 · 逐处（编号｜原归属｜真归属｜改后）
| # | 编号（值位） | face# | 原归属 | 真归属 | 改后（`design-sliders.md`） |
|---|---|---|---|---|---|
| 1 | 20（依恋率 `rate_attach_anx`） | #22 | 缺口 | **基准**（v2 八类真档 M／H） | §4 基准行 14→21 条，加「20–22（三个依恋率，v2 八类均有真档 M／H）」 |
| 2 | 21（依恋率 `rate_attach_avo_internal`） | #23 | 缺口 | **基准**（M／H） | 同上（同一条改动） |
| 3 | 22（依恋率 `rate_attach_avo_expression`） | #24 | 缺口 | **基准**（八类皆 M） | 同上（同一条改动） |
| 4 | 24（`time_percept_anx`） | #25 | 缺口 | **基准**（M／H／L） | §4 基准行加「24–27（四件时感，v2 八类均有真档 M／H／L）」 |
| 5 | 25（`time_percept_longing`） | #26 | 缺口 | **基准** | 同上 |
| 6 | 26（`time_percept_commitment`） | #27 | 缺口 | **基准** | 同上 |
| 7 | 27（`time_percept_avoid`） | #28 | 缺口 | **基准** | 同上 |

**第 1–3 处＝核验件 15 条抽查命中的 3 处相冲**；第 4–7 处＝同一句「预设也没有档」覆盖下的同源相冲（`preset-v2-verify.md` §2 ① 全量对账：缺口 10 条中 **7/10** 与 v2 实档相冲，只有 face#21／#29／#20 是 `OWNER-n`）。**7 处一并订正**，余 `缺口` 3 条＝23（ASEM，v2 全 `OWNER-2`）·28（评价偏见，全 `OWNER-3`）·29（漂移分维，全 `OWNER-1`）。

**连带改动（同件、同源）**：§4 缺口行 10→3；合计行改 `14＋21＋16＋4＋2＋3 ＝ 60`；§4 缺口逐条表 G1/G2/G3 重写为 23／28／29 并各附 v2 `OWNER` 位读数；§4「另两笔」50→57 条并补「20–22／24–27 同卡档→数、四件时感为派生量不给滑块」；§5 ② 改 57 条／另 21 条靠预设基准、③ 改缺口 3 条；末行补「修订记录（fix-cover）」。**滑块集合仍 12 个、判据、写入口、数值口径均未动。**

## 2 · 数据件是否为错（结论：改在滑块件一侧，数据件未改）
- v2 块自洽：`OWNER` 位仅 #20／#21／#29（`_meta.pendingFields` 记 24＝8×3），与 bands 实测一致（`_tmp/fix-cover/check-cover.mjs` 全量对账）；核验件 §1 ② 自体 132 检 0 错。
- 故「缺口 10 条无档」是与 v2 实档**相冲的一方＝滑块件文字**，非数据件取值；`preset-library.json` 一字未改。

## 3 · 自验（本单实跑，命令与退出码）
- `"$n" _tmp/fix-cover/check-cover.mjs` → **exit 0**：`COVER15 checks=25 抽查相符=15/15 fails=0 RESULT=PASS`（自建器，改前同器对旧件应报 3 条相冲）。
- `"$n" _tmp/preset-v2-verify/inst1-cover.mjs`（核验方**原器**，未改）→ **exit 1**：`COVER checks=28 fails=2 RESULT=FAIL`；2 条 FAIL＝该器**硬编码的改前期望**（`基准 实解=21（表称 14）`、`缺口 实解=3（表称 10）`），**15 条抽查全部 PASS**、其余 26 检 PASS。⇒ 该器需由重验方按新归属重算期望值（`_tmp/` 属核验方写域，本单不代改）。
- `"$n" app/selfcheck/check-citations.mjs _tmp/fix-cover/cite-root` → **exit 0**：`total=1220 exact=462 lineoff=432 textmismatch=0 undecided=326`；本件 design-sliders 行 **16/16「逐字命中」、行号未移**。共享件 `app/reports/citation-audit.md` **本单未写**（前后同指纹 `2f9c4984e72ddcba`）。
- 读数全文：`_tmp/fix-cover/readings.txt`。

## 4 · 未决（上报，不自裁、不写成已解决）
1. 24–27 的**档→数／偏移换算**（`G-012`「三件→偏移量」）仍缺——本单只改**归属**，未补算式、未给数值（数值口径仍乙 ⇒ 本单不落任何点值）。
2. 「缺口」外延一变，`preset-v2-verify.md` 的读数（缺口 10 条）与 onepage v2 的待拍项叙述是否需同步，归重验方／待拍页所有者；本单未改他人写域。
3. 本单未核验 20–22／24–27 的**档位取值本身**对不对（核验件 §5 已记＝「无法判定」），此处不代答。
