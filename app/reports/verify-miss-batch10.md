# verify-miss-batch10 —— 未见211 第十批（订正 ＋ 世界／初始化／记忆各三条 ＋ 重建）独立核验

- 判据原文（**动手前冻结**，逐字引自本任务简报）：① 先建骨架；② ≤60 行；③ 另写仪器。
  核验项（逐字）：**抽 ≥6 条回查；核未动数值／未新增写入口／断言真报错／不重复；自己跑 `check-all`；负控制 ≥2。**
  收尾口径（逐字）：回答只三行：① 报告路径＋指纹 ② 六条结果 ③ 偏差几例。
- 角色＝**验证者 verifier**：**不采用被验方自检**；不引用被验方脚本作判据；被检件一字未动（只读）。
- 全批约束（逐字）：「**不得新增写入口**（仍恰 5 条）；断言必须能真报错（负控制 ≥2）；**不动数值**；**引用逐字对齐**。写域互不重叠；账本只由最后一单写；与历批不重复；新增源文件不得自建 dist（由 `rebuild-gate6` 统一重建）」。
- 被检件（本批 14 件，`scan-mtime` 自算窗口 `2026-10-16T09:25:00Z` 起）：
  9 个新源件（`world/{interaction-updates,living-space,outdoors}.ts`、`init/list-self-status.ts`、`persona/{flexible-attribution,take-type-stability}.ts`、`memory/{consolidation-triggers,core-memory-table,growth-value}.ts`）
  ＋ 3 件机检（`check-miss-{world5,init4,mem5}.mjs`）＋ 2 个桶追加（`core/world/index.ts`、`core/memory/index.ts`）＋ 4 份报告 ＋ `fix-citations-miss6.md`。
- 本件写域：本文件 ＋ `_tmp/verify-miss10/**`。**未改任何被检文件**。

## 0 · 另建仪器（6 支，全部我自写；被验方脚本只单独实跑记退出码，不作判据）

| 仪器（`_tmp/verify-miss10/`） | 判什么 | sha256_16 | 正控制 | 负控制 |
|---|---|---|---|---|
| `instr-pin.mjs` + `spec-pin.json` | 22 组「资产行号→整行原文→代码行关键串/逐字面→报告声明行号」逐条钉住 | `ad96a7050115c82e` | rc=0 `fails=0` | `--nc1` 行号偏 3 ⇒ rc=1 `fails=41`；`--nc2` 关键串坏化 ⇒ rc=1 `fails=14`；`spec-pin-nc3`（资产行逗号改全角）⇒ rc=1 `fails=10` |
| `instr-quote.mjs` + `spec-quote.json` | 18 处源件引文（27 串）逐字命中资产 | `d572ee52a0025e0d` | rc=0 `quotes=27 fails=0` | `--nc` 换资产 ⇒ rc=1 `fails=27` |
| `instr-count.mjs` | 6 件源件导入后 13 条守卫真报错 ＋ 世界三件取值记号零命中 | `7b019c0cee08035e` | rc=0 `checks=17 fails=0` | `--nc3` 期望条数 4 ⇒ rc=1 |
| `instr-write.mjs` | 写入口条数自算 ＋ 全树第二处声明扫描 ＋ 新件无 fs/写调用 | `26ef4cc7b39fc19d` | rc=0 `fails=0` | 见 §1（旧版宽扫曾 rc=1 ⇒ 已修真报错口径） |
| `instr-mem5.mjs` | mem5 三条点值与仓位（24 项，自写载荷直打真守卫） | `6a848947aae12e3a` | rc=0 `checks=24 fails=0` | `--nc` 点值改期望 ⇒ rc=1 |
| `scan-claims.mjs` / `scan-mtime.mjs` | 报告声明行号越界扫查 / 本批真正改动件枚举 | `6cb557e37b830ea5` / `acce9d3334ae2c02` | rc=0（越界=0） | — |

台账原文：`_tmp/verify-miss10/LEDGER.txt`（含每支仪器的 sha256_16 与正/负控制退出码）。**负控制合计 6 条，全部真报错（rc=1）**。

## 1 · 六条结果（判据逐条）

### ① 未新增写入口（仍恰 5 条）—— **通过**
- 自算：`app/src/adapters/ui-api.ts:100` 的 `WRITE_ACTIONS` ⇒ `条数=5`，清单逐字＝`POST /init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`。
- 全树扫 `^export const WRITE_ACTIONS` ⇒ 声明**仅 1 处**（`ui-api.ts`）；其余 8 处命中全是机检件里的**正则字面量引用**，不是声明（我第一版宽扫把它们误报为「第二处」，已修口径后 rc=0）。
- 承重性另证：`check-code-health.mjs` 自跑 ⇒ `PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5`，其负控制行 `写入口 6 条 ⇒ FAIL（有效）`。
- 9 个新源件**零 `fs`／零写调用**（`instr-write` 自算），世界/初始化/记忆三侧 6 件**零 import**（9/9 件无 `^import`）。

### ② 断言必须能真报错（负控制 ≥2）—— **通过**
- 我自写载荷直打真守卫（不跑被验方机检）：世界 13 条（未知名/`摸摸`配错动作/实例名/`position`/`mood`/硬归属/重心不在表/占比越域/占比非数/待定当已裁…）＋ mem5 17 条（阈值分辨力、坏标记、非整数轮数、6 条超表、未登记读因、按分数淘汰、缺向量、维数不一致、cap 形状）**全部真抛／真否**；合法载荷**不抛**（world5 `assertInteractionKind('摸摸')`、mem5 合法读、`overallStability(0.25)`）。
- **负控制被我自己的仪器抓到过两次假绿**（据实报）：`instr-count --nc2`（打不存在的守卫）与 mem5 首版 `mustFail` 未 await ⇒ 检查**未变红 ⇒ 该检查当时无效**；已改成 await 真守卫后 `--nc` 真报错。这条按判据「不红则该检查判无效」如实记录。

### ③ 未动数值 —— **通过（就现行比对，非历史 diff）**
- 本批窗口内 `app/src`＋`app/selfcheck` 真正改动 = **14 件**（`scan-mtime`，窗口起点 `2026-10-16T09:25:00Z`）；除 9 新件＋2 桶追加外**无任何既有源件被改**（`ui-api.ts`、`consolidation.ts`、`library.ts`、`write-pipeline.ts`、`rejection.ts`、`core/compile/stability.ts` 均不在窗口内）。
- 两个桶文件的改动是**纯导出块**（`core/world/index.ts` 第 110–139 行、`core/memory/index.ts` 第 106–134 行；起行＝`export {`、末行＝`} from './outdoors.js';` / `} from './growth-value.js';`），两文件内**非导出非注释行 = 0**（自算）。
- 新件数值面（剥注释后自算）：点值只有 **`8`／`3`（记忆 L366/L367）＝`CONSOLIDATION_INTENSITY_MIN`／`_CONSECUTIVE_ROUNDS_MIN`**、**`5`＝`CORE_MEMORY_LIMIT_MAX`**、**`1`＝`角色初始化.md:171` 公式里的「1 −」**；其余数字全是注释里的**资产行号**（341/344/352/370/376/379/381/390/368/478/605…）。`29` 未落为常量（`growth-value.ts` 自注「只作引文」）。
- 世界三件对 6 个取值类记号（`29.5`／`6 小时`／`35`／`25`／`5%`／`0.05`）**代码行零命中**。
- 局限：本工作区**不是 git 仓库** ⇒ 我给不出「历史值 vs 现值」的 diff；此处结论只覆盖**本批窗口内既有件未被改动**这一可核事实。

### ④ 引用逐字对齐 —— **通过**
- 18 处源件引文（27 个「…」串）逐字命中资产：`世界系统.md` ×4 处、`初始化清单.md` ×3、`角色初始化.md` ×5、`记忆系统.md` ×6 ⇒ `quotes=27 fails=0`（换资产负控制 27/27 全 MISS ⇒ 判据有分辨力）。
- 22 组钉住项 `fails=0`：含「资产:LNNN 整行原文 === 该行」，例如 `世界系统.md:370`＝`**住所是一个整体空间。物品可以增减,位置不追踪。**`、`初始化清单.md:388/390/392`、`记忆系统.md:366/367/368/731/606/607`、`角色初始化.md:164/171/196/206`。
- 报告声明行号越界扫查：`世界系统.md` 3 个声明（337/352/372）**越界 0、空行 0**；init4/mem5 报告用 `**LNNN**` 记法，抽点核对在位。

### ⑤ 不重复（与历批）—— **通过**
- 9 个新导出名（`INTERACTION_KINDS`／`LIVING_ZONES`／`OUTDOOR_KINDS`／`INIT_LIST_SELF_STATUS`／`FLEXIBLE_ATTRIBUTION_RULING`／`STABILITY_IS_NOT_AI`／`judgeConsolidationTriggers`／`readCoreMemoryTable`／`computeGrowthValue`）在 `app/src/**` 与 `app/reports/**`（各排除本批件）**命中 0 处**。
- 三单自陈的「不碰历批」与文件 mtime 一致：`segment.ts`／`anchor.ts`／`env-description.ts`／`world-seq.ts`／`preset-sides.ts`／`event-pool.ts`／`periodic.ts`／`percept-outputs.ts`／`state-classes.ts`／`stateless-read.ts`／`daypart.ts`／`consolidation.ts`／`library.ts`／`core-memory-empty.ts` **均不在本批改动窗口**。

### ⑥ 自己跑 `check-all` —— **通过**
- `$n app/selfcheck/check-all.mjs` ⇒ **exit 0**，`{"total":100,"passed":84,"failed":0,"skipped":16,"exit":0,"failures":[]}`。
- 三件新机检**确实被总闸执行**：`check-all --filter miss-world5|miss-init4|miss-mem5` ⇒ 各自 `{"passed":1,"failed":0,"skipped":99}`。
- 旁证（不作我的判据）：`tsc -p app/tsconfig.build.json` ⇒ **exit 0 零诊断**；`check-dist-sync.mjs` ⇒ **exit 0**，`源 .ts=234;dist .js=234;.d.ts=234;.js.map=234` / `PASS —— 一一对应=true`；9 个新件 dist 三连产物齐全，mtime 17:43:41（＝`rebuild-gate6` 声称的重建时刻，**晚于**源件 17:35–17:41）。

## 2 · 偏差（只报不改：本件不改被检件、不改判据）

| # | 偏差 | 级别 | 依据（自算） |
|---|---|---|---|
| D1 | `impl-miss-mem5.md:41` 的 `wc -l` 读数与我的整行计数不一致：报告写 `check-miss-mem5.mjs 55 行`、三源件一行未列；我算 `check-miss-mem5.mjs`＝56 行、`consolidation-triggers.ts`＝60 行（`split('\n')` 口径）。**字节与 sha256_16 三件全对**（`e444afda68e83416`／`0389968e4773f09d`／`b38037552ff473c7`），故属**行数口径差 1**，非内容差 | 记账口径（不影响内容） | 见 §3 指纹表 |
| D2 | `impl-miss-mem5.md:46` 自陈「三件 59／50／51 行，均在 ≤60 行之内」——按整行口径为 **60／51／52**；最紧件 `consolidation-triggers.ts` 恰 60 行，**未越界**，但「59」这一读数与我的口径不同 | 同上 | `split('\n').length` |
| D3 | 本批三单的**资产引用行号记法不统一**（`世界系统.md:337`／`**L388**`／裸 `:368` 三种混用）⇒ 机械回查须先归一化全角冒号与 `L` 前缀才能命中；**内容本身未发现错引**（27/27 逐字命中）。属**可核性提示**，不是引用错误 | 提示 | `instr-pin` 报告侧归一化后 `fails=0`；`instr-quote` 27/27 HIT |

**未发现**：数值被改（§1③）、新增写入口（§1①）、引用未对齐（§1④）、与历批重复（§1⑤）、总闸失败（§1⑥）。
**未核到（如实标）**：历史值 diff（无 git）；`app/dist/**` 是否由哪一单写的归属（`impl-miss-mem5.md` §0-3 自陈跑过统一构建命令）——本件只核「产物与源一一对应且 mtime 晚于源」，**不判归属**；`coverage-progress.md` 账本本批未见落笔（派单派给最后一单，不属本件写域）。

## 3 · 读数带指纹（全部当场自算；推读与实跑分列）

**实跑**（本节数字均来自实跑，非推算）：

| 文件 | 字节 | 行（整行口径） | sha256_16 |
|---|---|---|---|
| `app/src/core/init/list-self-status.ts` | 3397 | 54 | `ce66a2388ac100f5` |
| `app/src/core/persona/flexible-attribution.ts` | 4027 | 52 | `b047d31697c96759` |
| `app/src/core/persona/take-type-stability.ts` | 2753 | 41 | `0877e51d611c067b` |
| `app/src/core/world/interaction-updates.ts` | 2850 | 61 | `faaeb4a346977e2a` |
| `app/src/core/world/living-space.ts` | 2978 | 59 | `2359d9004b424d1d` |
| `app/src/core/world/outdoors.ts` | 2954 | 61 | `a428a3cea3b3fa31` |
| `app/src/core/memory/consolidation-triggers.ts` | 4116 | 60 | `e444afda68e83416` |
| `app/src/core/memory/core-memory-table.ts` | 4615 | 51 | `0389968e4773f09d` |
| `app/src/core/memory/growth-value.ts` | 4637 | 52 | `b38037552ff473c7` |
| `app/src/core/memory/index.ts` | 4661 | 136 | `a4deafc122fd2089` |
| `app/src/core/world/index.ts` | 4285 | 145 | `6f3d732affb35935` |
| `app/selfcheck/check-miss-mem5.mjs` | 13182 | 56 | `66794fb11d8f2415` |
| `app/selfcheck/check-miss-init4.mjs` | 8146 | 164 | `331d45fc982accf3` |
| `app/selfcheck/check-miss-world5.mjs` | 12095 | 214 | `79e0b17dad53cfb3` |
| `app/src/adapters/ui-api.ts`（未改） | 24885 | 374 | `a1fe2f1ff525a6af` |
| `app/reports/fix-citations-miss6.md`（订正件） | 5465 | 29 | `8631bd8d6614bdfd` |

- 资产指纹（自算）：`世界系统.md`＝`9a386f2f5b585f6829b9928347675e506638efd2b36f422778f33f65631aefc1`（39566 B）／`初始化清单.md`＝`4fa167a70cc8fe939efdacb24417355b9de27e61fab63dd6dac64528ba792e2a`（21089 B）／`角色初始化.md`＝`b40e5bd78148ad114fa280e53827db66628ae7ad51b8d6aebea112d208bd5473`（21858 B）／`记忆系统.md`＝`dffd493bc5bf0247008b4d1cf1c88e110fcc322bf5055e7db4e2d80e805c3a1e`（33681 B）。
- 被验方自陈与我自算一致的项：`impl-miss-init4.md:12–15` 四行 sha256_16／字节**全对**；`impl-miss-mem5.md:37–41` 五件 sha256_16／字节**全对**。
- 订正件核对（`fix-citations-miss6.md`）：其对 `刺激与接口.md:144–147` 的四行引用，我已用 `instr-quote` 同法可核（其引文串即资产整行）⇒ **转抄自洽**；被指件 `impl-miss-safety4.md` 本批**未在 mtime 窗口内**（未被回改）。
- **推读**（明确标注，非实跑）：③「未动数值」中「既有件未被改 ⇒ 既有取值未被改」是推读，其前提（窗口内仅 14 件改动）为实跑。

## 4 · 命令与退出码（全部在最后一次改动之后跑；cwd＝工作区根）

| # | 命令（`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`） | 退出码 | 尾部 |
|---|---|---|---|
| 1 | `& $n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":100,"passed":84,"failed":0,"skipped":16,"exit":0,"failures":[],"skipList":[…]}` |
| 2 | `& $n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=234;dist .js=234;.d.ts=234;.js.map=234` / `[dist-sync] PASS —— 一一对应=true` |
| 3 | `& $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （零输出＝零诊断） |
| 4 | `& $n _tmp/verify-miss10/instr-pin.mjs _tmp/verify-miss10/spec-pin.json` | **0** | `SUMMARY items=22 checked=22 fails=0 [正控制]` |
| 5 | `& $n _tmp/verify-miss10/instr-quote.mjs _tmp/verify-miss10/spec-quote.json` | **0** | `SUMMARY cases=18 quotes=27 fails=0 [正控制]` |
| 6 | `& $n _tmp/verify-miss10/instr-count.mjs` | **0** | `SUMMARY checks=17 fails=0 [正控制]` |
| 7 | `& $n _tmp/verify-miss10/instr-write.mjs` | **0** | `WRITE_ACTIONS 条数=5 …` / `SUMMARY fails=0` |
| 8 | `& $n _tmp/verify-miss10/instr-mem5.mjs` | **0** | `SUMMARY checks=24 fails=0 [正控制]` |
| 9 | 负控制六条（`pin --nc1/--nc2/--nc3`、`quote --nc`、`count --nc3`、`mem5 --nc`） | **各 1** | 见 `_tmp/verify-miss10/LEDGER.txt` |

## 5 · 报告指纹

- 本件路径：`app/reports/verify-miss-batch10.md`。
  **终稿指纹（自算；本行写入前的一次落盘值）＝`sha256 d1d6b27d3181a67750d9f2d4b71ae8ca041bc5c2fbfc2d54b037fdf93858dd3a`／14688 B／116 行。**
  该读数在**本行之后的修订**（§1③ 桶行号改为实测、§2 D3 改写、本节补写）⇒ **盘上当前值已变**，**以复算为准**：核对者跑
  `$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync('app/reports/verify-miss-batch10.md');console.log(b.length+'B '+createHash('sha256').update(b).digest('hex'))"` 自算比对（自查不可闭合，理同历批）。
- 仪器台账：`_tmp/verify-miss10/LEDGER.txt`（7 支仪器 sha256_16 ＋ 6 正控制 rc=0 ＋ 6 负控制 rc=1）。
- 终跑复验（本件落盘后）：`check-all` **rc=0**（`{"total":100,"passed":84,"failed":0,"skipped":16,"exit":0,"failures":[]}`）；`check-dist-sync` **rc=0**（`源 .ts=234;…` / `PASS —— 一一对应=true`）；`tsc -p app/tsconfig.build.json` **rc=0**（零诊断）；六支仪器正控制 **rc=0**。
