# task-reg-runJ · 入账本轮＋刷新一页（档案官 · `reg-runJ`）

**run**：`run-mvbuh3v4-gv29`（UI 收口四件（F1–F4）＋.ts 引用审计＋核验＋入账）｜**agent**：档案官｜**时钟**：`Sat Oct 17 11:44:05 2026`（本会话 `date` 实读）
**证据等级**：查到＝本单实读／转登＝照抄他单结论、本单未复跑｜**解释权在所有者**

## 1 · 改动清单（只追加、不改码）

| # | 文件 | 动作 | 读数 |
|---|---|---|---|
| 1 | `team/theory-ledger.md` | 末尾追加整条 **`T-418`**（标题落第 7720 行）；编号＝读末号 `T-417`＋1；**旧行一字未改** | 改前 **1349813** B／**7718** 行／`f53c19db…` → 追加后 **1353792** B／**7729** 行 |
| 2 | `team/write-log.md` | 表内追加一行 **`B-452`**；编号＝读末号 `B-451`＋1 | 改前 **1034873** B／**776** 行／`71411b9e…` |
| 3 | `team/INDEX.md` | §2 机器段三步 `--check` → 写盘 → 再 `--check`；**只替换 `LEDGER-INDEX` 标记间整段** | 改前 **193865** B／**832** 行／`494d0de1…` → **194260** B／**833** 行 |
| 4 | `app/reports/owner-return-brief.md` | **只替换档案官自有块**：页首刷新行＋§一 追加 4 行（第 64–67 行）＋标题计数按行号实读订正 **58→67**＋§二 一段＋§三 整块重写（旧 §三 整段加「上一版（`reg-runI`）留档」前缀保留） | 改前 **43865** B／**114** 行／`b2e52762…` |
| 5 | `app/reports/task-reg-runJ.md` | **新增**（本单报告） | 本件 |
| 6 | `_tmp/reg-runJ/**` | **新增**：四件改前备份 `bak/**`、读数原文 `readings/**`、引用审计镜像根 `root/**` | — |

**自订正披露**：`B-452` 这一行在收尾时按实读改了**本行自身**两处读数（§一 追加行数 3→4、标题计数 58→67）——**只改本单新写的这一行，未动任何他人旧行**。

## 2 · 只读复算（本单实跑，非转抄）

- 被核件：`app/reports/ui-closeout-verify.md` **50** 行／**5986** B／`sha256 90da4b3191a4a18ca85e1cd411b324044e8c0ef3ff2ab90f8d2d32c2b33cfff5` ⇒ 与交件申报**逐字一致**。
- 三态（**转登**，本单未复跑其仪器）：F1 通过／F4 通过／新检件通过／F2 部分通过（L108 未加注）／F3 部分通过（现盘 `app/dist` 渲染面 12 处）。
- 写入口：`app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 内 `'POST …'` 实读 **恰 5 条**（`/init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）⇒ **无新写入口**。
- 锚点复核（本单 `sed -n` 定点实读）：`groupOf`@`radar-groups.ts`:81 在位｜`PARAM_RANGE_BANDS`@`param-ranges.ts`:52、`];`@:158 未漂｜`world.ts`:141 含 `message:` 且无 `**`｜`serverRefusalParts`@**`ui-api-mobile.ts`:224**（核验件写的 `224` 指此件；`ui-api.ts` 内无该符号）。
- `**` 清零复核：`world.ts`:62、`ui-api-mobile-form.ts`:45、`ui-api-mobile.ts`:118/120/133/134 六处 **`**` 计数一律 0**。
- 文档侧：`team/spec-ui-plan.md` **103** 行／§6 表头 **4** 列／6 条／「需拍板」**0**；`team/spec-ui-answers.md` **71** 行／文末 `## F4 订正记录` 在位／:36 = `C2` 空组裁定行；`team/spec-init-options.md` **110** 行、:82 已改为「必拖」口径、**:108 旧口径未加注**。
- 越线照登：`wc -l` ⇒ `adapters/ui-api-mobile.ts` **425**／`core/protection/registry.ts` **407**（> 400，**只照登、未处置**）。

## 3 · 幂等与一页

**INDEX §2 幂等（三步全 `exit 0`）**

- `--check`（改后首跑）：`STAT ledgerHeadings=585 rows=585 noStatus=3 joinedTitles=0 groups=L=61,G=24,R=35,EXP=1,OBS=26,E=1,I=1,T=415,PN=0,K=0,FIX=1,其他=20`／`BLOCK lines=638`／`CHECK only（未写盘）；写盘后段内容会变化` ⇒ `EXIT=0`
- 写盘：`WROTE team/INDEX.md bytes=194260` ⇒ `WRITE_EXIT=0`
- `--check`（再跑）：同读数 ＋ `CHECK only（未写盘）；写盘后段内容不变（已幂等）` ⇒ `CHECK2_EXIT=0`
- 断言口径：台账 `^## ` 标题数 **585** ＝ 解析条目数 ＝ 段内表格行数 **585**（`noStatus=3` 为无「审批状态」字段的条目，脚本内既有口径）。

**一页（`app/reports/owner-return-brief.md`）**：§一 补 **4 行**（64 ⭢ UI 收口四件核验 三态／65 ⭢ 雷达空组裁定已落／66 ⭢ `.ts` 审计上线／67 ⭢ 本单入账读数）＋标题计数按行号实读订正（原写 58 件、实为 63 行，本单入账后 **67**）＋§二 新增一段「本 run 新出的待拍 4 条」＋§三 整块重写（**本单未复跑总闸，读数照登不冒充新读数**，只列本单自跑三件）。

**引用审计（官方 `app/selfcheck/check-citations.mjs`）**：跑在 **`_tmp/reg-runJ/root` 镜像根**（真件 `app/reports/citation-audit.md` 归属他处、**未被本单写**）⇒ `CIT_EXIT=0`，`CITATIONS total=1787 exact=488 lineoff=71` **`textmismatch=0`** `undecided=1228`。本单新增引用抽查：`theory-ledger.md:7728` → 逐字命中；`owner-return-brief.md:115` 两处 → 逐字命中；唯一「无法判定」为 2 字短引文 `C2`（口径内短引文不足以比对，非不符）。

**报告路径＋指纹**：`app/reports/task-reg-runJ.md`（**本件**；自指指纹不写进自身——**最终 sha256 落 `_tmp/reg-runJ/readings/report-sha256.txt`**，写完本行后复算；逐件指纹见 §5）。

## 4 · 边界与残留

**边界**：只入账、只追加；未改 `app/src/**`／`app/dist/**`／`app/data/**`；**未自建 `dist`**；**未新增写入口**；未碰他单写域；只读复算一律 `wc`／`sha256sum`／`sed -n`／`grep` 定点；**未命中凭据类内容**（未见 `apiKey`／`token`／`password` 类键值行）。

**残留（照登，不代裁）**：① F2 `:108` 旧口径「不拖动＝给默认值」未加注，与 B2＝甲「必拖」并存；② F3 上屏面：现盘 `app/dist` 渲染面 **12** 处、`app/data/ui-shell-view.html` 旧快照带 7 行记号**须修后重生**；③ F4 尾巴：`check-ts-refs` 对实件 **FAIL 1**（`spec-ui-answers.md`:62 → `ui-api.ts`:350，`groupOf` 已迁 `radar-groups.ts`）＋**BARE 6／AMBIG 2**（裸基名 `world.ts` 同名 4 处未消歧）；④ 本单**未复跑**核验件仪器，三态一律标「转登」；⑤ `check-code-health` ① 两件越线 425／407 **未处置**（属他单口径）；⑥ 账本一改行号即漂，**引用前复算指纹与行号**。

## 5 · 收尾读数（本单写完后的指纹；原文 `_tmp/reg-runJ/readings/final-sha256.txt`）

| 文件 | 行 | 字节 | sha256（前 16） |
|---|---|---|---|
| `team/theory-ledger.md` | **7729** | **1353792** | `222875bd2ad57b38` |
| `team/write-log.md` | **777** | **1038355** | `2beefb35fabd08e5` |
| `team/INDEX.md` | **833** | **194260** | `daef0339f5ae13fe` |
| `app/reports/owner-return-brief.md` | **122** | **48698** | `7f3fbcafc7a65766` |

**本件（`app/reports/task-reg-runJ.md`）自身的 sha256** 在写完本段后复算并落 `_tmp/reg-runJ/readings/report-sha256.txt`（自指指纹不写入自身）。
