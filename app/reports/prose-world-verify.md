# 核验：抽取链可测性 ＋ 世界件无冲突 ＋ 登记标注（`prose-world-verify`）

- 判据原文（冻结点；本单**不自加、不换词表、不改样本量**）：①「核抽取链的**覆盖率判据是否真可测**（逐条判）」②「核世界件与现有口径**有无冲突**（引用核）」③「核登记件的**标注**（**旧行未改**）」；另「跑 `check-citations.mjs`」＋「负控制 ≥2」。
- 仪器（**本单自写，不引用被验方脚本**）：`_tmp/prose-world-verify/instr-gcov.mjs`（4 判据可测性＋4 负控）／`instr-cite.mjs`（自写引用正则）／`instr-prefix.mjs`（前缀字节＋标注位）／`nc-mutate.mjs`（造变异副本）。
- 被核件指纹 `sha256[0:16]`（开核当场实算）：`design-prose-extraction.md`=`d0060e76c6ec2fa9`｜`design-world-input.md`=`2f3b9978fc570069`｜`record-owner-batch4.md`=`66edd5d329b31863`（三者与自陈**逐一相同**）｜`pending-owners.md`=`469a3c665bc1990c`｜`theory-ledger.md`=`025b3c75835e4e92`｜`spec-breakpoints-rulings.md`=`09c3495eecb1abb1`。
- 推读／实跑分开：以下**全为实跑读数**（另写仪器当场跑）；凡未跑到的，写"核不到"。

## 一 · 抽取链覆盖率判据（4 条）逐条判 —— 实跑 `instr-gcov.mjs`（样本＝自造 6 句散文＋6 条产出）

| 判据 | 判 | 读数（实跑） |
|---|---|---|
| G1 全覆盖 | **可测** | `分母=6 产出=6 地址合法=true`；多重集相等＝纯集合判定 |
| G2 覆盖率 | **不可测（判定门）** | 同一份产出两读：`含弃权=1.000／不含弃权=0.833` ⇒「有产出句」含不含 C0 未定义 ＋ 阈值待 P1 拍板 ⇒ 绿／红给不出 |
| G3 弃权带理由 | **部分可测** | 形状可机检（枚举成员）；**理由真伪无机械判据**（设计件自认"抽样人核"） |
| G4 quote 逐字 | **可测** | 子串判定；`quote 逐字命中失败 0 条` |

- 前置缺口 1 处（**不另计"不可测"**）：G1／G4 的判定都依赖**产出带句址**，而判据表只把"留址"写在 §2.1 切分口径里，未写成对产出的硬性字段；重句写错句址时引文照旧命中（G4 判不出）⇒ "可测"以「句址可信」为前提。
- 设计件自带负控制（「删任意一句必须真报错」）**可机检**：NC1 删一句散文 ⇒ G1 真红。

## 二 · 世界件与现有口径冲突 —— 引用核（实跑 `instr-cite.mjs`）

- 引用逐字：`design-world-input.md` 带引文引用 **43/43 逐字命中**，0 改写、0 无法判定；三件（世界件＋抽取件＋登记报告）合计 **54/54**。另 3 条**只给行区间、不带引文**的引用（如 `app/src/core/compile/world.ts` L123–L142）**两器都不验**，本单**实读源码逐条核过**（`validateWorld` 确在 L123–L142；`worldIdOf` 越界真抛在 L105–L111；两 markers 在 L161–L162）。
- §四"不冲突"对账**逐条核被引原文**（实读）：`世界系统.md` L40「两头都不直连。耦合只发生在感知层。」／`世界系统.md` L505「调制不在世界层产生,在感知层产生。」／`刺激与接口.md` L839「时钟(**唯一**)。」／`世界预设库.md` L118「两组标签都不许给对方那一侧写值。」／`team/spec-world-params.md` L42「参数表：29 → 31 项」／同件 L75「两个维度都必须有一类」——**均支持"不冲突"，冲突 0 例**。
- 连带影响 1 处（**非冲突，设计件已自认**）：加第 4 断面 ⇒ 注入形态须升版；`app/src/core/provenance.ts` L31 现为 `injection-form-v2`，同件 L39 已写"将来的对照必须用新形态重跑"，且 `app/data/` 内 **8 件**留档仍写 `injection-form-v2`（`grep -rl` 实读）⇒ 属**待登记的旧留档**。

## 三 · 登记件标注（旧行未改） —— 实跑 `instr-prefix.mjs`

- `team/pending-owners.md` §H：P1–P8 **8 行**；`已闭=[P4]`（恰 1）、`待确认=[P7,P8]`（恰 2）、`未标=[P1,P2,P3,P5,P6]`（恰 5）——与"只标 P4／P7／P8"**逐条相符**。
- 旧行未改：`team/pending-owners.md` L106「待所有者 **14 − 5 ＝ 9** 条」在场且与改前同；三件**旧内容逐字节为新文件前缀**（`pending-owners`／`spec-breakpoints-rulings`／`theory-ledger` 全 `INTACT=true`）。
- 依赖声明（**未核到的边界**）：改前基线取自**被验方自己的备份** `_tmp/rec-batch4/bak/*.bak.md`；其字节 13489 与自陈"改前 13489 B"一致 ⇒ 自洽，但**非独立来源**——本单只证到"与那份备份逐字节相容"。

## 四 · 负控制（≥2；**全部真报错**，各配正样本）

| 仪器 | 正样本（能通过） | 负控制（必须红） |
|---|---|---|
| `instr-gcov.mjs` | `GCOV positive=ALL-GREEN(G1/G3/G4) negative=4/4`、`exit 0` | NC1 删一句⇒G1 红｜NC2 quote 改字⇒G4 红｜NC3 弃权理由越界⇒G3 红｜NC4 句址错位⇒G1 红 |
| `instr-cite.mjs` | 三件 `quoted=54 exact=54 mismatch=0 undecidable=0` | NC-a 引文改一字⇒`mismatch=1`｜NC-b 带引文行号平移（L410→L411）⇒`mismatch=1`｜NC-c 改引文⇒`mismatch=1` |
| `instr-prefix.mjs` | `REGPOS=ALL-GREEN NEG=3/3`、`exit 0` | NC1 抹 P4 已闭标注⇒变红｜NC2 动旧前缀一行⇒`INTACT=false`｜NC3 给 P5 加标注⇒变红 |

- **仪器自曝修正 1 处（如实记）**：`instr-cite.mjs` 首版把引文窗口取到**跨行 90 字**，把下一行的「…」误挂到本条引用 ⇒ 假报 2 条不符；窗口**限同行为止**后复跑 `mismatch=0`（假红＝仪器缺陷，非被核件问题）。

## 五 · 汇总（三态）＋不可测/冲突计数

- **① 抽取链可测性：部分通过** —— 可测 2（G1／G4）／部分可测 1（G3：形状可测、理由真伪不可测）／不可测 1（G2 判定门）。
- **② 世界件冲突：通过（0 例冲突）** —— 引用 43/43 逐字、§四 5 条对账逐条核过；另记 1 处连带影响（形态升版 ＋ 8 件旧留档）。
- **③ 登记标注：通过** —— 标注恰 P4／P7／P8、旧行与三件前缀逐字节未改；**唯改前基线取自被验方备份**。
- **计数：不可测 1 例（G2）＋部分可测 1 例（G3）；冲突 0 例。** 核不到即写核不到：本单未核「抽取器真跑后的产出」（设计件未给产出样本），"真可测"只证到**判据形式**层面。

## 六 · 命令与退出码（本单当场复跑）

- `"$n" _tmp/prose-world-verify/instr-gcov.mjs` ⇒ `exit 0`，尾行 `GCOV positive=ALL-GREEN(G1/G3/G4) negative=4/4`
- `"$n" _tmp/prose-world-verify/instr-prefix.mjs` ⇒ `exit 0`，尾行 `REGPOS=ALL-GREEN NEG=3/3`
- `"$n" _tmp/prose-world-verify/instr-cite.mjs <root> app/reports/design-world-input.md app/reports/design-prose-extraction.md app/reports/record-owner-batch4.md` ⇒ 尾行 `CITE-DIY targets=3 quoted=54 exact=54 mismatch=0 noquote=5 undecidable=0`
- `"$n" app/selfcheck/check-citations.mjs .` ⇒ 尾行读数见下（该器**恒 exit 0**，且重写 `app/reports/citation-audit.md`＝审计器自有产物）：`CITATIONS total=1247 exact=473 lineoff=479 textmismatch=0 undecided=295`（`exit 0`；`textmismatch=0` 为真判据，总数随并行单写盘会漂）
- 本件自检：`test -s app/reports/prose-world-verify.md` ⇒ `exit 0`；本件行数 ≤60；本件带引文的引用由 `check-citations.mjs` 全量扫到且 `textmismatch` 计入 0。
