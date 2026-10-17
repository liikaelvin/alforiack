# `task-reg-teamops` · 补收尾：查档正文引用校验 ＋ 两条规矩落点 ＋ T-350／B-395／INDEX 登记

**日期**：2026-10-15（时钟：`date` 实测 `Wed Oct 14 23:04:40 2026`）｜**执行**：档案官（自办）｜**run**：`run-mv88ovaj-wdia`｜**写域**＝`team/roles/README.md`、`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、`app/reports/task-reg-teamops.md`、`_tmp/reg-teamops-bak/**`。

**三态结论**：**1 引用校验 ＝ 完成（6 条：5 符／1 不符，不符已如实标出、未改被验件）**；**2 两条规矩 ＝ 已落点（`team/roles/README.md` L107–L115／L117–L132）**；**3 登记 ＝ 完成（`T-350`／`B-395`／`INDEX` §1＋§2 机器段，末次 `--check` exit 0 且幂等）**。
**总三态**：**通过（本条三项全落地）**，其中**两条规矩的「正典编号」＝ 未核／待 Lead 裁定**（见 §5 残留②）。

---

## 1 · 查档正文引用抽验（抽 6 条，逐条回查原文）

**被验件**：`app/reports/team-ops-study.md` —— **`af189cc0df38e593`／21104 B／131 行**（`ctx-probe` 口径）；**本单未改其一字**。

| # | 出自（查档正文） | 它引的行号 | 结论 | 本单复算真值（原文比对） |
|---|---|---|---|---|
| 1 | §一 L22 | `team/roles/README.md` **L98** | **符** | L98 原样句命中：「资产只经 archivist（＋其一次性读者）」 |
| 2 | §二 L28 | `team/dev-brief.md` **L38** | **符** | L38 定型句命中：「建单与派工是两步，缺任一步都等于没派」 |
| 3 | §三 L42 | `team/tools/README.md` **L284**（称「第 26 条④」） | **不符（行号）** | 原句真值在 **L296**；**L284 实为「总闸红行」**（`[check-all]` JSON 读数），非第 26 条④ |
| 4 | §四 L49 | `team/dsh/context-budget.md` **L106–L116** | **符** | L107–L116 角色表逐行命中（`archivist` 12288／`dev-core`·`builder` 16000／`verifier`·`expert`·`reviewer` 9216／`architect`·`integrator` 8000／`wordsmith` 4096） |
| 5 | §五 L63 | `team/HANDOVER.md` **L64** | **符** | L64 第 1 条原样句命中：「把"等所有者拍板"当成了"全队停工"的理由」 |
| 6 | §六 L82 | `team/dev-brief.md` **L311** | **符** | L311 五要素模板原样句命中（编号／一句话／选项／推荐／回法） |

**结果：6 条中 5 条符、1 条不符**（**不符 ＝ #3，属行号级**）。

**同族行号漂移（同因，不在上表 6 条内，另记）**：
- §四 L51／L52 引 `team/tools/README.md` **L287** 为「第 26 条③（>32K 禁整份读）」，**真值在 L295**；**L287 实为第 26 条② 的子条目**（讲「`total` 会随检查新增而变」）。§四 L50 末尾「`tools/README.md` L284④ 同」同此漂移。
- ⇒ **该件对 `team/tools/README.md` 的引用存在系统性行号漂移**（疑该文件在本会话增长后未复算）。**本单只标不改**。

**被验件自身读数过期（B① 的现成实例）**：该件 **L129 自称 `20617 B／sha256 前 16 `d947e59f37e9b385``**，**当场复算 ＝ `21104 B／`af189cc0df38e593``** ⇒ **不符（读数过期）**。

---

## 2 · 两条规矩落点（`team/roles/README.md`）

**B 节原始建议落点（照录，未执行）**：**B① 主**＝`team/tools/README.md`「操作规约 2.1」区顺号**第 27 条**；**B① 次**＝`team/dsh/nextlead-prompt-20261015.md` §4 L54。**B② 主**＝`team/dsh/nextlead-prompt-20261015.md` **§6「编排纪律（Lead 侧）」**；**B② 次**＝`team/dsh/context-budget.md` **§6·附「路由表」**。
**⇒ 三者均在本单写域之外** ⇒ 按派单**落在 `team/roles/README.md`**，并**标「团队构造 · 文档未载」**，**未铸造正典编号**。

| 项 | 改前 | 改后 |
|---|---|---|
| 行数／字节 | **99 行／13008 B** | **133 行／16078 B**（`ctx-probe` 口径） |
| 指纹（前 16） | `79151ba25556bc3d` | `3f8f4b9d78a4fd61` |
| 旧行 L1–L99 | — | **一字未删／未改**；`head -99` 与备份 `cmp` 逐字节相同，**两侧 sha256 同 ＝ `79151ba25556bc3d…`** |
| 新增 | — | **L100–L132**：L101 `---`；L103 节标题；**L107–L115 ＝ B①**；**L117–L132 ＝ B②**（含 6 行路由表） |
| 末行 | L99（空行） | **L132**（B② 依据与【未载】证据等级） |

**逐行对照（新增段）**：

| 行号 | 内容（摘要） |
|---|---|
| L100–L102 | 空行 ＋ `---`（与上文分隔） ＋ 空行 |
| L103 | `## 路由与读数纪律（两条 · \`task-reg-teamops\` 于 2026-10-15 落点；口径源＝\`app/reports/team-ops-study.md\` B 节）` |
| L104–L106 | 空行 ＋ **落点声明**（B 节原建议落点三件列明；**均在本单写域外 ⇒ 先落本文件**；**未铸编号，留待 Lead 转正**） ＋ 空行 |
| **L107–L115** | **`### B① · 报错与文档都是读数`**：L108 空行；L109 凡引用「盘上的字」一律按「读数」对待；L110 ① **文档类**＝引用前当场复算（`grep` 复现原句／`ctx-probe` 复算指纹）；L111 ② **报错类**＝引用前当场复跑、确认「现在还成立」；L112 ③ **核不了 ⇒ 写「未核」**、不得写成「通过」（`tools/README.md` L287 第 24 条）；L113 空行；L114 同族 `R-015`／`tools/README.md` L291 第 26 条；L115 **实例（本单自招）**＝被验件 L129 读数过期，按 B① 记「不符」而非「通过」 |
| L116 | 空行 |
| **L117–L132** | **`### B② · 派单前先过路由表`**：L118 空行；L119 派单前先过路由表、不凭印象派；L120 空行；**L121–L128 路由表本体**（表头 ＋ 6 行：`archivist`／`expert`／`dev-core`·`builder`／`verifier`／`architect`·`reviewer`／`wordsmith`）；L129 空行；L130 表外 ⇒ **先报 Lead 再动手**；L131 不降判据强度（`dev-brief.md` L186 D）；L132 **证据等级＝【未载】**（`grep -rn '路由表' team/` 4 命中全指 HTTP／运行时路由表） |

**B② 依据当场复算**：`grep -rn '路由表' team/` ⇒ **4 命中**（`NEXT-LEAD-PROMPT.md` L21／`dsh/_bak-NEXT-LEAD-PROMPT-20261015.md` L21／`NEXT-LEAD-PROMPT.bak-20261014-newteam.md` L21／`write-log.md` L629 `B-344`）——**全部指 HTTP 路由表或「运行时路由表」**。

---

## 3 · 登记与三本账改后读数

| 账 | 改前末号／末行 | 改后末号／末行 | 改后读数（`ctx-probe`） |
|---|---|---|---|
| `team/theory-ledger.md` | `T-349`（L6116）；6179 行／`6a30c7189994d7f5`／945046 B | **`T-350`（L6180）** | **6228 行／`a9fb62b2e633f1ad`／951593 B** |
| `team/write-log.md` | `B-394`（L680）；681 行／`9a4c94efefbff9ab`／727440 B | **`B-395`（L681）** | **682 行／`d18242471ab8444e`／732146 B** |
| `team/INDEX.md` | §1 末行 `app/reports/task-b11-phone-gaps.md`（L117）；728 行／`a4579e507b7ec550`／146095 B | **§1 末行 `app/reports/team-ops-study.md`（L118）**；`T-350` 落机器段 **L665**、状态 `已登记` | **730 行／`4883880f97ac2e5a`／147592 B** |

**回读证据（写后按行号回读）**：
- `T-350`：`grep -n '^## T-350' team/theory-ledger.md` ⇒ **L6180**；`grep -c '^## T-349' `⇒ **1**（旧条未被行尾互覆）。
- `B-395`：`grep -n '^| B-395 ' team/write-log.md` ⇒ **L681**；**且该行内含台账终值 `a9fb62b2e633f1ad`**（`tail -1 | grep -o` 命中）⇒ 回读行号与内容双向一致。
- `INDEX` §1：`awk NR>=116&&NR<=119` ⇒ **L117 旧行、L118 新行、L119 空行、L120 `---`**（**表格行连续、无空行断表**）。

**`R-031` 自指说明（照实）**：`T-350` §c 表格自身在写后被补填两次 ⇒ **`theory-ledger.md` 的指纹/行数随之再变**；表中 `write-log` 与 `INDEX` 两行所记**均为「当时读数」**，**`theory-ledger.md` 的终值以本报告 §3 与本 `B-395` 行为准**（同 `B-394` 处理方式）。

---

## 4 · `INDEX` §2 机器段：生成器三次读数（只经生成器重建）

命令：`$n team/tools/ledger-index.mjs`（`--check` ＝ 只读；无参 ＝ 写盘）。

| 轮 | 步 | 读数 | exit |
|---|---|---|---|
| 一 | `--check` | `STAT ledgerHeadings=517 rows=517 noStatus=3 joinedTitles=0 groups=L=61,G=24,R=35,EXP=1,OBS=26,E=1,I=1,T=347,PN=0,K=0,FIX=1,其他=20` ＋ `BLOCK lines=570 chars=42809` ＋「写盘后段内容会变化」 | **0** |
| 一 | 写盘 | `WROTE team/INDEX.md bytes=147593` | **0** |
| 一 | `--check` | 同 `STAT`／`BLOCK` ＋「段内容不变（**已幂等**）」 | **0** |
| 二 | `--check` | 同 `STAT`／`BLOCK` ＋「已幂等」 | **0** |
| 二 | 写盘 | `WROTE team/INDEX.md bytes=147592（内容与改前一致）` | **0** |
| 二 | `--check` | 同 `STAT`／`BLOCK` ＋「已幂等」 | **0** |
| 终 | `--check`（写账后复跑） | 同 `STAT`／`BLOCK` ＋「已幂等」 | **0** |

**§2 段内行数校验**：`ledgerHeadings=517` ＝ `rows=517`（**台账标题数 ＝ 段内表格行数**，无 `joinedTitles`，`noStatus=3` 与改前同）⇒ **一致**。
**轮二起因**：轮一落 `T-350` 行后，本单发现 §1 插入行与旧行之间多出一个空行（**会断开表格**）⇒ 去空行重跑，故有第二轮；**两轮 `exit` 全 0，末次「已幂等」**。

---

## 5 · 边界、残留与三态

**边界（全部照实）**：**只改本单写域四件**（`roles/README.md`／`theory-ledger.md`／`write-log.md`／`INDEX.md`）＋新增本报告与 `_tmp/reg-teamops-bak/**`；**未改 `app/src/**`**；**未改工作区根任何资产**；**未碰 `team/spec-ui.md` §3 冻结文本**；**未改被验件 `app/reports/team-ops-study.md`**（不符项**只标不改**）；**未改 `team/tools/README.md`／`nextlead-prompt-20261015.md`／`context-budget.md`**（B 节原建议落点，写域外）。**备份**＝`_tmp/reg-teamops-bak/`（**五件改前复制**：`README.md.pre`／`theory-ledger.md.pre`／`write-log.md.pre`／`INDEX.md.pre`／`team-ops-study.md.pre`）。

**残留 ①（未核）**：被验件对 `team/tools/README.md` 的**其余引用未逐条抽验**（本单按派单只抽 6 条）⇒ **该件整体行号质量＝「未核」**，**不得**据此判其全篇可靠或全篇不可靠。
**残留 ②（待 Lead／未核）**：两条规矩的**正典落点与编号未转正**（B 节原建议落点三件均在本单写域外）；**本单只有检索权与建议权，解释权在所有者**。
**残留 ③（待裁）**：若要修 `team-ops-study.md` 的行号漂移（§三 L42／§四 L50–L52／L129），**须先取所有者或 Lead 授权后另开单**——本单不越权改他人正文。
**读取留痕**：**未整份读任何 >32K 文件**（`theory-ledger.md`／`write-log.md`／`INDEX.md` 均按 `grep` ＋行段取数、`ctx-probe --last` 取末号）；**未跑 `app/**` 检查**；**未命中凭据类行段**（本单接触的段落中未见密钥／令牌／密码类内容）。
