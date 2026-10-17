# task-reg-runU —— 入账本轮（按核验结果）＋刷新债务表

状态：已填（最终）｜执行：档案官（`reg-runU`；run `run-mvbyhar7-2lu8`）｜时钟：`date` 实测 `Sat Oct 17 13:34:00 2026`｜写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／本件／`_tmp/reg-runU/**`｜**只入账、只追加、只登记指针、不搬正文**

## 一、入账对象（只登记指针＋指纹，未改其文件一字；与交接申报逐位一致）

| 件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/reports/verify-miss19.md` | 8124 | 103 | `6574d8dafdd253ea` |
| `_tmp/verify-miss19/verify.mjs` | 4155 | 50 | `998e5177dbefbc3f` |
| `app/reports/verify-partial-4.md` | 3435 | 31 | `ac77de02b345aae6` |
| `_tmp/verify-partial-4/probe.mjs` | 3420 | 40 | `146b9f41e1b2e94a` |
| `_tmp/verify-partial-4/audit.mjs` | 3818 | 48 | `d5567ec5a8dd95d0` |
| `app/reports/rebuild-gate22.md` | 3148 | 33 | `395c0786abac205e` |

## 二、三态判读（**按核验结果记账**：通过＝完成；不通过＝落回债）

| 条目 | 三态 | 关键读数 | 记账 |
|---|---|---|---|
| 未见世界十九 条一 §9.6 **L813** | **通过** | 剥 Markdown 记号后与资产全等；自造负说法 2 条真抛 | 完成 1 条 |
| 未见世界十九 条二 §9.6 **L811** | **通过** | 同上 | 完成 1 条 |
| `rebuild-gate22`（第二十二道闸） | **通过** | `tsc` 0；八件单跑 8×0；总闸 `169／146／0／23`、`exit 0` | 完成 1 条 |
| C 类第 4 条 `partial-4` | **部分通过** | `probe.mjs` 12/12 `exit 0`；`audit.mjs` **6/9、`exit 1`**，FAIL＝B1／B2／B3；新模块 `app/src` 内 **0 引用** | **不算做 ⇒ 落回债 1 条** |

落回债明细（照登验方缺陷 3 处）：未接线（0 引用、第 6 步仍单出口 `stage`）／无持久化落点／改前改后未成对。
附注照登（不代裁）：`miss19` 件级**总口径部分通过**——L811／L813 **不在**主表数值区间 `L689~L713`、靠**节号枚举**锚定（同 `miss-world15` 取 §9.5 L787–L788）；「既有判据一字未改」**强形式无法判定**（非 git 仓库，`git status` ⇒ `fatal: not a git repository`、`exit 128`）；阻断级 **0**、非阻断附注 **2**。

## 三、计数与债额（§15 → §16）

| 量 | 本轮读数 | 依据／上版 |
|---|---|---|
| **真完成** | **3 条**（miss19 两条＋gate22 一道闸） | 验方逐条三态＝通过 |
| **落回债** | **1 条**（C 类第 4 条 `partial-4`） | 三态＝部分通过 ⇒ 不算做 |
| 未核实现件 | **0 份** | 沿用 §6 |
| 账面债务 | **600 条**（上版 599＋1；口径升级备案、待所有者追认） | 本批红线「核不过即入账」 |
| 未判通过件／总闸 | **28 份（单列、不并入）**／**`169／146／0／23`**（`＋2／＋2`，增量归属未核） | 沿用 §6.1／转登 gate22 |

## 四、本单自跑读数（非转抄；均在最终改动之后）

- `"$n" app/selfcheck/check-ts-refs.mjs`（**须无参数直跑**）⇒ 末行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、**`exit 0`**。
- `"$n" app/selfcheck/check-source-newer-than-dist.mjs` ⇒ `源 .ts=366；stale=0；missing=0`／`PASS`、**`exit 0`**。
- 写入口只读复算 `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 实读 **5** 条 ⇒ **无新增写入口**。
- 证据合约 `test -s app/reports/task-reg-runU.md` ⇒ `ARTIFACT_OK`、**`exit 0`**。

## 五、幂等与边界

- **INDEX §2 三步**：`--check`（写盘前 `exit 0`、会变化）→ 写盘（`bytes=198894`、`exit 0`）→ `--check`（**段内容不变（已幂等）**、`exit 0`）；标记**外**前缀／后缀逐字节相同（`prefix_same=True`／`suffix_same=True`），仅标记内块 647→648 行；`ledgerHeadings=596 rows=596`（T 组 426）。
- **追加完整性（前缀 sha 不变）**：`theory-ledger.md` 1422793→**1428421** B／7878→**7892** 行（`0cd782499fa1ccc4`）／`write-log.md` 1100903→**1106866**／788→**789**（`69631ed0fda9af11`）／`debt-ledger.md` 45062→**49624**／466→**508**（`8bfb5ae2d6d7c85d`）／`INDEX.md` 198477→**198894**／843→**844**。
- **边界**：未改被登记件一字；未改 `app/src/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 dist**；**未跑总闸**（会重写 `citation-audit.md`，非本单写域）；未改 `app/src/**` ⇒ 无构建义务；**未命中凭据类内容**。
- 残留（照登、不代裁）：`partial-4` 三缺陷已成债**无处置单**；`miss19` 强形式无法判定、锚系节级；总闸 `＋2／＋2` 归属未核；**跳过 23 项 ≠ 通过**；未判通过 28 份／C 组 12 件逐件三态／行动表 23 行／未处置 15 行：本轮全部未变、由所有者裁。
