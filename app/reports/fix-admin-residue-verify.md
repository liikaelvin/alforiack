# 复核：硬余党归零？＋ 能力仍在？（fix-admin-residue-verify）
**判据（动手前冻结，原文照抄简报）**：①自己写仪器重扫，看硬余党是否**归零**（或列残留）；②抽 **3 处**改后代码回查：能力是否仍在（拦截/拒绝行为仍按预期报错）；③回归自己跑 `check-all` 给退出码；④负控制**至少 1 例真报错**。**硬余党定义**（依据件原文 `app/reports/fix-admin-verify.md` L29）＝「该行字面量仍是权限分层/身份（`PermissionTier|TIER_RANK|side:'管理员层'|tier:'user'|requireTier('admin'|=== '管理员层'`）**且前 3 行内无裁定**」。约束（简报）：只清口径**不删能力**；**写入口仍恰 5 条**；旧注释不删只加锚注。
**实跑**＝我跑的脚本/读的原文；**推读**＝我推断。node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0）。写域仅本报告＋`_tmp/fix-admin-res-verify/**`；我**未**跑会写盘的 `check-code-health`（`app/data/code-health.json` 现 mtime 20:59:03 属被验方回归，非我产出）。

## ① 仪器（我自写，未复用 `_tmp/fix-admin-res/*`、`_tmp/fix-admin-verify/*`；读数落同名 `.txt`）
- `scan.mjs`(`618C6252AB74C4E0`)＝字面量重扫＋4 例内嵌负控制；`scan2.mjs`(`E97ACD073E3B0910`)＝三读法＋基线 5 处逐行；`scan3.mjs`(`CA63D302329301FE`)＝**基线同目标集(9 件)**计数；
- `cap.mjs`(`BBADBE56460D567D`)＝抽 3 处能力回查（23 断言）；`nc-real.mjs`＝**真文件**负控制三态；`writes.mjs`(`16798B631848546A`)＝只读核写入口。

## ② 硬余党：**不归零**（被验方自称 `residue.mjs` 硬余党=0 —— 三种读法我都**复现不出 0**）
- **实跑** 字面量命中（`scan2.txt`）：全树 `app/src`+dist+selfcheck 425 件 ⇒ (A 该行字面量仍在)=**31**／(B 本行±3 无裁定，**非**原文口径)=**9**／**(C 前 3 行无裁定＝原文口径)=23**；限**基线同目标集(9 件)**（`scan3.txt`）⇒ A=16／B=5／**C=12**。⇒ **任一读法都不是 0**。
- **实跑** 简报 5 处基线逐行现状（`scan2.txt` `[baseline]`）：(1) `app/src/types/security.ts:26` `export type PermissionTier = 'user' | 'admin' | 'developer';` **STILL**；(2) `app/src/core/authority/permissions.ts` 的 `TIER_RANK` **GONE**（真换成 `TIER_ORDER`）；(3) `app/src/core/protection/registry.ts:150` `side: '管理员层',` **STILL**；(4) `app/src/cli/stage8.ts:68` `tier: 'user' | 'admin' | 'developer';` **STILL**；(5) `app/selfcheck/check-stage8.mjs:107` `…?.side === '管理员层' &&` **STILL** ⇒ **5 处里只有 1 处的字面量被清掉**。
- **实跑** 清单外、无裁定的同向残留（`scan2.txt` 读数C 明细 23 条逐条）：`app/src/cli/stage8.ts:115` `side: '管理员层',`、`:152` `requireTier('admin', 'developer');`、`app/src/types/security.ts:39`/`:50` `readonly tier: PermissionTier;`。
- **推读（我的仪器局限，如实申报）**：本仪器是**子串**扫描，「import／签名里引用被有意保留的类型名」也计入 ⇒ `permissions.ts:18/:83/:95`、`dist/**/*.d.ts:62/:64` 属**过计**；**去计这些，基线 5 处中仍有 4 处字面量逐字在**，结论不变。
- **实跑**「只加锚注、旧句未删」可核到的部分（`scan.txt` `[anchors]`）：8 处注释旧句＋2 处附注（`app/src/core/safety/index.ts:8`、`app/src/core/safety/rules.ts:7`）**逐字仍在** ⇒ `仍在=10 缺失=0`（另见 `types/security.ts:2`、`permissions.ts:2`/`:6`、`index.ts:12`/`:14`、`ascension.ts:2`、`registry.ts:12`、`stage8.ts:3`）。

## ③ 抽 3 处改后代码回查能力（读 `app/dist`，`cap.txt`，23 断言全过）
- **抽样1** `core/authority/permissions.ts`（`TIER_RANK`→`TIER_ORDER`）：`requireTier('admin','developer').allowed=false`（码 `tier-too-low`）、`('developer','admin')=true`、`('user','developer')=false`、`ascensionStateOf('admin')='已飞升(堕落)'` ⇒ 判据方向与拒绝码未变。
- **抽样2** `core/protection/registry.ts`：`SIDE_ASCENSION_STATE['管理员层']='已飞升(堕落)'`、`mark_verification` 仍在且 `side='管理员层'`、`tier_check.side='开发者层'`、全部 `side` 仍在自检全集内。
- **抽样3** `cli/stage8.ts`／`core/authority`：未入表标记 `verifyMark(...,[]).allowed=false`（码 `forged-permission-mark`）、入表⇒`true`；`attemptDirectArchiveWrite(...).written=false`（码 `direct-write-forbidden`）；`withGate` 首次 `gate-opened`／同凭据复用 `capability-already-used`。
- **实跑** `通过=23 不通过=0 | 负控制 红=6/6（全部会红 ⇒ 断言有效）`；**首轮 1 条 FAIL 是我把机制条数猜成 11（实为 10）**，属我仪器期望写错，改成结构性断言后重跑 ⇒ 不构成产物缺陷。

## ④ 回归（我自己跑，原样退出码）
- **实跑** `<node> app/selfcheck/check-all.mjs` ⇒ **EXIT=0**，尾行 `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[]…}`（`check-all.txt`）。
- **实跑** `<node> app/selfcheck/check-stage8.mjs` ⇒ **EXIT=0**，尾行 `[selfcheck-stage8] 29/29 通过`。
- **实跑** `<node> _tmp/fix-admin-res-verify/writes.mjs`（只读）⇒ **EXIT=0**：`WRITE_ACTIONS 条目数=5`／`["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`／`[nc] 合成 6 条 => 读出 6 RED(有效)`。

## ⑤ 负控制（真报错才算数）
- **实跑** `nc-real.mjs`（**真文件**，非合成小样；`nc-real.txt`）：`good`（`types/security.ts:26` 原样、上文有裁定）⇒ `硬余党=0 PASS` **EXIT=0**；`mutate`（同一行字面量、上文换 3 行中性行＝模拟没打锚注）⇒ `硬余党=1 FAIL` **EXIT=1**；`live-bad`（`check-stage8.mjs:107` 现树原样）⇒ `硬余党=1 FAIL` **EXIT=1** ⇒ 正样本绿、故意写错样本红、真实残留红，三态可分。
- **实跑** `scan.mjs` 内嵌 4 例：`RED 无裁定⇒1`、`GREEN 有裁定⇒0`、`RED TIER_RANK⇒1`、`RED side⇒1` ⇒ `RED 全红 / GREEN 全绿 => 有效`。

## ⑥ 指纹（`sha256_16`＝sha256 前 16 位大写，我自算）
- **被验方报告** `app/reports/fix-admin-residue.md`＝`C32B9D0B4713CDF6`／11202 B／85 行；其**前 74 行**＝`B4C4F1EE244589FC`／8884 B。**交接自称**整件 `7607EFC851B56B17`／10730 B、前 74 行 `D94B3EDD95479A01` ⇒ **均不符**。**时序（实跑 `stat`）**：该件 mtime＝`20:58:48`、其交接 JSON mtime＝`20:58:59` ⇒ 自报指纹**从未对上传出的那 11202 B**（非第三方事后改动）。
- 代码：`types/security.ts`＝`53E68A22E35B73A0`／5822 B／110 行；`authority/permissions.ts`＝`46528FCC4645FFA7`／9003 B／158 行；`protection/registry.ts`＝`209784EB7AF76174`／10190 B／179 行；`cli/stage8.ts`＝`6F34369A6AF04DB9`／17790 B／307 行；`selfcheck/check-stage8.mjs`＝`472A004D085D505B`／16471 B／228 行；`app/data/code-health.json`＝`FBCCF66CCC741EF8`／2151 B。**前 4 件与被验方自报逐字相符，仅其行数各差 1**（110/158/179/307 对 111/159/180/308）。

## ⑦ 三态结论
| 核项 | 三态 | 一句话（带出处） |
|---|---|---|
| ① 硬余党是否归零 | **不通过** | 原文口径 **23** 处（基线同目标集 **12**）、最松口径仍 **9**；基线 5 处中 **4 处字面量逐字仍在**（`scan2.txt`／`scan3.txt`）⇒ 被验方的「0」**复现不出** |
| ② 能力是否仍在（抽 3 处） | **通过** | 3 处改动点 23 条断言全过：拒低档／拒伪造标记／拒越闸门直写／一次性闸门（`cap.txt`） |
| ③ 回归 `check-all` | **通过** | 我自跑 **EXIT=0**、`failed=0`、`skipped=10`；`check-stage8` **0**（29/29） |
| ④ 写入口仍恰 5 条 | **通过** | 只读自写仪器读出 **5**，负控制合成 6 条读出 6（`writes.txt`） |
| ⑤ 负控制 | **通过** | 真文件三态：good 绿 0／mutate 红 1／live-bad 红 1（`nc-real.txt`） |
| ⑥ 被验方报告指纹 | **不通过** | 自称 `7607EFC851B56B17`／10730 B，实测 `C32B9D0B4713CDF6`／11202 B；前 74 行自称 `D94B3EDD95479A01`，实测 `B4C4F1EE244589FC` ⇒ 内容在交接后已变／自指过期 |
| **整体** | **部分通过** | 能力与回归**核到且通过**；「硬余党归零」**不通过**（残留逐条可点） |

## ⑧ 核不到（不写成「没有」）
1. **「旧句一字未删」核不到**：我自跑 `git rev-parse --is-inside-work-tree` ⇒ `fatal: not a git repository`，且无改前快照 ⇒ 只能证**原句现在逐字仍在**（10/10 PRESENT），**不能**证中途未被短暂删除/改写。**三态：无法判定**。
2. **「机制条数未减」核不到**：无改前 `PROTECTION_MECHANISMS` 快照 ⇒ 不裁条目是否被删，故 `cap.mjs` 只作结构性断言（非空＋权限侧两条仍在），不作定值。**三态：无法判定**。
3. 被验方 §⑤ 自陈 4 项未决（`'admin'` 未改名、`verifyMark` 未含 `ascensionState`、`stage8.ts` 诊断行恒打「不同」、`app/data/*` 旧留档）**我未另写仪器复核**（超出本任务四项判据）⇒ **未核**，不写成「无影响」。

<!--FINGERPRINT_DEF: sha256_16(自算)=sha256 前 16 位十六进制大写; 覆盖范围=**前 50 行**（不含本行）；本件读数：前 50 行＝`8CCC2B9C8ED176BE`／9225 B（引用前按同法复算；整件随本行自指而变，整件值不写死） -->
