# 核验报告：修引用／S3 落地／S4 表／C 类第三批

判据原文（动手前冻结，逐字抄自任务简报）：「核验本批四件（`fix-check-citation`／`impl-init-s3`／`spec-s4-29items`／`impl-diary-ui-partial`）：1. 先建 `app/reports/verify-advance.md` 骨架。2. 逐件抽 ≥6 条回查（自己 `grep`）；核 `init-s3-prototypes.json` 与设计件一致。3. 核**未取值不得被写成已取值**；核 S4 表不得强造不可分项。4. 自己跑 `check-all`；负控制 ≥2。」
不改被检代码（只临时改并逐字节复原，§3）；三态结论。`$n`＝`C:\...\node\bin\node.exe`；仪器自写于 `_tmp/verify-adv/{instr-s3,instr-s4,instr-polarity,nc-ondisk,nc-ondisk2}.mjs`，不引用被验方判据。

## 0 · 指纹（sha256_16／md5_16／mtime；读数与指纹同列）

| 件 | sha256_16 | md5_16 | mtime |
|---|---|---|---|
| fix-check-citation.md ／ impl-init-s3.md | ea214345c7b28341 ／ aa552fa97981fcab | acf39d140528513e ／ 95587b721562a3fc | 14:19 ／ 14:19 |
| spec-s4-29items.md ／ impl-diary-ui-partial.md | 4e110fb00b33cf4f ／ cfe388b7739c6b5a | bcf44161ed2bc980 ／ 6940c985d7a2f964 | 14:18 ／ 14:20 |
| data/init-s3-prototypes.json ／ src/core/init/s3.mjs | 4e8134ee49586c5c ／ a5b9f9fb9b3348e1 | 3685149e8a40eca9 ／ c444def4c2b43b95 | 14:27 ／ 14:27 |
| src/core/init/s3-checks.mjs ／ selfcheck/check-init-s3.mjs | 3102c1b5f70acc30 ／ 0bc8decd034a9575 | 4a7589f7faa6546b ／ 024febe7517b4146 | 14:26 ／ 14:18 |
| selfcheck/check-eval-emo.mjs ／ src/core/diary/library.ts ／ src/adapters/ui-api.ts | 51287d3cfa725f02 ／ 22321f6f5655f7a1 ／ a1fe2f1ff525a6af | 5240a71bde00d585 ／ 68b18f88a9da89b7 ／ 4cc21bf83efede06 | 14:18 ／ 14:26 ／ 14:19 |

**实跑**：`check-init-s3.mjs`→PASS exit 0；`check-diary-ui-partial.mjs`→`9/9 通过；失败 0` exit 0。数据件 md5 与 impl-init-s3.md 同值；`library.ts`／`ui-api.ts` 源指纹与 impl-diary-ui-partial.md 同值。本报告自身指纹见答复①（自指不自洽，不写回本件）。

## 1 · 逐件 ≥6 条回查（25 条：23 成立／2 不成立）——文件＋行号＋原样句

| 件 | 声称 | 我读到的原样句 | 判 |
|---|---|---|---|
| fix | `check-eval-emo.mjs:28` 原有「逐格转写」 | 现 L28 起为来源链注释；`grep -c 逐格转写`＝**0** | 成立 |
| fix | 该件 sha256 `51287d3c…4816`；`check-mem-three-quantities.mjs` 未改、`b0795241…9a33` | 两件实算同值（后者 13951 B） | 成立 |
| fix | 资产表 `变量定义.md:294/296-303` | L294 表头「情绪｜愉悦性｜预期性｜归因｜可控性｜应对｜重要性」＋L296–303 八行 | 成立 |
| fix | `G` 一字未动、仍与资产表不符 | L41 `emo_sadness.high:['F2_expe',…]`；L43 `emo_disgust.high:['F1_plea',…]` | 成立 |
| fix | §1.2「悲伤 `F2_expe` **不是**位相反」 | `instr-polarity`：`emo_sadness.预期性=低 → F2_expe: high=true low=false ⇒ **极性不一致**` | **不成立** |
| fix | L34-35 记「L297 预期性＝**高**」 | 资产 L297 原样「**悲伤** \| 低 \| **低** \|」；同件 §1.2 自己写「＝低」 | **自相矛盾** |
| s3 | 设计件 §1：L1 4 只；L2 命名 10 只、不入距离 | JSON `prototypesL1`＝secure/anxious/avoidant/fearful 四象限逐位同；`prototypesL2.count=10`（`人格原型库.md:393-402` 逐行 P1–P10） | 成立 |
| s3 | `q_i` 一个数都没有 | 4 只 `q:null`＋`qStatus:"未取值"`；3 阈值 `value:null`＋`status:"未取值"` | 成立 |
| s3 | `人格原型库.md` L420「四个象限之间 ✅ 能」 | L420 原样命中；L424「可分的只有 4 个象限，不是 10 个原型」 | 成立 |
| s3 | `B` 出处 `参数清单.md` L382 ⚠️(形状已定) | JSON `thresholds.B.source` 同串 | 成立 |
| S4 | 只 `#27`/`#28` 能填方向；#10–19 天然不可分 | `instr-s4`：`带⬆⬇的项=5,6`；`标天然不可分/⊘的组=10`（该行 ④ 栏「⊘ 天然不可分」） | 成立 |
| S4 | ❌27＝17＋10，与 L719 对齐；L655–663 | `人格原型库.md:727-732` A–E 五类合计 **27**（17＋10＝27）；L659-660「清单不在,原型就无栏可填」原样命中 | 成立 |
| S4 | 未通读 `spec-param-basis.md`、一律转引 | 表内依据全为「C 件 L**」，无直引 | 成立（照实标） |
| 日记 | 加 `splitHour = 0`／`− splitHour * 3600`；断档守卫原样句 | L35 `dayKey(epochSeconds: number, offsetHours: number, splitHour = 0)`；L36 含 `- splitHour * 3600`；L123-124 `if (target.state !== '断档') { throw … }` | 成立 |
| 日记 | `ui-api.ts` L47 删导入留说明；真实落点 `ui-api-self.ts` L47 | L47–50 说明注释、该件 `grep diarySummary`＝注释 1 处 **0 调用**；L47 `const summary = diarySummary(config.diaryLibrary);` | 成立 |
| 日记 | `WRITE_ACTIONS` 仍恰 5 条；检件 sha `303796dd…7df28` | `ui-api.ts:100` 恰 5 项；检件实算同值 | 成立 |

余 2 条：`fix` §1.1「不一致 4/8」——我自算**极性**不一致＝**3 格／3 行**（sadness.预期性／disgust.愉悦性／anger.愉悦性），第 4 行（`emo_fear` 归因）我按「spec L48 未枚举 ⇒ 不裁」未计入 ⇒ 差额是**归因列口径不同**，非读数冲突（并列不合成）；`日记`「tsc exit 0」**未复跑** ⇒ 标未核（不为它加试）。
**§1 结论**：2 处不成立同在 `fix-check` §1.2——替 `verify-sup2.md:36` 的反诉**站不住**：资产 L297「预期性＝低」而检件把 `F2_expe` 放 `high`，按检件自陈极性（`high⇒f_k`）**就是**位相反；该段还与同件 L34-35 互斥。
## 2 · 未取值不得被写成已取值 ＋ S4 不得强造

现状：`instr-s3`＝「未取值标记 **7** 处；越权取值 **0** 处」；四象限与设计件逐位同、`Bu=null`、相容自算 ok。**但**盘上真负控制（`nc-ondisk.mjs`）把数据件首原型改 `q:{u:0,v:0}`＋`qStatus:"已取值"` ⇒ `check-init-s3.mjs` **exit 0（仍 PASS）**；复原后 sha256 回 `4e8134ee…`（同原值）。定点复核判据源文本 `s3-checks.mjs:36` `if (!isGiven(p.q) && !marked) fails.push(...)`（`:106` 阈值同构）⇒ 只查「无值又无标记」，**不查「有值却仍标未取值」**：属**检查盲区（未覆盖）**，非盘上错值。
S4：`instr-s4` 正样本＝`rows=20 items=29`｜`带⬆⬇的项=5,6`｜`标天然不可分/⊘的组=10`｜`点值/插值语=(无)`｜「✅ 2 ＋ ❌ 27」在文=true → PASS；`--nc` 注入 `emo_sadness ⬆` 强造行 ⇒ 命中 1 处**已红** → PASS ⇒ 29 项齐、④ 栏无越权 ⬆⬇、十维静息值未被强分、区间列无点值/插值语：**强造 0 例**。
## 3 · check-all 实跑 ＋ 负控制（含临时改盘与复原）

- 收尾后全量：`$n app/selfcheck/check-all.mjs` ⇒ `{"total":58,"passed":44,"failed":0,"skipped":14,"exit":0,"failures":[]}`。
- 并发期不稳定性照实记：曾观测 `total=58/passed=43/failed=1`，唯一红项 `check-init-s3.mjs` code 90「`d1` 的样本键名不符：期望 u/v…实得 anx,avo」（同位另有单在改 `src/core/init/`，mtime 见 §0）；T+100s 收尾后该件单跑回 PASS。
- 负控制（≥2，共 6 条）：① `instr-s3` NC-a/b/c/d 全**已红**（q 越权／`B=0.5` 又标已取值／L1 改名／`inspectS3` 对 q 越权）；② `instr-s4 --nc` 强造**已红**；③ `instr-polarity --nc` 把 sadness 修回 low ⇒ 不一致 3→2，**计数非硬编码**；④ `nc-ondisk2.mjs` 真盘：守卫改 `if (false)` ⇒ 检件 `6/9 通过；失败 3` exit 1，复原后 sha256 回 `22321f6f…` 且回 `9/9` → PASS；⑤ `nc-ondisk.mjs` 真盘：**未红 ⇒ 按判据该检查对该突变无效**（即 §2 盲区）。自记：我仪器首版口径过宽（把「归因」算进极性）1 例，已收窄修正并登记。
## 4 · 三态结论

| 被检件 | 结论 |
|---|---|
| `fix-check-citation` | **部分通过**：改宗成立、指纹与回归读数可复现；§1.2 反诉不成立且与 L34-35 互斥 |
| `impl-init-s3` | **部分通过**：形状与设计件一致、未取值标记齐；但未断言「有值却标未取值」（盘上该突变 PASS） |
| `spec-s4-29items` | **通过**（判据范围内：29 项齐、无强造、无点值/插值语、计数对齐 L719） |
| `impl-diary-ui-partial` | **通过**（指纹同值、三条位点成立、9/9、`WRITE_ACTIONS` 仍 5；tsc 未复跑＝未核） |
| 总闸 | **通过**：58／44／**0**／14／exit 0（并发期短暂 failed=1，已记录指纹与漂移） |

**虚构／放宽／强造各几例**：虚构 **1 例**（fix §1.2 反诉，另附与 L34-35 自相矛盾 1 处）；放宽 **1 例**（`check-init-s3` 判据⑥单向 ⇒ 盘上负控制 PASS，属未覆盖）；强造 **0 例**（S4 表；我仪器口径过宽 1 例已修正登记）。
