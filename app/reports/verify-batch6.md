# 核验：批3 三件实现（巩固→Cap / A1 落码 / C 类第六批）

判据（开工前冻结，原文照抄任务简报）：
1. 抽 ≥6 条回查（自己 grep）；核「未取值确实标了」「未新增写入口」「未动数值」。
2. 核「巩固→Cap」不得绕过「只由检索改 A」。
3. 自己跑 check-all；负控制 ≥2。

仪器（本核验自写，**不引用被验方脚本**，`_tmp/verify-b6/`）：`cap-behavior.mjs`（行为）、`marks.mjs`（登记/写入口/数值扫描）、`probe.mjs`（可复判据，ROOT 可换）、`run-nc.mjs`（负控制驱动器）。$n＝bundled node。

## 0. 被核件指纹（sha256 前 16，核验方当场读数）

| 件 | 指纹 | 行数 | 与被验方自述 |
|---|---|---|---|
| `app/src/core/memory/consolidation.ts` | `7b053553abc0aec2` | 109 | 相符 |
| `app/src/types/memory.ts` | `97bd5e9a2f294046` | 262 | 相符 |
| `app/src/core/memory/index.ts` | `6ee957ceed03abcf` | 26 | 相符 |
| `app/src/core/numeric/undetermined.ts` | `d60cf3220e056a1d` | 309 | 相符 |
| `app/selfcheck/check-mem-three-quantities.mjs` | `fee4384a396d1eda` | 312 | 相符 |
| `app/dist/core/memory/consolidation.js` | `34005d9a170c3ebe` | — | 核验方读数 |

三份报告件：`impl-consolidation-cap.md` `ef0a6ad1282dc95a`／`impl-a1-rest.md` `199c280be4c89075`／`impl-world-sec-partial2.md` `b31ea834d001b835`。
## 1. 六条回查（自跑，文件＋行号＋原样句）

| # | 被验方声明 | 核验方回查读数 | 判 |
|---|---|---|---|
| 1 | `impl-consolidation-cap.md:16` 声明 `consolidation.ts` 指纹 `7b053553abc0aec2` | 当场 `sha256sum` ⇒ `7b053553abc0aec2` | **相符** |
| 2 | 同件 `:25` `consolidation.ts:29` 三级点值原样句 | 该行原样＝``const CAP_BY_LEVEL: Readonly<Record<'普通' \| '重要' \| '核心', number>> = { 普通: 100, 重要: 60, 核心: 20 };`` | **相符** |
| 3 | 同件 `:17` 补字段 `retentionCeiling?: number`（`:87`） | `app/src/types/memory.ts:87`「`  readonly retentionCeiling?: number;`」 | **相符** |
| 4 | 同件 `:19` 登记项 `mem.consolidation_retrieval_eta`（`:172`） | `app/src/core/numeric/undetermined.ts:172`「`    id: 'mem.consolidation_retrieval_eta',`」 | **相符** |
| 5 | `impl-a1-rest.md:35` `forgetting.ts` 入参 `rho` 标未取值 | `app/src/core/numeric/forgetting.ts:72`「`  /** 单次检索的下降量 `ρ`（**未取值**；未传 ⇒ `undetermined`）。 */`」 | **相符** |
| 6 | `impl-a1-rest.md:23` 四锚点表取自 `记忆系统.md:310–313` | 资产 `记忆系统.md:310–313`＝20 分钟 ~58%／1 小时 44.2%／1 天 33.7%／1 周 25%；`forgetting.ts:28–31`＝0.58／0.442／0.337／0.25（20／60／24×60／7×24×60 分钟） | **相符（逐字、无新数字）** |

补充回查（**未采信自述即通过**）：`probe.mjs` 独立加载 `app/dist` 复算 ⇒ `P1`「核心」只改 `retentionCeiling`（100⇒20、`activation` 1.5 恒不动、输入数组未被就地改）、`P2` 20⇒60 升格真抛错、`P3` η 缺值 `status=undetermined`、`P5` η 登记项存在且未登记 id 真抛错。
## 2. 未取值标记 / 写入口 / 数值

- **未取值标记**：登记表 27 项（核验方当场计数，id 互不重复）；本批声明新增 1 项（`mem.consolidation_retrieval_eta`，`undetermined.ts:172`），`reason` 含「**机制已载、数值未载**」⇒ **已标**。`ρ`（`forgetting.ts:72`）、`t₀`／`d`／各级 `cap` 点值由调用方传入（`forgetting.ts:73–75`）⇒ **已标**。**未标/漏标＝0 例**。
- **写入口**：`WRITE_ACTIONS` 定义位点全仓唯一＝`app/src/adapters/ui-api.ts:100`，字面量＝`['POST /init/archive','POST /init/compile','POST /init/confirm','POST /init/restart','POST /turn']` ⇒ **恰 5 条，未新增**。三件新写的 `consolidation.ts` 只写 `retentionCeiling`（`:95`），`protection/`、`numeric/`、`memory/` 三目录内 `node:fs|writeFileSync|appendFileSync|mkdirSync|createWriteStream` 命中 **0**。
- **未动数值**：被验方声称的新落数字只有两个「已载」来源，逐条对上：`100/60/20`＝`参数清单.md:282` 已载；四锚点＝`记忆系统.md:310–313` 逐字。其余数字均为常量 100（刻度 O=100·(1−R)）、1、0 与参数名。**新造数值＝0 例。**

## 3. 巩固→Cap 是否绕过「只由检索改 A」

**不绕过。** 三条独立读数：
1. `consolidation.ts` 内 `activation` 命中 **1** 处，且是注释（`:13`）；赋值位点 **0**（`library.ts:115` 检索-使用仍是 A 的唯一条内写点，`activation.ts:0`）。
2. 行为复算（核验方自跑）：改动键＝`["retentionCeiling"]`，`activation` 输出恒＝输入。
3. 口径：`retentionCeiling` **不是分数**。裁定原文 `team/spec-breakpoints-rulings.md:17`「**① 一级不变量**＝「**分数只由检索改**」…**② 待裁例外（单列、不删）**＝…「**巩固改上限**」」⇒ 本实现落在②（待裁例外），**未侵入①**。**绕过例＝0。**

## 4. check-all 自跑 ＋ 负控制（≥2，均真报错）

- `"$n" app/selfcheck/check-all.mjs` 核验方自跑 **两次**（同批并行单在动，读数会漂；两次原始输出均留档）：
  - 第 1 次（14:52:10，`_tmp/verify-b6/check-all-run1.txt`）⇒ **exit 0**，`{"total":61,"passed":47,"failed":0,"skipped":14}`，`"failures":[]`（与派单现状 **一致**）。
  - 第 2 次（14:57 前后，`check-all-run3.txt`）⇒ **exit 1**，`{"total":62,"passed":46,"failed":2,"skipped":14}`，失败件＝`check-dist-sync.mjs`（code 1）／`check-c-batch7.mjs`（code 2）。**成因在核验方写域与三件被核写域之外**：`check-dist-sync.mjs`（`043a392da56bf794`，10-12 旧件）报 `core/{definition-template,derived-discipline,step-anchor}.ts` 三件**缺 dist**，三源文件 mtime＝10-16 14:55 属并行单；`check-c-batch7.mjs`（`d8ce92ccb34f4847`，10-16 14:54:30 **在我第 1 次读数之后**新增）单跑自报「前置不满足：三件 dist 未齐；先跑 tsc」。**三件被核写域＝`core/memory`／`core/numeric`／`core/protection`，与上述三源无关。**
- 负控制（`"$n" _tmp/verify-b6/run-nc.mjs` ⇒ **exit 0**，`[run-nc] 负控制 4 条 + 正样本 1 条，未如预期=0`）：在沙盒副本上注入坏东西、用**同一个** `probe.mjs` 复跑——
  - `NC0` 正样本（干净副本）⇒ `PROBE-OK`（证明判据在副本上能过）；
  - `NC1` 巩固件改写 `activation`（＝绕过「只由检索改 A」）⇒ **必红**：`FAIL P1.changedKeys`／`FAIL P1.activationUnchanged`；
  - `NC2` η 假充已定值 ⇒ **必红**：`FAIL P3.etaUndetermined`／`P4.reasonNonEmpty`／`P6.noDefaultAmount`；
  - `NC3` 摘掉 η 登记项 ⇒ **必炸**：`Error: 未登记的未定输入 id:mem.consolidation_retrieval_eta`；
  - `NC4` 登记项改名 ⇒ **必红**：`FAIL P5.has:mem.spreading_amount`。（`NC4` 第一版**没红**：我的判据只数长度 ⇒ 改名不触发；已加固为「长度＋id 唯一＋必含名单」再跑才红 ⇒ 本仪器的自纠，非被验方缺陷。）

## 5. 三态结论
- **通过**：六条回查全相符；未取值标记齐全（0 例漏标）；写入口仍恰 5 条；未造新数值；「巩固→Cap」未绕过「只由检索改 A」（0 例）；check-all 第 1 次读数 exit 0 复现 61／47／0／14（第 2 次因并行单掉 2 件，成因在核验方写域外）；负控制 4 条全部真报错。
- **无法判定**：`impl-a1-rest.md` 声明 `tsc -p app/tsconfig.build.json ⇒ exit 0`——核验方实测 `tsc` 单跑该件报 TS2339／TS2550（缺 `lib` 目标），与自述**不一致**；该差异**不属本核验三条判据**（本单不跑全量构建），故**不判过、不判否**，照实登记。
- **未核**（明写，不算通过）：`impl-world-sec-partial2.md` 的 22 条判据与 7 条负控制，本轮**只核了它声明的两处可 grep 项**（`god-behavior.ts` 存在；`protection/` 内写盘 API 0 命中）。另：`check-all` 第 2 次的 2 件失败**不属本核验判据**，本核验对其**不判过、不判否**——**无法判定**。
