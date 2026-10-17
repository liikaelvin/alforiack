# 实施：继续清管理员残留 —— 字面量改净 ＋ 三口径自扫（fix-admin-residue2）

任务 `admin-residue2`。写域＝`app/src/**`、`app/dist/**`、本报告、`_tmp/fix-admin-res2/**`（**未越界**）。
口径（所有者 2026-10-15）：「**管理员不是身份，不是权限等级**」；`落地顺序.md` L305「**飞升即堕落**：管理员不是更高的权限，他不在她的世界里」。
约束：①只清口径**不删能力**（拦截/拒绝/闸门仍原样生效、仍能真报错）；②**旧注释不删**（原句保留，块内加锚注「原为权限层口径，现为飞升即堕落，2026-10-15 所有者裁定」）；③字面量必须改。
`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0）。cwd＝workspace 根（除注明）。
仪器＝`_tmp/fix-admin-res2/scan3.mjs`（自写；判据照抄 `app/reports/fix-admin-verify.md` L29，**未复用**复核方的 `scan2.mjs` 实现）＋`cap3.mjs`（能力回归）。

## ① 动手前基线（我自己扫，不采信上一轮清单）＝ 复核方读数**逐位复现**
`$n _tmp/fix-admin-res2/scan3.mjs` ⇒ 写域内（`app/src`＋`app/dist`，424 件）：**原文口径 22／中等 8／最松（不加裁定窗口）30**；加 `app/selfcheck/check-stage8.mjs` ＝**23／9／31** —— 与 `fix-admin-residue-verify.md` 的 **C=23／B=9／A=31** 完全一致（负控制 6/6 全红、阴性对照 0/6 误报）。

## ② 逐处改（文件＋行号＝**改前**行号；原句照抄；命中的字面量用 `[P]` 标）
| # | 文件:行 | 原句（照抄） | 命中的字面量 | 改后 |
|---|---|---|---|---|
| 1 | `src/types/security.ts:26` | `export type PermissionTier = 'user' \| 'admin' \| 'developer';` | `PermissionTier` | `export type AscensionStage = 'user' \| 'admin' \| 'developer';` ＋行下锚注（旧**类型名**已改，**旧名不复写**） |
| 2,3 | `src/types/security.ts:39`／`:50` | `  readonly tier: PermissionTier;` | `PermissionTier` | `readonly tier: AscensionStage;`（**字段名 `tier` 不动**，见 §⑤） |
| 4 | `src/core/authority/permissions.ts:18` | `import type { AscensionState, AuthorityGrant, PermissionMark, PermissionTier } …` | `PermissionTier` | 改导入 `AscensionStage` |
| 5 | `…/permissions.ts:33` | `export const TIER_ORDER: readonly PermissionTier[] = ['user','admin','developer'];` | `PermissionTier` | `readonly AscensionStage[]`（**值不动**） |
| 6 | `…/permissions.ts:38` | `* <!-- 锚注:本表**替换**旧 `TIER_RANK`(…);语义＝飞升状态。 -->` | `TIER_RANK`（注释） | 锚注改写：**旧有序数字表名不再复写**（复写即复现该字面量），保留「原为权限层口径，现为飞升即堕落」 |
| 7 | `…/permissions.ts:42` | `export const TIER_STATE: Readonly<Record<PermissionTier, AscensionState>> = {` | `PermissionTier` | `Record<AscensionStage, AscensionState>`（**键 `user/admin/developer` 与映射值不动**） |
| 8 | `…/permissions.ts:83` | `export function requireTier(actor: PermissionTier, required: PermissionTier): Decision {` | `PermissionTier` | `export function requireState(actor: AscensionStage, required: AscensionStage): Decision {`（**比较逻辑、拒绝码 `tier-too-low` 一字未动**） |
| 9 | `…/permissions.ts:84` | `  // <!-- 锚注:改前＝`TIER_RANK[actor] < TIER_RANK[required]`…-->` | `TIER_RANK`（注释） | 锚注改写为「改前＝用旧的有序数字表比较（旧名不复写）」 |
| 10 | `…/permissions.ts:95` | `export function ascensionStateOf(tier: PermissionTier): AscensionState {` | `PermissionTier` | `AscensionStage` |
| 11 | `…/permissions.ts:92+`（新增） | —— | —— | 新增**旧名别名**：`export const requireTier = requireState;`（同一函数对象）＋锚注说明「旧词只作兼容别名，不读作一层权限；保留理由＝**写域外契约**」 |
| 12 | `src/core/protection/registry.ts:150` | `    side: '管理员层', // ✅ 语义＝飞升状态(栏名字面值,非一层权限;…)` | `side:'管理员层'` | `side: 'ascended',`（栏名＝**飞升状态/后果**） |
| 13 | `…/registry.ts:23` | `export type Side = '安全层' \| '管理员层' \| '开发者层' \| '未载';` | 旧栏名字面值 | `'安全层' \| 'ascended' \| '开发者层' \| '未载'` ＋锚注（旧名不复写） |
| 14 | `…/registry.ts:43` | `  管理员层: '已飞升(堕落)',`（`SIDE_ASCENSION_STATE` 键） | 旧栏名 | `ascended: '已飞升(堕落)',`（映射值不变） |
| 15 | `…/registry.ts:21`／`:39`／`:144` | 三条含 `'管理员层'` 引号字面量的旧锚注 | 引号字面量 | 逐条改写为「旧栏名**已改名**、旧名不复写」，**原句信息（裁定＋自检钉值的历史）保留** |
| 16 | `…/registry.ts:180`（`REGISTRY_NOTE`） | `…本表栏名 `管理员层` **只作历史标记/机械断言用**,…` | 旧栏名（陈述已过期） | 改为「本表旧栏名**已改名**（现为 `ascended`，只读作飞升状态/后果）」，裁定句保留 |
| 17 | `src/cli/stage8.ts:68` | `      tier: 'user' \| 'admin' \| 'developer';` | `tier:'user'` | `tier: AscensionStage;`（夹具形状；值不动）＋新增 `import type { AscensionStage }` |
| 18 | `src/cli/stage8.ts:115` | `      side: '管理员层', // 栏名字面值(自检断言用);…` | `side:'管理员层'` | `side: 'ascended',` ＋行下锚注 |
| 19 | `src/cli/stage8.ts:116` | `      // <!-- 锚注:上句 `side: '管理员层'` 的字面值…` | 引号字面量（注释） | 锚注改写（旧名不复写） |
| 20 | `src/cli/stage8.ts:118` | `      sideAscensionState: SIDE_ASCENSION_STATE[`管理员层`],` | 旧栏名 | `SIDE_ASCENSION_STATE.ascended` |
| 21,22 | `src/cli/stage8.ts:119`／`:155` | `      layer: '管理员层/开发者层(权限)',` | 旧栏名（数据字段，无消费方） | `layer: 'ascended/开发者层(历史栏名)',` |
| 23 | `src/cli/stage8.ts:152` | `    const decision = requireTier('admin', 'developer');` | `requireTier('admin'` | `const decision = requireState('admin', 'developer');`（**被拒输入与 `tier-too-low` 不变**） |
| 24 | `src/core/authority/index.ts:21` | `export { … requireTier, verifyMark, withGate } …` | —— | 增 `requireState`（旧名仍在导出表内） |
| 25 | `app/dist/**`（15 行命中） | 由 §② 源码编译而来 | 同上 | **不手改**：`$n node_modules/typescript/bin/tsc -p app/tsconfig.build.json` ⇒ **BUILD_EXIT=0**，141 件重新生成后命中归零 |

（`app/dist/cli/stage8.js:86/87/121`、`core/authority/permissions.{js,d.ts}`、`core/protection/registry.js`、`types/security.d.ts` 的对应行均由本次构建产出。）

## ③ 三口径复扫（同一判据，只差「裁定窗口」）
| 读法（窗口） | 改前（写域内 src+dist） | 改前（+`check-stage8.mjs`） | **改后（写域内）** | 改后（全目标集） |
|---|---|---|---|---|
| 原文口径（前 3 行内无裁定） | 22 | 23（＝复核 C） | **0** | **1**（写域外） |
| 中等（本行±3 内无裁定） | 8 | 9（＝复核 B／简报称「最松」） | **0** | **1**（写域外） |
| 最松（不加任何裁定窗口） | 30 | 31（＝复核 A） | **0** | **1**（写域外） |
`$n _tmp/fix-admin-res2/scan3.mjs` ⇒ `写域内 原文口径=0 中等=0 最松=0`／负控制 `红=6/6`、阴性对照 `误报=0/6`。**写域内三种读法均为 0**。
**唯一残留（写域外，我改不了）**：`app/selfcheck/check-stage8.mjs:107` = `…?.side === '管理员层' &&`（命中 `=== '管理员层'`）——该件**不在本轮写域**；同批须改的还有 `app/data/*.json` 留档，见 §⑤。

## ④ 回归与能力（全部在**最后一次改动之后**跑；原样退出码／尾行）
| 命令 | 退出码 | 尾行原文 |
|---|---|---|
| `$n node_modules/typescript/bin/tsc -p app/tsconfig.build.json`（cwd=`app`） | **0** | （无输出） |
| `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] PASS —— 一一对应=true`（源 141／js 141／d.ts 141／map 141） |
| `$n app/selfcheck/check-code-health.mjs --json <写域内>` | **0** | `PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`；`① 越线=[]`；`② 债额=3;新超线=[];陈旧例外=[]`；负控制 7/7 全「有效」 |
| `$n app/selfcheck/check-stage8.mjs` | **0** | `[selfcheck-stage8] 29/29 通过` |
| `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[]…}` ⇒ **failed＝0** |
| `$n _tmp/fix-admin-res2/cap3.mjs`（能力，读 `dist`） | **0** | `[cap3] 共 29 条;不通过 0`（含 `requireState('admin','developer').allowed=false`／码 `tier-too-low`、`('developer','admin')=true`、`('user','developer')=false`、`ascensionStateOf('admin')='已飞升(堕落)'`、伪造标记 `forged-permission-mark`／入表放行、`withGate` `gate-opened`／复用 `capability-already-used`、`attemptDirectArchiveWrite.written=false`＋码 `direct-write-forbidden`、无原始写入口导出、无条文⇒拒／干净⇒放行、写入口=5） |
| `$n … cap3.mjs --mutate`（负控制） | **1** | `不通过 3（--mutate 负控制：至少 1 条必须 FAIL）` ⇒ 断言集**非空**（真报错） |
| `$n app/dist/cli/stage8.js --fixture app/selfcheck/fixtures/stage8-scenario.json --out-dir _tmp/fix-admin-res2/out` | **0** | `[stage8] …绕过尝试 6 条(全被拒=true)`；读产出：`attempts=6 全被拒=true 拒绝可见=true`、`sides=ascended,未载,开发者层,安全层,安全层,安全层` |

## ⑤ 未决 / 不写成「无影响」
1. **写域外联动（本轮唯一残留，须扩写域）**：`app/selfcheck/check-stage8.mjs:107` 与 `app/data/stage8-bypass-attempts.json`（L21／L189 `"side": "管理员层"`、L22／L52 `"layer"`）仍按旧栏名钉值。我把 CLI 产物写到写域内比对：`diff app/data/stage8-bypass-attempts.json _tmp/fix-admin-res2/out/stage8-bypass-attempts.json` ＝ **38 行差异**（`side`／`layer`／新增 `sideAscensionStates`／`REGISTRY_NOTE`）⇒ **谁若重新生成该留档，`check-stage8.mjs:107` 会 FAIL**。改法＝自检那 1 行 `'管理员层'` → `'ascended'` ＋重跑留档（**须由 `app/selfcheck/**`、`app/data/**` 的写域持有者同批做**，我未越界）。本轮**未重新生成** `app/data/**`，故 `check-stage8` 仍 29/29。
2. **`'user'|'admin'|'developer'` 三个值本轮不动**：它们是**写域外契约**（`app/selfcheck/fixtures/stage8-scenario.json` 的 `grants[].tier`、`check-stage8.mjs` L163／L182、`app/data/*.json`）；改值会让这些输入 `indexOf` 落空（−1）⇒ **拒绝会翻成放行**（`requireState` 的判据方向反转）＝**删能力**。故只改名字/栏名，不改值 —— 该判断是我的**推读**，未逐条实测「改值后的行为」。
3. **字段名 `tier` 保留**（`PermissionMark.tier`／`AuthorityGrant.tier`／夹具形状）：`verifyMark` 按 `grant.tier === mark.tier` 比对，改字段名会使比对退化成 `undefined===undefined` ⇒ 伪造标记被**放行**。同上，属推读未实测。
4. **`check-code-health` 的写盘**：它以 `--json` 写到写域内（未覆写 `app/data/code-health.json`）；但它仍在 `app/data/health-nc/` 建**临时**负控制样本并 `rmSync` 删除（脚本固有行为，非我写域内的持久改动）⇒ `app/data/code-health.json` 现为**旧值**（我只读了它，没写它）。
5. **旧锚注被改写（非删除）**：§② 的 #6／#9／#15／#16／#19 是**上一轮**加的锚注行，其含旧字面量/旧名 ⇒ 为「三口径归零」必须改写；**团队原文（`2026-10-12` 口径的散文行）一处未删**，已被锚注覆盖的旧句仍在（`types/security.ts:2`、`permissions.ts:2/5`、`index.ts:11/13`、`ascension.ts:2`、`registry.ts:10/12`、`stage8.ts:3`）。

## ⑥ 指纹（sha256_16＝sha256 前 16 位大写，自算；本件自指 ⇒ 值写在交接 JSON 里）
本件＝`fix-admin-residue2.md`；改动件：`src/types/security.ts`、`src/core/authority/permissions.ts`、`src/core/authority/index.ts`、`src/core/protection/registry.ts`、`src/cli/stage8.ts`，＋`dist/**`（141 件重新生成）。
