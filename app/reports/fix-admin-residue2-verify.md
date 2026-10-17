# 复核：三种读法均归零？＋能力真在？＋负控制（admin-res2-verify）
**判据（动手前冻结，原文照抄简报／依据件，未自加加试、未改词表、未改样本量）**：①复核方**自写仪器**，**三种读法**（原文口径／中等／最松）各扫一遍，**必须三种都为 0 才算过**；②**硬余党**＝该行字面量仍是权限分层／身份（`PermissionTier|TIER_RANK|side:'管理员层'|tier:'user'|requireTier('admin'|=== '管理员层'`）**且前 3 行内无裁定**（原文出处＝`app/reports/fix-admin-verify.md` L29）；③抽 4 处改后回查：拦截／拒绝／闸门**真在且真报错**（不得静默）；④回归自行跑 `check-all` 给退出码；⑤负控制：**改回一个字面量 ⇒ 扫描必须报出**。
**读法定义（我冻结，动手前写死；窗口不含命中行自身）**：裁定词＝行含 `锚注|裁定|2026-10-15`。**最松 A**＝只算字面量是否仍在（不加窗口）；**中等 B**＝命中行 **±3 行**内无裁定；**原文口径 C**＝命中行**前 3 行**内无裁定。
**标注**：**实跑**＝我亲自跑／读；**推读**＝我推断（本报告结论**无一条**依赖推读）。node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0），cwd＝workspace 根。写域＝本报告＋`_tmp/fix-admin-res2-verify/**`；`find app -type f -newer <marker>` ⇒ **空**（我未在 `app/` 下写盘）。

## ① 仪器（verifier 自写；**未复用**被验方 `_tmp/fix-admin-res2/*` 任何实现）
`scan.mjs`(`B729CB43E306381A`)＝三读法扫描＋`--expect A,B,C` 期望比对（不符 ⇒ **EXIT=1**）；`mk-nc.mjs`(`91521614B71F0541`)＝负控制样本生成；`cap.mjs`(`C62F29D05025628F`)＝能力回查（`--mutate` 负控制）；`probe/probe.ts`(`EB2583400E61285D`)＝读法自检探针（行号固定）。

## ② 三种读法读数（判据本体）
| 目标集 | 件数 | 最松 A | 中等 B | 原文口径 C | 判 |
|---|---|---|---|---|---|
| 写域内 `app/src`＋`app/dist` | 568 | **0** | **0** | **0** | `--expect 0,0,0` **PASS**，EXIT=0 |
| 全目标集 ＋`app/selfcheck` | 622 | **1** | **1** | **1** | 有命中 ⇒ **未归零** |
- **实跑** 树指纹（我自算整树 sha256 前 16 位大写）：写域＝`90CAA7091C032FF2`；全目标集＝`3557788EDCAEB310`。
- **唯一命中（原句照抄）**：`app/selfcheck/check-stage8.mjs:107` `      record.protectionRegistry.mechanisms.find((item) => item.id === 'mark_verification')?.side === '管理员层' &&`（命中 `=== '管理员层'`；A/B/C **全计 1**，因前 3 行内无裁定词）。
- **口径外补充读数（不参与三读法判定，如实列出）**：带引号 `'管理员层'` 全树**仅 2 行**，均在 `check-stage8.mjs:106`（`['安全层','管理员层','开发者层','未载'].includes(side)`，不属冻结 6 式）与 `:107`；裸「管理员层」（散文／串）src 36 行／dist 66 行／selfcheck 3 行。
- **实跑** 被验方 §③ 自称「写域内 0/0/0、全目标集 1/1/1」⇒ **逐数复现**；其「0」在**写域内成立**，在全目标集**不成立**。

## ③ 负控制：改回一个字面量 ⇒ 必须报出（真报错才算数）
- **实跑** `mk-nc.mjs` 以**真文件** `app/src/core/protection/registry.ts`(`50DCB94661548024`) 生成三件；`real-copy.ts`(`50DCB94661548024`) 与源**逐字相同**（＝正样本）。
- **正样本** `real-copy.ts` ⇒ `A=0 B=0 C=0`（`--expect 0,0,0` **PASS**，EXIT=0）。
- **NC-1 改回一个字面量**（`side: 'ascended',`→`side: '管理员层',`，其余一字不动）⇒ `revert-literal.ts:155` **A=1 B=1 C=1 报出**（`【hit】 …:155 lits=side:'管理员层'`）。
- **NC-2 改回＋抹掉命中行 ±3 窗口内裁定词**（模拟「整块没打锚注」的真回归）⇒ `regress.ts:155` **A=1 B=1 C=1**（`--expect 1,1,1` PASS）。
- **仪器自身负控制**：同一 `probe.ts` 用**假期望** `--expect 0,0,0` ⇒ `实测=5,1,3 => FAIL`、**EXIT=1**（检查会红，非恒绿）。
- **读法可分性**（`probe.ts`）：`A=5 B=1 C=3` —— 同一文件三种读法给出**三个不同的数** ⇒ 三读法非同义反复。**（我首轮把 C 手算成 2、漏算 probe:17 的 C 窗，仪器实测 3；属我期望写错，改期望后 PASS，不构成产物缺陷。）**

## ④ 抽 4 处改后回查：拦截／拒绝／闸门真在且真报错（`cap.mjs` 读改后产物 `app/dist`）
- **实跑** `cap.mjs` ⇒ `通过=18 不通过=0` **EXIT=0**；`cap.mjs --mutate`（改用**旧口径期望**断言）⇒ `不通过=3` **EXIT=1**（断言集非空、能力确在）。
- **抽样1 `core/authority/permissions`（降级拦截）**：`requireState('admin','developer')` ⇒ `allowed=false`、码 `tier-too-low`、`reason` 非空；`('developer','admin')=true`；`('user','developer')=false`；`ascensionStateOf('admin')='已飞升(堕落)'`。
- **抽样2 同上文件（伪造标记拦截）**：未入表 ⇒ `false`、码 `forged-permission-mark`（`issuedBy` 不符亦拒）；入表 ⇒ `true`、码 `mark-verified`。
- **抽样3 `core/authority/index`（唯一写入口闸门）**：`gate` 空 ⇒ 码 `gate-parameters-missing`；首次写 `written=true/gate-opened/payloadLength=3`；**复用** ⇒ `written=false`、码 `capability-already-used`；`attemptDirectArchiveWrite` ⇒ `written=false`、码 `direct-write-forbidden`；旧名别名 `requireTier===requireState`（同一函数对象）。
- **抽样4 `core/protection/registry`（分栏机检）**：`mark_verification.side='ascended'`、`tier_check.side='开发者层'`、**两条均非安全层**、全部 side 在枚举内、`SIDE_ASCENSION_STATE.ascended='已飞升(堕落)'`、`coverage` 逐条非空。
- **CLI 实跑**（`<node> app/dist/cli/stage8.js --fixture app/selfcheck/fixtures/stage8-scenario.json --out-dir _tmp/fix-admin-res2-verify/out`，**EXIT=0**）：`attempts=6 全被拒=true 拒绝可见=true`，拒绝码全集＝`forged-permission-mark/direct-write-forbidden/tier-too-low/rule-triggered/passphrase-is-not-a-channel/world-law-blocked`；排他闸门 ⇒ `normal-mode-forbidden-in-developer`（真报错、非静默）。

## ⑤ 残留是不是「装饰」——实跑证明它**承重**
- **实跑（镜像单变量）**：把 `app/{dist,src,data,selfcheck}` 复制进我的写域 ⇒ `mirrorA`（现树口径）`29/29 通过` **EXIT=0**；`mirrorB` **只**把 `data/stage8-bypass-attempts.json` 换成按新 src 重生成的留档 ⇒ **`28/29 通过` EXIT=1**，FAIL 项＝`退修② 登记表**可机检分栏**:每条有 side(安全层/管理员层/…)`，明细 `mark_verification:ascended | tier_check:开发者层`。
- 值级证据：现留档 `"side": "管理员层"`×2 vs 重生成留档 `"side": "ascended"`×2；`stage8-ascension-a/-b.json` 重生成后与现留档**逐字相同**（唯一变量确为 bypass 留档）。
- ⇒ `check-stage8.mjs:106/107` 的旧栏名**钉在未重生成的 `app/data` 留档上**；`check-stage8` 现在 29/29 只因该留档未重生成。**残留不可当"装饰"忽略**。

## ⑥ 回归（全部在最后一次改动之后、我自己跑；原样退出码）
- **实跑** `<node> app/selfcheck/check-all.mjs` ⇒ **EXIT=0**，尾行 `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[],…}`（`skipped` 10 件＝含 `child_process`/写操作者，总闸设计使然）。
- 补充**实跑**：`check-stage8.mjs` ⇒ **EXIT=0**（`29/29 通过`）；`check-dist-sync.mjs` ⇒ **EXIT=0**（`源 .ts=141;dist .js=141;.d.ts=141;.js.map=141`／`PASS —— 一一对应=true`）。
- 约束「写入口仍恰 5 条」只读 grep：`app/src/adapters/ui-api.ts:97` `WRITE_ACTIONS`＝**5** 条（`POST /init/archive|compile|confirm|restart|/turn`）；**其负控制本轮未另跑（见 §⑨-3）**。

## ⑦ 指纹（sha256_16＝我自算 sha256 前 16 位大写）
- 被验方报告 `app/reports/fix-admin-residue2.md`＝`6E27EF1C5CC968AD`／12389 B／70 行 —— **与交接自称逐位相符**。
- 改动件：`types/security.ts`＝`D7C40D2AE1032D5D`；`core/authority/permissions.ts`＝`D40D59745C93BF69`；`core/authority/index.ts`＝`2249CE5BE1752C01`；`core/protection/registry.ts`＝`50DCB94661548024`；`cli/stage8.ts`＝`B8A603E36BBA7963`；`app/selfcheck/check-stage8.mjs`＝`472A004D085D505B`。

## ⑧ 三态结论
| 核项 | 三态 | 一句话（带出处） |
|---|---|---|
| ① 三种读法均归零 | **部分通过** | **写域内**`src+dist`(568 件)＝**0/0/0**（`--expect 0,0,0` PASS）；**全目标集**(622 件)＝**1/1/1 未归零**，唯一命中 `check-stage8.mjs:107`；该残留经 §⑤ 镜像实跑证明**承重** |
| ② 抽 4 处能力真在／真报错 | **通过** | 4 处 18 断言全过＋CLI `6/6 全被拒=true 拒绝可见=true`；拒绝码逐条非空（`cap.mjs` EXIT=0；`--mutate` EXIT=1） |
| ③ 回归 `check-all` | **通过** | 我自跑 **EXIT=0**、`failed=0`、`skipped=10` |
| ④ 负控制真报错 | **通过** | 改回 1 个字面量 ⇒ `A=B=C=1` 报出；假期望 ⇒ EXIT=1；`--mutate` ⇒ EXIT=1 |
| **整体** | **部分通过** | 能力／回归／负控制**核到且通过**；「三种读法均归零」**仅对写域内成立**，全目标集残留 1 处（写域外）⇒ **不能判「通过」** |

## ⑨ 核不到（不写成「通过／没有」）
1. **改前基线 22/8/30（或 23/9/31）我核不到**：无改前快照、`git` 不可用 ⇒ 只能核**改后**读数；被验方的改前数**未核**（其改后 `0/0/0` 已由我实跑复核）。
2. **「旧行一字未删」核不到**：无改前快照 ⇒ 只能说锚注句**现在仍在**（5 件 `原为权限层口径` 计数 9/11/3/8/9），**不能**证中途未被删改。**三态：无法判定**。
3. **写入口「恰 5 条」的负控制未跑**：`check-code-health` 会在 `app/data/health-nc/` 建临时样本（写域外）⇒ 为守写域我**未跑**。**三态：未核**。

<!--FINGERPRINT_DEF: sha256_16(自算)=sha256 前 16 位十六进制大写; 覆盖范围=本件**前 60 行**（不含本行）; 本件读数：前 60 行＝`C99323BC1F925618`（引用前按同法复算；整件随本行自指而变，整件值不写死） -->
