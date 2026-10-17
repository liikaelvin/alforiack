# impl-partial-4 —— C 类「部分实现」第 4 条：到达过必须单独持久化、与当前分区可并存

- 单号：`partial-4`；执行：dev-core。骨架先落（源件＋判据件两件空壳），后补判据，末尾构建＋自跑。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-4.mjs`、本件、`_tmp/partial-4/**`。**动了 4 个文件**：新件 `app/src/core/numeric/stage-reached.ts`、新件 `app/selfcheck/check-partial-4.mjs`、本件、`_tmp/partial-4/pre-measure.mjs`＋`pre-measure.txt`（改前实测留痕）。写域外一字未改。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（锚回主表）

- 主表锚：`app/reports/design-code-pending-master.md` **DD 片**行内逐字 `L282~L283·L369︱P｜「到达过」必须单独持久化、与当前分区可并存｜/`（落点栏 `/`＝**app/src 内无代码落点**）。
- 资产锚（逐字两句，代码头注释已抄录）：
  - `派生量与动力学.md` **L282–L283**「⚠️ **而"到达过的最高分区"仍然要单独存** —— 它是**唯一不可从当前值重算**的那一份」／「**注入的是当前分区 + 到达过,两者都注入。**」
  - 同件 **L366–L369**「**要不要让当前分区也变成棘轮?不要。**」「**当前分区仍然按 aff 实时计算**,"到达过"另存。」「两者**可以不一致**——而不一致本身就是内容」。
- 选条口径（**本单自定，非所有者口径**）：三态＝部分实现 ∧ 判据＝结构（类／边／并存关系）∧ **不需要新取值**（每轴边界未载 ⇒ 不取数）∧ 落点在写域内 ∧ 不与前三条重复（`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四；`partial-3`＝VA L66 六基础值＝I）。本件区间 `[1, STAGE_NAMES.length]` 取自既有常量，**未新增任何数值常量／阈值／样本量**。

## 一、它原来缺什么（改前实测，不是推定）

留痕：`_tmp/partial-4/pre-measure.mjs` → `_tmp/partial-4/pre-measure.txt`（下述读数当场跑出，退出码 0）。

| # | 实测命令 | 改前读数 | 说明 |
|---|---|---|---|
| 1 | `$n _tmp/partial-4/pre-measure.mjs`（A 行） | 第 6 步 `outputs = ["attachSecurity","stage","asymmetry"]` | 阶段只有一个出口，**没有第二个槽位** |
| 2 | 同上（B／C 行） | `structure.js` 导出 `["ASYMMETRY_ANCHOR","STAGE_AXES","STAGE_NAMES","asymmetryMultiplier","checkAsemShape","isFamilyByAmbiguity","ratchetStage","stageFromAxes"]`；「两字段并存形态」＝`false` | 无 `StagePair`／无「到达过」持久化形态 |
| 3 | 同上（D／E 行，真实实现跑） | 入参 `previousStage=4`、当前三轴全在边界之下 ⇒ 输出 `stage = 4`；结果里**见不到算出来的 1** | 「当前分区」被棘轮吃掉：**两值不可并存**，即资产 L369「两者可以不一致」无落点 |
| 4 | `grep -rn "到达过" app/src --include=*.ts` | 7 命中，**全是注释／headline 字符串**（`structure.ts:24–26`、`eight-steps.ts:86` 等） | 无任何以「到达过」为字段的结构 |
| 5 | `grep -rn "reached\|ratchet" app/src --include=*.ts` | 11 命中，均指既有 `ratchetStage`（单值 max） | 棘轮律在，**「单独存」与「两者并存」不在** |

⇒ 缺的是**两份量的并存形态**：一个每轮重算、可以退回的「当前分区」＋一个只增不减、单独持久化的「到达过」，外加「到达过不可从当前值重算」与「两者都注入」两条可机检判据。

## 二、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/numeric/stage-reached.ts`（**54 行**，≤60）：
   - `StagePair`＝`{ current, reached }` 两字段（L369 的并存形态）；
   - `STAGE_RANGE`＝`[1, STAGE_NAMES.length]`（与既有 `stageFromAxes` 的 `1 + 已越过的轴数` 同源）；
   - `stagePairViolations(pair, history?)`／`assertStagePair(...)`：区间、`reached ≥ current`、**到达过＝历史最高（不可重算）**、**当前分区＝历史末项（不得棘轮化）**——各自具名报错，不合 ⇒ `throw`；
   - `advanceStagePair(previous, recomputed)`：`current` 取本轮重算值（可退回），`reached` **复用既有 `ratchetStage`**（不另造律）；
   - `reachedFromHistory(history)`：取历史最高（不是末项），空历史／非法号 ⇒ 抛；
   - `assertInjectionPair(payload)`：注入载荷必须两键都在（L283「两者都注入」）。
2. **既有件一字未改**：`structure.ts`／`eight-steps.ts`／`numeric/index.ts` 均未改（新件直接 import 既有 `STAGE_NAMES`／`ratchetStage`，不复制）。
3. **新件** `app/selfcheck/check-partial-4.mjs`（判据件，单进程、零 spawn、只读）。

**写入口纪律**：新件内 `node:fs` 命中 0、`writeFileSync|mkdirSync|appendFileSync` 命中 0；总闸 ⑥ 实跑仍 `条数=5;期望=5`（见 §四 第 3 行）。

## 三、断言与负控制（被测＝`app/dist/core/numeric/stage-reached.js`，交叉件＝`structure.js`＋主表 md）

| 判据 | 正样本断言（实跑 PASS） | 负控制（**必须真抛错**，实跑 PASS） |
|---|---|---|
| R1 两值可并存 | `{current:1, reached:4}` 判合法、`assert` 不抛；历史 `[1,4,2]` 配 `{current:2, reached:4}` 亦合法（＝改前被吃掉的那种状态） | — |
| R2 推进律 | 当前 4→1 退回而到达过留 4；当前 1→3 时到达过跟上到 3；与既有 `ratchetStage` 四组逐值同结果 | — |
| R3 只能由历史求 | `reachedFromHistory([1,4,2]) === 4`（不是末项 2） | NC5 历史含非法号 9 ⇒ 抛 |
| R4 注入与锚 | 两键都在 ⇒ 不抛；`STAGE_RANGE === [1, STAGE_NAMES.length]`；主表锚 `L282~L283·L369` 可检索到 | NC4 注入合成一个数 `{stage:4}` ⇒ 抛且点「两者都注入」 |
| 违例逐条具名 | — | NC1 到达过(2)＜当前分区(4) ⇒ 抛且点「不得低于当前分区」；NC2 到达过按当前值重算 ⇒ 抛且点「不可从当前值重算」＋`L282–L283`；NC3 当前分区被棘轮化 ⇒ 抛且点「不得棘轮化」＋`L366–L369` |
| 反空跑 | — | NC6 合法状态 ⇒ `violations=[]` 且 `assert` 不抛（负控制的负控制，防「一律报错」假阳性） |

- 六条负控制**各自抓到自己的坏样本**（报错文本分别含「不得低于当前分区」／「不可从当前值重算」／「不得棘轮化」／「两者都注入」／「非法阶段号」），不是被同一句兜住。

## 四、命令与读数（全部本单末尾当场跑）

| # | 命令 | 退出码 | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（= 无错） |
| 2 | `$n app/selfcheck/check-partial-4.mjs` | **0** | `[check-partial-4] 16/16 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `⑥ 写入口恰 5 条 — 条数=5;期望=5`；`文件=366；函数=835`；①–⑥ 全 PASS，负控制 7 条全有效 |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=366;dist .js=366;.d.ts=366;.js.map=366`；`一一对应=true` |
| 5 | `$n app/selfcheck/check-ts-refs.mjs` | **0** | `引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| 6 | `$n app/selfcheck/check-all.mjs`（总闸） | **0** | `{"total":169,"passed":146,"failed":0,"skipped":23,"exit":0}` |

- 本批总闸基线为 `167／144／0`；本单只新增判据件一件（+1 项），另一项增量系并行同伴新增件所致，实跑 `failed=0`。文件数 `364→366` 亦含并行同伴新增件（本单只加 1 个 `.ts`＋1 个 `.mjs`，`.ts` 计 364→365、同伴 1 件 ⇒ 366）。

## 五、指纹（`sha256_16`＝前 16 位；写后当场复算）

| 文件 | 行 | `sha256_16` |
|---|---|---|
| `app/src/core/numeric/stage-reached.ts`（新） | 54 | `06df433cf2f51589` |
| `app/selfcheck/check-partial-4.mjs`（新） | 82 | `ec6d05a7dec2f795` |
| `app/reports/impl-partial-4.md`（本件） | 85 | 含本表 ⇒ 自指不可算 |

注 1：上两行指纹由 `sha256sum <file> | cut -c1-16` 实跑得出（本件写毕后复核）；若与核验方复算不符，以核验方为准。

## 六、未决项（交所有者裁，本单不替定）

1. **主表锚的行号口径**：主表与资产写 `L282~L283·L369`；本单**只登记、不改主表**（改主表不是本单写域）。
2. **「到达过」的持久化介质未定**：本件只给 `StagePair` 形态与判据，**没有**把它接进任何 store／`state.ts`（谁存、存哪儿属接线决定，本批无依据）。
3. **`eight-steps.ts` 第 6 步一个字未改**：它仍只输出一个 `stage`。是否改成同时输出 `{current, reached}` 会影响既有 `check-*`／`adapters` 的读数面，属跨件改动 ⇒ 本单不擅动。
4. **每轴边界、以及「轴之间是否可乱序越过」仍未载**（`structure.ts:26` 旧注已记）⇒ 本件不取数、不拟边界。
5. `app/src/core/numeric/index.ts` 未追加导出（本件判据件按路径直接 import）；要不要挂进 barrel 属另一件事。
