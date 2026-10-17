# task-reg-runH — 入账本轮＋刷新一页

**单**＝`reg-runH`｜**角色**＝档案官｜run `run-mvb3mvyl-mzf4`｜2026-10-16（时钟：本会话 `date` 实测 `Fri Oct 16 23:15:07 2026`）
**依据**＝`R-007`＋`R-012`＋`R-014`＋`R-015`＋`R-031`｜**只入账、只追加、只登记指针**｜**未放宽任何判据**、**未新增写入口**（实读恰 5 条）、**未命中凭据类内容**。
**写域**＝`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/owner-return-brief.md`／`app/reports/task-reg-runH.md`／`_tmp/reg-runH/**` —— **域外一字未写**。

## 一、入账清单（本 run 五单产出；只登记指针与指纹，不搬正文）

本 run 任务表（`.dsh-swarm/dependency-board-run-mvb3mvyl-mzf4.md`）＝**五单 ＋ 本入账单**：`ui-answers`／`ui-plan-gap`／`fix-copy`／`fix-radar`／`ui-ans-verify`（**均已 completed**，`ui-ans-verify` 为本单唯一依赖）＋ `reg-runH`（本单）。

| # | 件 | 字节 | 行 | sha256[0:16] | 性质 |
|---|---|---|---|---|---|
| 1 | `team/spec-ui-answers.md` | 9119 | 53 | `d0216211e255a8ee` | 新增（答 19 条） |
| 2 | `team/ui-questions-for-code-group.md` | 8548 | 80 | `03fa1e4dd1c4e37c` | 被答件（UI 组交来，19 条） |
| 3 | `team/spec-ui-plan.md`（改前 12747／99／`ad36bff7ea5b7a6b`） | 14096 | 103 | `d9cf948b464c90d0` | **被改**（C1／C3 补缺） |
| 4 | `app/reports/fix-ui-plan-gaps.md` | 5837 | 38 | `bb7e587e83c70bf3` | 新增（报告） |
| 5 | `app/reports/fix-refusal-copy.md` | 4056 | 49 | `bb44e9dc2984b211` | 新增（报告） |
| 6 | `app/reports/fix-radar-group.md` | 9595 | 115 | `a5ae7059a44fdc4b` | 新增（报告） |
| 7 | `app/reports/ui-answers-verify.md` | 5968 | 36 | `1bab00539e1396ed` | 新增（**独立核验件**） |
| 8 | `app/src/core/compile/world.ts` | 9604 | 171 | `1757915ead62a43f` | **被改**（C4） |
| 9 | `app/src/adapters/ui-api-mobile.ts` | 22461 | 425 | `b6d31a174f6ba078` | **被改**（C6） |
| 10 | `app/src/adapters/ui-api.ts` | 24861 | 359 | `a6e4c0cedd793729` | **被改**（C2 拆件） |
| 11 | `app/src/adapters/radar-groups.ts` | 8971 | 130 | `0a829e6883261517` | 新增（C2 组层） |
| 12 | `app/selfcheck/check-refusal-copy.mjs` | 7016 | 127 | `9aec420402ca9a4c` | 新增（只读检件） |
| 13 | `app/data/code-health.json` | 2222 | 69 | `d2107250ca9de00b` | 被改（体检留档，非上述五单写域，照登） |

**另照登（非本单写域）**＝`app/reports/citation-audit.md`（**300800** B；官方 `check-citations.mjs` 每次运行的固定重写；**本单未跑该器**）。

## 二、被入账件自陈要点（逐条带出处，**非本单复跑**）

- **答 19 条**（`spec-ui-answers.md`）：只照落 Lead 已定口径（A1–A6／B1–B7／C1–C6），**不自裁、不放宽判据、不新增写入口**；逐条给裁定（甲／乙）＋依据行号＋「不按此做会卡哪页」；证据等级逐处标。
- **补缺 C1／C3**（`fix-ui-plan-gaps.md`）：八处逐处改（P2 控件行 **8→10**／汇总 **32→34**）；**新增两行控件只触发既有写入口** `POST /init/archive`／`POST /init/compile`；C3＝「确认后重来**置灰＋旁注原因**（六态）」。自跑 `_tmp/ui-plan/verify.mjs` `exit 0`（`A1 citations=44 ok=44`）／`_tmp/ui-plan-gap/check.mjs` `exit 0`（12 项 `PASS`）。
- **修 C4／C6**（`fix-refusal-copy.md`）：`world.ts` 的 `message` 去 Markdown 记号（**拒绝码三取值／缺失维顺序／选项串一字未动**）；手机页**删自拟句**、只取服务端 `#world-refusal` 明文，取不到即 `showError`（**不静默**）。自跑判据 **4/4**（N1／N2 必红有效）／`check-all` `{"total":121,"passed":102,"failed":0,"skipped":19,"exit":0}`。
- **修 C2**（`fix-radar-group.md`）：选 (b)「**界面如实画 0 项并标注**」；`groupOf` **取消兜底、落空即抛**；`zeroNote` ＋ 图内「**0 项（见「零项注」）**」；**未偷填**。`_tmp/fix-radar/proof.mjs` `exit 0`（`SUMMARY pass=12 fail=0`；负控 N1–N4 **逐条真报错**）。
- **独立核验**（`ui-answers-verify.md`）：**四核全通过**，**负控制 5/5 真报错**（`counts ok=43 fail=0 nc_red=5/5`）；列**偏差 3 例**（见 §五残留）。

## 三、本单自跑读数（非转抄；均在最终改动之后）

| 命令（工作区根；`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`） | 退出码 | 尾读数 |
|---|---|---|
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":121,"passed":102,"failed":0,"skipped":19,"exit":0,"failures":[]}`；**改动前后各跑一次、逐字同值**（`_tmp/reg-runH/check-all.pre.log`／`check-all.post.log`，各 1632 B） |
| `"$n" team/tools/ledger-index.mjs --check` → 写盘 → 再 `--check` | **0／0／0** | 步1 `STAT ledgerHeadings=582 rows=582 …T=412…`（写盘前）／步2＋步3 `583／583 …T=413…`；步1 打印「写盘后段内容会变化」、**步3 打印「段内容不变（已幂等）」**；写盘 `WROTE team/INDEX.md bytes=193385` |
| 写入口只读复算：`sed -n '112p' app/src/adapters/ui-api.ts` | — | `export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive','POST /init/compile','POST /init/confirm','POST /init/restart','POST /turn'];` ⇒ **仍恰 5 条** |
| 证据合约：`test -s app/reports/task-reg-runH.md` | **0** | `ARTIFACT_OK`（非空） |

**另跑（只报不改）**＝`"$n" app/selfcheck/check-code-health.mjs` ⇒ `exit 0`，但**判据① FAIL**（原样行 `文件=269;越线=["adapters/ui-api-mobile.ts:426","core/protection/registry.ts:408"]`）；②③④⑤⑥ 全 `PASS`（写入口 **5**）。**二处均不在本单写域**。

## 四、修改四件（改前 → 改后）

| 件 | 改前（字节／行／指纹[0:16]） | 改后 | 性质 |
|---|---|---|---|
| `team/theory-ledger.md` | 1334275／7689／`f831031f8df59075` | 1342662／7705／`c470f967d656e4d9` | **末尾追加整条 `T-416`**（标题落第 **7691** 行）；编号＝读末号 `T-415`＋1；`cmp -n 1334275` 前缀逐字节 **`PREFIX-INTACT=YES`** |
| `team/write-log.md` | 1021244／773／`34c848a93c2d0739` | 1029189／775／`597c240557b344f3` | 追加本行 **`B-450`**（落第 **775** 行，**写后回读该行**）；编号＝读末号 `B-449`＋1；前缀 `PREFIX-INTACT=YES` |
| `team/INDEX.md` | 193008／830／`30b50701e31fe5d1` | 193385／831／`0c49f9f41bd2f07d` | §2 机器段重建；**只替换 `<!-- LEDGER-INDEX:BEGIN/END -->` 标记间整段**；标记外验真＝标记前 162 行 `SEG_PRE_INTACT=YES`／段后（旧 798+ ↔ 新 799+）`SEG_SUF_INTACT=YES` |
| `app/reports/owner-return-brief.md` | 35728／101／`d2e00230f6a1054a` | 39262／106／`cfdff4ad85779fff` | **只替换档案官自有块**：页首「本页刷新」行 ＋ §一新增第 **56–58** 件（件数 55→**58**）＋ §二新增 `reg-runH` 批注 ＋ §三总闸读数改本单自跑值 |

**备份**＝四件改前副本 `_tmp/reg-runH/bak/**`（`theory-ledger.md.pre`／`write-log.md.pre`／`INDEX.md.pre`／`owner-return-brief.md.pre`）。
**新增**＝`app/reports/task-reg-runH.md`（本件，先落骨架后填）＋ `_tmp/reg-runH/**`（`bak/**`＋`t416.md`／`b450.md`＋两份 `check-all` 日志）。

## 五、边界与残留

**边界**＝只入账、只追加：未改被入账件一字（只读复算 `stat -c%s`／`wc -l`／`sha256sum` 前 16 位）；未改工作区根资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；未碰他单写域（含**未跑**官方 `check-citations.mjs`）；**未命中凭据类内容**。

**残留（照登，不代裁）**＝
1. **`fix-radar` 取消兜底组**属**超出已冻结口径的代码侧改动**（C2 字面只裁界面侧；答复件自标「未裁」）⇒ **待 Lead／所有者追认**。
2. 核验件列**偏差 3 例**未处置：答复件 `.ts` 行号锚漂 **6** 处（`ui-api.ts:100/299/350/356`、`world.ts:140`、`ui-api-mobile.ts:217`）／界面侧若干 hint 仍会上屏 `**`（**C4 口径外**）／口径外扩权 1 例。
3. **界面侧 `**` 仍会上屏**（C4 只裁服务端 ⇒ 同一屏仍能看到记号）。
4. `check-code-health.mjs` 判据① 二处越线（`adapters/ui-api-mobile.ts:426`／`core/protection/registry.ts:408`，**均不在本单写域、只报不改**）；该器在总闸 `skipList` 内故总闸不报；其 **425 ↔ 426** 行数口径差 1 沿用历批**待一次认账**。
5. `fix-copy` 自陈**旧留档未重生**（`app/data/ui-shell-view.html`／`ui-shell-session.json` 仍是带 `**` 的旧快照）。
6. **跳过 19 项 ≠ 通过**（本单未跑被跳过者）。
7. 答复件 `.ts` 行号锚过期 ⇒ **建议 UI 组按当前文件订正**（解释权不在档案官）。
8. 待所有者条目仍全部未拍；**解释权在所有者，本单只有检索权与建议权**。
9. 账本一改行号即漂，**引用前复算指纹与行号**。

**审批状态**：已入账登记，**待 Lead／所有者追认**。

**本单产出件的等价指纹（回读时点）**＝`app/reports/task-reg-runH.md` **9128** B／**75** 行／`5a230a7d116d4d1c`；`app/reports/owner-return-brief.md` **39262** B／**106** 行／`cfdff4ad85779fff`。**口径提示**＝本件曾由流程在写入后回读一次，故「单行表格行的逗号切分」与 `wc -l` 计数在个别行上差 1（**沿用历批待一次认账**）；上表 §四读数系**本单各自时点当场复算**，**引用前请复算**。
