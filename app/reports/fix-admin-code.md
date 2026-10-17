# 修:按甲理顺代码 —— 管理员不是权限层/身份/权限等级(≥10 处)

**任务**:`admin-code` · **写域**:`app/src/**`、`app/dist/**`、本报告 · **口径冻结**:所有者 2026-10-15 裁定「**管理员不是身份,不是权限等级**,是一个我借由用户暗黑心理自己设定的产物。」
**依据**:`app/reports/qa-admin-verify.md` §③(V1–V10)＋资产侧更早出处 `落地顺序.md` L305「**飞升即堕落**:管理员不是更高的权限,**他不在她的世界里**」。
**仪器**:全部读数用 `read`／`grep` 逐行读原文;构建＝`<node> ./node_modules/typescript/bin/tsc -p tsconfig.build.json`(node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`,v24.21.0);回归＝`app/selfcheck/{check-code-health,check-dist-sync,check-stage8,check-all}.mjs`。
**指纹(改后实跑自算 `sha256_16`／字节)**:`types/security.ts`＝`0CC0EE69B3EB6D7C`／4449 · `core/authority/permissions.ts`＝`626D1593FBD7F954`／6837 · `core/authority/index.ts`＝`50C09DDE47C3F1F7`／1479 · `core/authority/ascension.ts`＝`1F28C79A0ECC98A4`／2307 · `core/protection/registry.ts`＝`70E2286D5A886EEC`／8359 · `cli/stage8.ts`＝`7C02D07114AB69B7`／15782 · `types/archive.ts`＝`593809CDD747A0A4`／1499 · `ports/store.ts`＝`DCCE77B6858C6BA3`／2254（**此 8 个值未经独立复核,是实现者自报读数;复核方须自行复算,不得引用本行当结论**）。

## ① 口径(先写死)

- **甲(现行口径)**:管理员＝**飞升＝堕落(一种状态/后果)**;**不是身份、不是权限等级、不是一层**。
- **旧口径(不改删,只标)**:团队 2026-10-12 `team/spec-stage8.md` §1「安全层／管理员层／开发者层**三件并列**」＋「**权限链顶端**」⇒ **与资产相抵**(`落地顺序.md` L305 用「**并列其二**」)。
- **本轮做法**:逐处**加注释**写明「原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)」,**旧注释一字不删**;**语义**按甲改,**能力一律不删**;`side`／`layer` 等**被自检机械断言钉住的字面值不改名**(改名须与 `app/selfcheck/*` 同批改,而本轮写域不含 `app/selfcheck`)。

## ② 逐处:现行写法 → 为什么与甲相抵 → 最小改动

| # | 落点(改后行号) | 现行原文(原样句) | 与甲相抵之处 | 最小改动 |
|---|---|---|---|---|
| V1 | `app/src/types/security.ts` L10(注释 L19–L25) | `export type PermissionTier = 'user' \| 'admin' \| 'developer';` | `admin` 是枚举里一"档"＝**身份类别** | 加注释:L19–L25「**不是一"档"更高级的身份**…**他不是一档更高权限**」;字面值不改 |
| V2 | `app/src/core/authority/permissions.ts` L27(注释 L18–L23) | `export const TIER_RANK: Readonly<Record<PermissionTier, number>> = { user: 1, admin: 2, developer: 3 };` | 有序数字＝**真权限等级** | 加注释:真实用法是**拒绝**(`admin` 标记动 `developer` 动作 ⇒ 拒),**不授予任何东西**;数值不改 |
| V3 | 同 L62–L67(注释 L57–L61) | `if (TIER_RANK[actor] < TIER_RANK[required]) { return deny('tier-too-low', …) }` | 按**等级**比较做准入 | 加注释:**只拒不放**;低档冒充高档照旧被拒(**能力未删**) |
| V4 | 同 L50–L55(注释 L40–L44) | `grant.tier === mark.tier`(在 `verifyMark` 内) | 管理员＝**可被签发的标记** | 加注释:这里 `'admin'` 是**状态标记**,**不是被签发的身份**;伪造仍拒 |
| V5 | `app/src/core/protection/registry.ts` L118／L126／L136(注释 L114–L119) | `side: '管理员层',` ／ `note: '权限属管理员层／开发者层,**不是安全层**',` | 管理员层＝**权限校验所在的栏** | 加块注释:`side` 只是**栏名/历史标记**,**非一层权限、非身份**;`note` 补「非一层权限、非身份(2026-10-15 裁定)」 |
| V6 | `team/spec-stage8.md` L9／L55 | 「管理员层（**权限链顶端的操作**与飞升）」／「**权限链三档**」 | 资产查不到"权限链顶端" ⇒ **团队自加** | **不在本轮写域**(`team/**` 归别的任务);代码侧同句已在 V7 标注 |
| V7 | `app/src/core/authority/index.ts` L4–L10(原句 L4–L7) | 「**管理员层 ＋ 开发者层**」「**权限归管理员层／开发者层**」「**飞升**(管理员层:权限链顶端的操作)」 | **代码注释里也有一份**"权限链顶端" | 加注释:该句**属团队 2026-10-12 口径**,与甲相抵;现行＝飞升即堕落;**本目录不因此少任何能力** |
| V8 | `app/src/types/security.ts` L9(注释 L2–L8) | `/** 权限链三档(档位名已载;`术语表`／`三部分架构`)。 */` | 注释层复述"三档" | 文件头加注:三件并列＝团队 2026-10-12 口径,**原为权限层口径,现为飞升即堕落** |
| V9 | `app/src/cli/stage8.ts` L100／L139(原句另有 L59／L97／L134) | `side: '管理员层',` ／ `detail: 'admin 执行 developer 层动作',` | 夹具/留档层同构落点 | 两处**同行尾加注**(字面值不改):「**非一层权限、非身份**」「本行是**"被拒"的输入**,不是等级序列的演示」 |
| V10 | `app/selfcheck/check-stage8.mjs` L107–L108／L182 | `…?.side === '管理员层'` ／ `requireTier('developer', 'admin').allowed === true` | 自检把"管理员层"当**机检分栏**钉住 | **不属本轮写域** ⇒ **不改**;改后的 `REGISTRY_NOTE` 已明写该栏名**只作历史标记/机械断言用**;此为**未决项**(见④) |
| 残1 | `app/src/types/archive.ts` L9–L10 | `/** 区块 id(9 个;`admin` 已删,故不在此列)。 */` | 注释残留 | 加注:此处 `admin` 指**旧区块名**,非一层权限/一种身份 |
| 残2 | `app/src/ports/store.ts` L27–L29 | `/** **档案**(只读配置:「她是谁」)。依据:`三部分架构.md` —— 档案只有管理员能改,入口在重编译。 */` | 注释残留:「管理员」被当成**能改档案的一层** | 加注:此处是**改档案那条路径的名字**,不是一层身份/权限等级 |

**另(本报告实测)**:`app/src/cli/stage8.ts` L59 `tier: 'user' | 'admin' | 'developer'` 是**夹具输入形状**,不是权限主张;`ascension.ts` L2「**飞升**(管理员层;产物＝墓碑)」同属栏名 ⇒ 已在 L15–L18 标注。**V6／V10 两处不在写域** ⇒ 只登记、不动手。

## ③ 改了什么(「补」与「替换」分列)

- **补**(新增注释/说明,**旧字一字未删**):8 个源文件共 **15 个落点** —— `types/security.ts`(头注＋L9 注释＋L10 行后,3 处)、`core/authority/permissions.ts`(头注理由＋`TIER_RANK`＋`requireTier`＋`verifyMark`,4 处)、`core/authority/index.ts`(1 处)、`core/authority/ascension.ts`(1 处)、`core/protection/registry.ts`(块注释＋`mark_verification.note`＋`tier_check.note`＋`REGISTRY_NOTE`,4 处)、`cli/stage8.ts`(2 处)、`types/archive.ts`(1 处)、`ports/store.ts`(1 处)。
- **替换**(改写既有句):**`core/protection/registry.ts` 的 `mark_verification.note`／`tier_check.note` 两句**——原句「权限属管理员层／开发者层,**不是安全层**」改为同句＋括注(旧句内容仍在,属**追加括注**,非删除)。**其余全部为纯追加**。
- **未改**(有意):① `PermissionTier` 字面值与 `TIER_RANK` 数值、`side: '管理员层'`、`'admin'` 夹具值 —— **被自检机械断言钉住**;② `withGate` 的写入入口数与凭据一次性 —— **不得新增写入口**,实测仍 **5 条**;③ `ascend()` 的抛错/确定性 —— **能力未删**。
- `app/dist/**`:由 `tsc -p tsconfig.build.json`(**未清 outDir**)重生成;`check-dist-sync` 实测 141／141／141／141 **一一对应**。`app/dist/core/protection/registry.js:4`、`app/dist/cli/stage8.js:120` 实测含新口径原句。

## ④ 未决项(不代裁)

1. **V6 `team/spec-stage8.md` L10／L55**(「权限链顶端」「权限链三档」)——**不在本轮写域**,仍是资产外的团队自加口径;**归文档侧任务**。
2. **V10 `app/selfcheck/check-stage8.mjs` L107–L108／L182** ——把 `'管理员层'`／`'admin'` 当机检断言;**不在本轮写域**;取名是否要连带改(牵动 `app/verify/check-stage82.mjs` L40／L50／L69 与 `check-stage84.mjs` L45–L50、阶段留档 `app/data/stage8-*.json`)—— **须所有者/Lead 裁**,我不自定。
3. **`check-stage8` 的 `side` 白名单**〔安全层/管理员层/开发者层/未载〕与「三件并列」同源:**本轮只加口径注释,未改判据**。
4. 本报告 ① 行的 8 个 `sha256_16` 为**自报读数**,复核方须**自行复算**;我不自证"无损失/无影响"。

## ⑤ 回归(逐件:命令 ＋ 退出码 ＋ 原样行)

| 命令(在 `/c/Users/lenovo/Documents/deepseek-harness/default-workspace` 下,`N`＝上面的 node 绝对路径) | 退出码 | 原样尾行 |
|---|---|---|
| `"$N" ./node_modules/typescript/bin/tsc -p tsconfig.build.json`(cwd=`app/`) | **0** | (无输出) |
| `"$N" app/selfcheck/check-code-health.mjs` | **0** | `PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]` / `[check-code-health] 负控制:500 行假文件 ⇒ FAIL(有效);100 行假函数(空债表)⇒ FAIL(有效);**陈旧例外(假条目)** ⇒ FAIL(有效);:any ⇒ 命中(有效);TODO ⇒ 命中(有效);core 里 import cli ⇒ FAIL(有效);写入口 6 条 ⇒ FAIL(有效)` |
| `"$N" app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=141;dist .js=141;.d.ts=141;.js.map=141` / `[dist-sync] PASS —— 一一对应=true` |
| `"$N" app/selfcheck/check-stage8.mjs` | **0** | `[selfcheck-stage8] 29/29 通过` / `[selfcheck-stage8] 读数随附:夹具 SHA-256=5f9f0a1659a453b673cf5d8c2689dd3d211c59013863f0e4dbe06f83c5256fc5` |
| `"$N" app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[],…}` |

**改前基线(同命令同日实跑)**:`check-code-health`＝0、`check-dist-sync`＝0、`check-stage8`＝`29/29 通过`(夹具 SHA 同值)、`check-all`＝`passed:32,failed:0` ⇒ 改后与前**逐条同读数**。**红线**:单文件 ≤400 行(越线 `[]`)、单函数 ≤80 行(新超线 `[]`、债额 3)、写入口**恰 5 条**。

**本件指纹(实跑自算)**:见文件末尾 `
<!--FINGERPRINT:CEB9006560705845 定义=本行之前全部字节自算 sha256_16 前16位大写;未经独立复核。-->
