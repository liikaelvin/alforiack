# task-reg-miss7 —— 入账：未见 211 第七批＋进度

**单号** `reg-miss7`｜run `run-mvaq2kpm-gkiz`｜2026-10-16（`date` 实测 `Fri Oct 16 16:59:24 2026`）｜**只入账、只追加、不改码**（团队唯一旧资产入口与台账维护者）。

**三步**：**读盘**（台账末号＝`T-395`（标题落第 7304 行；属他单 `reg-miss6`）／`write-log` 末号＝`B-436`（落第 752 行）／`INDEX` §2 读数 `562/562`；四件均先落改前备份 `_tmp/reg-miss7/bak/**`）→ **写入** → **回读**。

## 一、入账对象（六件，均他单产出；只登指针与指纹、不搬正文、不改其一字）

| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/reports/impl-miss-emo3.md`（情绪/感知第四组，三条） | 63 | 12643 | `937120323280ed48` |
| `app/reports/impl-miss-init3.md`（初始化-日记第三组，三条） | 111 | 12127 | `75c2f7134351a1c0` |
| `app/reports/fix-citations-miss5.md`（引用订正单） | 25 | 3518 | `72b31d954d009602` |
| `app/reports/coverage-progress.md`（进度重算） | 49 | 6357 | `2972bf234df5fd87` |
| `app/reports/rebuild-gate3.md`（统一重建 dist 第三道） | 43 | 2648 | `dacd83a75194f1cd` |
| `app/reports/verify-miss-batch7.md`（独立核验） | 102 | 15818 | `83273a3a25fb67ed` |

核验件指纹**本单当场复算，与派单自陈逐字相符**；其余五件指纹亦为当场读数（`sha256sum`／`wc -l`／`stat -c%s`）。两件实现均取自「未见 211」、**均不需新取值**；订正单**只改标点、行号不动、资产不回改**；`rebuild-gate3` 的 SEAL `bb5df0779b244ef4c5677481a04bc49845384a6e0a4daec54fc48930e244253a`（输入 2524 B）已由核验方**离线复算成立**。

## 二、核验转登（总判**部分通过**；不采信被验方自检）

- **通过**＝① 抽 **28** 条（≫6）中 **26 条逐码位对齐**；`fix-citations-miss5.md` 让 **batch-6 那 1 例偏差消除**（`记忆系统.md:503` 逐码位命中）② **未动数值**（数值三件与 batch-5 所记逐字相同、mtime 早于本批窗口）③ **未新增写入口**（`ui-api.ts:100` `WRITE_ACTIONS`＝5、与冻结五条逐字相同）④ **断言真报错**（自写负控制 **11/11 真变红**；另有被核方 4 条挖空判据实跑承重）⑤ 自跑 `check-all` `exit 0` `89/73/0/16` ⑥ 交付物在且非空。
- **未通过／未核到（只登记、本单不代裁）**＝(a) `impl-miss-emo3.md` **2 例偏差**：**D-1 并段**（`定义层.md:729–730` 两行并成一段、吃掉行尾 `——` 与行首缩进）／**D-2 截断未标注**（`:720` 引文系前缀截断、资产该行还多 11 字）；(b) 源码注释 `emotion-mapping.ts:9` 仍写 `变量定义.md L322`（**空行**）与同报告 §三自陈「已改 L323」**不一致**（机器判据不受影响）；(c) **`cov-progress` §4-0-6 自陈指纹 `938e607c…` 无法复算**（11 种口径全不命中，现状全文 `2972bf23…`）⇒ **不写成通过**，其过程件 `_tmp/cov-progress/raw-map.txt` 仅 137 B **未补全**；(d) `impl-miss-emo3.md` 自陈**自行向 `app/dist/core/numeric/` 落 9 个产物**，与全批约束「新增源文件不得自建 dist」**字面冲突**（本轮 `check-dist-sync` PASS、未残留口径差）；(e) 该件 §二「8 处 `= 数字`」**无法复现**（口径不同）；(f)「≤60 行」超线（`check-miss-emo3.mjs` **186**／`check-miss-init3.mjs` **144**）与行数口径不一致**待一次认账**；(g) 跳过 **16** 条、`≈154／21` 分栏正确性、`app/dist` 产物**内容新旧**、emo3 内部 7 条负控制承重性 ⇒ **未核到／无法判定**（跳过≠通过）。

## 三、进度（按派单要求写进台账）

`app/reports/coverage-progress.md` ⇒ **已落 N ＝ 36 条／仍未见 M ＝ 175 条**（基准 455＝**211N＋244P**；211−36＝175；分栏「不需取值可继续做 ≈154／必须等取值·裁定 21」＝**建议口径**、154＋21＝175 自洽）。该件自定口径：「已落」**不等于**「已核验通过」，三态解释权在所有者。

## 四、总闸与写入口（本单自跑／只读复算）
- `$n app/selfcheck/check-all.mjs` ⇒ **`{"total":89,"passed":73,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`**（上一版 `87／71／0／16`；`+2` 项／`+2` 过）；`check-dist-sync.mjs` ⇒ `源 .ts=211;dist .js=211;.d.ts=211;.js.map=211`／`PASS —— 一一对应=true`。**本单未改任何检查件、未自建 `dist`**。
- `ui-api.ts` **L100** `WRITE_ACTIONS` 实读 **5**（`POST /init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`）⇒ **仍恰 5 条**。
## 五、本单改动（四件修改 ＋ 两处新增；改前备份 `_tmp/reg-miss7/bak/**`）

| 文件 | 变化 | 改后 行／字节／`sha256_16` |
|---|---|---|
| `team/theory-ledger.md` | 末尾追加 `T-396`（编号＝读末号＋1） | 7355／1208521／`461f6f8c8f3dde0b` |
| `team/write-log.md` | 末尾追加 `B-437`（落第 753 行；编号＝读末号＋1） | 753／933074／`4d538727cec2c2de` |
| `team/INDEX.md` | §2 机器段三步 `--check`→写盘→`--check` | 811／186390／`bbb78d260427b3ea` |
| `app/reports/owner-return-brief.md` | 只换自有块（§一首行 25→**26 件**／新增第 26 行／§三读数／刷新行） | 55／10065／`c6e34abdd2fc634e` |
| `app/reports/task-reg-miss7.md` | 新增（本件） | 本件 |
| `_tmp/reg-miss7/**` | 四件备份＋entry／row／`append.mjs`／`verify.mjs`／`check-index.mjs`／INDEX 三次读数 | — |

- **旧行未改证据**＝`verify.mjs` 正跑 `C3_ledger_prefix_intact=1`／`C4_writelog_prefix_intact=1`（改前备份逐字节为改后前缀）⇒ `PREFIX-INTACT=YES`。
- **断言真报错（负控制 ≥2）**＝`$n _tmp/reg-miss7/verify.mjs` ⇒ `SUMMARY pos_fail=0 nc_red=7/7`、`exit 0`；`--nc` ⇒ **反面对照 7/7 全部真变红**、`exit 0`。
- **INDEX §2 幂等**＝三步 `exit` 全 **0**，末次「**段内容不变（已幂等）**」，`ledgerHeadings=563 rows=563`（段 616 行）；`check-index.mjs` ⇒ **`ONLY-BLOCK-CHANGED`**（标记 `begin=1/end=1`，标记外一字未改）。
- **证据合约（于最终改动之后自跑）**＝`test -s app/reports/task-reg-miss7.md` ⇒ `ARTIFACT_OK`、`exit 0`。
## 六、边界与残留

- **边界**＝只入账、只追加；未改被入账六件一字；未改工作区根任何资产正文；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；**未自建 `dist`**；未碰他单写域；**未命中凭据类行段**。
- **残留（照登）**＝① emo3 两例偏差（并段／截断未标注）与注释 `L322` 不一致**只登记、不改被入账件**；② `cov-progress` §4-0-6 自陈指纹**核不到**、过程件未补全 ⇒ **是否订正待所有者裁**；③ emo3 自建 9 个 dist 产物与全批约束**字面冲突**，**越界与否待裁**；④ 行数口径不一致与「≤60 行」超线待一次认账；⑤ 跳过 16 条（跳过≠通过）、`≈154／21` 分栏正确性、dist 产物内容新旧、emo3 内部负控制承重性**未核**；⑥ 两件**接线层仍缺**、核验件不下「无损失／等价」结论；⑦ `outDir` 无 `clean`、「构建后核对」不替代「构建前清目录」待裁；⑧ `cov-progress` §4-0-3／§4-0-4 两可 ±1、§4-0-1 未锚回条目是否另立口径**待所有者审**；⑨ 上一批遗留的 `fix-cite4` 交付物缺失**仍未补**（本单当场复核 `app/reports/fix-citations-miss4.md` 仍不存在）；⑩ 待所有者条目仍全部未拍（**解释权在所有者**）；⑪ 账本一改行号即漂，引用前复算指纹与行号。**权限声明**＝本单只有检索权与建议权；未裁任何实现好坏、未取任何数值、未改行号。
