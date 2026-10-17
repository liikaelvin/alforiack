# 入账报告 —— 未见211 第五批＋引用订正＋刷新一页（`reg-miss5`）

- 单号 `reg-miss5`｜run `run-mvap5wfp-9a2k`｜角色 **档案官**｜**只入账、只追加**｜绑定的 Node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记作 `$n`）。
- 本单**只登记指针与指纹、不搬正文、不改被入账件一字**；指纹皆本单当场复算（`sha256sum`／`wc -l`／`stat -c%s`），一律 `sha256_16`。骨架先落、后填。

## 一 · 被入账物（他单产出）

| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/reports/impl-miss-sense.md`（感知与评价·三条） | 58 | 8793 | `ee35acfe6a97d19e` |
| `app/reports/impl-miss-expr2.md`（表达第二组·三条；SEAL 口径＝除 SEAL 行外全文） | 66 | 10878 | `33d5bedd324736d0` |
| `app/reports/impl-miss-debug.md`（调试页只读面·三条） | 48 | 4800 | `6eebe0195c37d5ec` |
| `app/reports/fix-citations-miss3.md`（引用行号订正单·4 条） | 40 | 4740 | `c8b29f8a43943b8f` |
| `app/reports/verify-miss-batch5.md`（独立核验） | 43 | 9343 | `2dbd0248ff6e7872` |
| `app/selfcheck/check-miss-sense.mjs` / `-expr2` / `-debug.mjs` | 162/228/99 | 10959/13506/7162 | `f476e395bfbc7e5f`/`a285d9a148fd3578`/`9bf7914630aa4593` |

- **三件实现**（每件 **≤3 条**、均取自「未见 211」、**均不需新取值**）：感知与评价＝只读面 `PERCEPT_CHARACTER_READS`（恰两类）＋双向断言 `assertCharacterReads`／`MANIFESTATION_CRITERIA`（三行）＋两条真抛断言；表达第二组＝④基线分两类／⑤五标量基线驱动源登记／⑥驱动表不进上下文；调试页＝`modelError` 行号校准四栏／`fieldError` 路径订正（`core/compile/activation.ts` → `core/memory/activation.ts`）／`routeError` 摊平 18 项·`prompt` 第 12 项。
- **订正单**（本批第一单，专治第四批判据①不通过）：清单恰 **4 条**＝`世界系统.md` **243→241**（原行＝`▼`）／**476→477**（原行＝`>`）／**470→465**（原行＝相邻多云表行）／`team/spec-ui.md` **31→97**（原行＝空行，且声明引文非逐字、该串全文件出现 0 次）。被指件指纹 `9a386f2f5b585f68`／`f0bdf1b8651ba77f` **与 batch-4 所记逐字相符 ⇒ 资产本批未被动过**。**订正只落在订正单**：声明方 `impl-miss-world2.md`／`impl-miss-cli.md` **不在其写域**，源报告保持旧行号。
- 源码落点（本单当场只读复算、未改一字）：`core/perceive/character-reads.ts` 85/3931/`7d16e7f3346f7a29`｜`core/perceive/manifestation.ts` 73/4140/`26c2ce0d85087fc9`｜`core/perceive/index.ts` 24/1063/`660b30967a66115a`｜`core/expression.ts` 295/15397/`6dd849d26d3433fe`｜`types/expression.ts` 83/4180/`5ac5dc1ddf429afd`｜`adapters/ui-api-debug.ts` 194/14030/`19c0ef9a23f4a651`｜`adapters/ui-api-debug-dict.ts` 112/14886/`79f0aaf17302debc`。**前五项与核验件 §1 所载逐项相同。**

## 二 · 核验结论（转登 `verify-miss-batch5.md`，未采信被验方自检）

**总判＝通过**（含 3 例偏差／存疑）：① 抽 **33** 条回查（≫6）**29 在位**（sense 10/10、debug 字典 6/6、订正单改后 **4/4**、另抽 13/13）；**另 4 条判红者正是订正单所依据的原错行号** ⇒ 判红系应然｜② **未动数值**（三件规格指纹与 batch-4 所记逐字相同、mtime 全早于本批 16:21）｜③ **未新增写入口**（独立解析＝冻结五条逐字相同、`method:'POST'` 注册 5、批内 7 件写行为关键词 0 命中）｜④ **断言真报错**（镜像沙箱 **M1–M5 5/5 真变红**、还原 5/5 回 `exit 0`）｜⑤ **引用逐字对齐** 通过｜⑥ 总闸自跑 `84／68／0／16 exit 0`｜⑦ 交付物存在非空。
**偏差／存疑照登（不代为处置）**：(1) 订正单把源报告排除在写域外 ⇒「引用逐字」在本批报告面成立、**历批源报告面仍是旧行号**，是否回填由所有者裁；(2) `人格分类.md:202` 一例指向段落起点 ⇒ 记**存疑（精度）**、不记错位；(3)「≤60 行」在本批被突破（`core/expression.ts` 295／`check-miss-expr2.mjs` 228／`check-miss-sense.mjs` 162；verifier 自数 295／229／163）⇒ 口径待所有者裁；(4) 派单简报 `77／61／0／16` 与本机实跑 `84／68／0／16` 两读数并存，本单不作因果归属；(5) `ui-api-debug.ts` **页面渲染面未自跑、不判**。

## 三 · 本单写入（写域内，只追加）

1. `team/theory-ledger.md`：末尾追加整条 **`T-394`**（编号＝读末号 `T-393`＋1；标题落第 **7277** 行；改前 **1176690** B／**7275** 行 → 改后 **1188050** B／**7302** 行；`cmp -n 1176690` 前缀逐字节 `PREFIX-INTACT=YES`，备份 `_tmp/reg-miss5/bak/theory-ledger.md.pre-t394`）。
2. `team/write-log.md`：末尾追加整行 **`B-435`**（编号＝读末号 `B-434`＋1；落第 **751** 行；改前 **910221** B／**750** 行 → 改后 **917298** B／**751** 行；前缀 `PREFIX-INTACT=YES`）。
3. `team/INDEX.md`：§2 机器段 `team/tools/ledger-index.mjs` 三步（`--check`→写盘→`--check`）；台账追加后 `ledgerHeadings=561 rows=561`，三次读数一致（`BLOCK lines=614 chars=47372`），末次打印「**段内容不变（已幂等）**」、三 `exit` 全 `0`；**标记间整段外零改动**（`_tmp/reg-miss5/check-index.mjs` ⇒ `headEq=true tailEq=true`、`ONLY-BLOCK-CHANGED`，185203→185580 B）。
4. `app/reports/owner-return-brief.md`：只替换档案官自有块（§一 23→**24** 件并新增第 24 行／§三总闸读数改为本单自跑 `84／68／0／16`／页首「本页刷新」行）；改前 **7412** B／**52** 行 → 53 行。
5. 新增：本件 ＋ `_tmp/reg-miss5/**`（四件改前备份 `bak/**`、`entry-t394.md`、`row-b435.md`、`append.mjs`、`check-index.mjs`、INDEX 三次读数）。

## 四 · 证据合约（本单自跑，均在最终改动之后）

- `test -s app/reports/task-reg-miss5.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- `$n app/selfcheck/check-all.mjs` ⇒ `{"total":84,"passed":68,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`。
- `$n _tmp/reg-miss5/append.mjs` ⇒ `exit 0`（`tline=7277`、`rowLine=751`、两处 `PREFIX-INTACT=YES`）。
- `$n _tmp/reg-miss5/check-index.mjs` ⇒ `exit 0`、`ONLY-BLOCK-CHANGED`。
- 写入口只读复算：`ui-api.ts:100` `WRITE_ACTIONS` ＝ **5** ⇒ 仍恰 5 条。

## 五 · 边界与残留

- **边界**：未改被入账五件一字；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**。
- **残留（照登，不代为处置）**：① 订正 4 条只落在订正单，两条源报告仍写旧行号，**是否回填待所有者裁**；② `人格分类.md:202` 一例**存疑（精度）**待一次认账；③「≤60 行」在本批被突破（295／228／162）**口径待所有者裁**；④ 派单简报计数 `77／61／0／16` 与本机实跑 `84／68／0／16` 两读数并存；⑤ `ui-api-debug.ts` 页面渲染面**未核**；⑥ 三件**接线层仍缺**、不下「无损失／等价」结论；⑦ 三件、订正单与核验件**回溯合规性未扫（`未载`）**；⑧ 待所有者条目仍全部未拍（解释权在所有者）；⑨ 账本一改行号即漂，引用前复算指纹与行号。
- **权限声明**：本单只有检索权与建议权，**解释权在所有者**；未裁实现好坏、未取数值、未改行号。**审批状态：已登记，待 Lead／所有者追认。**
- **本件指纹**：写自身会改自身 ⇒ 终值以本单回答所报为准。
