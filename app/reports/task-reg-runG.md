# task-reg-runG · 入账本轮＋刷新一页（档案官）

- 单号：`reg-runG`｜run：`run-mvb2uflz-xm5i`｜角色：档案官（团队唯一旧资产入口与台账维护者）｜依据 `R-007`＋`R-012`＋`R-014`＋`R-015`＋`R-031`。
- 性质：**只入账、只追加、只登记指针**；未改被入账件一字；**未新增写入口**（`WRITE_ACTIONS` 实读仍恰 **5** 条）；**未放宽任何判据**；未自建 `dist`；未碰他单写域；**未命中凭据类内容**。
- 骨架先落盘、后填（本条即填充后的终稿）。

## 一 · 三行回答

1. **报告路径＋指纹**＝`app/reports/task-reg-runG.md`（指纹＝**本件末行追加前**的复算值，见文末「本件指纹」＋`_tmp/reg-runG/final.txt`；**自指必然变动**，故不内嵌终值）。
2. **台账／write-log 末号**＝台账末条 **`T-415`**（标题落第 **7678** 行；编号＝读末号 `T-414`＋1）／write-log 末行 **`B-449`**（落第 **773** 行；编号＝读末号 `B-448`＋1；写后回读 `^| B-449` 命中 **1**）。
3. **幂等与一页结果**＝`INDEX` §2 三步（`--check` → 写盘 → `--check`）**三 `exit` 全 0、末次「段内容不变（已幂等）」**（`ledgerHeadings=rows` **582**、`T` 组 **412**、`noStatus=3`）；一页 `owner-return-brief.md` **已刷新**（§一 **51→55** 件＝新增 52–55；§二新增 `reg-runG` 批注；§三总闸读数改**本单自跑**值）。

## 二 · 入账对象（本 run 四类产出；`bytes`／`wc -l`／`sha256_16` 均本单当场复算）

| 类 | 件 | 值 |
|---|---|---|
| 修红（时间扫描 ④） | `app/reports/fix-timesweep.md` | **5128**／**55**／`bbf8d4267bb480a7` |
| 被改件（**非本单写域**，只登记） | `参数清单.md`（三处标注引文行号）／`app/selfcheck/check-time-sweep.mjs` | —／—／—；**12780**／**140**／`210ffdd5c2b198b2` |
| 立规＋机检 | `app/reports/reanchor-rule.md`／`app/selfcheck/check-reanchor.mjs`／规矩落点 `team/spec-datum-discipline.md` §7 | **5722**／**58**／`ad450c965b8468d5`；**6891**／**94**／`f4faa70cc99f640a`；规矩件本单未改 |
| 未见 211 初始化第七组 | `app/reports/impl-miss-init7.md`／`app/src/core/init/world-preset-products.ts`／`app/selfcheck/check-miss-init7.mjs` | **12382**／**93**／`c0ba2fa7434ce36a`；**7242**／**119**／`27f7fdd7617fac93`；**8476**／**168**／`f4b13e97679704b2`（自陈 169 行 **↔** 本单 `wc -l` 168） |
| 未见 211 日记第五组 | `app/reports/impl-miss-diary5.md`／`app/src/core/diary/dialogue-signals.ts`／`app/src/core/diary/index.ts`／`app/selfcheck/check-miss-diary5.mjs` | **13915**／**105**／`f7af883a056fba57`；**5542**／**57**／`74957bfc2b371bb9`；**1277**／**43**／`9d052509a8914760`；**12240**／**192**／`9040856521111b5e` |
| 未见 211 世界第九组 | `app/reports/impl-miss-world9.md`／`app/selfcheck/check-miss-world9.mjs`／`_tmp/miss-world9/run-nc.mjs` | **8793**／**114**／`3944bf1889c58ec5`；**10853**／**181**／`683e1909d1fffb39`；负控制驱动器 |
| 统一重建第十一道 | `app/reports/rebuild-gate11.md` | **2660**／**44**／`cfb0ee5dc5ff4098` |

**关键读数（**转登各件自陈**）**＝① 重锚三处 `L316／L967／L971` → **`L340／L991／L995`**（成因＝`fix-varclass` 在**标注块之前**加行、三处净下移 **24** 行，**引文文字一字未动**）；两处一起改 ⇒ 判据 **8/8**、④ 异常 `[]`；负控制改回旧号 ⇒ **6/8**（④ 不是空判据）。② 规矩三件＋`check-reanchor`：**检件=1／不一致=0／负控制三项 true**。③ 三组：init7 `exit 0`・`failed=0（断言 9 条负控制真报错）`・引用 **7/7**・`--nc` 静默 **6/6**；diary5 判据 **11**・负控制 **3** 条真变结果・引文 **20/20**；world9 **23 条判据**・**零源码改动**・负控制 **6 例**。④ 第十一道：`tsc` **0**（`dist` **268** 件全为新写）／`check-all` **0**（`120／101／0／19`）／`check-dist-sync` **0**（**268**×4 一一对应）；四件单跑＝code-health **1**・turn-model **0**・time-sweep **0**・reanchor **0**。

## 三 · 本单自跑（非转抄；均在最终改动之后）

| 命令（cwd＝工作区根） | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":120,"passed":101,"failed":0,"skipped":19,"exit":0,"failures":[]}`（日志 `_tmp/reg-runG/selfrun.log`） |
| `"$n" app/selfcheck/check-time-sweep.mjs` | **0** | `判据=8/8 通过；冲突行=129；文件=26`；`PASS ④ … 异常=[]` |
| `"$n" app/selfcheck/check-reanchor.mjs` | **0** | `检件=1；不一致检件=0；不一致资产=0`；负控制三项 `PASS` |
| `"$n" team/tools/ledger-index.mjs --check` → 写盘 → `--check` | **0／0／0** | 末次「段内容不变（已幂等）」；`WROTE team/INDEX.md bytes=193008` |
| 写入口只读复算（`ui-api.ts` **L100** `WRITE_ACTIONS`） | — | 实读 **5** ⇒ **仍恰 5 条** |
| `test -s app/reports/task-reg-runG.md` | **0** | `ARTIFACT_OK` |

## 四 · 改动四件（改前 → 改后）

| 文件 | 改前（B／行／指纹） | 改后（B／行／指纹） |
|---|---|---|
| `team/theory-ledger.md` | 1326819／7676／`0f56834ee1103a46` | **1334275／7689／`f831031f8df59075`**（`cmp -n 1326819` ⇒ `PREFIX-INTACT=YES`） |
| `team/write-log.md` | 1013361／771／`13f0fc4f43a2fb2f` | **1021244／773／`34c848a93c2d0739`** |
| `team/INDEX.md` | 192599／829／`81354d0126c7fed7` | **193008／830／`30b50701e31fe5d1`** |
| `app/reports/owner-return-brief.md` | 31985／95／`d48887e3efc97f01` | **35728／101／`d2e00230f6a1054a`** |

备份＝`_tmp/reg-runG/bak/{theory-ledger,write-log,INDEX,owner-return-brief}.md.pre`（各件改前快照）。

## 五 · 边界与残留（照登，不代裁）

- **边界**＝未改被入账件一字（只读复算指纹）；未改工作区根任何资产正文；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；未碰他单写域（含**未跑**官方 `app/selfcheck/check-citations.mjs`——其固定重写 `app/reports/citation-audit.md`）；未通读任何资产；**未命中凭据类内容**。
- **残留**＝① `check-code-health.mjs` 判据① 一红（`app/src/core/protection/registry.ts` **408 行 > 400**；**不在本 run 任何单的写域**，是否开单由所有者／Lead 裁）；② **未见 211 三组本轮无独立核验件** ⇒ 引用／数值／写入口三类判据**未经独立复核**，本单**不下通过结论**；**接线层未闭**（新源无消费方／调用点）；③ `check-reanchor.mjs` **94 行 > 60 行限**（压行与否由所有者裁）；④ `check-miss-init7.mjs` 行数口径差 1（自陈 169 ↔ 本单 168）沿用历批**待一次认账**；⑤ **跳过 19 项 ≠ 通过**（本单未跑其中任一件）；⑥ 日记侧「第四组」是否存在**未核**；⑦ 待所有者条目仍全部未拍（解释权在所有者，本单只有检索权与建议权）；⑧ 账本一改行号即漂，**引用前复算指纹与行号**。
- **证据等级**：被入账件读数＝**转登（其自陈）**；本单自跑项＝**查到**；所有者口径＝**未转述**。

## 本件指纹

- `app/reports/task-reg-runG.md` **追加本行之前**：`bytes`／`wc -l`／`sha256_16` 见 `_tmp/reg-runG/final.txt`（由本单自写脚本当场复算）。追加本行后自指必然变动，**校验法＝删掉本行（末行）后复算**。
