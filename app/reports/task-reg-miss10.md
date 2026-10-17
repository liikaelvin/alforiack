# 入账：未见 211 第十批（`reg-miss10`）

> 档案官自办｜**只入账、只追加**：只登记指针与指纹，**不搬正文、不改被入账件一字**（未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未自建 `dist`；未碰他单写域；**未命中凭据类行段**）。
> 工作区根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记作 `$n`）。时钟：本会话 `date` 实测 `Fri Oct 16 17:51:38 2026`。
> 三步：读盘（台账末号 `T-398`／本文件末号 `B-439`）→ 落改前备份 → 写入 → 回读。**行数一律 `wc -l` 口径**（核验件用 `split('\n')`，差 1，见 §3）。

## 1 · 被入账物（七件，均系他单产出；指纹本单当场复算）

| 件 | 行 | 字节 | `sha256_16` | 备注 |
|---|---|---|---|---|
| `app/reports/impl-miss-world5.md` | 110 | 14083 | `8a737482e87d9ecd` | 三件实现之一（世界 3 条） |
| `impl-miss-init4.md` | 100 | 12620 | `3c830c5369ede9ff` | 初始化 3 条 |
| `impl-miss-mem5.md` | 150 | 15158 | `085852b3fa93b78d` | 记忆 3 条 |
| `fix-citations-miss6.md` | 28 | 5465 | `8631bd8d6614bdfd` | 引用订正件（治第八批「引用非逐字」） |
| `rebuild-gate6.md` | 46 | 3917 | `dfb9d06715a457a2` | 统一重建 dist（第六道） |
| `verify-miss-batch10.md` | 119 | 15487 | `950a1908013cb917` | 核验件（与派单自陈指纹逐字相符） |
| `coverage-progress.md` | 49 | 6357 | `2972bf234df5fd87` | **本批未见落笔**（与 `reg-miss7` 所记逐字相同） |

## 2 · 机检件与源码落点（本单当场只读复算，未改一字）

- 机检三件：`check-miss-world5.mjs`（213／12095／`79e0b17dad53cfb3`）／`check-miss-init4.mjs`（163／8146／`331d45fc982accf3`）／`check-miss-mem5.mjs`（55／13182／`66794fb11d8f2415`）。
- 新源件九件：`core/world/interaction-updates.ts`（60／2850／`faaeb4a346977e2a`）／`living-space.ts`（58／2978／`2359d9004b424d1d`）／`outdoors.ts`（60／2954／`a428a3cea3b3fa31`）／`core/init/list-self-status.ts`（53／3397／`ce66a2388ac100f5`）／`core/persona/flexible-attribution.ts`（51／4027／`b047d31697c96759`）／`take-type-stability.ts`（40／2753／`0877e51d611c067b`）／`core/memory/consolidation-triggers.ts`（59／4116／`e444afda68e83416`）／`core-memory-table.ts`（50／4615／`0389968e4773f09d`）／`growth-value.ts`（51／4637／`b38037552ff4737c`）。
- 两桶追加：`core/world/index.ts`（145／4285／`6f3d732affb35935`）／`core/memory/index.ts`（136／4661／`a4deafc122fd2089`）。
- `dist`（**非本单自建**）：`check-dist-sync.mjs` ⇒ `源 .ts=234;dist .js=234;.d.ts=234;.js.map=234`、`PASS —— 一一对应=true`（核验件自跑）；九新件 dist 三连产物齐全、mtime 17:43:41（晚于源件 17:35–17:41）。

## 3 · 核验转登（`verify-miss-batch10.md`，六条判据全通过）

- ① **未新增写入口**：自算 `WRITE_ACTIONS` 条数 **5**（`POST /init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`）；9 新件零 `fs`／零写调用。
- ② **断言真报错**：自写载荷直打真守卫 30 余项全真抛；**负控制 6 条全 `rc=1`**（`_tmp/verify-miss10/LEDGER.txt`：pin `--nc1/--nc2/--nc3`、quote `--nc`、count `--nc3`、mem5 `--nc`；正控制 6×`rc=0`）。
- ③ **未动数值**：窗口内 14 件改动＝9 新件＋2 桶追加＋3 机检；世界三件对 6 个取值类记号零命中；点值仅 `8`／`3`／`5`／`1` 且逐个可回溯。
- ④ **引用逐字对齐**：18 处 27 串 `quotes=27 fails=0`；订正件引 `刺激与接口.md:144–147` 四行＝**转抄自洽**，被指件 `impl-miss-safety4.md` 本批未在 mtime 窗口内。
- ⑤ **不重复**：9 个新导出名历批命中 0。⑥ 自跑 `check-all` `exit 0`（`100／84／0／16`）。
- **本单新查出**：**D1** 核验件本体 15487 B／**119** 行（`wc -l`）↔ 派单记 120 行（**字节与 sha256 相同**）；**D2** 核验件 §1① 称「其余 **8** 处命中全是机检件里的正则字面量引用」，本单实测**声明恰 1 处**、含该字样机检件 **14** 件 ⇒ **该读数核不到、不写成通过也不写成失败**（判据①由「声明恰 1 处＋条数=5」独立承重）。
- 行数口径（沿用核验件 D1／D2）：核验件 `split('\n')` ↔ 本单 `wc -l` 差 **+1**（`living-space.ts` 59↔58、`check-miss-mem5.mjs` 56↔55），**属口径差非内容差**（字节与 `sha256_16` 全对）。超行数：检件 213／163／55、`impl-miss-mem5.md` 150，超「≤60／≤50 行」**由所有者裁**。

## 4 · 落盘（本单改动，四件＋一新增）

| 文件 | 改前 | 改后 | 说明 |
|---|---|---|---|
| `team/theory-ledger.md` | 1225399 B／7393 行 | 1234266 B／7413 行 | 末条追加 `T-399`（标题落第 7394 行）；前缀逐字节 `PREFIX-INTACT=YES` |
| `team/write-log.md` | 950314 B／756 行 | 959275 B／757 行 | 本行 `B-440`（落第 757 行，写后回读）；前缀逐字节 `PREFIX-INTACT=YES` |
| `team/INDEX.md` | 187145 B／813 行 | 187539 B／814 行 | §2 机器段重生成；标记外前缀 96488 B／后缀 4072 B 逐字节相同 |
| `app/reports/owner-return-brief.md` | 11890 B／58 行 | 13155 B／58 行 | 只换档案官自有块（第 5／7 行改、第 39 行新增） |
| `app/reports/task-reg-miss10.md` | — | 新增 | 本报告（先落骨架、后填） |
| `_tmp/reg-miss10/**` | — | 新增 | 四件改前备份 `bak/**` ＋ `entry-t399.md`／`row-b440.md`／`append.mjs` 等 |

## 5 · 总闸与证据合约（均在最终改动之后跑）

- `$n app/selfcheck/check-all.mjs` ⇒ `{"total":100,"passed":84,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`。
- `$n team/tools/ledger-index.mjs --check` → 写盘 → `--check`：三次 `exit 0`，末次「段内容不变（已幂等）」，`ledgerHeadings=566 rows=566`。
- 证据合约：`test -s app/reports/task-reg-miss10.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- 写入口只读复算：`app/src/adapters/ui-api.ts` L100 `WRITE_ACTIONS` 实读 **5**（24885 B／`a1fe2f1ff525a6af`）⇒ **仍恰 5 条**。
- **残留（照登）**：D1／D2 与行数口径、超行数只登记不改件；`coverage-progress.md` 本批未见落笔；「各桶只追加未删」无基线可比（工作区非 git）／`dist` 产物内容新旧／跳过 16 条 ⇒ **未核到／无法判定**（跳过≠通过）；三件接线层仍缺；三件、订正件与核验件回溯合规性未扫（`未载`）；`reg-miss9` 遗留（`T-398` 第 ⑨／⑩ 条行数读数口径差 1）照登不改旧行；待所有者条目仍全部未拍（解释权在所有者）。
