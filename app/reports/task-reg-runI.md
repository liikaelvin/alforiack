# task-reg-runI · 入账本轮＋刷新一页（档案官；`reg-runI`／run `run-mvbu23ah-2da9`）

时钟：本会话 `date` 实测 `Sat Oct 17 11:34:01 2026`。口径：只入账、只追加、只登指针；**未放宽判据、未新增写入口**（`app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 实读 **5**）。

## 一、被入账件（本单当场复算，未改一字）

| 件 | B／行／sha256[0:16] | 单 |
|---|---|---|
| `app/reports/impl-miss-init8.md` | 13185／89／`d8c7fef95dac184b` | 未见·初始化/人格第八组 |
| `app/reports/impl-miss-mem9.md` | 14017／138／`6841d6808d36086d` | 未见·记忆第九组 |
| `app/reports/impl-miss-world10.md` | 9929／98／`4089a9df08e6e6c6` | 未见·世界第十组 |
| `app/reports/impl-miss-safety8.md` | 13848／81／`82fa47d109a9439c` | 未见·安全/边界第八组 |
| `app/selfcheck/check-hidden-preset.mjs` | 6020／60／`3d450ed18dd531e0` | 隐藏预设三机检 |
| `app/reports/design-hidden-preset.md` | 12674／85／`c65c195350bf9fea` | 断言面（M1/M2/M3） |
| `app/reports/impl-hidden-preset-checks.md` | 4792／48／`175d823fd9718fcd` | 实现件 |
| `app/reports/residual-1.md` | 6106／35／`6b20e8ddd05c8164` | 残余 1 例查证 |
| `app/reports/rebuild-gate12.md` | 2369／50／`b84369645cd0f715` | 重建第十二道＋总闸 |

**本单自跑（非转抄）**：`check-hidden-preset.mjs .` ⇒ **`exit 0`／`VERDICT: PASS`**；M1 源件 58 件命中 **1**（`ui-api-debug-dict.ts`:55「预设」，设计件 §6 **Q3 未拍板 ⇒ 豁免不判**）／M2 `range 4｜中线 4/4｜disabled=true｜无默认档回退=true`／M3 `17 维｜两遍逐位相同=true｜中线⇒未定非0=true｜指纹 7a4dc941572d4670`；**三负控制都真红**。**总闸读数＝转登** `rebuild-gate12.md`:41 原文 `total=126 passed=107 failed=0 skipped=19 exit=0`（证据等级＝**未载我方复跑**；上版 `reg-runH` 记 121／102／0／19，差 **+5**＝4 组检件＋隐藏预设检件，自洽）。

## 二、台账与 write-log（各追加一行）

- **`team/theory-ledger.md`**：末尾追加整条 **`T-417`**（标题落第 **7707** 行），编号＝读末号 `T-416`＋1；改前 1342662 B／7705 行／`c470f967d656e4d9` ⇒ 改后 1349813 B／7718 行／`f53c19db6f8899a7`；**旧行未改证据＝`cmp -n 1342662` 前缀逐字节 `LEDGER_PREFIX-INTACT=YES`**。
- **`team/write-log.md`**：本行 **`B-451`**（表内第 776 行），编号＝读末号 `B-450`＋1；改前 1029189 B／775 行／`597c240557b344f3` ⇒ 改后 1034873 B／776 行／`71411b9e178228ab`；**`WRITELOG_PREFIX-INTACT=YES`**。
- 备份：`_tmp/reg-runI/bak/{theory-ledger.md,write-log.md,INDEX.md,owner-return-brief.md}.pre`。

## 三、`INDEX` §2 机器段幂等 ＋ 引用机检

- 三步均用 `team/tools/ledger-index.mjs`：`--check`（**exit 0**，`ledgerHeadings=584 rows=584 groups=T=414`）→ 写盘（**exit 0**）→ `--check`（**exit 0**，末行逐字「**写盘后段内容不变（已幂等）**」）；BLOCK `lines=636→637 chars=51444→51690`；`T-417` 已入表（`team/INDEX.md` 第 **767** 行）。原文 `_tmp/reg-runI/index-{pre,pre2,write,post}.out`。
- 官方 `check-citations.mjs` **跑在 `_tmp/reg-runI/root` 镜像根**（真件 `app/reports/citation-audit.md` 未被本单写）⇒ **`exit 0`**、尾两行 `CITATIONS total=1599 exact=1075 lineoff=196 textmismatch=0 undecided=328`／`HOTSPOTS …`。**`textmismatch=0` ⇒ 本单所加逐字引用无一处失真**。

## 四、一页刷新（`app/reports/owner-return-brief.md`，只换本角色自有块）

改前 39262 B／106 行／`cfdff4ad85779fff` ⇒ 改后 **43865** B／**114** 行／`b2e527627b1984a0`。① 页首刷新行改 `reg-runI`；② §一 表 **58→63 行**（新增 #59 未见四组／#60 隐藏预设三检／#61 残余 1 例／#62 重建第十二道＋总闸／#63 本单入账）；③ §二 追加 `reg-runI` 待拍段（Q3 判定面 + M1 靠豁免 / Q1 冲突 / 8 处 `**` 上屏 / 服务端 JSON 仍含 `**` 是否纳入 C4 / code-health 两件越线）；④ §三 整块换总闸读数（126／107／0／19，**口径来源已标＝转登**）。

## 五、边界与残留

**边界**：只入账、只追加；未改被入账件一字（只读复算）；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；未碰他单写域；**未命中凭据类内容**。
**残留（照登，不代裁）**：① `check-code-health` 判据① 两件越线（425／407 > 400，例外表仅 `chain.ts`）**未处置**；② 界面侧 8 处 `**` 仍会上屏，补丁**待所有者裁**，`app/data/ui-shell-view.html` 旧快照带 7 行记号**须修后重生**；③ 服务端 JSON 文案（`ui-api.ts`:175/195/200/205/210/219/226）仍含 `**`，**是否纳入 C4 待 Lead 裁**；④ 设计件 §6 **7 条待拍未拍**（Q1／Q3 悬案）；⑤ **跳过 19 项 ≠ 通过**；⑥ 未见四组**只落结构、数值未取**；⑦ 账本一改行号即漂，引用前复算指纹与行号。
