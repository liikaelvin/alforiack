# 核验报告：《UI 计划》（task `ui-plan-verify`）

**判据原文（动手前冻结，逐字）**：「核验《UI 计划》：控件↔**写入口仅 5 条**（多处或新增即红）／不得出现禁展示三类／建角色三条写死／接口名与 `spec-ui-handoff.md` 抽样一致；跑 `check-citations.mjs`；负控制 ≥2。」

**被检件指纹**：`team/spec-ui-plan.md` sha256[0:16]＝`ad36bff7ea5b7a6b`｜bytes＝12747｜`wc -l`＝99（按 split 含末尾空行计 100）。
**参照件指纹**：`team/spec-ui-handoff.md`＝`3dcdd45aaaa6f2f9`｜`app/reports/design-hidden-preset.md`＝`c65c195350bf9fea`｜权威写入口集＝源码 `app/src/adapters/ui-api.ts`:100「export const WRITE_ACTIONS」（实读 5 条，不看被验方说法）。
**仪器（另写，不引用 `_tmp/ui-plan/*`）**：`_tmp/ui-plan-verify/check-ui-plan.mjs`（四核 A/B/C/D，exit 0/1）＋`_tmp/ui-plan-verify/nc.mjs`（负控制）。下列读数均为**实跑**；标「读法」者为我对判据的操作化定义，标「推读」者为人工读件（非机检）。

## 一 · 四核（实跑，正样本 RESULT pass／exit 0）

| 核 | 读数（仪器原样） | 判 |
|---|---|---|
| A 写入口仅 5 条 | `POST` 去重 **4/5**，全部 ∈ 源码 `WRITE_ACTIONS`，extras＝`[]`；`PUT/PATCH/DELETE`＝0；出处 L33 `/init/archive`、L39 `/init/confirm`、L39 `/init/restart`、L41 `/turn`（L42 另引 `GET /present/self`） | **通过** |
| B 不得出现禁展示三类 | §2 控件行 **32** 行，「显示什么数据」列涉三类者＝`[]`（驱动表／推导来源／判据库／内部区间／reason／code／payload／理由／判据 零命中）；「驱动表」全篇 1 处（L67）在禁止语境；§3 `B1` 禁展示三条仍在（三要素齐） | **通过** |
| C 建角色三条写死 | §4 三行齐：4.1 中线不可选／4.2 未拖动阻塞／4.3 无「预设」字样；各带 1 条引用，独立验真 **3/3 ok**（`app/reports/design-hidden-preset.md`:34「中线＝**开区间**」／:35「下一步**禁用**」／:10「不得出现「预设／分类」字样」） | **通过** |
| D 接口名抽样一致 | 抽样 5 条（`GET /present/self`／`POST /init/archive`／`POST /init/confirm`／`POST /init/restart`／`POST /turn`）**5/5** 逐字见于 `team/spec-ui-handoff.md`，缺＝`[]` | **通过** |

- **A 读法**：「仅 5 条」＝**上限**（新入口或越界写动词即红）；「多处」＝文中写入口清单须自洽——A3 断言无「写入口 6+ 条」式改口径句，且「5 条」口径只在 L68（`WRITE_ACTIONS` 恰 5）与 L99（不新增写入口）各出现一次、互不冲突。
- **B 读法**：禁三类**不得作为展示内容**；`B1` 禁条本身复述该词不计违规（反方向已设机检：**删掉禁条即红 B3**，堵「删判据过检」）。
- **C 推读**：三条均未落入 §6 待拍板（§6 六条为另行列示事项）。
- **旁证（非判据）**：本件引用（`.md`／非 `.md` 同形）我自算 42 条，验真 42 ok。

## 二 · `check-citations.mjs`（官方器，实跑）

- 命令：`"$n" app/selfcheck/check-citations.mjs _tmp/ui-plan-verify/mirror`（**镜像根**＝`team/**/*.md`＋`app/reports/**/*.md` 逐件复制，633 件；被检件副本指纹与原件同＝`ad36bff7ea5b7a6b`。用镜像根＝**不写 `app/reports/citation-audit.md`，守本单写域**）。
- 输出 tail：`CITATIONS total=1676 exact=418 lineoff=65 textmismatch=0 undecided=1193`；`HOTSPOTS` 前 8 不含本件。exit 0（本器为扫描器，恒 0）。
- 本件条目：**35 条**＝逐字命中 **32**／行号错位 2（器自注「行号对（L12／L52），仅差 Markdown 装饰」）／无法判定 1（引文「必填」2 字，器判过短不验）。

## 三 · 负控制（必须真报错：5 例，5/5 变红且红在预期核）

`A-new-write-entry`→`FAIL A1`（新增 `POST /self/diary/reset`）｜`B-show-forbidden`→`FAIL B1`（显示列改「驱动表＋判据库细节」）｜`B-ban-deleted`→`FAIL B3`（删 `B1` 禁条）｜`C-citation-lineoff`→`FAIL C4.1`（引用 34→36）｜`D-route-renamed`→`FAIL D1`（改名 `GET /present/self-x`）。五例 exit 均为 1；**未改件正样本 exit 0**（证明检查能通过，不是恒红）。

## 四 · 偏差（3 例；均**不**触及四核判据，故不改判）

1. 交接自述「`team/spec-ui-plan.md`（**100 行**）」；实测 `wc -l`＝**99**（末尾换行；按 split 计 100）⇒ 行数口径差 1。
2. 交接自述「引用 **41/41** 命中」（其自验脚本口径）；官方 `check-citations.mjs` 对同件可验 **35** 条＝32 逐字／2 装饰差／1 短引文 ⇒ 计数与口径不同（41≠35），3 条非逐字。
3. 写入口覆盖 **4/5**：控件未点名 `POST /init/compile`（B2 文字称「恰 5」）⇒ 上限未破，属覆盖缺 1 条，**不判红**。

## 五 · 结论（三态）

**四核：通过／通过／通过／通过；总判＝通过**（另跑 `check-citations.mjs` 已跑成、负控制 5/5 真报错）。未核到者：第 2 条偏差中 3 条非逐字引用的语义正误（器判「装饰差／过短」，**我不冒充已证无误**）；B 核未审「开发者调试页出处」等非 `.md` 展示位（超出本单四核范围，标**无法判定**，不计入通过）。
**本件未改**：`app/**`、`team/**`、资产、账本；未新增写入口；未放宽或删任何判据。
