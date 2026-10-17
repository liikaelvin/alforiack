# 实施：清管理员硬余党 5 处 ＋ 注释余党 8 处锚注（fix-admin-residue）

任务：`admin-residue`。写域＝`app/src/**`、`app/dist/**`、本报告、`_tmp/fix-admin-res/**`。
判据（动手前冻结）：`app/reports/fix-admin-verify.md` §③ 列出的**硬余党 5 处**＋**注释余党 8 处**；
口径（所有者 2026-10-15）：**管理员不是身份，不是权限等级**；`落地顺序.md` L305「**飞升即堕落**：管理员不是更高的权限，**他不在她的世界里**」。
约束：①只清口径不删能力；②≤80 行；③**旧注释不删**，只在旁边加锚注（写明「原为权限层口径，现为飞升即堕落，2026-10-15 所有者裁定」）。
node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记作 `$n`）。cwd＝workspace 根（除注明）。

## ① 硬余党 5 处：逐处「文件＋行号＋原句＋为何算＋怎么清」

「为何算」＝该行**字面量本身**仍是权限分层/身份（`PermissionTier`／`TIER_RANK`／`side: '管理员层'`）且原行未改口径。

| # | 文件 | 改前行号 | 改前原句（照抄） | 为何算硬余党 | 最小改（改后） |
|---|---|---|---|---|---|
| 1 | `app/src/types/security.ts` | L23 | `export type PermissionTier = 'user' \| 'admin' \| 'developer';` | 枚举名/值把三个字面值读成**三个身份档** | 枚举**保留**（自检钉住字面值）；**新增状态/事件口径**：`AscensionState = '未飞升' \| '已飞升(堕落)'`，并给 `PermissionMark`／`AuthorityGrant` **加 `ascensionState` 字段**；该行加行尾锚注 |
| 2 | `app/src/core/authority/permissions.ts` | L26 | `export const TIER_RANK: Readonly<Record<PermissionTier, number>> = { user: 1, admin: 2, developer: 3 };` | **有序数字**＝把「管理员」读成比使用者**高一级的权限刻度** | 改为 `TIER_ORDER: readonly PermissionTier[]`（**阶段/状态序，非权限刻度**）＋ 新增 `TIER_STATE`（档 → 飞升状态）＋ `ascensionStateOf()`；`requireTier()` 由 `TIER_RANK[a] < TIER_RANK[b]` 改为 `TIER_ORDER.indexOf(a) < TIER_ORDER.indexOf(b)`（**判据方向、拒绝码不变**） |
| 3 | `app/src/core/protection/registry.ts` | L122 | `side: '管理员层',`（`mark_verification` 条目） | 登记项把「管理员」当**一层**分栏 | 字面值**保留**（自检 L106–L108 机械断言）；**新增可机检的状态映射** `SIDE_ASCENSION_STATE`（`'管理员层' ⇒ '已飞升(堕落)'`）＋ `SideAscensionState`，该行加行尾锚注 |
| 4 | `app/src/cli/stage8.ts` | L59 | `grants: readonly { subject: string; tier: 'user' \| 'admin' \| 'developer'; issuedBy: string }[];` | **夹具输入形状**里 `tier` 只有权限档位、无状态字段 | 输入形状**加 `ascensionState`**（状态字段；`tier` 保留作旧档位名）；伪造标记按**状态/事件**构造（`ascensionState: '已飞升(堕落)'`） |
| 5 | `app/selfcheck/check-stage8.mjs` | L107 | `record.protectionRegistry.mechanisms.find((item) => item.id === 'mark_verification')?.side === '管理员层'` | 自检**把「管理员层」当栏位断言**（同口径余党） | **不在本任务写域**（`app/selfcheck/**` 未授权）⇒ **未改**。改法：`side` 字面值不改名，另加状态字段（已由 #3 的 `SIDE_ASCENSION_STATE` 提供机检口径）；该件属收尾批量改。 |

**清后回查（自写仪器，非只信清单）**：`_tmp/fix-admin-res/residue.mjs` ⇒ 我另找 2 处**未入清单**的同向旧句一并处理：
`app/src/core/safety/index.ts` L8「**不管**：**权限**（权限归**管理员层／开发者层**；…）」、
`app/src/core/safety/rules.ts` L7「★ **不导入权限**——权限属管理员层／开发者层」——**该两处也已加锚注**（旧句保留）。

## ② 注释余党 8 处：逐处行号＋原句（旧句保留）＋锚注落点

锚注文字统一含：**原为权限层口径，现为飞升即堕落，2026-10-15 所有者裁定**。行号＝**改后**行号（锚注＝旧行相邻行或行尾）。

| # | 文件 | 旧句行号→改后 | 原句（照抄，未删） | 锚注落点（改后行号） |
|---|---|---|---|---|
| 1 | `app/src/types/security.ts` | L2→L2 | `* security.ts —— **安全层 / 管理员层 / 开发者层**的形状(阶段 8;纯类型)` | L3 行下锚注 |
| 2 | `app/src/core/authority/permissions.ts` | L2→L2 | `* core/authority/permissions.ts —— **权限**(管理员层／开发者层;阶段 8)` | L3 行下锚注 |
| 3 | `app/src/core/authority/permissions.ts` | L5→L5 | `*    权限属**管理员层／开发者层**——阶段 8 三件**并列、不是包含**。` | L6–L7 行下锚注 |
| 4 | `app/src/core/authority/index.ts` | L11→L11 | `* - **权限归管理员层／开发者层**:阶段 8 三件**并列** ⇒「安全层」**不管权限**;` | L11 行下锚注 |
| 5 | `app/src/core/authority/index.ts` | L13→L13 | `*   **飞升**(管理员层:权限链顶端的操作)与**墓碑**。` | L14–L15 行下锚注 |
| 6 | `app/src/core/authority/ascension.ts` | L2→L2 | `* core/authority/ascension.ts —— **飞升**(管理员层;产物＝墓碑)(阶段 8)` | L3–L4 行下锚注 |
| 7 | `app/src/core/protection/registry.ts` | L10→L10 | `* 每条登记项带一个**可机检**的 \`side\`:**安全层** ／ **管理员层** ／ **开发者层** ／ **未载**。` | L10 行下锚注 |
| 8 | `app/src/cli/stage8.ts` | L3→L3 | `* cli/stage8.ts —— **阶段 8 场景运行器**(安全层 / 管理员层 / 开发者层;可判部分)` | L4 行下锚注 |
| 附 | `app/src/core/safety/index.ts` L8→L8、`app/src/core/safety/rules.ts` L7→L7 | 同上两处同向旧句 | 各加行下锚注（清单外，主动登记） |

**旧注释一字未删**：上表 8 处（＋附 2 处）原句改后仍在；`residue.mjs` 逐行复扫 ⇒ 硬余党 **0**（负控制：注入改前 `TIER_RANK` 行 ⇒ 报出硬余党 1 ⇒ 检查有效）。

## ③ 回归（我自跑，原样退出码；全部在**最后一次改完之后**跑）

| 命令（cwd＝workspace 根，除注明） | 退出码 | 尾行原文 |
|---|---|---|
| `$n app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json`（构建 dist） | **0** | （无输出；`BUILD_EXIT=0`） |
| `$n app/selfcheck/check-code-health.mjs`（cwd=`app`） | **0** | `PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`；`①…越线=[]`；`②…债额=3;新超线=[];陈旧例外=[]` |
| `$n app/selfcheck/check-stage8.mjs` | **0** | `[selfcheck-stage8] 29/29 通过`（`FAIL` 行数=0） |
| `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[]…}` ⇒ **failed＝0** |
| `$n app/selfcheck/check-dist-sync.mjs`（动过 dist） | **0** | `[dist-sync] PASS —— 一一对应=true`（源 141／js 141／d.ts 141／map 141） |
| `$n _tmp/fix-admin-res/residue.mjs`（清后复扫） | **0** | `[residue] 硬余党=0`；`负控制:注入旧 TIER_RANK 行 ⇒ 报出硬余党=1 ⇒ 有效` |
| `$n _tmp/fix-admin-res/behavior.mjs`（能力回归，读 dist） | **0** | `[behavior] 共 17 条;不通过 0` |
| `$n app/dist/cli/stage8.js --fixture app/selfcheck/fixtures/stage8-scenario.json --out-dir _tmp/fix-admin-res/out4` | **0** | `[stage8] …绕过尝试 6 条(全被拒=true)`；`排他闸门:开发模式生效时正常模式=normal-mode-forbidden-in-developer` |

**能力仍在（`behavior.mjs` 逐条读数，非推断）**：`requireTier('admin','developer').allowed=false`（码 `tier-too-low`）、`requireTier('developer','admin').allowed=true`、
未入表标记 `verifyMark=forged-permission-mark`（入表⇒放行）、`withGate` 首次 `gate-opened`／复用 `capability-already-used`、`attemptDirectArchiveWrite.written=false`、未导出原始写入口、`tombstoneHash` 两次相同。

## ④ 指纹（sha256 前 16 位，自算；字节／行）

| 文件 | sha256_16 | 字节 | 行 |
|---|---|---|---|
| `app/src/types/security.ts` | `53E68A22E35B73A0` | 5822 | 111 |
| `app/src/core/authority/permissions.ts` | `46528FCC4645FFA7` | 9003 | 159 |
| `app/src/core/authority/index.ts` | `C43FCF2EC02E29F6` | 1953 | 24 |
| `app/src/core/authority/ascension.ts` | `3CF45B85E651E5FC` | 2546 | 49 |
| `app/src/core/protection/registry.ts` | `209784EB7AF76174` | 10190 | 180 |
| `app/src/core/protection/index.ts` | `EB0D0F0DFB215057` | 1051 | 30 |
| `app/src/cli/stage8.ts` | `6F34369A6AF04DB9` | 17790 | 308 |
| `app/src/core/safety/index.ts` | `34A59038143452E7` | 1099 | 18 |
| `app/src/core/safety/rules.ts` | `04334DCDF0D9745B` | 3194 | 74 |

本报告指纹：`sha256_16(自算)`＝见文末自指行（覆盖**前 74 行**，不含本行）。

## ⑤ 未决项 / 风险（**不由我断言"无影响"**，交复核）

1. **selfcheck 那处同口径余党未清**：`app/selfcheck/check-stage8.mjs` L106–L108／L182 仍以 `'管理员层'` 字面值作机械断言，**不在本任务写域** ⇒ 未改；`side` 字面值因此仍留下，只加状态映射（`SIDE_ASCENSION_STATE`）。
2. **`'admin'` 字面值未改名**：`tier` 旧档位名保留（自检钉住）；语义已由 `ascensionState`／`TIER_STATE` 承载。
3. **`verifyMark` 未把 `ascensionState` 纳入比对**：标记比对仍是 `subject+tier+issuedBy`（与旧行为一致，未动判据）；`ascensionState` 目前是**留档/状态字段**，不是新判据 —— 是否纳入属口径决定，**待复核裁定**。
4. **`stage8.ts` 诊断行措辞**：`[stage8] 飞升两次墓碑哈希=${ascensionA === ascensionB ? '逐字节相同' : '不同'}` 打的是**对象引用比较**（两对象恒不等）⇒ 该行**恒打「不同」**，与 `check-stage8`「两次产出逐字节相同」实际结论相左。此措辞**不是我本轮引入**（本行原样未动，不在 8 处锚注清单内）⇒ **仅登记，未改**（改它需与自检/留档同批）。
5. **写域限制**：`app/selfcheck/**`、`app/data/**` 未授权 ⇒ 未改；`app/data/stage8-*.json` 仍是 2026-10-15 旧留档（`check-stage8` 用它做 2.1 断言，本轮读得 29/29 通过）。
6. **写域外副产物 1 处（如实申报）**：`app/data/code-health.json` 被 `check-code-health.mjs` **按自身设计重写**（该脚本把读数落盘到该路径，是回归命令的固有副作用）。我未手工编辑它；重写后 `sha256_16`＝`FBCCF66CCC741EF8`／2151 B，读数＝`①越线=[]`、`②债额=3;新超线=[]`、`③命中=[]`、`④命中=[]`、`⑤违例=[]`、`⑥写入口=5`。**不在授权写域内 ⇒ 登记待复核处置。**
7. 本任务清单所列「5 处硬余党」中，第 5 处（自检）**无法在本写域内清除**；实际清掉的是**代码侧 4 处**＋清单外 2 处注释锚注。

<!--FINGERPRINT_DEF: sha256_16(自算)=sha256 前 16 位十六进制大写; 覆盖范围=**前 74 行**（不含本行）；本件读数：前 74 行＝`D94B3EDD95479A01`（引用前按同法复算；整件随本行自指而变，整件值不写死） -->
