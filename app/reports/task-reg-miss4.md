# 入账报告 —— 未见211 第四批＋刷新一页（`reg-miss4`）

- 单号 `reg-miss4`｜run `run-mvaoll4b-2rrt`｜角色 **档案官**｜**只入账、只追加**｜绑定的 Node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记作 `$n`）。
- 本单**只登记指针与指纹、不搬正文、不改被入账件一字**；指纹皆本单当场复算（`sha256sum`／`wc -l`／`stat -c%s`），一律 `sha256_16`。

## 一 · 被入账物（他单产出）

| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/reports/impl-miss-safety2.md`（SEAL 口径＝除 SEAL 行外全文） | 64 | 13800 | `3cca3c0dacc6a2ef` |
| `app/reports/impl-miss-init2.md` | 124 | 12645 | `87d1fda88872014d` |
| `app/reports/impl-miss-diary2.md` | 86 | 8748 | `906dbcc395dd3bbf` |
| `app/reports/impl-miss-params2.md` | 37 | 5345 | `b76e295a6a2a2516` |
| `app/reports/verify-miss-batch4.md`（核验） | 53 | 8977 | `159eeae0…74cce5`（全文 sha256，与派单自陈逐字相符） |
| `app/selfcheck/check-miss-safety2.mjs` / `-init2` / `-diary2` / `-params2.mjs` | 134/106/180/60 | 11744/7047/10696/4825 | `45f1adbcf823ca00`/`26823119fa1001d3`/`1e77e80f8ea33ac5`/`1f85f38e98578e98` |

源码落点（本单当场只读复算、未改一字）：`core/protection/forbidden-paths.ts` 58/3563/`8a93a0c4584b9c0a`｜`core/protection/refusal-detail-seal.ts` 60/3653/`3bee989536259155`｜`core/authority/bypass-attribution.ts` 59/3732/`efed2c681a7e4681`｜`core/init/world-seed.ts` 51/2946/`875cf52bcefcc449`｜`core/init/core-memory-empty.ts` 41/2448/`8b8fc6a103a1da5b`｜`core/init/first-utterance.ts` 53/3059/`8aaa8d9f37d0da60`｜`core/diary/library.ts` 315/15834/`ca864c2151f96024`（本批只在文件尾追加）。**七项与核验件 §1 所载逐项相同。**

## 二 · 核验结论（转登 `verify-miss-batch4.md`，未采信被验方自检）

**总判＝部分通过**：② **未动数值**（窗口内 26 件被写文件、规格数值面 0 件被改）｜③ **未新增写入口**（`ui-api.ts:100` `WRITE_ACTIONS` 五条逐字相同、`buildWriteRoutes` POST 路由＝5；批内 13 件 grep 写面零命中）｜④ **断言真报错**（镜像沙箱 4 条变异 4/4 真变红、还原 4/4 回 `exit 0`）｜⑤ **不重复**（32 个新导出名零重名；19 件历批报告命中 0）。
**判据① 不通过**：「文件＋行号＋原样句」56 条回查＝**在位 42／行号错位 11／位置映射存疑 2／引文改字 1**（分单在位数 safety2 10/11、init2 15/26、diary2 12/14、params2 5/5）；关键词均在资产里 ⇒ **属引用错位／引文改写、非编造**；**本单只登记、不代为处置**。
**附记照登**：`safety2` SEAL 独立复核 `MATCH=True`，但**口径表述与实算不符**（正文写「删 SEAL 行」、实算为「置空保留行结构」）；核验方自陈仪器两处缺陷已修正后采纳读数。

## 三 · 本单写入（写域内，只追加）

1. `team/theory-ledger.md`：末尾追加整条 **`T-393`**（编号＝读末号 `T-392`＋1；标题落第 **7249** 行；改前 1166587 B／7247 行 → 改后 1176690 B／7275 行；`cmp -n 1166587` 前缀逐字节 `PREFIX-INTACT=YES`）。
2. `team/write-log.md`：末尾追加整行 **`B-434`**（编号＝读末号 `B-433`＋1；落第 **750** 行；改前 902442 B／749 行 → 改后 910221 B／750 行；前缀 `PREFIX-INTACT=YES`）。
3. `team/INDEX.md`：§2 机器段 `team/tools/ledger-index.mjs` 三步（`--check`→写盘→`--check`）；台账追加前 `ledgerHeadings=559 rows=559` ⇒ 追加后／写盘前／写盘后均 **560/560**，末次打印「**段内容不变（已幂等）**」；**标记间整段外零改动**（`headEq=true tailEq=true`，183772→185203 B）。
4. `app/reports/owner-return-brief.md`：只替换档案官自有块（§一首行计数 22→23 并新增第 23 行／§三总闸读数改为本单自跑 `81／64／1／16`／页首「本页刷新」行）；改前 6688 B／51 行 → 52 行。
5. 新增：本件 ＋ `_tmp/reg-miss4/**`（四件改前备份 `bak/**`、`entry-t393.md`、`row-b434.md`、`append.mjs`、`check-index.mjs`、INDEX 三次读数）。

## 四 · 证据合约（本单自跑，均在最终改动之后）

- `test -s app/reports/task-reg-miss4.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- `$n app/selfcheck/check-all.mjs` ⇒ `{"total":81,"passed":64,"failed":1,"skipped":16,"exit":1,"failures":[{"file":"check-dist-sync.mjs","code":1}]}`。**唯一红件非本单造成**：`check-dist-sync.mjs` 缺 9 件 dist 产物＝`miss-safety2` 三新 `.ts` 的 `.js/.d.ts/.js.map`；`app/dist/**` **不在本单写域**。
- 四件机检原仓库自跑：`check-miss-{safety2,init2,diary2,params2}.mjs` ⇒ `exit` 0／0／0／0。
- 写入口只读复算：`ui-api.ts:100` `WRITE_ACTIONS` ＝ **5** ⇒ 仍恰 5 条。

## 五 · 边界与残留

- **边界**：未改被入账五件一字；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**。
- **残留（照登，不代为处置）**：① 判据①不通过（错位 11＋存疑 2＋引文改字 1）待一次认账；② `check-dist-sync` 缺 9 件 dist ⇒ 总闸 `failed=1`，重建归派单；③ `app/data/code-health.json`（mtime 16:07:01）由 `miss-init2` 自陈重写、系代码计数快照非规格数值，**是否算「动数值」本单不判**；④ `safety2` SEAL 口径表述待认账；⑤ 四件接线层仍缺、不下「无损失／等价」结论；⑥ 四件与核验件回溯合规性未扫（`未载`）；⑦ 待所有者条目仍全部未拍。
- **权限声明**：本单只有检索权与建议权，**解释权在所有者**；未裁实现好坏、未取数值、未改行号。**审批状态：已登记，待 Lead／所有者追认。**
- **本件指纹**：写自身会改自身 ⇒ 终值以本单回答所报为准。
