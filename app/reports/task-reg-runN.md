# task-reg-runN —— 入账本轮＋刷新债务表（档案官；run `run-mvbwasa3-zixe`）

> 写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/owner-return-brief.md`／`app/reports/task-reg-runN.md`／`_tmp/reg-runN/**`。
> 口径：**只入账、只追加、只登记指针、不搬正文**；未放宽判据、未新增写入口、未改 `app/src/**`（⇒ 无构建义务）。

## 一 · 写入清单（改前备份 `_tmp/reg-runN/bak/**`；被登记件一字未改）

| 件 | 改动 | 改前 | 改后 |
|---|---|---|---|
| `team/theory-ledger.md` | 末尾追加整条 **`T-422`**（编号＝读末号 `T-421`＋1；**纯追加**） | **1372761** B／**7771** 行／`49fd06b4b151a9a2` | **1380054**／**7787**／`9759dac70e5b887e` |
| `team/write-log.md` | 末尾追加本行 **`B-456`**（编号＝读末号 `B-455`＋1） | **1057711**／**781**／`544ed72c832d3fb4` | **1062982**／**782**／`2514b6df1687a83a` |
| `team/INDEX.md` | §2 机器段重建（**只替换 `<!-- LEDGER-INDEX:BEGIN/END -->` 标记间整段**） | **195606**／**836**／`a4874e73a4327635` | **195954**／**837**／`fe27ee7c4945302c` |
| `app/reports/debt-ledger.md` | **只追加 §9**（§0–§8 一字未改） | **18203**／**189**／`d593edae990c7adb` | **23181**／**230**／`3253e27932468a22` |
| `app/reports/owner-return-brief.md` | **只替换档案官自有块**：页首刷新行／§一 第 **82–85** 件＋标题计数 **81→85**／§二 一段／§三 整块重写（原块加「上一版」前缀保留） | **60397**／**159**／`a448f79355ad8aa0` | **65802**／**171**／`90ed7ee2a1faaf0f` |
| `app/reports/task-reg-runN.md` | 新增（先落骨架、后填） | — | 自指件，终值以复核方复算为准 |

- 被登记件（本单只读复算，未改一字）：`app/reports/rebuild-gate15.md` **2381** B／**40** 行／`5533d2eb871123a5`（与申报逐位一致）／`lead-table-fix.md` **5336**／**51**／`60fa98e37cc25197`／`report-gaps.md` **5727**／**54**／`b3c32875584fc57d`／`catchup-actions.md` **7316**／**54**／`ad104c82f40d3483`（**与 §8 相同 ⇒ 行动表本轮未刷**）；`debt-ledger.md` 旧行保全证明 `cmp -n 18203` 前缀逐字节相同、`PREFIX-INTACT=YES`。

## 二 · 自跑读数（非转抄；**均在最终改动之后**）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" team/tools/ledger-index.mjs --check`（改前） | **0** | `STAT ledgerHeadings=589 rows=589 noStatus=3 … T=419`／`CHECK only（未写盘）；写盘后段内容会变化` |
| `"$n" team/tools/ledger-index.mjs`（写盘） | **0** | `WROTE team/INDEX.md bytes=195954` |
| `"$n" team/tools/ledger-index.mjs --check`（改后） | **0** | `STAT ledgerHeadings=589 rows=589 … T=419`／`写盘后段内容不变（已幂等）` |
| 标记外前后比对（`awk` 剥 `BEGIN/END` 间整段 + `diff -q`） | **0** | `OUTSIDE_MARKERS_IDENTICAL=YES` |
| 写入口只读复算（`ui-api.ts` **L112** `export const WRITE_ACTIONS`） | **0** | `COUNT=5`＝`POST /init/archive`／`compile`／`confirm`／`restart`／`/turn` ⇒ **仍恰 5 条、无新增** |
| `test -s app/reports/task-reg-runN.md`（证据合约） | **0** | `ARTIFACT_OK` |

$n＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；时钟 `date` 实测＝`Sat Oct 17 12:32:14 2026`。

## 三 · 转登读数（证据等级＝**未载我方复跑**；本单未跑任何总闸／构建）

- `rebuild-gate15`：`tsc -p app/tsconfig.build.json` **0**；六件单跑全 **0**（code-health `文件=301／函数=722／写入口=5／违例=[]`、ts-refs `引用 9｜HIT 1｜DRIFT 1｜FAIL 0｜BARE 5｜AMBIG 2`、time-sweep `8/8；冲突行=129`、reanchor `检件=1；不一致=0`、mobile-render `PASS`、source-newer-than-dist `stale=0；missing=0`）；总闸 **`{"total":139,"passed":116,"failed":0,"skipped":23,"failures":[]}`**、`exit 0` ⇒ 相对简报基线 **135／112／0** 为 **+4 项／+4 过**，**failed 仍 0**。
- `lead-table-fix`：`emo3` 三条标主表编号 **#10／#17／#70**（不新立）、`debug` 三条**降级「未覆盖」**（主表 `absent`、不入分母）；`entries=455 N=211`、六点锚 `crossCheckBad=0`、`exit 0`；**主表 244／210／1／455 四项不变**。**如实记**：本机非 git 仓 ⇒ 无逐字节 diff。`report-gaps`：四份检件全 `exit 0`（`diary` `8/8`／`diary3` `14/14`（`参数清单 L378／L678`）／`emo-aff` `8/8`·`23/23`／`emo4` `34/34`）；`diary` 陈旧指纹现值 `9a74133a122242db`。

## 四 · 债务表新读数（`debt-ledger.md` §9）

- 账面**不变**：**未核件 0 份／账面 599 条／未判通过 28 份（单列、不并入 599）**；**本轮不新增债务条数**；主表侧 **244／210／1／455 四项不变**（未见 210、未覆盖 1）。
- **补核未完成项（本轮唯一变化栏）**：报告级缺口 **6 份 → 6 份均已出处置件**（`debug`／`emo3` 归 `lead-table-fix`；`diary`／`diary3`／`emo-aff`／`emo4` 归 `report-gaps`）；行动表仍 **23 行**（文件未变）、自陈已处置仍 **2 份**；**未处置 15 行（＝21−6，本方减法推演、非既成事实）**；未判通过 **28 份不变**（4 份检件转绿，**改判权在所有者**）。

## 五 · 边界与残留（照登，不代裁）

- **只入账、只追加**：未改被登记件一字；未改 `app/src/**`／`app/dist/**`／`app/data/**`／`app/selfcheck/**`；**未自建 `dist`**；**未跑总闸**（`check-all` 会带动官方 `check-citations.mjs` 重写 `app/reports/citation-audit.md`，非本单写域）；未碰他单写域；**未命中凭据类内容**。残留：① 两处置件**无独立复核件** ⇒「6 份缺口闭合」＝**未载**；② **未处置 15 行属推演**、行动表未刷；③ 补核 **C 组 12 件逐件三态＝未载**；④ `emo-aff` `参数清单.md:180` **无判据覆盖**、`emo4`／`diary` 变更来源未核、`emo-aff` 判据条数 `22→23` 照登；⑤ `spec-ui-answers.md`:68 的 `217`（应 `216`）**未改**、`DRIFT 1` 未变；⑥ **跳过 23 项 ≠ 通过**；⑦ 总闸／两处置件读数一律转登；⑧ 待所有者条目仍全部未拍；⑨ 账本一改行号即漂，**引用前复算指纹与行号**。

## 六 · 回答（三行）

1. **报告路径＋指纹**：`app/reports/task-reg-runN.md`（自指件；B／行／sha16 由复核方复算，证据合约 `test -s` ⇒ `ARTIFACT_OK`、`exit 0`）。
2. **债务表新读数**：未核 **0**／账面 **599**／未判通过 **28**（单列）；补核报告级缺口 **6 份均已出处置件**、未处置 **15 行（推演）**；主表 **244／210／1／455 不变**。
3. **幂等结果**：`ledger-index --check` → 写盘 → `--check` **三 `exit` 全 0**、末次「段内容不变（已幂等）」、标记外逐字节相同；T 组 **419**。
