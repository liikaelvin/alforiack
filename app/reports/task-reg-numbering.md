# task-reg-numbering · 台账号位订正＋入账＋write-log＋INDEX 幂等（`reg-num`）

工作区根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；捆绑 Node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。时钟：本会话 `date` 实测＝`Thu Oct 15 19:58:00 2026`。行数一律 `ctx-probe` 口径（＝文件行数含末空行；与 `wc -l` 差 1 处已在各条标出）。

## 1 · 号位订正（读到什么、原样句、位点）

| 号 | 是什么 | 位点（改前→改后） | 原样句（台账内自陈，截一句） |
|---|---|---|---|
| `T-360` | 资产时效·登记（七件入账） | L6644（未动） | 「本单实占 **`T-360`**（＝末号 `T-359` ＋ 1）」 |
| `T-361` | **世界观裁定入账**：管理员＝撒旦（堕落的用户，非权限层） | L6693（未动） | 「简报叫 `T-360`，与实况不符（**L6644** 已占用）⇒ 本条实占 **`T-361`**」 |
| `T-362` | **β 方向纠正入账**：β_emo 0.5→0.2／β_aff 0.2→0.5（`L-51` 待追认） | L6707→L6707（未动） | 「简报叫本单写 `T-361`，与实况不符（**L6693** 已被 `worldview-record` 占用）⇒ 本条实占 **`T-362`**」（L6717） |

**订正动作**：在 `T-362` 条正文末（改前 L6719 之后）**行尾追加一行**说明「上批 β 方向纠正落成 `T-362`、不是 `T-361`；`T-361` 属他单」，**该行改后落第 6720 行**；`T-361`／`T-362` 的**任何旧行一字未改**（机械证明见 §4）。

## 2 · 新条 `T-363` 入账（含事件驱动口径 ＋ β 追认状态）

- **新条编号**：`T-363`（＝末号 `T-362` ＋ 1；**标题落第 6721 行**）。
- **① 事件驱动口径入账**（他单交件，本单只登读数）：`app/reports/fix-check-world-weather.md`＝`sha256_16`＝`0d1948af4a48abb2`（全 64 位 `0d1948af4a48abb2b1094e6035809c49b116c7fbd9024b6d4b00fdb4e0d354be`）／**10730 B**／**126 行**；件内原样句（第 109 行）「改前 → 改后总闸：`{"total":42,"passed":31,"failed":1,…}` → **`{"total":42,"passed":32,"failed":0,…}`**」。
- **本单独立复跑（不采信自陈）**：`<node> app/selfcheck/check-world-weather.mjs` **改前 `exit 1`**（`PASS 7／FAIL 1`，唯一失败 P7 资产对账）→ **该件定稿后 `exit 0`**（`判据＝11 条（P1–P9 ＋ NC-A／NC-B 负控制）；通过 11／失败 0`）。尾行存 `_tmp/reg-num/cww-after.out`。
- **② β 修正与追认状态**：`β_emo` 0.5→0.2／`β_aff` 0.2→0.5 已落 `app/data/approved-values-stage3.json`；**`approvalRef` 两条仍为 `L-51` ⇒ 状态＝「已纠正、未获追认」**；**`L-51` 待所有者追认**（本单不裁，解释权在所有者）。`app/reports/fix-beta-direction.md` 指纹 `d4a50b16…3903b50`（`T-362` 第 6713 行所载，**本单未复算**⇒证据等级「未转述」）。

## 3 · `team/INDEX.md` §2 机器段（命令 C）三次读数照录

| 读 | 命令 | `STAT` | `BLOCK` | 尾行 | exit |
|---|---|---|---|---|---|
| 1 | `ledger-index.mjs --check` | `ledgerHeadings=530 rows=530 noStatus=3 joinedTitles=0 groups=…,T=360,…,其他=20` | `lines=583 chars=44241` | 「CHECK only（未写盘）；写盘后段内容会变化」 | **0** |
| 2 | `ledger-index.mjs`（写盘） | 同读 1 | 同读 1 | `WROTE team/INDEX.md bytes=177027` | **0** |
| 3 | `ledger-index.mjs --check` | 同读 1 | 同读 1 | 「CHECK only（未写盘）；写盘后段内容不变（**已幂等**）」 | **0** |

原文存 `_tmp/reg-num/index-read{1,2,3}.out`。**改前基线**（本单开局读，exit **0**）：`ledgerHeadings=529 rows=529 …,T=359` ＋ `BLOCK lines=582 chars=44146`。该基线读数在改动后于临时副本重放复现（`/tmp/regnum-baseline/team/**` ← 改前备份，原文存 `_tmp/reg-num/index-read0.out`，exit 0，三行与开局读数逐字相同）。新增机器行：`T-361`＝L705、`T-362`＝L706、`T-363`＝L707（状态均 `已登记`）。

## 4 · 回读证据（改前→改后，逐件）

| 件 | 改前（写前一刻） | 改后 | 机械证明 |
|---|---|---|---|
| `team/theory-ledger.md` | `d1fc646f48452a3c`／1012856 B／6720 行 | `a14cfcd24eb088a7`／1017052 B／**6730 行** | `append-1.mjs`：`prefixByteIntact=true headIdentical=true`；`append-2.mjs`：同 |
| `team/INDEX.md` | `cc30add3f0c3ca79`／175476 B／769 行 | `6c336950d8c76e0a`／177027 B／**773 行** | `append-index-row.mjs`：`prefixByteIntact=true headIdentical=true tailIdentical=true`（§1 只插一行 L148，锚点＝改前 L147／L149 `---`） |
| `team/write-log.md` | `2491b2b29dae7597`／781728 B／709 行 | `53a40ef8c4b01c70`／785594 B／**710 行** | `append-wl.mjs`：`prefixByteIntact=true headIdentical=true`（新行 `B-406` 落第 **709** 行＝`wc -l` 708） |

改前备份：`_tmp/reg-num/bak/{theory-ledger.md,write-log.md,INDEX.md}`。**未新增写入口**（写入口仍恰 5 条，本单未碰 `eng-standards.md` §1 任何一条）。

## 5 · 证据契约（命令与退出码）

| # | 命令（在根目录执行） | exit | 尾行 |
|---|---|---|---|
| V1 | `test -s app/reports/task-reg-numbering.md && echo ARTIFACT_OK` | **0** | `ARTIFACT_OK` |
| V2 | `<node> team/tools/ledger-index.mjs --check`（末次） | **0** | 「段内容不变（已幂等）」 |
| V3 | `<node> app/selfcheck/check-world-weather.mjs` | **0** | 「通过 11／失败 0」 |

## 6 · 三态汇总与残留

- **通过**：号位订正已行尾追加（旧行未改，机械证明在案）；新条 `T-363` 已落第 6721 行；§1 挂一行；§2 机器段幂等（三读 exit 全 0）；`write-log` `B-406` 已落盘并回读。
- **未转述（本单未复算）**：`fix-check-world-weather.md` 件内自陈的三态与负控制计数（本单只复跑其检查件，未逐条回查其内部断言）；`fix-beta-direction.md` 的 `L-51` 回退路径（照录 `T-362`）。
- **待所有者**：`L-51` 追认（判「方向句错、批准值对」则按 `T-362` 第 6712 行所载回退件回退）；`T-363`／`B-406` 编号是否追认。
- **边界**：本单写域＝`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／本报告／`_tmp/reg-num/**`；其余一件未动。
