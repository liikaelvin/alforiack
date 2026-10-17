# task-reg-runE · 入账本轮＋刷新一页

- 角色：档案官（团队唯一旧资产入口与台账维护者）｜**只入账、只追加、只登记指针、只标注**｜依据 `R-007`＋`R-012`＋`R-014`＋`R-015`＋`R-031`｜数值口径＝**乙**，**未放宽任何判据**，**未新增写入口（仍恰 5 条）**。
- 写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/owner-return-brief.md`／`app/reports/task-reg-runE.md`／`_tmp/reg-runE/**`（**先落骨架，后填**）。

## 一 · 三行回答

1. **报告路径＋指纹**＝`app/reports/task-reg-runE.md`（本件；**指纹见 `_tmp/reg-runE/final.txt`，本件不自写自指指纹**）。
2. **台账／write-log 末号**＝台账末条 **`T-413`**（标题落第 **7633** 行；编号＝读末号 `T-412`＋1）／write-log 末行 **`B-447`**（落第 **769** 行；编号＝读末号 `B-446`＋1；写后回读 `^| B-447 |` 命中 1）。
3. **幂等与一页结果**＝`INDEX` §2 三步（`--check` → 写盘 → `--check`）**末次「段内容不变（已幂等）」、三 `exit` 全 0**（`ledgerHeadings=rows` **580**、`T` 组 **410**；`pre_intact=true`／`suf_intact=true`／`seg_changed=true`）；一页 `owner-return-brief.md` **已刷新**（§一 **42→46** 件，新增 43–46＝行号接清新读数／变量混列归零／覆盖终判双读数／隐藏预设设计；§二 `reg-runE` 批注；§三总闸改本单自跑值）。

## 二 · 入账对象（本轮九单；`p7-fix` 已由 `T-412` 登记，不重复）

| 事项 | 件（字节／行／sha256[0:16]） | 关键读数（**均标为产出件自陈**） |
|---|---|---|
| 行号接清 | `fix-lineoff2.md` 5312／57／`37d2240e5c12ff43`；`fix-lineoff2-residual.md` 43853／238／`58aef2e9abe25add` | `total 1426→1442`／`exact 934→948`／**`lineoff 188→186`**；残留 186 条分类（A1 143／A2 2／C 16／D 6／E 15／G 4） |
| 覆盖终判 | `cover-final.md` 7520／58／`b6170e9ea8034baa` | 冻结行号口径 **16／0／4（未达 20/20）**；内容重定位 **20／0／0** |
| 变量混列归零 | `fix-varclass.md` 5114／36／`da90437e68722494` | **`mixed 5→0`**、负控制 4/4、`exit 0`；副作用＝`check-time-sweep` **8/8→6/8** |
| 隐藏预设设计 | `design-hidden-preset.md` 12674／85／`c65c195350bf9fea` | 白名单 9 类＋禁上屏 5 条（**只设计不写码**） |
| 未见世界第八组 | `impl-miss-world8.md` 15744／145／`70deeeb5756e753b`＋三件新源 `civ-rooms.ts`／`orthogonal-sides.ts`／`library-status.ts` | 零 import、零写路径 |
| 统一重建第九道 | `rebuild-gate9.md` 5634／49／`399132082d97f330` | `tsc` 0／`dist-sync` 0（260·260）／`check-all` 113／93／1 |
| 归因机检 | `check-owner-attribution.mjs` 3386／51／`658e85973eabb8c0`；`attr-check.md` 8615／69／`62bb6985ee7c8ac2` | 可疑 **79 行**／629 件；`exit=1` 系「只报不改」 |

## 三 · 本单自跑（非转抄；最终改动之后）

| 命令 | 退出码 | 末段输出 |
|---|---|---|
| `"$n" app/selfcheck/check-all.mjs` | **1** | `{"total":114,"passed":93,"failed":2,"skipped":19,"exit":1}`；failures＝`check-owner-attribution.mjs`＋`check-time-sweep.mjs`（**两红均只报不改**） |
| `"$n" _tmp/reg-runE/index-steps.sh`（内含 §2 三步） | 0 | `ledgerHeadings=580 rows=580`；`WROTE team/INDEX.md bytes=192171`；末次「段内容不变（已幂等）」 |
| `"$n" _tmp/reg-runE/cite-check.mjs` | 0 | `cases=4 fails=0 negativeControls=1/1 expected-miss=true` |
| `test -s app/reports/task-reg-runE.md` | 0 | `ARTIFACT_OK` |

**写入口只读复算**＝`app/src/adapters/ui-api.ts` L100 `WRITE_ACTIONS` 实读 **5** ⇒ 仍恰 5 条。

## 四 · 改动四件（改前 → 改后）

| 文件 | 改前（B／行／指纹） | 改后（B／行／指纹） |
|---|---|---|
| `team/theory-ledger.md` | 1305916／7631／`ce00b3a689667a38` | **1316432／7654／`c0e9d750aa3b3a85`**（`cmp -n 1305916` ⇒ `PREFIX-INTACT=YES`） |
| `team/write-log.md` | 997858／767／`1dbe05217ec9aca0` | **1005820／769／`35fb2d875d6a6482`** |
| `team/INDEX.md` | 191525／826／`5083bdd4cdc94f98` | **192171／828／`cbaea2f7004987ce`** |
| `app/reports/owner-return-brief.md` | 24373／81／`385355022bd3c0c1` | **27060／88／`7f73d0786e5cb867`** |

## 五 · 边界与残留（照登，不代裁）

- **边界**＝未改被入账七件一字（只读复算指纹）；未改工作区根资产正文；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；**未跑**官方 `check-citations.mjs`（其固定重写 `app/reports/citation-audit.md`，属他单写域；读数转登 `fix-lineoff2`）；**未命中凭据类内容**。
- **残留**＝① **`lineoff=186` 未归零**（A1 143 条＝「行号本就对、仅差装饰」，消除须改**引文文字**，与本批约束相冲 ⇒ 改不改归所有者）；② **`check-time-sweep` 一红未修**（归因已由 `fix-varclass` 复算证明；该器不在本单写域）；③ **归因机检可疑 79 行未处置**（含假阳候选 33 行）；④ **跳过 19 项 ≠ 通过**；⑤ **接线层未闭**（三件新源无消费方，不下「无损失／等价」结论）；⑥ 「覆盖终判」**两读数并列、只登记不代裁**；⑦ 超行数与行数口径沿用历批待一次认账；⑧ 待所有者条目仍全部未拍；⑨ 账本一改行号即漂，**引用前复算指纹与行号**。
- **证据等级**：被入账件读数＝**转登（其自陈）**；本单自跑项＝**查到**；所有者口径＝**未转述**（解释权在所有者，本单只有检索权与建议权）。
