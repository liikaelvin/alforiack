# 改检查件口径：不再假定「管理员层」＋飞升链在场（fix-check8）
**口径（所有者 2026-10-15 采甲，未自定数值）**：「**管理员不是身份，不是权限等级**」（`app/src/core/authority/ascension.ts` L17 引所有者原话）；
资产 `落地顺序.md` **L305**「**飞升即堕落**：管理员不是更高的权限，**他不在她的世界里**」；
`team/spec-stage8.md` **§17**（L2／L215 行尾锚注）「**仍是层的只有安全层与开发者层**。**管理员不是层**，是**用户飞升这一行为及其后果**」。
写域＝`app/selfcheck/check-stage8.mjs`＋本报告＋`_tmp/fix-cs8/**`（**未越界写任何其它件**）。
node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0），cwd＝workspace 根。

## ① 旧判据逐行留档（改前原句＋旧行号；**旧行一字未删**，见 ②④）
- **L104–L110（旧）**：`check('退修② 登记表**可机检分栏**:每条有 side(安全层/管理员层/开发者层/未载),且**权限侧两条不在安全层栏**', …)`，其判据三行：
  - `L106` `    sides.every((side) => ['安全层', '管理员层', '开发者层', '未载'].includes(side)) &&`
  - `L107` `      record.protectionRegistry.mechanisms.find((item) => item.id === 'mark_verification')?.side === '管理员层' &&`
  - `L108` `      record.protectionRegistry.mechanisms.find((item) => item.id === 'tier_check')?.side === '开发者层',`
- **为什么必须改**：`L107` 的 `=== '管理员层'` **反向假定了「管理员层」这一层存在**（它自己就是上一轮复核三读法命中的**唯一 1 处**硬余党，见 `app/reports/fix-admin-residue2-verify.md` ②）；`L106` 的枚举也把「管理员层」写成**层**名。
- **锚注**：这四行原文现**逐字保留**在 `check-stage8.mjs` **L104–L110** 锚注块内（`L105 改口径(fix-check8…)` ＋ 缘由＋两处出处），**不再作为判据执行**。

## ② 改成了什么（正向查「不得写成权限层」＋飞升链在场）
| 新判据（`check-stage8.mjs`） | 内容 | 依据 |
|---|---|---|
| `fix-check8/分栏①`（L147） | 活树 `registry.ts` **全文**（排除整行注释锚注）**不得**出现 `side: 管理员层`／旧栏名字面量／分层类型；`export type Side` 三档里只有安全层／开发者层是层 | spec-stage8 §17 |
| `fix-check8/分栏②`（L156） | 权限侧两条**不在层栏**（活树 `dist` 读数：`mark_verification.side=ascended`、`tier_check.side=开发者层`） | 同 §17；**能力未删**（分栏机检照旧） |
| `fix-check8/留档漂移`（L165） | **只读数**：旧留档 `app/data/stage8-bypass-attempts.json` 的 side＝`管理员层`，活树＝`ascended` ⇒ **不同值**（该留档在**写域外**，须由 `cli/stage8.ts --out-dir app/data` 重新生成） | 不静默、不当装饰 |
| `fix-check8①`（L184） | 正向：扫描 `src/registry.ts` ＋ `dist/registry.js`（**整份文件**，仅排除整行注释锚注；**行内尾注不给代码开脱**）⇒ 命中类别 `type-decl/side-literal/side-enum/side-param` **必为空** | 所有者裁定 |
| `fix-check8②`（L189） | 飞升链三条腿**逐条落到指定件**：`ascended`（registry 件）＋`已飞升`（permissions 件）＋`tier-too-low`（permissions 件）；注释行不计 | 链＝状态/后果（§17） |
| `fix-check8③`（L206） | 链上**未落地**的三段（多次确认≥3／递增冷却／不可逆）**逐条如实列出**（`_tmp/fix-cs8/chain-unimplemented.json`），**不写必红断言** | `spec-stage8.md` L218–L219 列了这三段，但 L73 记「具体触发条件**待回查**」⇒ **不发明规格、不自定数值** |
- 判据数（**按实跑报数**，不按源码行数）：改动前单跑 **29/29**（`app/reports/fix-admin-residue2-verify.md` §⑥ 实测）；本次改动后 **36/36** ⇒ **净 +7 条**（旧 `退修②` 拆为 `分栏①`＋`分栏②` 计 +1，另 `留档漂移` 读数、`fix-check8①②③`、负控制② 计 +6）。
- **负控制 2 条内联**（`check-stage8.mjs` L196／L201：栏名改回旧名＋`PermissionTier` ⇒ ①必报；链三条腿全改掉 ⇒ ②必报）。

## ③ 负控制**端到端实跑**（不是自证：把副本改坏再真跑被检件，要求 EXIT=1 且 FAIL 命中该判据）
仪器＝`_tmp/fix-cs8/mutate-proof.mjs`（镜像副本 `_tmp/fix-cs8/mirror/app`，每条改完即还原）。
**实跑** ⇒ `6/6 通过`，**EXIT=0**：
- 正样本：副本未改坏 ⇒ `EXIT=0`、FAIL 行=0；
- `NC-A` `side: 'ascended'`→`side: '管理员层'` ⇒ **EXIT=1**，FAIL 行=2，命中 `分栏②/①`；
- `NC-B` 写回 `export type PermissionTier = 'user' | 'admin';` ⇒ **EXIT=1**，FAIL 行=2，命中 `①`；
- `NC-C` 链腿 `tier-too-low`→`REPLACED` ⇒ **EXIT=1**，FAIL 行=1，命中 `②`；
- `NC-D` 链腿 `已飞升`→`BROKEN` ⇒ **EXIT=1**，FAIL 行=1，命中 `②`；
- `NC-E` 链腿 `ascended`→`BROKEN`（registry 件）⇒ **EXIT=1**，FAIL 行=1，命中 `②`。
- **这轮负控制抓到两个真漏洞并已修**：首版「只扫 `export type Side` 声明段」漏掉文件后半的 `PermissionTier`（NC-B 漏报）；首版链判据把三件拼起来查，**跨件冗余**（`已飞升` 在 registry 件里也有）使单件改坏**不报**（NC-D 漏报）⇒ 现改为**逐腿落到指定件**。

## ④ 旧行不删＋锚注（实跑读数）
`grep -n "side === '管理员层'" app/selfcheck/check-stage8.mjs` ⇒ **1 处**（仅 L109 锚注块内，**不再是可执行判据**）；
`grep -c "L105 \`|L106 \`|L107 \`|L108 \`"` ⇒ **5**（含 L104 说明行）；锚注块含**两处出处**（`spec-stage8.md` §17／`落地顺序.md` L305）。

## ⑤ 回归（全部在最后一次改动之后；原样退出码）
- **被检件单跑**：`<node> app/selfcheck/check-stage8.mjs` ⇒ **EXIT=0**，尾 `[selfcheck-stage8] 36/36 通过`。
- **总闸**：`<node> app/selfcheck/check-all.mjs` ⇒ **EXIT=0**，尾 `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[],…}`（**failed=0**，与改前同形）；且该汇总的 `skipList` 中**不含** `check-stage8.mjs` ⇒ 本件**确被总闸跑过并通过**（我实跑解析汇总行确认：`stage8 in skipList: []`）。
- **证据自检**：`<node> _tmp/fix-cs8/verify-artifact.mjs` ⇒ **EXIT=0**，`7/7 通过`（旧行留档／锚注／新判据／负控制在场／旧判据不再执行／报告非空）。

## ⑥ 指纹（sha256_16＝sha256 前 16 位大写，自算）
- `app/selfcheck/check-stage8.mjs`＝见 `_tmp/fix-cs8/verify-artifact.mjs` 输出行；
- `app/reports/fix-check-stage8-scope.md`＝同件输出（**本报告不写死自身指纹**：末行自指会变）。

## ⑦ 未决／核不到（不写成「通过」）
1. **出档 `app/data/stage8-bypass-attempts.json` 的 side 仍是旧栏名**（写域外，本轮未改）⇒ `留档漂移` 只读数；**须由 `cli/stage8.ts` 重新生成**，否则该留档与活树长期不一致（**不是"装饰"**：上一轮复核 §⑤ 已证明它**承重**）。
2. **链上三段（多次确认≥3／递增冷却／不可逆）代码里未落地**：本轮**不写必红断言**（规格 L73 记「待回查」）⇒ 只如实列出；**不能**读成「链已完整」。
3. 本件**无** `PermissionTier` 相关**行为**断言：所有者口径下它不是"层"，是否保留该类型名属**规格问题**（`spec-stage8.md` L60 行尾锚注：`PermissionTier` **只描述实现层档位名**）⇒ 本条**未决**，未擅自判。
