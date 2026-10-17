# R-020 重跑复核报告：task-45 变更后的依恋类型产物（task-46）

**判据冻结版＝ V1–V6（`task-40` 冻结，**本单未改、未加试**，I-001）；本次被检产物指纹：** `attachment.ts`＝`4d38c70a79bb5f5003475cd42c510fb46c3fc98d322377d6e43a904a96bb9e7f`（**未变**）／`index.ts`＝`b9744f8102787fa72e1d4c29667e59dbd878e371a897afabdb018a36a8f495cc`（**已变**：`c2c593ad…` → 本值）／留档 `stage35-attachment-shape.json`＝`2c8155206438457fc189acd71aa573ed67174feae5e6946497b2392321954117`（**未变**）／`check-stage35.mjs`＝`3a97d90a12fe514aec5b051f4edfe1da5a5d629c226a02e759cc0e01a57c1473`（**已变**：`1e8d7c1a…` → 本值）；**所依据 dist**＝`app/dist/core/compile/index.js`＝`bff3f821cb1fe26444b1c4c9cfc957d615580df890a804c6ac4dc9ff55582b10`。
**含本次变更的证据（行号）**：`index.ts` **L47–60**（值块）／**L61–67**（类型块）；`check-stage35.mjs` **L110–114**（汇总串）。
**仪器**：`app/verify/check-attachment-shape.mjs`＝`a1e3025ce0601330f44fe6027cd6b2811c14ff4318564a0dbb8d524c187173b2`（本单**未改**；单进程零 spawn，R-005）。
**复跑**：`node app/verify/check-attachment-shape.mjs`（0 全过／1 有 FAIL／2 有无法判定／3 有步骤无效）。

## 0 · 结论行（三态）

| 判据 | 三态 | 依据摘要 |
|---|---|---|
| **V1** 四类名逐字一致 | **通过** | 源侧与留档侧均＝`安全／迷恋／回避-轻视／恐惧-回避` |
| **V2** 两坐标＋值域 | **通过** | id 序同；值域均 `0 – 1`；性质 `驱动`／`倾向` 不同 |
| **V3** 未填任何数 | **通过** | 三重口径皆 0；6 个值槽全为 JSON `null` |
| **V4** 空真护栏 | **通过** | 无值 ⇒ 该步 `VACUOUS` 不计为证据；反事实（域内 ⇒ PASS／越界 ⇒ FAIL）证其有判别力 |
| **V5** 追加式导出 | **无法判定** | **无 VCS ⇒ 文本级 diff 不可得**；**本次新增转出 17→18 不改变此判定**（不升格，见 §4） |
| **V6** 四条缺口在场且指向 | **通过** | 四条齐；Q-011 暂缓／G-028 挂起／映射未载；未写成已完成 |

**判定数：通过 4／不通过 0／无法判定 1（V5）；FAIL 数＝0；负控制＝有效（2/2 真报错）。**
**分账**：本单结论**只对本页所引指纹成立**；**不回改 `task-40` 的 FAIL 计数（0）**。

## 1 · 订正①：桶转出 17 → 18（成立）

- **我方机械抽取**（`index.ts` L47–67，按 `from './attachment.js'` 的两块分别计数）：**值块 12 个 ＋ 类型块 6 个 ＝ 18**；**源文件导出 18 个**（`grep -cE "^export (const|function|type|interface)" attachment.ts`）⇒ **一一对应，缺 0、多 0**。
- 新转出的名字＝`AttachmentUnfilledValue`（类型别名）；现值块含 `ATTACHMENT_TYPE_SOURCE`，类型块含前述 6 个类型名。
- **我方仪器侧的变化**：`V5a 新增块自足（源导出 vs 桶转出）` 由 `task-40` 的 **FACT**（当时 18 vs 17）变为 **PASS**（18 vs 18）。**该条是我自加的严格度检查，不是冻结 V5 的一部分**（`task-40` §7-2 已登记）。
- **口径（R-008）**：计数对象＝`index.ts` 中 `from './attachment.js'` 语句内的转出名字；不含 `export type` 关键字本身。

## 2 · 订正②：`check-stage35.mjs` 汇总串为动态（成立）

- **无硬编码**：`grep -n "7/7\|共 8\|共8" check-stage35.mjs` ⇒ **无命中**；汇总串在 **L110–114** 由 `${results.length}`／`real.filter(ok).length`／`vacuous.length`／`failed` **动态拼接**，并自带口径注「**实数＝去空真后的条目集**——两个数不是同一集合」。
- **条目数（我方机械计数）**：`check()` 调用 **7** 处 ＋「空真」`results.push`（`vacuous: true`）**1** 处 ⇒ **8 条目**；`real` 集＝8−1＝**7**。
- **实跑原样输出（我方本机，19:xx 后）**：
  - 逐行：`PASS ×7` ＋ `VACUOUS ×1`（VACUOUS 行＝`② 「两坐标落在值域内」＝**空真（不计为证据）**`）；
  - 汇总：`[check-stage35] 共 8 条目：7 条实数通过 ＋ 1 条「空真」不计为证据（不通过 0 条；口径：**实数＝去空真后的条目集**——两个数不是同一集合）`；`EXIT=0`；读数随附留档 SHA＝`2c815520…`（与我方独立算的留档指纹**一致**）。

## 3 · 我方账目订正（R-031）与成因（**以我实跑复核为准**）

- **改前**（`app/reports/attachment-shape-verification.md` §6 原文）：「实跑输出为 `6/6 通过（另有 1 条「空真」不计为证据）`；**7＝条目总数、6＝去掉空真后的实数**」。
- **改后**：**「共 8 条目 ＝ 7 条实数通过 ＋ 1 条「空真」不计为证据」**；原写两个数**各少 1**。
- **成因（我自己的，不照抄 Lead 措辞）**：两处叠加——
  1. 我当时**并未实跑 `check-stage35.mjs`**，而是**从其源码推读汇总串**：把 `results.length` 记成 7、`real.length` 记成 6（**实为 8／7**）；
  2. 更重的一层：**我把这段「推读」写成了「实跑输出」** —— 未跑却写成已跑，属**观测冒充**，比数字错更严重。
- **对策**：凡引用他脚本／他人的读数，**必须实跑并留原样输出**；推读只能标「推读」。已按 R-031 回写进 `task-40` 报告 §6（附本条成因与作废说明）。

## 4 · V5 为何**仍**是「无法判定」（本次新增转出**不改变**它）

- 冻结 V5 要的是「`index.ts` **既有导出未被改动**」的**文本级 diff** ⇒ 需**变更前的 `index.ts` 文本**；本工作区**无 VCS**（`.git` 不存在，实测）。**新增转出 17→18 只说明"现在更全"，不能证明"既有语句一字未动"** ⇒ **不得升格为通过**。
- **支持证据（均通过，不升格）**：结构级＝新增为单一连续块且块内无既有名；契约级＝全 `app/src` 下游 `from '…compile/index.js'` 的 import 名 **3 个全部仍在**（桶导出 79 个，断链 0）；行为级＝**变更前留档 vs 现产出逐字节相同**（各 36825 B，均 `3403bcba…`）。
- **我不声称的事（R-006）**：dev-core 声明「**改前总数我没测 ⇒ 不声称未变**」；**我方同样不声称"改前桶转出总数未变"**——变更前 `index.ts` 文本不在盘上，**该点无人能证**。我只声称上列三条**支持证据**各自成立。

## 5 · 负控制／对照／正样本（本轮重跑，均按预注册，未换）

| 用例 | 样本 | 预期 | 实测 |
|---|---|---|---|
| NC-V1（源侧改名） | `out/attach-nc/nc-v1-source-types-renamed.ts` | V1a FAIL | **FAIL**，exit=1 |
| NC-V1（留档侧改名） | `out/attach-nc/nc-v1-record-types-renamed.json` | V1b FAIL | **FAIL**，exit=1 |
| NC-V3（塞越界数值 5） | `out/attach-nc/nc-v3-numeric-value.json` | V3a FAIL | **FAIL**（V3a／V3b／V3c／V3d＋V4 越界共 5 条），exit=1 |
| 对照（塞域内数值 0） | `out/attach-ctrl/ctrl-in-range-value.json` | V4 应 PASS（非空真） | **V4 PASS**；V3a 同时 FAIL（有数值） |
| 正样本（R-035） | 真实留档 | V1／V3 PASS | **PASS**；`[summary] 项=17 PASS=15 FAIL=0 无法判定=1 VACUOUS=1` |

## 6 · 指纹与效力边界

| 对象 | SHA-256 |
|---|---|
| `app/src/core/compile/index.ts` | `b9744f8102787fa72e1d4c29667e59dbd878e371a897afabdb018a36a8f495cc` |
| `app/selfcheck/check-stage35.mjs` | `3a97d90a12fe514aec5b051f4edfe1da5a5d629c226a02e759cc0e01a57c1473` |
| `app/src/core/compile/attachment.ts`（未变） | `4d38c70a79bb5f5003475cd42c510fb46c3fc98d322377d6e43a904a96bb9e7f` |
| `app/data/stage35-attachment-shape.json`（未变） | `2c8155206438457fc189acd71aa573ed67174feae5e6946497b2392321954117` |
| `app/dist/core/compile/index.js`（结论所依据） | `bff3f821cb1fe26444b1c4c9cfc957d615580df890a804c6ac4dc9ff55582b10` |
| `app/verify/check-attachment-shape.mjs`（仪器，未改） | `a1e3025ce0601330f44fe6027cd6b2811c14ff4318564a0dbb8d524c187173b2` |

- **效力边界**：本报告**只对上表指纹成立**；`app/dist/**` 可再生（L-9）⇒ dist 一变即须重跑（R-020）。
- **未做／未核**：未改 `app/src/**`、未改判据（I-001）、**未读资产**、**未采用** dev-core 自检读数作结论依据（§2 末仅以我方实跑输出为准）。
- **三态纪律**：V5 仍「无法判定」；`VACUOUS` 一步未计入通过数。
