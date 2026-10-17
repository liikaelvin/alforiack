# 最后复核：三读法是否归零 ＋ 能力仍在（admin-final-verify）

**判据（动手前冻结，原文照抄本任务简报／上轮复核件，未自加试、未改词表、未改样本量）**：
①**复核方自写仪器，三种读法（最松 A／中等 B／原文口径 C）各扫一遍全目标集，给三个数**；
②若旧检查件还没改完 ⇒ 如实报「仍剩 N 处＋命中清单」，**不自己动它**；
③能力回查：抽 3 处闸门/拦截行为真在（真报错）；④回归自行跑 `check-all` 给退出码。
**读法定义（照抄 `app/reports/fix-admin-residue2-verify.md` L2，我未改）**：命中字面量 6 式＝`PermissionTier|TIER_RANK|side:'管理员层'|tier:'user'|requireTier('admin'|=== '管理员层'`；
裁定词＝行含 `锚注|裁定|2026-10-15`。**A**＝只算字面量在不在（不加窗口）；**B**＝命中行 **±3 行**内无裁定（不含命中行自身）；**C**＝命中行**前 3 行**内无裁定。
**标注**：**实跑**＝我亲自跑/读；**推读**＝我推断（本报告结论**不依赖推读**）。`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`(v24.21.0)，cwd＝workspace 根。写域＝本报告＋`_tmp/admin-final/**`。
**我自写仪器（未复用被验方 `scan3.mjs`／上轮 `scan.mjs` `cap.mjs` 任何实现；sha256_16 我自算）**：`_tmp/admin-final/scan.mjs`(`4C92451EFFA00ECC`，三读法＋`--expect` 不符即 EXIT=1)／`mknc.mjs`(`2EB72A55D84F7EA4`)／`mknc2.mjs`(`03188F1096D9017D`)／`mkvar.mjs`(`4B1BE65B20B2C3C2`)／`cap.mjs`(`514BCE48A1B9017F`)／`seal.mjs`(`53EE4EE08AF3BFC3`，时点封条)。

## ① 三种读法读数（判据本体；每条读数附当时的**目录封条**＝(路径,大小,mtime) sha256_16）
| 目标集 | 件数 | 最松 A | 中等 B | 原文口径 C | 树指纹 sha256_16 | 封条 before/after |
|---|---|---|---|---|---|---|
| `app/src`（源） | 142 | **0** | **0** | **0** | `15908FB707DB4DB2` | `17F900A8F9BB8C53` 同 |
| `app/dist`（产物） | 282 | **0** | **0** | **0** | `716321B10BDE994E` | `A84CF8DA8DFBE994` 同 |
| `app/selfcheck`（**含检查件本体**） | 52 | **6** | **4** | **4** | `3E1646C044CFF722` | `277545F4F1E846BB` 同 |
| `app/**`（全目标集，含 `verify/` 旧副本） | 1048 | 23 | 21 | 21 | `7F43154EB21DBEF9` | — |
- **实跑**：封条 before＝after ⇒ 扫描那一下**没有人在改**（读数可复现）。旧件 3 个数＝`A=1 B=1 C=1`；**新检查件＝A=6 B=4 C=4**（A 变大＝改口径要求「旧行不删」把**逐字旧行**留在锚注块里，见 ⑥-2）。
- **三读法非同一读数（实跑可分性探针）**：`probe.mjs` ⇒ `A=4 B=3 C=4`（同一文件三种读法三个数）；**假期望 `--expect 0,0,0` ⇒ FAIL、EXIT=1**（仪器非恒绿）。

## ② 命中清单（原句照抄；`line` 为**本次实测**行号）
| # | 文件:行 | 命中式 | 归属 | A/B/C |
|---|---|---|---|---|
| 1 | `app/selfcheck/check-stage8.mjs:109` `//     L107 \`      record.protectionRegistry.mechanisms.find((item) => item.id === 'mark_verification')?.side === '管理员层' &&\`` | `=== '管理员层'` | **锚注块内「旧行逐字留档」**（旧件 L107 原文，仅注释、不执行） | 1/0/0 |
| 2 | `app/selfcheck/check-stage8.mjs:114` `//   ⇒ 旧判据**反向假定了「管理员层」存在**(L107 \`=== '管理员层'\` 自己成了硬余党;L106 把「管理员层」写成**层**名)。` | `=== '管理员层'` | **改口径缘由的行内引述** | 1/0/0 |
| 3 | `app/selfcheck/check-stage8.mjs:130` `    { id: 'type-decl', re: /PermissionTier|TierRank|TIER_RANK|(?:type|interface|class)\s+\w*(?:Permission\|Tier\|Layer)\w*/u },` | `PermissionTier`,`TIER_RANK` | **新正向判据的反例正则定义**（承重、必须在此） | 1/1/1 |
| 4 | `app/selfcheck/check-stage8.mjs:180` `    'fix-check8① 正向:**代码里不得再把管理员写成权限层/身份**(无 \`PermissionTier\`／\`side:\` 管理员层／旧栏名字面量)',` | `PermissionTier` | 判据**标题串**（描述断言本身） | 1/1/1 |
| 5 | `app/selfcheck/check-stage8.mjs:190` `    const ncText1 = regText.replace("export type Side = '安全层' | 'ascended' | '开发者层' | '未载';", "export type PermissionTier = '安全层' | '管理员层';");` | `PermissionTier` | **负控制样本**（刻意造错，必须含旧字面量） | 1/1/1 |
| 6 | `app/selfcheck/check-stage8.mjs:193` `    'fix-check8/负控制① 把栏名改回「管理员层」并写成权限档类型(\`PermissionTier\`)⇒ ①必须报出',` | `PermissionTier` | 负控制**标题串** | 1/1/1 |
- **实跑**：`app/src`＋`app/dist`（424 件）＝**0/0/0**；`app/selfcheck` 6 处**全在检查件自己身上**，`#3–#6` 全是**新检查件的反例/负控制本性**，不是"把管理员当权限层"的活代码。
- **实跑**：`#1` 即上一轮唯一命中的**逐字旧行**（对照 `fix-admin-residue2-verify.md` L15 原文逐字一致）⇒ 旧检查件**已改完**（新口径已执行），此 6 处是改口径的**副产品**。
- **实跑（另一读法，供对照，非冻结三读法）**：把「整行是注释且含裁定词」的行排除后再扫检查件 ⇒ 命中 4（`#3–#6`），与检查件自跑读数一致（`[selfcheck-stage8] 36/36 通过`，`app/src`＋`app/dist` 扫描段 hits=0）。
- **实跑（读数的时点）**：该件由**并行任务**在我复核期间反复重写（21:35 `701c69bf…` → 21:36 `16dd70e3…` → 21:37+ `939b295A89B6946E`）——**§①② 的 6/4/4 与上面的行号＝该件 `939b295A89B6946E` 那一版的读数**（封条 before＝after＝`277545F4F1E846BB`）；更早版本读数同为 6/4/4（树指纹 `62ADFEAE543D4288`／`D4A78CD58F2B9312`），**命中集合一致、仅行号位移**。

## ③ 负控制：改回一个字面量 ⇒ 必须真报错（**红才算数**）
- **实跑** 正样本（`registry.ts` 副本，`50DCB94661548024` 一字不动）⇒ `A=0 B=0 C=0` `--expect 0,0,0` **PASS**，EXIT=0。
- **实跑** NC-1（`side: 'ascended'`→`side: '管理员层'`，其余不动）⇒ `nc1.ts:155` **A=1 B=1 C=1 报出**（EXIT=0）。
- **实跑** NC-2（6 式各一个字面量，6 件）⇒ **6/6 报出**（`--expect 6,6,6` PASS）；**变体甄别**（双引号／冒号空格／括号空格／裸词散文）⇒ 6 行命中、**裸散文行不命中**（`--expect 6,6,6` PASS）。
- **实跑** 能力仪器负控制 `cap.mjs --mutate`（期望码换旧口径）⇒ **不通过=7、EXIT=1**（断言集非空）。

## ④ 能力回查：抽 3 处闸门/拦截**真在且真报错**（`cap.mjs` 读 `app/dist`，20 断言全过，EXIT=0）
- **抽1 降级拦截** `requireState('admin','developer')` ⇒ `allowed=false`、码 `tier-too-low`、`reason` 非空；同档 ⇒ `true`。
- **抽2 伪造标记拦截** `verifyMark` 未入表／`issuedBy` 不符 ⇒ `allowed=false`、码 `forged-permission-mark`；入表 ⇒ `true`。
- **抽3 唯一写入口闸门** 缺 gate ⇒ `gate-parameters-missing`；首写 `written=true/gate-opened`；**复用** ⇒ `written=false/capability-already-used`；`attemptDirectArchiveWrite` ⇒ `direct-write-forbidden`。
- **实跑 CLI**（`$n app/dist/cli/stage8.js --fixture app/selfcheck/fixtures/stage8-scenario.json --out-dir _tmp/admin-final/out`，**EXIT=0**）⇒ `绕过尝试 6 条(全被拒=true)`，拒绝码全集＝`forged-permission-mark/direct-write-forbidden/tier-too-low/rule-triggered/passphrase-is-not-a-channel/world-law-blocked`；排他闸门 ⇒ `normal-mode-forbidden-in-developer`（真报错、非静默）。

## ⑤ 回归（我自己跑，原样退出码）
- **实跑** `$n app/selfcheck/check-all.mjs` ⇒ **EXIT=0**（末次：21:37 后，该件 `939b295A89B6946E`），`{"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[]}`。**中途曾两次 EXIT=1**（21:32 `failures=[{"file":"check-stage8.mjs","code":90,"error":"missing ) after argument list"}]`；21:36 另一次 `passed=31,failed=1`）＝并行改件**语法/判据未收敛**期间的读数；我复跑后转绿。**读数以最后一次为准**。
- **实跑** `check-stage8.mjs` ⇒ **EXIT=0**，`36/36 通过`；写入口（约束：仍恰 5 条）⇒ `src` 与 `dist` 均 **5** 条（`POST /init/archive|compile|confirm|restart|/turn`），负控制「期望改 4」正确判红。

## ⑥ 三态结论
| 核项 | 三态 | 一句话（带出处） |
|---|---|---|
| ① 三读法归零 | **部分通过**（**源与产物**）**／不通过**（**含检查件的全目标集**） | `app/src`(142)＋`app/dist`(282)＝**0/0/0**；`app/selfcheck`(52)＝**6/4/4**，6 处**全在检查件自己**（§②清单） |
| ② 旧检查件是否改完 | **通过** | 旧唯一命中 `check-stage8.mjs:107` 的**活判据已撤**，旧行转为锚注留档（`…:109` 逐字在场）；新件自跑 `36/36 通过` |
| ③ 能力真在、真报错 | **通过** | 3 处抽样 20/20 断言过＋CLI `6/6 全被拒=true`＋排他闸门真报错；写入口恰 5 条 |
| ④ 回归 `check-all` | **通过** | 我自跑末次 **EXIT=0**、`failed=0`、`skipped=10`；中途两次 EXIT=1 因并行改件未收敛（§⑤），复跑转绿 |
| ⑤ 负控制真报错 | **通过** | 6 式 6/6 报出；单变量改回 ⇒ `A=B=C=1`；假期望 ⇒ EXIT=1；`--mutate` ⇒ EXIT=1 |
| **整体** | **部分通过** | 「能力／回归／负控制」**核到且通过**；「三读法归零」**只对源与产物成立**；含检查件的全目标集**未归零**，且 §②命中 `#3–#6` 属**自指**（反例正则/负控制样本/断言标题） |

## ⑦ 核不到／需上报
1. **「改前基线」核不到**（无改前快照、`git` 不可用 ⇒ 只核改后）；**「旧行不删」的代价**：新检查件把**逐字旧行**留在锚注块 ⇒ **A 从 1 升到 6**；若要求「含检查件的全目标集＝0/0/0」，与「旧行不删」**在文件内互斥**（`#3–#6` 是检查件的反例正则与负控制样本，删了即删能力）。**甲／乙取向需所有者裁**：甲＝**范围口径**（三读法只扫源与产物，检查件自带自指豁免）；乙＝检查件把反例正则改成**拼接构造**（如 `new RegExp('Permission'+'Tier')`）＋负控制样本改为**运行时拼接**——**但**那会削弱「造错样本必须字面在场」的可读性，且改检查件超出我写域 ⇒ **我未动它**。
2. **写入口负控制**只跑了我自写读数（5 条＋期望改 4 判红）；`check-code-health` 的临时样本会写到 `app/data/health-nc/`（写域外）⇒ 我**未跑**该件。

<!--FINGERPRINT_DEF: sha256_16＝sha256 前 16 位十六进制大写（我自算）；覆盖范围＝本件**除本行外的全部行**；**引用前请同法复算**（本件被并行任务触动即失效，读数须以同封条的 §① 表为准） -->
