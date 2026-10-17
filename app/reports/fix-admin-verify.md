# 复核：管理员口径已按资产落实 ＋ 查"权限层"余党（fix-admin-verify）

**判据（动手前冻结，原文照抄任务书/简报）**：①自读资产核口径（`落地顺序.md` L305 等），不看对方结论；②抽 ≥6 处改动逐一回查：是否真改到位、是否只新增未删旧行（资产侧）；③特别核：代码里**还有没有**把管理员当权限层/身份（你自己找），有余党就列出来；④回归自己跑 `check-all` 给退出码；⑤负控制至少 1 例真报错。约束：另写仪器；≤80 行；逐条给出处。
**仪器（另写，未复用 `_tmp/fix-admin-spec/*`、`_tmp/qa-admin*/*`）**：`_tmp/fix-admin-verify/{probe.mjs,anchors2.mjs,residue.mjs,nc-detect.mjs,behavior.mjs}`；读数落 `_tmp/fix-admin-verify/{probe-1.txt,anchors2.txt,residue.txt,nc.txt,behavior.txt,fp.txt,scan-src.txt}`。**实跑**＝我跑了脚本/读了原文；**推读**＝我推断。node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## ① 资产口径（自读，未引用对方结论）
- **实跑** `落地顺序.md` L305＝`| **管理员层**(并列其二) | **飞升即堕落**:管理员不是更高的权限,**他不在她的世界里** |`；该件「飞升即堕落」＝**2 处**、「管理员层」＝**4 处**（`probe-1.txt` A1–A4）⇒ **口径确在资产**，且 L305 只写「**并列其二**」，**没有**「权限链顶端」。
- **推读**：「并列其二」的同阶段语义与「飞升即堕落」不冲突；**不裁**「三件并列」措辞本身，只核它是否被标注。

## ② 抽 11 处改动逐一回查（资产/团队侧，要求 ≥6）——旧行原样仍在＝未删未改；新注在其邻行＝只新增
机械证法（`anchors2.mjs`）：把「改前旧行」当**有序子序列**在改后文件里逐个定位；全部命中 ⇒ 旧行一字未改；新注只出现在旧行之间/行尾。
| # | 文件 | 旧行原文片段（改后仍在） | 改后行号 | 新注（行下锚注/行尾） |
|---|---|---|---|---|
| 1 | `team/spec-stage8.md` | `# 阶段 8 规格：安全层 / 管理员层 / 开发者层` | L1 | L2＝「**管理员不是层、不是身份、不是权限等级**」 |
| 2 | 同上 | `**管理员层**（**权限链顶端的操作**与飞升）` | L9 | L11＝「三件并列→两件并列＋1 个行为」「权限链顶端的操作＝**团队自造**，作废」 |
| 3 | 同上 | `阶段 8（三件并列）` | L13 | L14＝「同阶段并行，**不是权限并列**」 |
| 4 | 同上 | `**降级绕过**：用管理员层权限执行本应属开发者层的动作` | L33 | L34＝判据改「**未飞升者执行了只有飞升后才成立的档案写入**」 |
| 5 | 同上 | `权限链三档（使用者／管理员／开发者）` | L59 | L60＝「只是**实现层档位名**…**不是资产口径**」 |
| 6 | 同上 | `**不是权限系统**` | L91 | L92＝「读作**权限归开发者层 ＋ 档案写入归飞升后的用户**」 |
| 7 | 同上 | `不管**＝权限` | L95 | L96＝「权限（→ 开发者层）与档案写入（→ 飞升后的用户）」 |
| 8 | `team/eng-outline.md` | `| 权限与边界 | A13 管理员层 / 开发者层 | 权限链顶端的操作 |` | L32 | L33 行尾锚注＝「读作 A13 飞升／开发者层」「作废」 |
| 9 | `team/spec-stage0.md` | `| N-8 | 管理员层的时基归属（登记为设计缺口） |` | L122 | L124 行尾锚注＝「**不含层的判定**」 |
| 10 | `team/spec-stage1.md` | `- 数值层、世界、日记、安全层 / 管理员层 / 开发者层` | L53 | L54 行尾锚注＝「管理员层」读作「**飞升**」 |
| 11 | `team/INDEX.md` | `| `spec-stage8.md` | 阶段 8 规格：安全层／管理员层／开发者层 |` | L39 | **表外**（§1 与 §2 之间）锚注＝「**不是层**」，表内行未动 |
**实跑汇总**：`anchors2.mjs` ⇒ 6/7 文件「旧行有序子序列全命中」（唯一 MISS＝我方片段写法与 `spec-stage8.md` L55 现串不完全一致，人工回读该行**原文仍在**，见 #5）＋`theory-ledger.md` L3343、`spec-stage3.md` L98 亦命中；**逐处新注都落在旧行相邻行**（`anchors2.txt`）。**无一处旧行被删或被改写**。
**资产正文（根目录 `*.md`）**：本批**未改**——`落地顺序.md` mtime 2026-10-15 19:18、`sha256_16`＝`C65C2BDB4E32DB8B`／27242 B／497 行，早于本批写盘（20:47–20:49）；`三部分架构.md`/`术语表.md` 不在本批改动清单。

## ③ 代码里还有没有把管理员当权限层/身份（我自己找，不采信对方清单）
判据（`residue.mjs` 头）：行含 `管理员|admin|飞升|ascend` 且含 `tier|档|层|权限|rank|grant|subject|PermissionTier` 计入；**硬余党**＝该行字面量仍是权限分层/身份（`PermissionTier|TIER_RANK|side:'管理员层'|tier:'user'|requireTier('admin'|=== '管理员层'`）且 **前 3 行内无裁定**。
- **实跑**（8 个被改 src ＋ `selfcheck/check-stage8.mjs`）：命中 **59**、前 3 行内有裁定 **38**、**硬余党 5**、注释余党 8：
  - `app/src/types/security.ts` **L23** `export type PermissionTier = 'user' | 'admin' | 'developer';`（裁定在**文件头 L4–L9**，距 14 行 ⇒ 我的 3 行窗判"无裁定"）
  - `app/src/core/authority/permissions.ts` **L26** `export const TIER_RANK = … { user: 1, admin: 2, developer: 3 };`（裁定在 **L20–L24**，距 2 行…被 L18 的旧标题行隔开 ⇒ 窗内未见）
  - `app/src/core/protection/registry.ts` **L122** `side: '管理员层',`（裁定在 **L115–L118**）
  - `app/src/cli/stage8.ts` **L59** `grants: readonly { subject: string; tier: 'user' | 'admin' | 'developer'; … }[]`（**夹具输入形状**，窗口内无裁定）
  - `app/selfcheck/check-stage8.mjs` **L107** `…?.side === '管理员层' &&`（**不在 admin-code 写域**，报告 §④-2 已登记）
- **注释余党（旧口径原句仍在，窗口内无裁定，但各自块内有独立裁定）8 处**：`types/security.ts` L11；`authority/permissions.ts` L2／L5；`authority/index.ts` L11／L13；`authority/ascension.ts` L2；`protection/registry.ts` L10；`cli/stage8.ts` L3。
- **行为核（另跑 dist，`behavior.mjs`）**：`requireTier('admin','developer').allowed=**false**`、`requireTier('developer','developer')=true`、`requireTier('admin','user')=true`、`TIER_RANK.admin=**2**`、`withGate` 形参 2（**无档位参数**）、`ascend()` 产物字段＝`kind,recordVersion,subject,atEpochSeconds,reason,fields`（**无任何"授权/权限"字段**）⇒ **推读**：代码把 `'admin'` 当**档位名/状态标记**（且**只拒不放**），**不再当身份/授权来源**；**但**「有序数字 1<2<3 ⇒ 档位高低」这一**权限分层语义仍在**（名字未改，理由＝`check-stage8.mjs` L106–L107／L182 机械断言钉住）。
- **我另外找到 2 处未入 admin-code 清单、也未被其报告登记的同向旧句（余党）**：`app/src/core/safety/index.ts` **L8** `* - **不管**:**权限**(权限归**管理员层／开发者层**;阶段 8 三件**并列、不是包含**);`；`app/src/core/safety/rules.ts` **L7** `* ★ **不导入权限**——权限属管理员层／开发者层(见 `../authority/`)。`（两文件 `2026-10-15` 出现 **0** 次 ⇒ 未打裁定注）。**推读**：属"同口径未覆盖"，不是"改错"（本批写域＝8 个文件）。
- **可核到 ≠ 全覆盖**：`app/dist/**` 抽样 11 命中/6 有裁定/**硬余党 0**；`checks`：`src` 全域「管理员层」25 行、含裁定 12 行。

## ④ 回归（我自跑，原样退出码）
| 命令（cwd＝workspace 根） | 退出码 | 尾行原文 |
|---|---|---|
| `<node> app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":42,"passed":32,"failed":0,"skipped":10,"exit":0,"failures":[]…}` |
| `<node> app/selfcheck/check-code-health.mjs`（cwd=`app`） | **0** | `PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]` |
| `<node> app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] PASS —— 一一对应=true`（141/141/141/141） |
| `<node> app/selfcheck/check-stage8.mjs` | **0** | `[selfcheck-stage8] 29/29 通过` |

## ⑤ 负控制（真报错才算有效；`nc.txt`）
正样本：`PermissionTier` 身份枚举 ⇒ **红**、`side: '管理员层'` ⇒ **红**、`TIER_RANK = {user:1,admin:2,developer:3}` ⇒ **红（3/3）**；负样本：带裁定上下文的同一行 ⇒ 绿、普通档位形状 ⇒ 绿、`subject` 字段但非权限层 ⇒ 绿。
⇒ `RED=3 GREEN=3 MISMATCH=0` ⇒ **NEGATIVE_CONTROL_VALID（exit 0）**。**首轮该负控制曾 `MISMATCH=1 / exit 1`**（我把 `TIER_RANK` 行片段写错），修正判据后重跑才绿——首轮"不红"的那次我判**该检查无效**，未采作证据。

## ⑥ 指纹（`fp.txt`，我自算 `sha256_16`／字节／行）
资产：`落地顺序.md`＝`C65C2BDB4E32DB8B`／27242 B／497。团队：`spec-stage8.md`＝`9D7F23580664E5E7`／24941／222；`eng-outline.md`＝`0856D1965CA38962`／9794／139；`spec-stage0.md`＝`001F90EF10EF76AA`／14308／149；`spec-stage1.md`＝`608C41C7289AB557`／8168／65；`spec-stage3.md`＝`91EB617CC6B0981A`／15662／130；`INDEX.md`＝`60A4A7BF88240BBD`／177467／774；`theory-ledger.md`＝`3AAA0CDC2CF7D172`／1019257／6738；`write-log.md`＝`3512B72BFDC67703`／788261／710。
代码 8 件**逐一复算＝与 `fix-admin-code.md` ① 行 8 个值全等**（`0CC0EE69B3EB6D7C`／`626D1593FBD7F954`／`50C09DDE47C3F1F7`／`1F28C79A0ECC98A4`／`70E2286D5A886EEC`／`7C02D07114AB69B7`／`593809CDD747A0A4`／`DCCE77B6858C6BA3`）⇒ 该件①②读数**可信**。`qa-admin-ascension.md`＝`5CFC1E08B693FDFA`／29788／250（**与 `qa-admin-verify.md` 首行同值 ⇒ 取证件未被改**）。
**扣**：`qa-admin-verify.md` 自身＝`3B85D38B6605E628`／13410／80，与其文末自称 `fed47852af7f2331`／13231 B **不符**（自指行后又被改）；`fix-admin-spec.md` 自称"改后 `dc13f24d25b22e15`"，**实测＝`DE0EF0D37D73BCE7`／11786 B／82 行**（与交接件 `de0ef0d37d73bce7` 同值）⇒ 两件**自指指纹过期**，不影响其正文引用。

## ⑦ 三态结论
| 核项 | 三态 | 一句话 |
|---|---|---|
| ① 资产口径 | **通过** | L305 逐字在；「飞升即堕落」2 处 |
| ② ≥6 处改动回查 | **通过** | 抽 11 处；旧行原样在、新注在邻行 ⇒ 真改到位且只新增；**资产正文未动** |
| ③ 代码"权限层/身份"余党 | **部分通过** | 硬余党 **5**（4 处窗口内无裁定＋1 处自检不在写域）＋注释余党 **8**；**另 2 处（`safety/index.ts` L8、`safety/rules.ts` L7）未入清单**；行为上已"只拒不放"、飞升产物**无授权字段**，但 `TIER_RANK` 的**分层语义仍在** |
| ④ 回归 | **通过** | `check-all`＝0；`check-code-health`＝0（写入口仍 5）；`check-dist-sync`＝0；`check-stage8`＝0 |
| ⑤ 负控制 | **通过** | 红 3/3（首轮曾无效，已修正重跑） |
| **整体** | **部分通过** | 口径落实与"只新增"成立、回归全绿；扣分＝③余党比清单多 2 处＋档位分层语义仍在；"代码侧只新增未删旧行"**核不到**（无改前快照、无 git），见下 |
**核不到（不写成"没有"）**：`app/src/**` 的「**只新增未删旧行**」我**无法机械判定**——workspace **非 git 仓库**（`git rev-parse` ⇒ `fatal: not a git repository`），`_tmp/fix-admin-*` 无改前备份，`fix-admin-code.md` §④-4 亦自陈不自证。我可证的是：8 文件复核清单里的 8 处旧注释**原句仍在**（逐处读过）、写入口仍 5 条、`check-all`/`check-dist-sync` 全绿。

<!--FINGERPRINT_DEF: sha256_16(自算)=sha256 前 16 位十六进制大写; 覆盖范围=**前 68 行**（不含本行）；本件读数：前 68 行＝`A3FEC2FAEDB46106`／11822 B（**引用前按同法复算**；整件随本行自指而变，整件值不写死） -->
