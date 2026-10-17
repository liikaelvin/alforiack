# 统一重建 dist ＋ 总闸 ＋ 单跑易红件（第九道）rebuild-gate9

本单只做构建与总闸：统一重建 app/dist、跑总闸、单跑两个易红件（check-variable-classes／check-citations）。
本单不改 src/、不改 selfcheck 脚本、不改数值、不新增写入口；**红则只报不改**（本次总闸有 1 红，见 §2）。

## 1. 口径与命令（逐字，cwd＝工作区根）
捆绑 Node（记作 `$n`）：C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
1. 构建：`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
2. dist 一一对应：`& $n app/selfcheck/check-dist-sync.mjs`
3. 总闸：`& $n app/selfcheck/check-all.mjs`
4. 易红件单跑：`& $n app/selfcheck/check-variable-classes.mjs`；check-citations 的 ROOT 口径见 §5
日志／清单留档：_tmp/rebuild-gate9/ 下 tsc.log、check-all.log、time-sweep.log、varclass.log、citations.log、dist-before.txt、dist-after.txt

## 2. 读数（本单实跑，2026-10-16 22:16:26–22:18）
| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | **0** | 零诊断（tsc.log **0 行**），22:16:26→22:16:29 |
| check-dist-sync.mjs | **0** | 源 .ts=260；dist .js=260／.d.ts=260／.js.map=260；一一对应=true |
| check-all.mjs | **1** | total=113 passed=93 **failed=1** skipped=19；failures=[check-time-sweep.mjs code=1] |
| check-time-sweep.mjs（单跑复核） | **1** | 判据 **6/8**：PASS ①②⑤⑥⑦⑧；**FAIL ③**（参数清单.md 正文哈希 8a4cfde65c2f≠底本 7c0ee1f27723）；**FAIL ④**（参数清单.md L316／L967／L971 标注引文与该行原文对不上） |
| check-variable-classes.mjs（单跑） | **0** | mixed=**0**；NEGCTL 4/4 ok；D_ROSTER n=13 |
| check-citations.mjs（单跑，ROOT＝镜像沙箱） | **0** | total=1467 exact=**970** **lineoff=186** textmismatch=0 undecided=311（两次跑，见 §5） |

- 总闸汇总行（逐字，skipList 已截断）：
```
[check-all] {"total":113,"passed":93,"failed":1,"skipped":19,"exit":1,"failures":[{"file":"check-time-sweep.mjs","code":1,"error":""}],"skipList":[{"file":"check-all.mjs",...
```
- 两个易红件与总闸的关系：check-citations.mjs **在 skipList 里**（含写操作）⇒ 总闸读数**不含**它；check-variable-classes.mjs **不在 skipList**，它在总闸内也判 0（其退出码只反映「负控制／源件缺失」，**不反映混列条数**，故仍须看它 stdout 的 mixed=0）。

## 3. 产物确认（本单写域 app/dist/**）
tsc 退出 0 后：dist 文件 **771→780（+9，无删除）**，新增恰为本批前置单 miss-world8 的三件源的核心产物（civ-rooms／library-status／orthogonal-sides 各 .js／.d.ts／.js.map）。
构建窗口内 dist 下 **780 件 mtime 全部落在本次窗口**＝全量重发；窗口内 app/src/** 未被本单改动（本单只写 app/dist、app/reports/rebuild-gate9.md、_tmp/rebuild-gate9/）。

## 4. 与上一道对比（只报数字）
简报载 **112／94／0**；rebuild-gate8 载 **111／93／0／18**；本次 **113／93／1／19**（对 gate8：total＋2、passed 持平、failed＋1、skipped＋1）。
app/selfcheck/*.mjs 计数 **113**＝check-all 的 total；93＋1＋19＝113 闭合。

## 5. 未决项（只报不修）
- **唯一的红＝check-time-sweep（③④）**。可核事实：该脚本按其头注只读根目录 *.md 正文与 _tmp/time-cleanup/snapshot 底本，**脚本内无 dist 字样**；参数清单.md 的 mtime＝22:12:32，早于本单最早写入（报告骨架 22:14）。**因果归属不由本单裁**，只报读数与事实。
- check-citations.mjs 的输出路径固定为 <ROOT>/app/reports/citation-audit.md，**不在本单写域**；为不改动真件，本单以镜像沙箱为 ROOT 跑（_tmp/rebuild-gate9/cite-root：根顶层条目／team／app 除 reports 外均以 junction 或硬链接指向真件，app/reports 为 22:15 快照）。真件 app/reports/citation-audit.md 的 mtime 仍为 22:13、**未被本单改写**。沙箱检索面（app/reports＋team，629 件）与真件同源，但 reports 是快照 ⇒ lineoff=187 的口径为「快照时点」。
- 沙箱两次跑（22:17 与 22:20，后者已含本报告）：969／187 → **970／186**（total 均 1467）。漂移原因（可核）：本器每跑一次都把上一版 citation-audit.md（279KB，本身含大量引用）一并扫入，并在被引文件上做判定，故读数在 ±1 量级自漂。**本报告在其中贡献 0 条**（对沙箱成品 grep rebuild-gate9.md 命中 0）。
- 参考：真件里上一版审计（22:13，他人跑）自载 1442／948／186／0／308 —— 与本单沙箱读数同量级、**非同一次跑**，本单不据此作任何比较结论。
- 本报告**不含「文件.md ＋ 行号 ＋ 引文」型引用**（§2 的文件名一律不加反引号），故 check-citations 的条目数不因本报告变化。
- 构建**不清 outDir**（tsconfig.build.json 无 clean），源被删则产物残留，仍只靠 check-dist-sync 的孤儿口径兜；本单无权自改构建配置。check-dist-sync 只核名字一一对应，**不查内容新旧**。
- 本单未做任何「无损失／不影响别处／等价」断言——那属核验方。

## 6. 指纹
SEAL 口径沿用 rebuild-gate2..gate8（已按其值反推复现验证）：**SEAL 整行删除后全文的 sha256**，可离线复算。
SEAL = 29c5af5c447ebdc01defb9f17a26d935bbec018a4b24513ab6fe94ae9c849779  （本行之外全文 sha256；该输入 5501 B／49 行）
