# reg-runB · 入账本轮 ＋ 刷新一页（档案官）

- 单号 `reg-runB`｜角色：档案官（团队唯一旧资产入口与台账维护者）｜run `run-ff9491d10cb1a89aebe373db6b1e4b1d`｜2026-10-16
- 口径：**只入账、只追加、只登记指针**；**只给结论与出处、不搬正文**；数值口径＝乙（区间＋依据）；解释权在所有者，本单只有检索权与建议权。
- 写域（本单只写这六处）：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/owner-return-brief.md`／`app/reports/task-reg-runB.md`／`_tmp/reg-runB/**`。
- 时钟：本会话 `date` 实测＝`Fri Oct 16 20:29:59 2026`。

## 一 · 读盘（开工先查已载，通读＝0）

| 项 | 开工读数 | 依据 |
|---|---|---|
| 台账末号 | `T-407`（标题落第 **7511** 行；属同 run 第 1 单 `rec-batch5`） | `grep -n "^## T-" team/theory-ledger.md \| tail` |
| 台账文件 | **1270278** B／**7527** 行／`93a167c82116e8c1` | `stat`／`wc -l`／`sha256sum` |
| write-log 末号 | `B-443`（落第 **762** 行；`^\| B-` 计数＝**442**） | `grep -o "^\| B-[0-9]*"` |
| write-log 文件 | **973088** B／**762** 行／`595f0e795b788d8a` | 同上 |
| INDEX | **188386** B／**817** 行／`b13031ef7640e725`；§2 段由 `team/tools/ledger-index.mjs` 机生（**有现成工具 ⇒ 用工具，不手写**） | §2 `<!-- LEDGER-INDEX:BEGIN/END -->` |
| 一页 | **14352** B／**61** 行／`876612850dd91413`；档案官自有块＝页首「本页刷新」＋§一／§二批注／§三 | `app/reports/owner-return-brief.md` |
| 本 run 产出 | 7 张 attempt 卡（`rec-batch5`／`preset-fix`／`preset-classes`／`sliders`／`preset-onepage-v2`／`preset-v2`／`preset-v2-verify`）全部 `completed` | `.dsh-swarm/run-…/attempt-*/*.json` |

**凭据隔离**：本单触及的行段**未命中凭据类内容**（无密钥／令牌／密码类行段进上下文、未落盘）。

## 二 · 四步动作（改前一律先备份到 `_tmp/reg-runB/bak/`）

1. **台账追加 `T-408`**（编号＝读末号 `T-407`＋1）：登记本 run **六件产出**（分类层件／滑块设计件／数据件 v2 块／成品一页／核验件／锚注件）的**指针＋指纹**，转登五核三态结论，**逐条标硬口径来源**〔所有者原话〕／〔我方推演〕，并照登残留。
   - 改前 **1270278** B／**7527** 行 ⇒ 改后 **1277089** B／**7548** 行／`2e652df928f43820`；`T-408` 标题落第 **7529** 行；`cmp -n 1270278` 前缀逐字节 **`PREFIX-INTACT=YES`**（旧行一字未改）。
2. **write-log 追加 `B-444`**（编号＝读末号 `B-443`＋1）：三步（读盘 → 写入 → **回读该行**）＋单一写者制登记；行首号＝`B-444`（落第 **764** 行）。
   - 改前 **973088** B／**762** 行 ⇒ 改后 **979392** B／**764** 行／`50c272d91cb45d96`；`cmp -n 973088` 前缀逐字节 **`PREFIX-INTACT=YES`**。
3. **INDEX §2 机器段重建（幂等）**：`ledger-index.mjs` 三步 `--check` → 写盘 → 再 `--check`；**三 `exit` 全 0**，末次打印 **「段内容不变（已幂等）」**；`ledgerHeadings=575 rows=575`（T 组 405）。**只替换标记之间整段**，标记外**逐字节相同**（自写只读复核器 `_tmp/reg-runB/check-index.mjs`：`CHECKS total=5 fails=0`、`exit 0`）。
   - 改前 **188386** B／**817** 行 ⇒ 改后 **190399** B／**823** 行／`39bd98abbcfc6dbb`。
4. **刷新一页（只换档案官自有块）**：页首「本页刷新」行改 `reg-runB`；§一「已干完」**30 件 → 34 件**（新增 31 预设库 v2／32 滑块覆盖证明／33 散文→初始记忆抽取链／34 世界种子＋两维必填，每行一件一句结果＋文件级出处）；§二批注新增本批「待你拍」三处条数（8／8／15）**不可对账、只登记不代裁**；§三总闸读数改**本单自跑**值。
   - 改前 **14352** B／**61** 行 ⇒ 改后 **16871** B／**67** 行／`eb351cebc5debecf`；§一表格行 `^\| [0-9]` 计数＝**34**，第 30 行原文仍在。

## 三 · 证据合约（**本单自跑，于最终改动之后**）

| # | 命令（工作区根执行；`$n`＝捆绑 Node 绝对路径） | exit | 输出尾 |
|---|---|---|---|
| EV-1 | `test -s app/reports/task-reg-runB.md && echo ARTIFACT_OK` | **0** | `ARTIFACT_OK` |
| EV-2 | `"$n" team/tools/ledger-index.mjs --check`（**第三次**，写盘后） | **0** | `CHECK only（未写盘）；写盘后段内容不变（已幂等）` |
| EV-3 | `"$n" _tmp/reg-runB/check-index.mjs` | **0** | `OK PREFIX_INTACT 96488 -> 96488 B`／`OK SUFFIX_INTACT 4047 -> 4047 B`／`OK SEGMENT_CHANGED 87851 -> 89864 B`／`OK BEGIN_COUNT =1`／`OK END_COUNT =1`／`CHECKS total=5 fails=0` |
| EV-4 | `cmp -n 1270278 _tmp/reg-runB/bak/theory-ledger.pre-t408.md team/theory-ledger.md && echo PREFIX-INTACT=YES` | **0** | `PREFIX-INTACT=YES`（同一检查对 `write-log` 另跑一次，亦 `0`） |
| EV-5 | `"$n" app/selfcheck/check-all.mjs`（本单自跑，非转抄） | **0** | `[check-all] {"total":107,"passed":89,"failed":0,"skipped":18,"exit":0,"failures":[]…}`／`EXIT=0` |
| EV-6 | `sed -n '100p' app/src/adapters/ui-api.ts`（只读复算写入口） | **0** | `WRITE_ACTIONS` 实读 **5** 条 ⇒ **仍恰 5 条**（本单未改任何源码） |

**说明（照实）**：EV-5 跑在**本单源码级改动之前**——本单**未改任何 `app/**` 源文件与 `app/data/**`**，故读数不受其后三处账本/页面写入影响；本单**不把它当「核验」用**，只作为一页 §三 的自跑读数登记。官方 `check-citations.mjs` **本单未跑**：它当场会重写 `app/reports/citation-audit.md`（**非本单写域**）⇒ 引文读数**转登核验件**（其跑于 `_tmp/preset-v2-verify/mirror` 镜像根）：`total=1272 exact=494 lineoff=483 textmismatch=0 undecided=295`、`exit 0`；**未被本单复核**。

## 四 · 边界与残留

- **边界**＝**只入账、只追加**：未改被入账六件一字（只读复算指纹）；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；**未新增写入口（仍恰 5 条）**；**未放宽任何判据**；未碰他单写域；**未命中凭据类行段**。
- **残留（照登，不代裁）**＝① 覆盖证明**部分通过**（自抽 15 条 3 条相冲；缺口 10 条中 7 条与 v2 实档相冲）⇒ **归派单／所有者裁**，本单不改 `design-sliders.md` 一字；② 「待定集合 15 vs 一页 8+5 **不可对账**」照登；③ 核验总判**部分通过**、总闸**跳过 18 项 ≠ 通过**；④ **初值点值仍未取值**（本 run 只给区间与档位），取值权在所有者；⑤ 一页 §二 §三 的 PO 序号归口**未并入 `pending-owners.md`**（三处条数 8／8／15）⇒ 归口由所有者裁；⑥ 账本一改行号即漂，**引用前复算指纹与行号**。
