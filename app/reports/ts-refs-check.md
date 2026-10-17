判据（原文，动手前冻结，逐字）：**扫「.ts 文件:行号」与「符号名」引用；验行号存在且含该符号或全文有该符号；不符即报；负控制 ≥2**。任务约束原文：**新建 `app/selfcheck/check-ts-refs.mjs`**（≤60 行、只新建检件）**；初跑给不符条数**。

# .ts 引用审计（治 F4 根因）· 首件报告

## 1 产物与指纹（本文每条读数绑定下表指纹；读数＝指纹同时刻）

| 件 | sha256[0:16] | 字节 | 行 |
|---|---|---|---|
| `app/selfcheck/check-ts-refs.mjs`（新建，检器） | `72eedc1ff71c78d5` | 6089 B | 60（＝上限内） |
| `team/spec-ui-answers.md`（被扫，F4 件；读数时版本） | `3be018206e02b1c3` | 11224 B | 71 |
| `team/spec-ui-plan.md`（被扫，正控制用） | `f5b95a6662126f91` | 14758 B | 103 |
| `app/src/adapters/ui-api.ts` | `a6e4c0cedd793729` | 24861 B | 359 |
| `app/src/core/compile/world.ts` | `dea8cd1ed82c44ed` | 9600 B | 171 |
| `app/src/core/compile/param-ranges.ts` | `de68ba2daaaf1641` | 18707 B | 296 |
| `app/src/adapters/ui-api-mobile.ts` | `d479b70e22da0fad` | 22445 B | 425 |
| `_tmp/ts-refs/neg-real.md`（自建负控制样本） | `38974acb8e21496c` | 230 B | 3 |

## 2 跑法

`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（工作区根为 cwd）

| 用途 | 命令 |
|---|---|
| 负控制自检 | `"$n" app/selfcheck/check-ts-refs.mjs --selftest` |
| 审计（默认扫 F4 件） | `"$n" app/selfcheck/check-ts-refs.mjs` |
| 审计指定件 | `"$n" app/selfcheck/check-ts-refs.mjs <被扫.md ...> [--strict]` |

## 3 判据逐字 → 机检动作（不加试、不改说法）

| 判据语 | 落成动作 |
|---|---|
| 扫「.ts 文件:行号」 | 认三种写法：`` `路径.ts`:N `` ／ `` `路径.ts:N` `` ／ `` `:N` ``（承前一同件路径）；范围 `N–M` 两端口都验 |
| 扫「符号名」引用 | 行号后 ≤10 字内的 `` `sym` `` 或「sym」；若候选是另一条引用的路径（形如 `x.ts` 或后接 `:数字`）则不当符号 |
| 验**行号存在** | 文件存在 且 `1 ≤ N ≤ 文件行数`（范围取 M） |
| 且**含该符号或全文有该符号** | 该行含符号 ⇒ `HIT`；该行不含但全文含 ⇒ 判据上**算过**（另列 `DRIFT`，附符号实际首现行号）；全文不含 ⇒ `FAIL` |
| **不符即报** | `FAIL`＝不符，逐条打印「被扫.md:行 → 被检.ts:行『符号』— 原因」。`DRIFT` 单独成桶并另给行号，**不计入不符**（判据原文允许「全文含符号」）；`--strict` 时才把 DRIFT 也判红 |
| 无符号可验 | `BARE` 单列（只验行号存在）——如实标为盲区，不冒充通过 |
| 裸基名多处同名 | `AMBIG`＝**无法判定**（不判通过、不判不符） |

五态：`HIT`／`DRIFT`／`FAIL`／`BARE`／`AMBIG`。退出码：0＝无 FAIL；1＝有 FAIL（`--strict`：DRIFT 也算红）；2＝selftest 不符。

## 4 初跑读数（实跑，非推读）

### 4.1 F4 件：`team/spec-ui-answers.md`（指纹 `3be018206e02b1c3`）

命令：`"$n" app/selfcheck/check-ts-refs.mjs`　**exit=1**　输出全文：

```
BARE  team/spec-ui-answers.md:36 → app/src/core/compile/param-ranges.ts:52–158 — 无符号名（只验行号存在）
BARE  team/spec-ui-answers.md:61 → app/src/adapters/ui-api.ts:100 — 无符号名（只验行号存在）
FAIL  team/spec-ui-answers.md:62 → app/src/adapters/ui-api.ts:350「function groupOf(index: number): string {」 — 全文无该符号
BARE  team/spec-ui-answers.md:62 → app/src/adapters/radar-groups.ts:81 — 无符号名（只验行号存在）
BARE  team/spec-ui-answers.md:64 → app/src/core/compile/param-ranges.ts:52–158 — 无符号名（只验行号存在）
AMBIG team/spec-ui-answers.md:65 → world.ts:140「message」 — 裸基名同名 4 处
BARE  team/spec-ui-answers.md:66 → app/src/adapters/ui-api.ts:299 — 无符号名（只验行号存在）
AMBIG team/spec-ui-answers.md:67 → world.ts:140 — 裸基名同名 4 处
BARE  team/spec-ui-answers.md:68 → app/src/adapters/ui-api-mobile.ts:217 — 无符号名（只验行号存在）

读数：引用 9 条｜HIT 0｜DRIFT 0｜FAIL 1｜BARE 6｜AMBIG 2
```

**初跑不符＝1 处**（`ui-api.ts`:350「function groupOf(index: number): string {」——该符号在 `app/src/adapters/ui-api.ts` 全文已无；据同件 `:62` 的「实读」列，它已迁 `app/src/adapters/radar-groups.ts`:81，与本检器读数一致，**两侧独立**）。

判读提示（不改判据）：该件 `## F4 订正记录` 表左列是**「改前引用（原样，仅供对照）」**，其中 8 条本来就是历史原样；本检器的红/盲区读数多落在该列，按列上下文判读，不等于该件现存引用失守。

### 4.2 正控制（实件能过）：`team/spec-ui-plan.md`（指纹 `f5b95a6662126f91`）

命令：`"$n" app/selfcheck/check-ts-refs.mjs team/spec-ui-plan.md`　**exit=0**　尾行：

```
读数：引用 7 条｜HIT 7｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0
```
（全 7 条命中行：`world.ts`:166「INIT_STEP_LABELS」／`ui-api-mobile-form.ts`:27「没有默认值」／`world.ts`:141「请各挑一类」／`refusal-detail-seal.ts`:20「CHARACTER_FACE_KEYS」×2／`debug-page.ts`:5、`:7」）

## 5 负控制（故意写错必须真报错；不红则检查无效）

### 5.1 夹具自检 `--selftest`（夹具只落 `_tmp/ts-refs/`）：**exit=0，四负一正全红/全绿分明**

```
[selftest] 期望 {"HIT":1,"DRIFT":1,"FAIL":3,"BARE":0,"AMBIG":0}｜实得 {"HIT":1,"DRIFT":1,"FAIL":3,"BARE":0,"AMBIG":0} ⇒ 正负分明，检查有效
  HIT   _tmp/ts-refs/fixture.ts:2「ALPHA」 该行含符号
  DRIFT _tmp/ts-refs/fixture.ts:5「ALPHA」 该行无符号；全文首现 L2
  FAIL  _tmp/ts-refs/fixture.ts:2「NOSUCH_SYMBOL」 全文无该符号
  FAIL  _tmp/ts-refs/fixture.ts:99「ALPHA」 行号越界（文件仅 7 行）
  FAIL  _tmp/ts-refs/nope.ts:1「X」 文件不存在
```

四个负控制：① 行号漂（符号在 L2，引 L5）② 符号全无 ③ 行号越界 ④ 文件不存在；正控制 ⑤ `fixture.ts:2「ALPHA」`＝HIT。**期望值写死在检器里**，任何一条不红即 `exit=2`。

### 5.2 实件负控制 `_tmp/ts-refs/neg-real.md`（指纹 `38974acb8e21496c`，指向真件）：**exit=1**

```
HIT   _tmp/ts-refs/neg-real.md:1 → app/src/core/compile/world.ts:166「INIT_STEP_LABELS」 — 该行含符号
DRIFT _tmp/ts-refs/neg-real.md:2 → app/src/core/compile/world.ts:140「INIT_STEP_LABELS」 — 该行无符号；全文首现 L166
FAIL  _tmp/ts-refs/neg-real.md:3 → app/src/core/compile/world.ts:10「NO_SUCH_SYMBOL_ANYWHERE」 — 全文无该符号
读数：引用 3 条｜HIT 1｜DRIFT 1｜FAIL 1｜BARE 0｜AMBIG 0
```

## 6 三态结论

| 项 | 结论 | 依据 |
|---|---|---|
| 检器本体（能否查、是否真报） | **通过** | selftest 4 负 1 正 `exit=0`；实件负控制 2 负 1 正 `exit=1`；实件正控制 7/7 `exit=0`（§4.2／§5） |
| 「治 F4 根因」（行号漂能否被机检抓到） | **通过** | 只改行号、符号仍在全文 ⇒ 必落 `DRIFT` 并附实际行号（§5.1 负例1、§5.2 B 行）；符号被搬走／删掉 ⇒ 落 `FAIL`（§4.1 唯一那条） |
| F4 件现存的 `.ts` 引用现状 | **部分通过**（读数，不含裁定） | 引用 9 条：`FAIL` 1（历史对照列的 `groupOf` 已迁，与 owner 自记同向）／`BARE` 6（该件已按 F4 改「只引符号名、不引行号」，故这些无符号可验）／`AMBIG` 2 |
| 无法判定 2 条 | **无法判定** | `world.ts`:140（`:65`、`:67` 两条）＝裸基名在 `app/` 下同名 4 处，检器按三态记 `AMBIG`，不判通过、不判不符 |

## 7 局限（如实登记，不当通过）

1. **`BARE` 盲区**：引用只写行号不带符号名时，只能验「行号存在」，治不了「漂到另一处仍是合法行」。F4 件现已改「只引符号名」，方向正确但这类引用本检器无法反证。
2. **`AMBIG`**：裸基名（`world.ts` 这类）在 `app/` 下同名多处时，本检器不猜，记「无法判定」；要判定请改写成带目录的路径。
3. **符号抽取口径**：符号取行号后 ≤10 字内的第一个引号内串；若作者把「符号」写得离行号更远（如 `:52–158 的 index 只落…`），该条只能记为 `BARE`，不冒充通过。
4. **`DRIFT` 的效力**：判据原文「全文有该符号」即算过，故 `DRIFT` 默认不判红（`--strict` 才红）。**这不是放宽**：`DRIFT` 从未把 `FAIL` 判成通过，且逐条打印实际行号供人复核。
5. **并发改单**：本件读数时 `team/spec-ui-answers.md` 正由并行单改写（我方读数取指纹 `3be018206e02b1c3` 那一版）；该件再改，读数即失效，须重跑 §2 命令。
6. 本单**只新建检件**：写域内新增 `app/selfcheck/check-ts-refs.mjs`、本报告、`_tmp/ts-refs/**`（夹具与输出留档）；未改任何产品代码／文档／数据件，未新增写入口，未建 dist。

## 8 复跑（幂等）

```
"$n" app/selfcheck/check-ts-refs.mjs --selftest      # 期望 exit 0（负控制必须红、正例必须绿）
"$n" app/selfcheck/check-ts-refs.mjs                 # 默认扫 team/spec-ui-answers.md
"$n" app/selfcheck/check-ts-refs.mjs team/spec-ui-answers.md team/spec-ui-plan.md --strict
```
