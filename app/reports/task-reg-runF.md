# task-reg-runF —— 入账本轮 ＋ 刷新一页（档案官）

- 单号：`reg-runF`｜run：「修两处红＋补《UI 计划》＋未见两组＋重建＋入账」｜角色：档案官（团队唯一旧资产入口与台账维护者）
- 性质：**只入账、只追加、只登记指针**；未改被入账件一字；**未新增写入口**（`WRITE_ACTIONS` 实读仍恰 **5** 条）；**未放宽任何判据**；未自建 `dist`；未碰他单写域；**未命中凭据类内容**。
- 骨架先落盘、后填（本条即填充后的终稿）。

## ① 被入账件（本单当场复算：`bytes`／`wc -l`／`sha256_16`）
| 件 | 值 |
|---|---|
| `app/reports/fix-red2.md`（修两处红） | **11501**／**95**／`c63465a77b5ab5a4` |
| `app/reports/rebuild-gate10.md`（重建第十道） | **4988**／**48**／`446a681d85d9768f` |
| `app/reports/ui-plan-verify.md`（核验） | **5453**／**42**／`45e6758410a94291` |
| `team/spec-ui-plan.md`（被检件） | **12747**／**99**／`ad36bff7ea5b7a6b` |
| `app/reports/impl-miss-safety7.md` ＋`check-miss-safety7.mjs` | **14570**／**82**／`264b0b83333d3397`；**13191**／**131**／`2e52e9d8af6e887d` |
| `app/reports/impl-miss-mem8.md` ＋`check-miss-mem8.mjs` | **14627**／**145**／`71d711059f319787`；**5927**／**58**／`04efc1049947497c` |

## ② 两处红（转登各件自陈，不采信自检；本单另自跑单件读数见 ③）
- **owner-attribution：转绿**。7 条位置化白名单规则 ＋ **12 行逐行登记例外**；原有两条判据（引号引文／`文件:行` 指针）**原样保留**；4 条控制全真；可疑 **79 → 0**。**初跑读数**＝全库 **629** 件／标记 **485**／可指到 **406（83.7%）**／可疑 79 行。**界限**：载言式标记只证「记号后即内容」、不证逐字；「只登记」词面可能放行真归因 ⇒ 不下「无漏报」。
- **time-sweep：③ 转绿、④ 仍红（7/8）**。④ 卡在**写域外三行标签**：`参数清单.md` **L1108–L1110** 写死 `L316／L967／L971`，与所引原话现址 `L340／L991／L995` 不符；该件镜像三态＝只改检件 `TARGETS` ⇒ ② FAIL／只改标签 ⇒ ② 反报「多 340／991／995」／**两处一起改 ⇒ exit 0** ⇒ **只改检件必二选一失真**；**判据未放宽**（`TARGETS` 保持旧值）。**修法唯一、由该件持有者改**，本单只登记。

## ③ 本单自跑读数（非转抄，均在最终改动之后）
| 命令（cwd＝工作区根） | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-all.mjs` | **1** | `{"total":116,"passed":96,"failed":1,"skipped":19,"exit":1}`；唯一 failure＝`check-time-sweep.mjs`（日志 `_tmp/reg-runF/check-all.log`） |
| `"$n" app/selfcheck/check-owner-attribution.mjs .` | **0** | `OWNER-ATTRIB files=637 marked=499 traceable=461 whitelisted=28 exception=10 suspect=0`（本报告落笔前的同一命令＝`marked=498 traceable=460`；`bareSuspect=484` 脚本自注「仅对照」） |
| `"$n" app/selfcheck/check-time-sweep.mjs` | **1** | `判据=7/8 通过；冲突行=129；文件=26` |
| `"$n" app/selfcheck/check-variable-classes.mjs .` | **0** | `VERDICT mixed=0 negativeControls=4/4 exit=0`；`D_ROSTER n=13` |
| 写入口只读复算（`ui-api.ts` L100 ∥ `WRITE_ACTIONS`） | — | 实读 **5** ⇒ **仍恰 5 条** |

## ④ 修改（四件）／新增
- `team/theory-ledger.md`：末尾**追加整条 `T-414`**（编号＝读末号 `T-413`＋1；纯追加，改前 **1316432** B／**7654** 行／`c0e9d750aa3b3a85` ⇒ 改后 **1326819** B／**7676** 行；`cmp -n 1316432` ⇒ `PREFIX-INTACT=YES`；备份 `_tmp/reg-runF/bak/theory-ledger.md.pre`）。
- `team/write-log.md`：本行 **`B-448`**（编号＝读末号 `B-447`＋1；写后回读该行在位；改前 **1005820** B／**769** 行／`35fb2d875d6a6482` ⇒ 改后 **1013361** B／**771** 行；`PREFIX-INTACT=YES`；备份 `_tmp/reg-runF/bak/write-log.md.pre`）。
- `team/INDEX.md`：§2 机器段三步（`--check` → 写盘 → 再 `--check`）**三 `exit` 全 0、末次「段内容不变（已幂等）」**；`ledgerHeadings=rows` **581**（追加前 580；`T` 组 **411**）；自写复核 `_tmp/reg-runF/check-index.mjs` ⇒ `BEGIN=1 END=1 pre_intact=true(96488B) suf_intact=true(4047B) seg_changed=true`、`exit 0`；改前 **192171** B／**828** 行／`cbaea2f7004987ce` ⇒ 改后 **192599** B／**829** 行／`81354d0126c7fed7`。
- `app/reports/owner-return-brief.md`：**只替换档案官自有块**（页首「本页刷新」行 ＋ §一新增第 **47–51** 件（件数 46→**51**，行 51 条）＋ §二新增 `reg-runF` 批注 ＋ §三总闸读数改本单自跑值）；改前 **27060** B／**88** 行／`7f73d0786e5cb867` ⇒ 改后 **31985** B／**95** 行／`d48887e3efc97f01`（写入前当场复算；其后未再改该件）。
- 新增：本报告 ＋ `_tmp/reg-runF/**`（四件改前备份 `bak/**`＋读数 `check-all.log`＋自写复核 `check-index.mjs`）。

## ⑤ 证据合约（本单自跑，于最终改动之后）
```
$ test -s app/reports/task-reg-runF.md ; echo rc=$?   ⇒ ARTIFACT_OK / rc=0
```

## ⑥ 残留（照登，不代裁）
① `check-time-sweep.mjs` 一红未消（④ 卡写域外三行标签）；② `fix-red2` 自陈两处措辞界限 ⇒ 不下「无漏报」；③ `ui-plan-verify` 三例偏差（行数口径 99↔100／引用计数 41↔35／写入口覆盖 4/5，上限未破）只登记；④ **第十二批两组无独立核验件** ⇒ 引用／数值／写入口三类判据**未经独立复核、不下通过结论**；⑤ **接线层未闭**（六件新源无消费方／调用点）；⑥ `check-owner-attribution` 的 `files` 数随扫描面变化（含本页与本报告自身）⇒ 只作时点读数；⑦ **跳过 19 项 ≠ 通过**；⑧ 超行数与行数口径（`wc -l` ↔ `split('\n')`）沿用历批待一次认账；⑨ 待所有者条目仍全部未拍（解释权在所有者）；⑩ 账本一改行号即漂，**引用前复算指纹与行号**。
