# verify-catchup-a —— 补核 A：前 12 份 impl-miss-*（每份抽 3 条）

**判据（动手前冻结，逐字如下，未改一字）**：按文件名排序**前 12 份** `impl-miss-*`；每份抽 **3 条**，验：
① 未动数值 ② 未增写入口（仍恰 5）③ 断言真能报错（跑其自检件）④ 不与历批重复
⑤ **能锚回主表**（给编号与资产行号）⑥ **有无新增债**（改动是否引入新的不一致）。

三态取值：**通过／部分通过／不通过／无法判定**。核不到写「无法判定」，不得写通过。**只核不改**；写域＝本件＋`_tmp/catchup-a/**`。

## 0 · 仪器（verifier 自写，未引用被验方脚本）与负控制

- **I1 锚定仪** `_tmp/catchup-a/anchor.mjs`：按出现序取每份前 3 条「`件:行号`＋「逐字句」」，到该件该行做归一化逐字比对（归一：`\|`→`|`、去 `**`／`` ` ``／`「」`、全角标点、折叠空白）。
  **负控制**：合成件写 `日记系统.md:9999`「不存在的句子」⇒ 仪器判 `QUOTE_ABSENT`（真红，已验）；**正样本**：33 条真引文判 `LINE_HIT` 25 条。
- **I2 写入口仪** `_tmp/catchup-a/gate.mjs`：自解析 `export const WRITE_ACTIONS = [...]` 字面量计数。**负控制**：镜像树里加第 6 条 ⇒ `count=6`（真红）；原树 ⇒ `count=5`。
- **I3 自检实跑＋负控制** `_tmp/catchup-a/run12.sh`／`nc12.sh`／`nc_content2.sh`：以**影子树**（`_tmp/catchup-a/nc/`，含 `app/src`、`app/dist`、`app/reports`、根 `*.md`、`team/`、`node_modules` 联接）复算，避免动原树。
  **负控制（12/12 有效）**：删掉各件主被检件 ⇒ 12 个自检件全变红（exit 2，1 例 exit 1）⇒ 每条断言确实依赖其被检件。
  **内容级负控制（重瞄后有效）**：`check-miss-debug` 把字典 `L139–L141`→`L138–L141` ⇒ ①**FAIL**（exit 1）；`check-miss-cli` 只加第 4 条面名 ⇒ F1a**FAIL**（exit 1）。
- 原树与影子树**都跑绿**（12/12 exit 0）⇒ 影子树保真，负控制读数可信。

## 1 · 12 份逐份核验（报告指纹＝verifier 自算）

| # | 件（sha256_16／字节） | ① 未动数值 | ② 写入口 | ③ 断言真能报错 | ④ 历批重复 | ⑤ 锚回主表 | ⑥ 新债 | 三态 |
|---|---|---|---|---|---|---|---|---|
| 1 | `cli` 40ea043893b365fc／9042 | 自陈 3 指纹全对（b7e8a608／9183e141／9670c91c46→实物命中） | 5 | 绿；删主件红；加面数红；**名字判据自比（改名仍绿，实测 failed=0）** | batch3:L15 指纹、batch5:L38 订正记账（非代码级） | U-06→`gap-ui-surface.md` L23 内容对；资产 L264／L255 命中；**S3 的 `team/spec-ui.md:31`＝空行**（实在 L55） | 新债① | **不通过** |
| 2 | `cli2` 0e610cce3b6c88cc／9515 | 4 指纹全对 | 5 | 绿；删主件红 | batch9:L22／L52 已记字节偏差 A | U-02／U-07→`gap-ui-surface` 命中；资产 L19／L24／L412 命中 | 无 | **通过** |
| 3 | `debug` 6eebe0195c37d5ec／4800 | 未给 16 位指纹（0 个）⇒ 数值自陈核不到 | 5 | 绿；删主件红；重瞄内容负控制①真 FAIL | batch5:L16 指纹 | 三条无主表编号（锚在 `app/src` 行号）⇒ 编号 0/3 | 无（首轮误瞄不计） | 部分通过 |
| 4 | `diary` 9bbd2c6b1be61451／9429 | 自陈旧指纹 f44d1163 ≠ `library.ts` 现值 9a74133a | 5 | 绿；删主件红 | batch2:L22／L23 指纹 | 资产 L199／L203／L244 命中（L244 差全角 `｜`，人工复核＝命中）；`design-code-diary` 有 L199 行、无编号 | 新债③ | 部分通过 |
| 5 | `diary2` 906dbcc395dd3bbf／8748 | 自陈旧指纹 ca864c21 ≠ 现值 9a74133a | 5 | 绿；删主件红；**无「引文对齐」判据**，歪字不被抓 | batch4:L17 指纹 | 资产 L33／L248／L693 命中；**D4 引文歪字**：写「她什么时候**写**」，资产 L33 是「她什么时候**醒来**」 | 新债②③ | 部分通过 |
| 6 | `diary3` e43639ba6d7ec203／11586 | 9a74133a＝`library.ts` 现值 ✓ | 5 | 绿；删主件红 | batch9:L21／L54 已记偏差 C | L280／L281 命中；**`参数清单.md:354` 实句在 L678**（L354＝`| 65 | 全局种子…`） | 无（已知偏差未回填） | 部分通过 |
| 7 | `diary5` f7af883a056fba57／13915 | 74957bfc＝`dialogue-signals.ts` 现值 ✓ | 5 | 绿；删主件红；自带「引文对齐 11 处」判据 | **历批 0 次出现**（真补核） | 资产 L290／L313／L319 命中；主表 `design-code-diary` §一有 L244／L246／L247 行 | 无 | **通过** |
| 8 | `emo-aff` 27e66ac4465fb1a8／9161 | 未给 16 位指纹⇒核不到 | 5 | 绿；删主件红 | batch1:L16 指纹 | 主表 `design-code-pending-master` AFA 格「L143~L145︱N」／「L204~L205」逐字在场 ✓；**`参数清单.md:170` 空行，实句在 L180** | 无（该错行无判据覆盖） | 部分通过 |
| 9 | `emo2` ed5f31278d2c4214／10706 | 未给指纹⇒核不到 | 5 | 绿；删主件红 | batch3:L15 指纹 | 资产 L676／L742／L725 命中；AFB 格「L675~L677︱N」逐字在场 ✓ | 无 | **通过** |
| 10 | `emo3` 9bd0d5e6ab62158b／12669 | 4 指纹全对 | 5 | 绿；删主件红 | batch7:L30 指纹 | 资产 L290／L161／L15 命中；仅指到片报告、无总表编号 | 无 | 部分通过 |
| 11 | `emo4` 7bbf7aa1ec9eb833／11981 | 4 指纹对；**`index.ts` 记 222→258／836536a1，现值 277 行／a044eba4** | 5 | 绿；删主件红 | batch9:L19／L53 | 资产 L299／L428 命中；**「L247」引文实为 L555 概述句**（该条自标「排除」） | 新债④ | 部分通过 |
| 12 | `expr` 8d8680b6c717ef26／9360 | 未给指纹⇒核不到 | 5 | 绿；删主件红 | batch2:L23 指纹 | 资产 L703／L556／L273 命中；`qa-expr-framework-rounds` F1／F2／F6 在场 ✓ | 无 | **通过** |

## 2 · 锚不回（5 条）

1. `cli` S3：`team/spec-ui.md:31` ＝**空行**；被引句「日记（可读）·记忆（可读不可改）·关系阶段」实在 **L55**（batch5:L38 已记，仍未回填源报告）。
2. `diary2` D4：引文写「她什么时候**写**」／资产 L33 是「她什么时候**醒来**」——非逐字。
3. `diary3` D7：`参数清单.md:354` 引「**合取**：长期未重读 且 重读时重评为低强度」；该句在 **L678**，L354 是「全局种子」行。
4. `emo-aff` 条 1：`参数清单.md:170`「形状有了,判定的线还没有」；L170 为空行，实句在 **L180**。
5. `emo4` 排除条：标「`日记系统.md` L247」为引文；L247 是「情绪(写完的情感底色)」表行，所引「9.7 情感底色…」在 **L555**，且系概述非原样句。

## 3 · 新债（4 条）

1. **`cli` F1a 名字判据自比**：`check-miss-cli.mjs` L46 条件为 `c.name === mod.CANVAS_NAMES[i]`（模块对自己），我改名后仍 `failed=0` ⇒ 报告自陈「F1a 名字」的守卫**不存在**（面数／索引守卫是真的）。
2. **`diary2` 引文歪字被写进判据注释**：`check-miss-diary2.mjs:8` 复述「不由她什么时候写决定」，且该件**没有**逐字引文对齐判据（`diary5` 有 3 处）⇒ 错引不会再被任何检查抓到。
3. **`diary`／`diary2` 记录的源码指纹过期**：两者登记 f44d1163／ca864c21，`app/src/core/diary/library.ts` 现值 9a74133a（mtime 17:22:23，晚于两件报告 15:40／16:06）⇒ 当时的 PASS 属旧版；今日复跑仍绿（无回归），但记录与实物不一致。
4. **`emo4` 记录的 `numeric/index.ts` 数值过期**：记「222 → 258 行／836536a158025201」，现值 **277 行／a044eba400407766**（mtime 18:37:22 晚于报告 17:21:46）⇒ 增行非本单所致，但该读数已不可复核。

## 4 · 计数与三态

- **通过 4**（cli2／diary5／emo2／expr）｜**部分通过 7**（debug／diary／diary2／diary3／emo-aff／emo3／emo4）｜**不通过 1**（cli）｜**无法判定 0**。
- **锚不回 5 条**（§2）；其中 2 条（cli S3、diary3 D7）历批已记、源报告未回填；3 条（diary2、emo-aff、emo4）历批未记。
- **新债 4 条**（§3）。
- ② 全批独立复核：`app/src/adapters/ui-api.ts:112` `WRITE_ACTIONS` 恰 **5** 条，`adapters/*.ts` 内 `'POST /…'` 字面量恰 5 处且与既有 5 条同集 ⇒ **12/12 未增写入口**。
- 无法判定项：`debug`／`emo-aff`／`emo2`／`expr` 四件的「未动数值」无指纹自陈，我无基线（工作区非 git 仓库，`git rev-parse` 报 not a git repository）⇒ 该子项**无法判定**；其余 8 件的自陈数值已逐条对账。

## 5 · 实跑读数（`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`）

| 命令 | 退出码 | 尾巴 |
|---|---|---|
| `$n _tmp/catchup-a/gate.mjs <root>` | 0 | `WRITE_ACTIONS count=5`；`ui-api.ts sha256_16=a6e4c0cedd793729` |
| `$n _tmp/catchup-a/anchor.mjs <root>` | 0 | `TALLY {"LINE_HIT":25,"QUOTE_ABSENT":4,"PARTIAL":2,"WRONG_LINE":2} claims=33`（4 条 QUOTE_ABSENT 中 2 条为我的取句偏移，人工复核后归 §2） |
| `$n _tmp/catchup-a/mainrow.mjs <root>` | 0 | `[cli] U-06→gap-ui-surface`／`[emo-aff] ids=0`（无主表编号） |
| `bash _tmp/catchup-a/run12.sh`（原树＋影子树） | 0 | 24×`exit=0`；末行 `TOTAL_FAIL=0`（两树一致 ⇒ 影子树保真） |
| `bash _tmp/catchup-a/nc12.sh` | 0 | 12×`NC … VALID(红)` |
| `bash _tmp/catchup-a/nc_content2.sh` | 0 | `NC2 debug exit=1…① FAIL`；`NC2 cli exit=1…F1a FAIL` |
| `$n _tmp/catchup-a/instr-nc/a.mjs <root>`（I1 负控制） | 0 | `synth … 日记系统.md:9999 QUOTE_ABSENT` |
| `test -s app/reports/verify-catchup-a.md` | 0 | 本件在场非空 |

**注**：I1 抽到的 `cli/量化层设计.md:255`、`diary/日记系统.md:244` 两处 `QUOTE_ABSENT` 系我取句窗口偏移（真引文分别在同行与只差全角 `｜`），已人工复核改为命中；`emo4` 的 `日记系统.md:247` 与 `diary3` 的 `参数清单.md:354` 经复核为真偏差，计入 §2。
