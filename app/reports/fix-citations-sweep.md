# 清引用错位（第一批）：impl-miss-* / verify-miss-*

- 性质：**只修我们报告里的引用**（`app/reports/impl-miss-*.md`、`app/reports/verify-miss-*.md`）；**不动资产正文、不改产品逻辑、不碰 `app/selfcheck/check-citations.mjs`**。
- 依据：`app/reports/citation-audit.md` 第四节错位/改字清单（该清单里落在这两个文件族的条目：**8 条「行号错位」＋12 条「无法判定」＝20 条**；「引文改字」0 条）。
- 复跑命令：`"$n" app/selfcheck/check-citations.mjs`（$n＝捆绑 node，工作目录＝工作区根）；幂等，只写 `citation-audit.md`。
- 本报告自指指纹：见文末第 4 节（写完另算）。

## 一 · 逐条台账（被指件｜原行号｜真行号｜改后引用逐字）

### A · 已改（1 条真错位 · 1 条真错位＋1 条弱）

| # | 被指件:行 | 原引用 | 真况 | 改后引用（逐字） |
|---|---|---|---|---|
| A1 | `app/reports/impl-miss-safety3.md:13` | `世界系统.md` **L762~L774** 那一格「**删掉她 ｜ 不适用 ｜ 没有这个操作**」 | 引文真行＝**L707**（`> \| **删掉她** \| **不适用** \| **没有这个操作**——飞升成管理员那一刻她已经停了 \|`）；§9.5 标题实起于 **L764**，L762 是上一段末句 | `世界系统.md` **L707** 那一格「**删掉她 ｜ 不适用 ｜ 没有这个操作**」（原写 L762~L774 系错位；§9.5 起于 L764，删她那一格实为 L707） |
| A2 | `app/reports/impl-miss-sense.md:15` | `design-code-definition-layer.md` **第 44 行**：**无对应机检脚本**；同片备注 1 记「没有承载物」 | 行号 **L44 对**（`未见：无对应机检脚本`）；错的是尾注——「没有承载物」实为同片备注 1 的 **L50**，不在 L44。另：该写法不落审计器口径（`第 N 行：` 后 40 字内无「」且中间夹了「：未见」）⇒ 属**漏登记** | `design-code-definition-layer.md` 第 44 行：`` `未见：无对应机检脚本` ``（同片备注 1 在 50 行） |

### B · 经手核判定为**误报**、不改（7 条）

判据：引用结构里那个 `文件名.md` / `L<数字>` 是**相邻引用的文件名锚点或表行序号**，不是本引用的落点。逐条手核原文得到。

| # | 被指件:行 | 引用原文 | 判定 | 手核证据 |
|---|---|---|---|---|
| B1 | `impl-miss-emo3.md:34` | `定义层.md` L720 | 误报 | 「变量定义.md」是**同行相邻引用**的文件名；`定义层.md` **L720＝「\| **情绪 10 维** \| 0 – 1 \| **0 = 该情绪不存在**…」**，行号对 |
| B2 | `impl-miss-expr3.md:7` | `理论总纲.md` L585 | 误报 | 「刺激与接口.md」是相邻引用；`理论总纲.md` L585＝「\| **表达六维** \| 由情绪 + 感情调制 \| **等于基线值** \|」，行号对 |
| B3 | `impl-miss-safety.md:17` | `理论总纲.md` L506 | 误报 | 引用写的是区间 **L506–L507**；引文在 **L507**，落在区间内 ⇒ 不算错位 |
| B4 | `impl-miss-safety.md:23` | `理论总纲.md` L476 | 误报 | 「L476（同上）」是对上一行的回指；真正引文标注在 **L1112**＝「\| **隔离性** \| 安全状态不被任何角色模块写入 \| 安全被污染 \|」，行号对 |
| B5 | `verify-miss-batch7.md:42` | `变量定义.md` L89 | 误报 | 手核：审计器取到的引文是同一格里**相邻引用**的文件名（那一条引的是另一件、另一行）；被指行 L89 是六维标题行清单首项，行号对 ⇒ 不改 |
| B6 | `verify-miss-batch7.md:43` | `初始化清单.md` L340 | 误报 | 手核：审计器取到的引文是同一格里**相邻引用**的文件名（那一条引的是另一件、另一行）；被指件 L340·L348 与同列 12 处行号一一列举，行号对 ⇒ 不改 |
| B7 | `impl-miss-sense.md:15` | `design-code-definition-layer.md` 第 44 行 | 见 A2 | L15 里「第 44 行」对；错的是尾注行号（已改）。此行**另行**发现一处未被审计器登记的同类错：同片行 `impl-miss-sense.md:14` 尾注「第 16 行」对，`impl-miss-emo3.md:14` 尾注原写 `design-code-definition-layer.md:41`，实为 **L44**（「未见：评价六维仅作八步输入组名出现…」）⇒ 已改（列 C1） |

### C · 审计器未登记、本轮手核补出并已改（1 条）

| # | 被指件:行 | 原引用 | 真况 | 改后引用（逐字） |
|---|---|---|---|---|
| C1 | `app/reports/impl-miss-emo3.md:14` | **未见**（`design-code-definition-layer.md:41`：「未见：评价六维仅作八步输入组名出现…」） | 该引文实为 `design-code-definition-layer.md` **L44**；L41 是被引文件的下一行（`app/src/core/numeric/eight-steps.ts:44、51` 无关） | **未见**（`design-code-definition-layer.md:44`（原写 :41 系错位）：「未见：评价六维仅作八步输入组名出现（`eight-steps.ts:44、51`），`parameters.json` 无评价维范围行」） |

### D · 未动（12 条「无法判定」）

审计器这 12 条给的都是「引文过短／不含行号锚点／疑非引文」一类**不可判定**，不是错位或改字；本轮**不猜、不改**（改它们等于替审计器改口径）。逐条见 `citation-audit.md` 第四节这两个文件族的行。

## 二 · 重跑审计器读数（改后）

命令：`"$n" app/selfcheck/check-citations.mjs`；退出码 **0**；尾部逐字：

```
CITATIONS total=1105 exact=342 lineoff=472 textmismatch=0 undecided=291
REPORT ...\app\reports\citation-audit.md
HOTSPOTS app/reports/init-db-B-section.md=73 team/theory-ledger.md=47 app/reports/task-b14-hanglist.md=39 team/write-log.md=31 app/reports/time-sweep-assets.md=29 app/reports/qa-admin-ascension.md=21 app/reports/qa-god-vs-wall.md=20 app/reports/rebuild-blueprint.md=19
```

两个文件族（`impl-miss-*`＋`verify-miss-*`）在审计器里的读数**前后对比**
（前＝改前审计快照 33 行，后＝改后重跑 33 行；同一台器、同一命令）：

| 口径 | 改前 | 改后 |
|---|---|---|
| 逐字命中 | 13 | **14** |
| 行号错位 | 8 | **7** |
| 引文改字 | 0 | 0 |
| 无法判定 | 12 | 12 |

- 逐字命中 +1、行号错位 −1：`impl-miss-sense.md:15` 由「行号错位」翻成「逐字命中（所标行含引文）」，被指件仍是 `design-code-definition-layer.md:44`（改的是尾注与登记口径）。
- **全库总数不可只归因于本单**：改前基线是 `citation-audit.md`（原件 sha256[0:16]＝`144d8e75e4e3060f`）里的 total=1102／exact=341／lineoff=470；改后重跑＝total=1105／exact=342／lineoff=472。本单对全库的确定贡献是：`impl-miss-sense.md:15` 由未登记变为已登记（+1 条、计入逐字命中）＋本报告自身**登记 1 条**（`app/reports/fix-citations-sweep.md:24`：行号对、引文与原文仅差 Markdown 装饰＝**装饰档**，非真错位）。**其余差异来自同期他单对 `app/reports/**` 的并发写入**（本轮实测 17:34–17:53 有 `impl-miss-init4.md`／`impl-miss-world5.md`／`impl-miss-mem5.md`／`verify-miss-batch10.md`／`team/*` 等被改）——本单**不认领**这部分读数变化，也不下「他单无影响」的判断。
- **剩余 7 条「行号错位」＝ 第 1 节 B 的手核误报**（文件名锚点／表行序号被当成落点）；**我没有改动被引资产，也没有改审计器口径**，所以这 7 条读数不会因本轮修复而变——要消掉它们得改审计器或改引用写法，两者都超出本单写域。
- **审计器口径的一个坑（供后续单参考，本单未改器）**：行号与引文之间的「缝隙」只许 ≤40 个非 `|`／非 `「` 字符，且**连 `「` 在内**被吞；所以「行号＋中文说明＋引文」这种写法会整条**不被登记**（不是报错，是静默漏掉）。`impl-miss-sense.md:15` 原写法就是这样漏掉的（第 1 节 A2）。

## 三 · 未决项（如实报，不代替核验）

1. **误报 7 条**：本单仅手核判定，未改审计器；「是否把文件名锚点／表行序号排除出落点」属口径决定，归所有者/后续单。
2. **`design-code-pending-master.md` 行号自身对不上**：`impl-miss-safety3.md`（第 7、76 行）引该件 `WS L762~L774`，而 `世界系统.md` 的 §9.5 实起于 **L764**、删她那一格在 **L707**。该件不在本单写域，**未改**；A1 已把直接引 `世界系统.md` 的那处修对。
3. **审计器登记缺口**：`impl-miss-*.md` 行首非 `| ` 的表行（如 `| E1 |`）在本轮扫描中**未被登记**（我在 `citation-audit.md` 第四节未能找到 `design-code-definition-layer.md:44` 这一行）——「未登记 ≠ 无错」，见 C1（它就是这样漏出来的）。
4. **本单未覆盖**的 `impl-miss-*`/`verify-miss-*` 里「无法判定」12 条与两族之外的 700+ 条，属后续批次。

## 四 · 指纹（`sha256sum` 重算；本报告自指＝写完此节后重算的旧值）

| 文件 | sha256[0:16] |
|---|---|
| `app/reports/impl-miss-safety3.md`（改后） | `974258eb08e1668e` |
| `app/reports/impl-miss-sense.md`（改后） | `feb0a1bca7d716dc` |
| `app/reports/impl-miss-emo3.md`（改后） | `8d8c384023f82990` |
| `app/reports/fix-citations-sweep.md`（本报告） | **自指**：本文件改一次指纹就变一次，故不在此固化；复核时现算 |

复核命令（逐条）：`sha256sum app/reports/impl-miss-safety3.md app/reports/impl-miss-sense.md app/reports/impl-miss-emo3.md app/selfcheck/check-citations.mjs`。被引资产**一件未改**：`app/selfcheck/check-citations.mjs`＝`adf51cac070e2f3e`（与交接一致）；`app/reports/citation-audit.md` 是审计器自己的产物（每次复跑重写），本单只读不写。
