# task-reg-runD · 入账本轮＋刷新一页（档案官）

- 单号：`reg-runD`；run `run-mvb0somm-a3tg`；attempt `att-07aae0fa-e10d-486c-9e95-a0d03d76e4ab`；时钟 `date` 实测 `Fri Oct 16 22:03:38 2026`
- 写域（互斥）：`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、`app/reports/owner-return-brief.md`、`app/reports/task-reg-runD.md`、`_tmp/reg-runD/**`；**骨架先落盘（本件，早于任何写入）；只入账、只追加、只登记指针**。

## 0 · 口径与证据等级（照登）

| 项 | 值 |
|---|---|
| 本单性质 | 入账＋指数刷新（团队唯一旧资产入口与台账维护者） |
| 被入账物 | **他单产出，只登记指针与指纹、不搬正文、不改其文件一字** |
| 证据等级 | 读数＝**查到**（当场复算字节／行／`sha256[0:16]`）；被入账物**内容**＝**未转述、未复核**（除自跑读数外转登其自陈／核验件） |
| 解释权 | 在所有者；本单只有检索权与建议权 |

## 1 · 本 run 被入账物（读数＝本单当场复算）

| # | 件 | 字节／行／sha256[0:16] |
|---|---|---|
| 1 | `app/reports/fix-lineoff.md` | 3714／47／`f118f2ed20982b6d` |
| 2 | `_tmp/fix-lineoff/relocate-lineoff.mjs`（重定位器） | 4205／67／`37974b47729dfaed` |
| 3 | `app/reports/fix-lineoff-residual.md` | 38423／221／`d402f07b5850e30f` |
| 4 | `app/reports/fix-cover2.md` | 7643／52／`679a5d77a147dca1` |
| 5 | `app/reports/design-axes-sliders.md` | 14184／118／`b239ffa565312d0d` |
| 6 | `team/spec-variable-classes.md`＋`app/selfcheck/check-variable-classes.mjs` | 3311／45／`069765e56711a8ae`；5905／93／`dbfc2b82ec47cd5f` |
| 7 | `app/reports/axes-var-verify.md`（独立核验） | 8011／59／`bcc35d7f517496d7` |
| 附 | `record-trophy7.md`／`trophy-definition.md`（已由 `T-410` 登记） | 5014／60／`a4b3ebc976eb28cd`；22017／128／`b74d2a3e355770d2` |
| 附 | `citation-audit.md`（官方审计器产物，**非本单写域**） | 269546／1609／`a04d43c400ce8b53`（跑前跑后同值） |

**转登要点**：三核三态＝①轴＋滑块件**通过**｜②变量分类**部分通过**（资产侧 5 处混列仍在）｜③覆盖**部分通过**（自抽 14/14、全量 `55/60`）；偏差＝ADV-1／2／3 ＋ 缺口 5 例；负控制／正控制 8/8 如期望。

## 2 · 本单动作（先骨架、后填；末值＝最终态当场复算）

| # | 动作 | 落点 | 读数 |
|---|---|---|---|
| 1 | 追加整条 `T-411`（标题落第 **7597** 行） | `team/theory-ledger.md` | 改前 1292325 B／7595 行／`aae5b06a48ad6866` ⇒ **终值 1301311** B／**7616** 行／`56a22b8469c660e2`（单内修订 1 次）；`cmp -n 1292325` 前缀 `PREFIX-INTACT=YES` |
| 2 | 追加本行 `B-446` | `team/write-log.md` | 改前 988881 B／765 行／`11f6f4eea60c7199` ⇒ **终值 997699** B／**767** 行（自指，登记后不再复算；单内修订 2 次） |
| 3 | `INDEX` §2 机器段三步（`--check` → 写盘 → `--check`） | `team/INDEX.md` | `ledgerHeadings=rows 578`；末次**「段内容不变（已幂等）」**、三 `exit` 全 **0**；`pre_intact=true`(96488 B)／`suf_intact=true`(4047 B)／`seg_changed=true`；190813 B／824 行 ⇒ **191525** B／**826** 行／`5083bdd4cdc94f98` |
| 4 | 刷新一页（只换档案官自有块：本页刷新行＋§一第 39–42 件＋§二批注＋§三） | `app/reports/owner-return-brief.md` | 19817 B／73 行／`e7a9dbd2921f6f4b` ⇒ **24373** B／**81** 行／`385355022bd3c0c1` |
| 5 | 本件（骨架 → 填）＋ `_tmp/reg-runD/**` | 本件 | 骨架先落盘；四件改前备份 `bak/**`＋`append.mjs`／`check-index.mjs`／`mk-mirror.mjs` |

## 3 · 证据合约与自跑读数（于最终改动之后）

- **证据合约**：`test -s app/reports/task-reg-runD.md` ⇒ `ARTIFACT_OK`、**`exit 0`**。
- **官方审计器**（跑自建镜像根 `_tmp/reg-runD/mirror`；真件 `citation-audit.md` 跑前跑后同指纹 `a04d43c400ce8b53`）：**`exit 0`**、`CITATIONS total=1426 exact=934 lineoff=188 textmismatch=0 undecided=304`。
- **总闸**：`"$n" app/selfcheck/check-all.mjs`（日志 `_tmp/reg-runD/check-all.log`）⇒ `{"total":112,"passed":94,"failed":0,"skipped":18,"exit":0}`、**`exit 0`**（上一版 `reg-runC` 记 `111／93／0／18`）。
- **写入口（只读复算）**：`app/src/adapters/ui-api.ts` L100 `WRITE_ACTIONS` 实读 **5** ⇒ **仍恰 5 条**；**未自建 `dist`**、**未改任何源码／检查件**。

## 4 · 残留（照登，不代裁）

① 偏差 ADV-1／2／3、缺口 5 例、「20/20≠全量」只登记、不改被入账件。② `lineoff=187` 未归零（消除须改引文文字，与本批约束冲突）。③ **本单自证的新副作用：`INDEX` §2 重建使该段之后行号整体下移 +2 ⇒ 一条原逐字命中的引用变为行号错位（`lineoff` 187→188）**；每次重建都会小规模制造漂移，口径待所有者／Lead 裁。④ 资产侧 5 处混列未消。⑤ 轴件口径来源＝派单转述，原始件 `未载`。⑥ 接线层仍缺、不下「无损失／等价」结论。⑦ 超行数与行数口径沿用历批待一次认账。⑧ 跳过项 ≠ 通过。⑨ 待所有者条目仍全部未拍。⑩ 账本一改行号即漂，引用前复算指纹与行号。
