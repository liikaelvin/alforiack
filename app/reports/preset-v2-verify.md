判据（动手前冻结，逐字照抄本单）：① `design-sliders.md` 覆盖证明**自抽 ≥8 条**逐条验 ② `preset-library.json` v2 **字段完整、区间带依据、与滑块表对齐** ③ 一页 v2 **无内部符号泄漏** ④ 口径修正到位（"两条轴"不得作依据）⑤ 跑 `check-citations.mjs`；负控制 ≥2。
三态结论；**不采用被验方自检**；仪器全部自建（`_tmp/preset-v2-verify/**`）；被检件一字未动，写域外零改动（共享件 citation-audit.md 核验前后同指纹）。

## 0 · 读数与指纹（sha256[0:16]，2026-10-16 核验当时）
| 件 | 指纹 | 与交接声称 |
|---|---|---|
| `app/reports/design-sliders.md` | `a3c4a0ed4dc263f3` | 一致 |
| `app/data/preset-library.json` | `f61237490c332d30` | 一致 |
| `app/reports/preset-lib-onepage-v2.md` | `76fd1a84fe5b97ad` | 一致 |
| `app/reports/citation-audit.md`（共享件，我未写） | `2f9c4984e72ddcba` | 核验前后不变 |

仪器：inst1-cover（覆盖＋抽查）·inst2-fields（v2 字段／区间／对齐）·inst3-leak（泄漏）·inst4-scope（口径）·inst5-audit-gap（审计器逐件判定＋缺口全量对账）·mk-mirror（另建对照根：junction＋hardlink，扫描面 601/601 逐名一致）。

## 1 · 五核结果（三态）
| # | 判据 | 结论 | 关键读数（我的仪器） |
|---|---|---|---|
| ① | 覆盖证明自抽 ≥8 条逐条验 | **部分通过** | 自抽 15 条；结构 11/11 通过（1..60 无遗漏无重复，六类实解 14/14/16/4/2/10 全中表称）；抽查 12/15 相符、**3/15 相冲** |
| ② | v2 字段完整／区间带依据／与滑块表对齐 | **通过** | 132 检 0 错：8 类×(29 档＋12 默认档)＝328；24 个 OWNER 位仅在 #20/#21/#29；paramFace 29 行区间与 param-ranges.ts 自解析真值逐项全等、引用行全落该记录行段；S1–S12 人话名／钳制界／默认档下标全对齐，默认档＝该类 bands[·] 自洽 |
| ③ | 一页 v2 无内部符号泄漏 | **通过** | 正文 1–74 行×13 类内部符号词表命中 **0**；同词表对附录命中 10（正控制有效） |
| ④ | 口径修正（两条轴不得作依据） | **通过** | 三件「两条轴」命中 0；两条旧件第 3 行锚注三要素在场；真口径与 MBTI 声明在场；硬口径句 5 条全部带件内引用或来源标 |
| ⑤ | 跑 check-citations.mjs＋负控制 ≥2 | **通过** | 官方器 exit 0：total=1272 exact=494 lineoff=483 **textmismatch=0** undecided=295；负控制 3/3 真报错、正控制 1/1 命中 |

## 2 · 逐核明细
- ① 结构：自解析 §4 归属表 → 1..60 每项恰一类；自抽跨六类 15 条（1·5·11·20·21·22·23·29·36·41·42·49·53·55·60），满足 ≥8。
- ① 内容相冲（我的读数，非被验方自检）：§4 把缺口 10 条的性质写作「没有旋钮、预设也没有档」；全量对账后 **7/10 与 v2 实档相冲**——三条依恋率（face#22/#23/#24）与四件时感（face#25–#28）在 8 类里都有真档（M／H／L），只有 face#21 ASEM、#29 评价偏见、#20 漂移分维才是 OWNER-n。⇒ 两件对同一批值位分类不同。
- ② 区间：以 param-ranges.ts 原文自解析（26 项区间＋3 项无区间）为真值逐行比 low/high；#5/#6 外部参照带 0.240–0.614／0.122–0.518 与原文一致；#20/#21/#29 写「无区间」并指向 GAPS 段。
- ③ 词表 13 类：C1–C8、bands[、OWNER-、refLabel、exprBand、preset-lib/、sliderDefaults/paramFace/pendingForOwner/v1Compat/classDeclare/quadrant、snake_case 参数名、O-n、P1–P8、#n、L／M／H、JSON 键写法。**例外声明**：正文括注里的 I–S–T–J 等参考标签不计泄漏——本页第 3 行已声明「标签只在括注里出现」。
- ④ 硬口径句 5 条（design-sliders.md 第 33/58/62/79/97 行）：4 条行内自带 `文件:行` 引用（事实陈述），余 1 条带来源标 ⇒ 未标来源 0。

## 3 · 负控制（故意写错必须变红）＋正控制
| # | 怎么错的 | 期望 | 实测 |
|---|---|---|---|
| NC1a | 从「滑块」行删 ·44 | 红 | 红：1..60 有遗漏（缺=44）、滑块 13≠14、合计 59≠60 |
| NC1b | 把 44 塞进「常量」行 | 红 | 红：1..60 有重复（重=44） |
| NC2a | paramFace #5 上界改 0.6 | 红 | 红：表=0.24~0.6 真值=0.24~0.614 |
| NC2b | C1 的 S1 默认档改 H | 红 | 红：C1:H≠bands[4]=L |
| NC3a | 正文插 aff_intimacy | 红 | 红：正文命中 1（内部参数名） |
| NC4a | 插一句「只有两条轴可作地基」 | 红 | 红：两条轴命中 1、未标来源 1 |
| NC5 | 引用器三连错：改字／错行／被引件不存在 | 红 | 红：无法判定／行号错位／无法判定（3/3） |
| PC1 | 引用器正控制（真行真引文） | 绿 | 绿：逐字命中 |

## 4 · 缺口与偏差（共 4 例）
1. **分类相冲**（实质，1 例）：见 §2 ①——7/10 缺口项与 v2 实档相冲，两件未互登此差。
2. **待定集合不可对账**（1 例）：v2 有 O-1…O-15 共 15 条；一页 v2 主表 8 条（＝O-1…O-8）＋附注「另有 5 条」＝13，且这 5 条里 2 条取自 v1 的 P1／P7；O-9、O-10（24 个 OWNER 位的唯一来源）、O-11、O-12、O-15 在该页无处可查。
3. **命名混用**（1 例）：v2 paramFace 同一三元组内混用两套名——#7/#8 写 addr_threshold_*，#9 写 exp_address_thr_emo（件内 P6 已声待裁，但表内不齐；design-sliders 侧统一用后者）。
4. **引用精度**（1 例）：design-sliders.md 第 25 行给 ASEM 权重标出处「同件:161–173」，其中 161–167 实为 face#20 aff_drift_band 的记录（ASEM 记录＝168–173）。

## 5 · 无法判定（核不到就不写通过）
- v2 八类档位取值（L/M/H）**本身对不对**：无外部真值可核——件内自标 basis「T＝团队推演」「档位未载」⇒ 档位内容正确性＝**无法判定**。我核到的是字段齐、区间真、与滑块表自洽，**不等于**档位选得对。
- ①「覆盖全部初值＝未达成」成立与否取决于 P0／O-1 的「全部初始值」外延（8 条可选面 ↔ 29 项 ↔ 60 条），未裁；**事实层面**（滑块直给 14/60）本次核到成立。

## 6 · 复跑命令与退出码（本轮实跑，未改任何被检件）
- `"$n" _tmp/preset-v2-verify/inst1-cover.mjs` → **exit 1**（＝3 处 ① 相冲；结构检查全绿）
- `"$n" _tmp/preset-v2-verify/inst2-fields.mjs` → **exit 0**（FIELDS checks=132 fails=0 RESULT=PASS）
- `"$n" _tmp/preset-v2-verify/inst3-leak.mjs` → **exit 0**（LEAK checks=3 fails=0 RESULT=PASS）
- `"$n" _tmp/preset-v2-verify/inst4-scope.mjs` → **exit 0**（SCOPE checks=10 fails=0 RESULT=PASS）
- `"$n" _tmp/preset-v2-verify/inst5-audit-gap.mjs` → **exit 0**（三件交付物引用 16/16、1/1 全逐字命中）
- `"$n" _tmp/preset-v2-verify/nc-gen.mjs` ＋ 逐条跑仪器 → 6 条负控制全部 exit≠0（详 §3）
- `"$n" app/selfcheck/check-citations.mjs <mirror 根>` → **exit 0**，CITATIONS total=1272 exact=494 lineoff=483 textmismatch=0 undecided=295
