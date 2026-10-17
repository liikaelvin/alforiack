# 独立复核报告 · god-block 两产物（越界判据库总表 ＋ 手机简版）

**判据（动手前冻结，原文照抄派单，未增删一句）**
1. LINE CAPS: wc -l for both files; report exact numbers and whether the caps hold (<=120 / <=60).
2. CITATION INTEGRITY: for every INV row in the total table, the quoted 「原句」 must really occur in the cited source file at the cited line range (源件 at workspace root: 理论总纲.md / 世界系统.md / 刺激与接口.md / 定义层.md). Punctuation/whitespace/全半角 differences are acceptable; report each row where the quote does NOT land, with file+line.
3. COUNT SELF-CONSISTENCY: the total table asserts "92 条＝机械 52／语义 39／待定 1" and source totals "理论 35 / 世界系统 26 / 刺激与接口 18 / 定义层 15 = 94". Recount independently from the file contents and report any mismatch with the stated numbers.
4. ONEPAGE FIDELITY: every INV-xxxx cited in the onepage must exist in the total table, and the 机械/语义 label shown next to it must equal the total table's label for that id (report any mismatch or any cited id that is missing).
5. Check for any leaked credentials (keys/tokens/passwords) in either artifact.
（判据外不加试；不评审源清单自身正确性。）

- 复核者：独立复核（本会话）｜脚本目录 `app/verify/god-inv-recheck/`（自写，不引用 `_tmp/god-inv/verify-quotes.mjs`、不引用 `compare-grading.mjs`）
- **取数时间（UTC）：2026-10-15T15:19:23Z ～ 2026-10-15T15:23:10Z**（所有读数均在此窗口内，源码未再触碰）
- 未改动任何文件（本报告与 `app/verify/**` 为新增）

## 0 · 被检指纹（我自算 SHA-256）

| 对象 | 字节 | LF 行数 | sha256_16 |
|---|---|---|---|
| `app/reports/god-block-invariants.md` | 21050 | **120** | `eb98630183480c8d` |
| `app/reports/god-block-onepage.md` | 3322 | **52** | `f162eb53b15c4325` |
| `app/reports/inv-theory.md`（源清单） | 6394 | 71 | `1088f37c43546426` |
| `app/reports/inv-world.md`（源清单） | 5631 | 64 | `821be1a72ff7fdd9` |
| `app/reports/inv-stim-def.md`（源清单） | 7466 | 77 | `25aae1aeab4f911b` |
| `理论总纲.md` | 55219 | 1226 | `4d7a06d00f563d9b` |
| `世界系统.md` | 36210 | 929 | `6f3aee3500a1df5f` |
| `刺激与接口.md` | 65267 | 1326 | `2adcbe22600fe32d` |
| `定义层.md` | 37209 | 757 | `23c51bb070321000` |

**结论只对上述指纹成立。**（两产物均为 LF 结尾、CRLF=0。）

---

## 1 · ITEM 1 行数封顶 — **通过**

命令与尾部输出（`app/verify/god-inv-recheck/a1_caps_hash.mjs`）：

```
[PASS] app/reports/god-block-invariants.md | LF=120 | cap=120 | bytes=21050 | CRLF=0 | sha256_16=eb98630183480c8d
[PASS] app/reports/god-block-onepage.md | LF=52 | cap=60 | bytes=3322 | CRLF=0 | sha256_16=f162eb53b15c4325
末字节=0xa (LF结尾)
```

口径：**物理行数 = LF(\n) 计数**（与 `wc -l` 同口径；两件均以 LF 结尾，故无「末行无换行」歧义）。
- 总表 **120 ≤ 120** ⇒ 封顶成立，且**正好压线**（任何新增一行即越顶）。
- 简版 **52 ≤ 60** ⇒ 成立（余量 8 行）。
- 负控制：`NC-5a` 追加 20 行 ⇒ LF=140 ⇒ **FAIL**（红）；`NC-5b` 恰 120 行 ⇒ **PASS**（绿，证明 cap 不是恒红）。
- ⚠️ 口径提示：`NC-5c`（只增加 `INV` 表行、不超 120 行）在行数封顶下**不红**——**行数封顶不拦「条数」**，条数自洽另见 ITEM 3。

## 2 · ITEM 2 引用完整性 — **不通过**（结构层面另有系统性偏差，见下）

命令与尾部输出（`a2_citations.mjs` / `a4_final.mjs` / `a2b_wide.mjs`）：

```
引用单元(引号)=111  主张口径(ctx+1)落地=24  放宽口径(物理+0)落地=109  两者皆不落地=2
交叉核对单元(「…同句」型)=2  未落地=0
FAIL INV-029 (表行38) 刺激与接口 L312-319 「三种结果：通过／由她回应／系统拒绝」 全文件命中=[无]
FAIL INV-032 (表行41) 世界系统 L420 「随机源＝每世界种子 ⊕ 段序号」 全文件命中=[无]
```

（1）**两口径皆未落地的引文 = 2 条**：`INV-029`（表行 38，刺激与接口 L312-319）、`INV-032`（表行 41，世界系统 L420）。
（2）**更宽模式复核（DF-014，模式原文 `s.replace(/[^\u4e00-\u9fa5A-Za-z0-9_]/g,"")`）** ⇒ 两条均在源件**实际行**上落地，差异全部来自 markdown 标记/表格竖线：

```
  INV-029 刺激与接口 L312-L319 off+0 ⇒ 落地
  INV-032 世界系统 L420 off+0 ⇒ 落地
原文对读：
  > | **三种结果** | 通过 / **由她回应** / 系统拒绝 |      ← 刺激与接口 物理L319
  | 随机源 | **每世界种子 ⊕ 段序号**(不是运行时 `random()`) |   ← 世界系统 物理L420
```

即：**没有一条引文是源件里不存在的内容**；两条属于「把表格行改写成 `键：值` 形式」并省略了 `**` 强调标记与括注（`(不是运行时 random())`）。按判据「Punctuation/whitespace/全半角 differences are acceptable」可容忍，**但产物自称按 `ctx-probe` 口径（+1）给行号，而这两条只在源件物理行上对得上**。

（3）**系统性偏差（本项「不通过」的主因，不是上面 2 条）**：全表 111 个引文单元里，
- 按产物**自述的 ctx-probe 口径（物理行 +1）**判定：落地 **24/111**（21.6%），未落地 **87**；
- 按**源件物理行**判定：落地 **109/111**（98.2%），未落地 2。

把同一引文单元在两种口径下的判定逐条对读可知：**产物引用的行号普遍等于源件物理行号**（例：`INV-001` 引「理论总纲 L361」→ 物理 L361 命中；`INV-002` L386→物理 L386；`INV-020` L277→物理 L277；`INV-023` L132→物理 L132），而**行号口径注（L3「行号＝ctx-probe 口径」）声明的是 +1**。⇒ **声明的口径与被实际使用的口径不符（声明面缺陷，非内容缺失）**。87 与 24 的差正是这一点；**不能算作 87 条引文错误，也不能算作全表通过**。
注：另有一组（约 85 条）在 ctx 口径下不落地、在物理口径下落地——两种口径的差集彼此高度重合，即上句所述同一成因。

（4）交叉核对单元（「刺激与接口 L1206 同句」「世界系统 L693-701 同」）2/2 落地。

**负控制（真报错）**：
```
NC-1 引用行号偏移(+7)：fail=3（要求 ≥1）⇒ 红·检查有效
   INV-001 理论总纲 L368 「安全判定不是角色状态的函数」
NC-2 引文改字：fail=3（要求 ≥1）⇒ 红·检查有效
   INV-002 理论总纲 L386 「安全模块不得读取任何角色状态的备份,这是静态可查」
```
（正样本：同一检查器喂产物原文 ⇒ 物理口径 pass=109/fail=2。）

## 3 · ITEM 3 计数自洽 — **不通过**

命令与尾部输出（`a6_summary.mjs`，逐行重算，不采信被验方读数）：

```
解析条数：源清单行=94  总表行=92
① 总表判列（逐行实测）：机械=52 语义=39 待定=1 未识别=0
   vs 自述「92＝机械 52／语义 39／待定 1」 ⇒ 自洽
   合计校验：52+39+1=92；表体行数=92 ⇒ 加和成立
② 理论: 行=35 机械=24 语义=11 ｜ world: 行=26 机械=14 语义=12 ｜ stim: S段=18(9/9) D段=15(6/9) ｜四件合计=94
```

- ✅ **主断言成立**：总表恰 92 条，判列逐行 = 机械 52／语义 39／待定 1（52+39+1=92）；源清单 4 件 = 35 / 26 / 18 / 15 = **94** 行（我自解析，未采信源件自述数字）。
- ❌ **不一致 1（表头 vs 表尾）**：L3 表头写 `inv-world.md（世界 19）`，L117 表尾写 `世界系统 **26**（机械 19／语义 7）`。实测 = **26**。同一产物内 19 ≠ 26。
- ❌ **不一致 2（逐源判级）**：L117 自述逐源判级 vs 源件逐行实测

| 源件 | 自述（L117） | 源件逐行实测 | 差 |
|---|---|---|---|
| 理论总纲 35 | 机械 24／语义 11 | 24／11 | 一致 |
| 世界系统 26 | 机械 19／语义 7 | **14／12** | 不符 |
| 刺激与接口 18 | 机械 9／语义 9 | 9／9 | 一致 |
| 定义层 15 | 机械 7／语义 8 | **6／9** | 不符 |

  （另：L117「机械 19/语义 7、9/9、7/8」这组数与**总表按来源归并的 52/39/1** 也接不上，见下。）
- ❌ **不一致 3（总表 79 条的来源核账）**：L103 自述「79 条照抄来源清单原判级，13 条来源未给判级」。逐条对账（映射表 `app/verify/god-inv-recheck/map.json` 覆盖 92 行）实测：

```
   逐字一致 T100=74；源清单未给判级或总表待定 T0=18；判级不同=0
   T0 明细：INV-020..026（7）INV-077(总表待定) INV-078..085（8）INV-091 INV-092  ⇒ 74+18=92
   vs 自述「79 条照抄＋13 条来源未给判级」 ⇒ 差值=5（79-74）
```
- ❌ **不一致 4（L103 同句自相矛盾）**：「**13 条**来源未给判级」后紧跟的括号里只列了 **12 个** id（`INV-023／031／034／059／070／071／074／080／084／090／091／092`）；其中 `INV-031／034／059／070／071／074／080／084／090` 实际**有**来源判级，而真正没判级的 `INV-020／021／022／025／026／078／079／081／082／083／085` 未列入。括号数与句内数（12 vs 13）不符。
- ✅ 属**注明在先**的项（不算缺陷）：L103/L119 已写明「本表现判级为档案官建议，请所有者复核」「最终判级归所有者」。

## 4 · ITEM 4 ONEPAGE 保真 — **通过**

命令与尾部输出（`a4_final.mjs`）：

```
【A4 onepage 保真】
标注单元=29  id 引用次数=29  唯一 id=29  总表缺失=0  判级不符=0
```

- onepage 全部 **29** 处 `（INV-xxxx｜机械/语义）` 标注逐条比对：**缺失 0、判级不符 0**（含多 id 并列行如 `INV-001／002／003｜机械`、`INV-034／035｜机械`、`INV-017／018｜机械`，逐 id 展开核对）。
- **负控制（真报错）**：
```
NC-3 onepage 判级反写（机械→语义）：判级不符=1 ⇒ 红·检查有效
NC-4 onepage 引用不存在 id（INV-186）：总表缺失=1 ⇒ 红·检查有效
```

## 5 · ITEM 5 凭据泄露 — **通过（未发现）**

命令与尾部输出（`a4_final.mjs` 内置扫描器，11 类模式：sk-/sk-ant-/gh*_/AKIA/AIza/xox*/JWT/PEM/口令赋值/Bearer/api_key 赋值）：

```
  god-block-invariants.md: 命中=0
  god-block-onepage.md: 命中=0
  NEGATIVE-CONTROL(合成坏样本): 命中=7 :: openai_sk / aws_akid / jwt / pkcs8_pem / password_assign / bearer / api_key_assign
  POSITIVE-CONTROL(合法文本): 命中=0
负控制命中=7（要求>0）⇒ 检查有效·真报错；正控制命中=0（要求=0）⇒ 可通过
被检两件凭据命中合计=0
```

声明口径：扫描为**模式匹配**（11 类），非熵值检测 ⇒ 结论为「**未发现**」而非「保证不存在」；命中 0 的判定**只对上述两件指纹成立**。

---

## 6 · 三态汇总

| ITEM | 三态 | 一句话依据 |
|---|---|---|
| 1 行数封顶 | **通过** | 120 ≤ 120（压线）、52 ≤ 60；负控制 NC-5a 红 / NC-5b 绿 |
| 2 引用完整性 | **不通过** | 2 条引文在**自述口径**下两口径皆不落地（INV-029／INV-032，宽模式下落地，属标记/缩写改写）；且**声明的行号口径(+1)与实际使用的物理行号不符**：ctx 口径 24/111、物理口径 109/111 |
| 3 计数自洽 | **不通过** | 主断言 92=52+39+1 与 94=35+26+18+15 **成立**；但表头「世界 19」vs 表尾「26」矛盾、L117 逐源判级与源件实测不符（world 19/7 vs 14/12、def 7/8 vs 6/9）、L103「13 条」只列 12 个 id、「79 条照抄」实测 74 |
| 4 onepage 保真 | **通过** | 29 处引用 id 全在总表、判级全相符；NC-3／NC-4 真报错 |
| 5 凭据泄露 | **通过（未发现）** | 两件命中 0；负控制 7 命中（真报错）、正控制 0 命中 |

## 7 · 自己脚本的一处自纠（留痕，不掩盖）

首版 `a5_negcontrol.mjs` 的 NC-5 用「**表行数 93**」去撞 cap=120，得 PASS ⇒ 我把「行数封顶」误当「条数封顶」，**该负控制无效**。已改为：NC-5a 追加 20 行（LF=140⇒FAIL）、NC-5b 恰 120 行（⇒PASS）、NC-5c 仅增条数不增行数（口径提示）。首版 `a3c` 的判级列位取错（`inv-stim-def.md` 判级列是第 4 列、`inv-theory.md` 是 `M/S` 记法）⇒ 一度得「92 条无判级」的假读数，已修正为 `a6_summary.mjs` 的口径（并把修正前后的差值写在第 3 节）。

## 8 · 脚本清单（可复跑）

```
NODE=C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe
$NODE app/verify/god-inv-recheck/a1_caps_hash.mjs      # ITEM1 行数+指纹
$NODE app/verify/god-inv-recheck/a2_citations.mjs      # ITEM2 逐单元
$NODE app/verify/god-inv-recheck/a2b_wide.mjs          # ITEM2 宽模式复核（DF-014）
$NODE app/verify/god-inv-recheck/a2d_countparts.mjs    # ITEM2 两口径计数（21.6% / 98.2%）
$NODE app/verify/god-inv-recheck/a3_counts.mjs         # ITEM3 首轮
$NODE app/verify/god-inv-recheck/a4_final.mjs          # ITEM2/4/5 终版
$NODE app/verify/god-inv-recheck/a5_negcontrol.mjs     # 负控制套件（NC-1..NC-7）
$NODE app/verify/god-inv-recheck/a6_summary.mjs        # ITEM3 终版（含 map.json 核账）
输出留档：out_negcontrol.txt / out_summary.txt / out_grades.txt / out_reconcile.txt / out_copy79.txt / out_wide.txt / out_a2counts.txt
```
