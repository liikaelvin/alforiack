# attr-check · 归因机检报告：标「所有者批／裁定／原话」的行须能指到引文

**判据原文（动手前冻结，未加试、未换词、未改样本量）**：扫标有“所有者批/裁定/原话”的行，要求同行或邻行能指到引文；指不到即报。（同单另两条要求：负控制 ≥2；初跑给现存可疑行数。）——派单原文逐字照抄。

## 0 · 件与指纹（下列所有读数＝取自这两个指纹的文件）

| 件 | 字节 | 行 | sha256[0:16] |
|---|---|---|---|
| `app/selfcheck/check-owner-attribution.mjs` | 3386 | 51 | `658e85973eabb8c0` |
| `_tmp/attr-check/first-run.txt`（初跑原样输出，79 行逐行在案） | 14859 | 82 | `e11ac6cc215173a4` |

## 1 · 口径（冻结；同一份已落进检件首 12 行注释）

1. **标记行** ＝ `所有者` 紧跟 `批｜裁定｜原话`（＝简报三词的归因形态）。
2. **能指到** ＝ **±1 行窗口**（同行／上一行／下一行）内满足其一：① **引号引文**（`「…」`／`“…”`／`"…"`，内容 ≥2 字，且内容不是标记词自身）；② **文件:行 指针**（`app|team|harness|_tmp|dsh-docs|phone` 路径 ＋ 行号，接受 `:N`／`L N`／`第 N` 三式）。
3. **指不到 ⇒ 入报**。入报＝待处置，不等于该行是错的。
4. **附报层**（不作判据）：裸词 `裁定｜原话`（不含 `所有者`）同口径计数 —— 实测 **2015 命中／550 指不到**，绝大多数是「不裁定」「待裁定」这类非归因用法，故裸词层只列数、不列行。

## 2 · 初跑读数（实跑，全库 629 件）

```
$ "$n" app/selfcheck/check-owner-attribution.mjs .          # exit=1
扫描 629 件 · 标记行 485 · 可指到 406 · 可疑（指不到）79（其中待办/标题类 29）
附报·裸词层（裁定|原话，不含所有者）：命中 2015 · 指不到 550（仅对照，不作判据）
OWNER-ATTRIB files=629 marked=485 traceable=406 suspect=79 bareSuspect=550
```
可指到率 ＝ 406／485 ＝ **83.7%**；**可疑 79 行**，横跨 **49 件**（机器计数：`可疑行所属件数`＝49）。

**读数漂移（照实，三次读数各带指纹）**：本报告自身也在扫描范围内，故报告一落盘、全库计数即随之变。**剔除本报告自身**后，初跑与终跑两次读数**同为 79 行／49 件** ⇒ 本单工作期间**其余库面未变**。含自身的三次：初跑 629／485／406／**79**（`first-run.txt`，14859 B，`sha256[0:16]=e11ac6cc215173a4`）／复跑 630／489／409／**80**（`rerun.txt`，15087 B，`359e8fad9fa2630e`）／终跑 630／491／410／**81**（`final-run.txt`，15333 B，`f1d2459f0e3d351c`）；`diff` 实测三次之差**只来自本报告**（新增可疑行全落在 `app/reports/attr-check.md`）。本报告自身的可疑行数随本报告文字而变，**不作稳定读数**。复跑一次，末行逐字一致（读数稳定）。

## 3 · 负控制（须真报错）与正控制（须真通过）

| 控制 | 样本 | 命令 | 期望 | 实测 |
|---|---|---|---|---|
| 负 1 | `_tmp/attr-check/neg/neg1-no-cite.md`（标「所有者批」但同行邻行无引文无指针） | `… .mjs _tmp/attr-check/neg` | 报 | **报**（表头＋正文 2 行），**exit=1** |
| 负 2 | `neg2-pointer-outside-window.md`（指针落在第 5 行，超出 ±1） | 同上 | 报 | **报**（`neg2…:2`） |
| 负 3 | `neg3-bare-filename.md`（只点名 `record-owner-defaults.md`，不带行号） | 同上 | 报 | **报**（`neg3…:2`） |
| 正 1 | `pos1-inline-quote.md`（同行 `「这当然是预设。」`） | `… .mjs _tmp/attr-check/pos` | 通过 | 通过，**exit=0**，suspect=0 |
| 正 2 | `pos2-adjacent-pointer.md`（邻行 `team/spec-time-traceability.md:44`） | 同上 | 通过 | 通过 |
| 正 3 | `pos3-non-attribution.md`（裸词「裁定」非归因用法） | 同上 | 不误报 | 未命中主判据（marked=2、suspect=0） |

负控制合报：`files=3 marked=4 traceable=0 suspect=4`，**exit=1**（红）；正控制合报：`files=3 marked=2 traceable=2 suspect=0`，**exit=0**（绿）。
**另记一条承重细节**：负控制 1 的表头含引号包裹的标记词 `「所有者批」`；若不做「排除标记词自引」这一步，该件 2 行会被宽松口径误判为可指到（定点实测：宽口径 `true`／冻结口径 `false`）。本库全库层面该排除项**不改变读数**（0 行）。

## 4 · 现存可疑 79 行（按件压缩；逐行 120 字原文见 `_tmp/attr-check/first-run.txt`）

`app/reports/`：asset-citation-rules-verify.md:11｜asset-validity-table-v2.md:74｜asset-validity-table.md:67｜asset-validity-verify.md:57｜fix-a1-rest-conf.md:28｜fix-admin-concepts-final.md:30｜fix-admin-diary-stale.md:5｜fix-admin-residue.md:27｜fix-check-stage8-scope.md:22｜fix-fear-tier-verify.md:3/23｜fix-time-sync-growth.md:6/52｜injection-redteam.md:13｜owner-return-brief.md:69｜owner-safety-layer-concepts.md:1/3/5/48｜p7-fix.md:20/21/22/23｜preset-lib-onepage-v2.md:3｜qa-memscore-intent.md:30｜qa-safety-model-call.md:3/56/66｜record-owner-9.md:5｜record-trap-margin.md:10｜spec-god-final.md:7｜task-reg-plan599.md:15｜task-reg-runB.md:24｜task-worldview-ruling.md:6｜verify-admin-diary-inv.md:12

`team/`：INDEX.md:498｜NEXT-LEAD-PROMPT.md:88｜asks/Q-001.md:15｜design-user-psychology.md:5/62｜dev-brief.md:283｜dsh/_bak-NEXT-LEAD-PROMPT-20261015.md:88｜dsh/asset-citation-rules-20261015.md:7｜dsh/nextlead-prompt-20261015.md:98｜dsh/state-snapshot.md:116/118｜dsh/toolfilter-applied-20261015.md:76｜dsh/worldview-rulings-20261015.md:14｜intent-baseline.md:194/199/201/208/218｜old-code-foundation-review.md:10｜pending-owners.md:93/128/146/148/167｜spec-admin-ascension.md:78｜spec-breakpoints-rulings.md:1/45/50/68｜spec-preset-classes.md:70｜spec-refusal-visibility.md:7｜spec-stage6.md:31｜spec-stage8.md:197｜spec-time-traceability.md:32/44｜status.md:144｜theory-ledger.md:641/3171/4645/6957/6977/6993｜tools/asset-catalog-detail-20261015.md:1165/2654

## 5 · 分类（＝推读，机器读数之外的判读，未逐行人工复核）

- **待办/标题类 29 行**（含 `待所有者`／`需所有者`／`等所有者`／`由所有者定`／`所有者拍板` 或以 `#` 开头）＝**假阳候选**：它们是「等裁决」或章节名，不是「已裁」声明。分母是 79，这是其中最大一块。
- **镜像行 4 行**：`app/reports/p7-fix.md:20/21/22/23` 是簿内 P1/P2/P3/P5 行的节选；**簿内原行 `team/pending-owners.md:117/118/119/121` 不在可疑名单里**（其「出处」列带 `文件:行` 指针，可指到）⇒ 可疑的是报告节选丢了指针，非簿内原行。
- **自指行**（终跑口径 2 行；随本报告文字变动，见 §2 漂移段）＝**假阳候选**：它们在**描述**脚手架，不是在声称一条已裁；被标的理由是含标记词 `所有者批` 且窗口内无 `文件:行` 指针。
- **行内直陈引文但未加引号**（例 `team/spec-stage6.md:31`、`team/spec-stage8.md:197`、`app/reports/fix-time-sync-growth.md:52`）＝**假阳候选**：引文就在行内，机器只认引号符号。
- **真归因、窗口内确实既无引文也无指针**（重点待处置，推读 11 行）：`app/reports/fix-a1-rest-conf.md:28`、`owner-return-brief.md:69`、`fix-admin-residue.md:27`、`fix-fear-tier-verify.md:3`、`team/spec-breakpoints-rulings.md:45`、`team/pending-owners.md:146/148/167`、`team/INDEX.md:498`、`team/theory-ledger.md:3171`、`team/tools/asset-catalog-detail-20261015.md:2654`。

## 6 · 三态结论

- **检件可用性：通过** —— 负控制 3 例真报错（exit 1）、正控制 3 例真通过（exit 0）、复跑读数逐字一致。
- **归因面：未通过** —— 485 条标记行中 79 行（16.3%）指不到引文，其中推读 11 行为真归因待处置；本单只报不修（写域仅限本单三件）。
- **「79 行里哪些是真空缺」：无法判定** —— 机器只判「窗口内有没有引文符号或 文件:行 指针」；第 5 节的类属＝推读，需人逐行看。

## 7 · 已知界限（照实）

- 只读检件：**未改任何被检文件**；写盘只有本报告、检件、`_tmp/attr-check/**`。
- 指针只验「形状＋行号」在场，**未跟进指针所指行是否真含该引文**（引文逐字比对属 `check-citations.mjs` 的活，本件不重复、不替代）。
- 未登记进 `app/selfcheck/check-all.mjs`（派单只许「新建检件＋报告」）；未新增任何写入口；未放宽判据。
