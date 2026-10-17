# lead-table-fix —— Lead 侧：`debug`／`emo3` 的总表编号对齐

> 单号 `lead-table`｜写域：`app/reports/design-code-pending-master.md`、`app/reports/coverage-progress.md`、本件、`_tmp/lead-table/**`。
> 依据：`app/reports/catchup-a-rest.md` §1 第 1／5 行（`debug`＝三条锚在 `app/src` 行号、主表编号 0/3；`emo3`＝只指片报告、总表无编号）。
> 口径：**只改总表侧**；旧行一字不改，只加行；不新增写入口、不放宽判据、不改分母。

## 1 · 编号口径（本单先把「编号」定义死，否则无法对齐）

- 主表 `design-code-pending-master.md` 的明细（L37–L105）**本身无逐条编号**，只有「片」和 455 个 `<br>` 切出的格子。
- 本单沿用 `coverage-progress.md` 已在用的编号：**只数 `︱N` 格**（未见），按主表**读取顺序**（行自上而下、格自左向右、`<br>` 切条）编 **#1–#211**；`︱P` 格不编号。
- 机算：`_tmp/lead-table/number.mjs` ⇒ `entries=455 N=211`。
- 口径复证（防自造编号）：与 `coverage-progress.md` 已登记的 **#4／#12／#30／#64／#68／#72** 六点逐点相符（`_tmp/lead-table/crosscheck.mjs`，`crossCheckBad=0`，exit 0）。

## 2 · 结论：`emo3` 三条 → 主表编号（标号，**非新立条目**）

| 声称条目（`impl-miss-emo3.md` §一） | 主表编号 | 主表格原样（本单未改） | 主表行 |
|---|---|---|---|
| 条 1 六维→情绪必要条件表（变量定义 L290–L323） | **#17** | `L290~L322︱N｜六维→情绪总表（必要条件、非完整函数）｜/` | L41 |
| 条 2 支配负载表（派生量与动力学 L161–L170） | **#70** | `L163~L170︱N｜支配的负载表（愤怒正最高／恐惧负最高…）｜/` | L56 |
| 条 3 评价六维范围「混用」（定义层 L720／L724） | **#10** | `L724︱N｜评价 6 维范围 −1–+1 / 0–1「混用」（§五）｜/` | L40 |

- 三条**本就在 455 条口径内**（不是 UI 线），故 `coverage-progress.md` §4-0-1 的「未锚回主表」不适用于它们。
- 是否据此把三条计入「已落 36」⇒ **由所有者裁**，本单只标号，**36／175 两个数一个未动**。

## 3 · 结论：`debug` 三条 → 主表 **0 条**（登记为「未覆盖」）

- `impl-miss-debug.md` §1 三条（`modelError` 引用校准／`fieldError` 路径口径／`routeError` 键序位点）依据件是 `gap-ui-surface.md` 的 UI 线（U 系列），**不在主表 455 条口径内**。
- 实测：`调试`／`ui-api-debug`／`debug-page` 在 `design-code-pending-master.md` 的 **455 条明细表体内**（`<table>`…`</tbody>`）**0 命中**（`number.mjs` 三行 `debug-scan[明细表体] … absent`；表外新增节里的自述文字不计证据）。
- 处置：登记桶＝「**未覆盖**（另立口径待所有者裁）」，**不新增总表条目、不改分母、不并计数**。降级不引入新数：主表仍 455（部分 244＋未见 210＋未覆盖 1）。

## 4 · 改动（只加行；旧行一字未改）

| 件 | 改动 | 位置 |
|---|---|---|
| `app/reports/design-code-pending-master.md` | **加**文末节「编号对齐（Lead 侧 · `debug`／`emo3` 的总表编号）」＝口径＋3 行编号表＋debug 0 条结论＋只加行声明 | 旧文 110 行（含 L12／L42／L107 的 C4-x 锚注、#22 降级）**原样**，新增节起自 L111 |
| `app/reports/coverage-progress.md` | **加** §6「Lead 侧编号对齐登记」4 条（6-1…6-4）＝emo3 三号／debug 未覆盖／口径复证／处置件 | §5 之后追加；§1「已落 36」、§2「175」**未改** |
| `_tmp/lead-table/number.mjs`、`crosscheck.mjs` | 新增只读脚本（编号机算／六点复证／两报告 sha16） | 探针目录 |

- 明细表结构复证：改动后重跑 `number.mjs` 仍 `entries=455 N=211`，且 `crosscheck.mjs` 六点锚（#4／#12／#30／#64／#68／#72）**全符** ⇒ 455 条明细的**条数、顺序、文本**未变。**如实记**：本机 `git rev-parse` 报 `not a git repository`，故「旧行一字未改」只有上述**结构＋锚点**旁证，**没有逐字节 diff**。

## 5 · 自验（命令 · 退出码 · 尾巴；`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`）

1. `"$n" _tmp/lead-table/number.mjs` ⇒ **0**：`entries=455 N=211`｜`HIT 六维→情绪总表 => #17 L41`／`HIT 支配的负载表 => #70 L56`／`HIT 评价 6 维范围 => #10 L40`｜`debug-scan[明细表体]` 三行全 `absent`。
2. `"$n" _tmp/lead-table/crosscheck.mjs` ⇒ **0**：`#4／#12／#30／#64／#68／#72` 六点全 `OK`；`entries=455 N=211 crossCheckBad=0`。
3. `test -s app/reports/lead-table-fix.md` ⇒ **0**（本件在场非空）。

## 6 · 三行结论

1. 报告：`app/reports/impl-miss-debug.md` `6eebe0195c37d5ec`（4800 B）／`app/reports/impl-miss-emo3.md` `9bd0d5e6ab62158b`（12669 B）；处置件 `app/reports/lead-table-fix.md`。
2. 改了 **6 条处置**＝`emo3` 三条**标上主表编号 #10／#17／#70**（不新立）、`debug` 三条**降级为「未覆盖」**（主表 0 条，不入分母）。
3. 主表**一致**：455 条明细 `entries=455 N=211` 不变、合计仍 244＋210＋1＝455、编号与既有登记六点全符；36／175 未动，计数取舍留给所有者。
