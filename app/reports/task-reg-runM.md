# task-reg-runM —— 入账本轮＋刷新债务表（`reg-runM`；2026-10-17）

状态：完成。**只入账、只追加**：未改被登记件一字、未改 `app/src/**`／`app/dist/**`／`app/data/**`／`app/selfcheck/**`、**未自建 `dist`**、**未新增写入口**（仍恰 5 条）、**未跑总闸**（会带动官方 `check-citations.mjs` 重写 `app/reports/citation-audit.md`，非本单写域）。时钟 `date` 实测＝`Sat Oct 17 12:24:47 2026`。

## 一 · 登记的指针（本单当场复算，与申报值逐一相符）

| 件 | 字节 | 行 | sha256 前 16 |
|---|---|---|---|
| `app/reports/rebuild-gate14.md` | 2396 | 40 | `13c4c0e19f0e7200` |
| `app/reports/catchup-actions.md` | 7316 | 54 | `ad104c82f40d3483` |
| `app/reports/master-downgrade.md` | 4353 | 50 | `bfe87df84d071f22` |

## 二 · 本单自跑读数（均在最终改动之后）

- `team/tools/ledger-index.mjs` 三步（`--check` → 写盘 → 再 `--check`）**三 `exit` 全 0**：`ledgerHeadings=588 rows=588 noStatus=3 joinedTitles=0`（T 组 **418**），写盘 `bytes=195606`，末次打印「**段内容不变（已幂等）**」；最终态再跑一次 `--check` 仍 `exit 0`、`team/INDEX.md` 字节／指纹未变（`195606`／`a4874e73a4327635`）。
- 标记外未改：`BEGIN` 之前前缀与改前**逐字节相同**；`END` 之后后缀 `diff` **空**（两侧 33 行）。
- 写入口只读复算：`app/src/adapters/ui-api.ts`:**L112** `WRITE_ACTIONS` 实读 **5** 条 ⇒ **仍恰 5、无新增写入口**。
- 证据合约（最终改动之后）：`test -s app/reports/task-reg-runM.md && echo ARTIFACT_OK` ⇒ `ARTIFACT_OK`、**`exit 0`**。

## 三 · 四件改动＋两件新增（读数＝写入时点）

| 件 | 改前 | 改后 | 方式 |
|---|---|---|---|
| `team/theory-ledger.md` | 1366130 B／7756 行／`4c6e77f8d256e395` | 1372761／7771／`49fd06b4b151a9a2` | 末尾追加 **`T-421`**（标题落 L7758）；`cmp -n 1366130` ⇒ `PREFIX-INTACT=YES` |
| `team/write-log.md` | 1050144／780／`a972b5b3917e5391` | 1057711／781／`544ed72c832d3fb4` | 追加行 **`B-455`**（恰 1 行，`^| B-455 |` 计数＝1） |
| `team/INDEX.md` | 195263／835／`37098a6cfbd741d2` | 195606／836／`a4874e73a4327635` | §2 机器段重建（只替换标记间整段） |
| `app/reports/debt-ledger.md` | 13614／141／`bf1b28b8e5824c7c` | 18203／189／`d593edae990c7adb` | **只追加 §8**；`PREFIX-INTACT=YES` |
| `app/reports/owner-return-brief.md` | 55869／145／`f3c53ac597a33851` | 60397／159／`a448f79355ad8aa0` | 只替换档案官自有块（页首刷新行／§一 第 78–81 件＋计数 77→81／§二 一段／§三 整块＋原段加「上一版」前缀） |
| 新增 | — | — | `app/reports/task-reg-runM.md`（先落骨架后填）＋`_tmp/reg-runM/**`（五件改前备份 `bak/**`＋自写器＋读数） |

## 四 · 债务表新读数（`debt-ledger.md` §8；只登记、不代裁）

- **账面不变**：未核件 **0** 份｜账面 **599** 条｜未判通过 **28** 份（不通过 1＋部分通过 27）**仍单列、不并入 599**；本轮**不新增债务条数**。
- **补核未完成项**（转登 `catchup-actions`）＝行动表 **23 行**：部分通过 13／无法判定 5／新债 3／共债 1／真缺口 1；归属 数据侧 14·代码侧 4·核验侧 5；P1 8／P2 14／P3 1；已修 2 份（自陈）⇒ **未处置 21 行＝本方推演**；C 组 12 件逐件三态＝**未载**。
- **主表降级**（转登 `master-downgrade`，本单只读核对落点）＝**未见 211→210（−1）／未覆盖 0→1／部分 244·总 455 不变／覆盖件仍未见 175→174／已落 36 不变**；核对＝主表 `C4-x` 命中 4 处（L12／L42／L107 注释锚＋L109 新增合计行）、`coverage-progress.md` §5 在位。
- **总闸**（转登 `rebuild-gate14.md`:29）＝`{"total":135,"passed":112,"failed":0,"skipped":23,"exit":0,"failures":[]}`，`tsc` 0、六件单跑全 0；未决 **DRIFT 1**（`spec-ui-answers.md`:68 → `ui-api-mobile.ts`:217 `civBox`，实读 L216）＋AMBIG 2。

## 五 · 残留（照登，不代裁）

① 补核未完成 21 行无处置单（推演数）；② C 组逐件三态未载；③「未覆盖」是否长期立桶由所有者裁；④ `spec-ui-answers.md`:68 的 `217` 未改；⑤ 跳过 23 项 ≠ 通过；⑥ 三件产出读数一律转登、本单未复跑其仪器；⑦ 账本一改行号即漂，引用前复算；⑧ **未命中凭据类内容**。
