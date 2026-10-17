# impl-partial-3 —— C 类「部分实现」第 3 条：六基础值＝I、只有初始化能写（变量关系表 L67）

- 单号：`partial-3`；执行：dev-core。骨架先落（源件＋判据件两件空壳），后补判据，末尾跑构建与回归。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-3.mjs`、本件、`_tmp/partial-3/**`。**动了 4 个文件**：新件 `app/src/core/base-value-roster.ts`、行尾追加 `app/src/core/index.ts`（+14 行，既有 78 行一字未改）、新件 `app/selfcheck/check-partial-3.mjs`、本件；另 `_tmp/partial-3/pre-measure.txt`（改前实测留痕）。写域外一字未改。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（锚回主表）

- 主表锚：`app/reports/design-code-pending-master.md` **L43** 行内逐字 `L66︱P｜六基础值＝I、只有初始化能写（变量关系表）｜/`（落点栏 `/`＝**app/src 内无代码落点**）。
- 源片锚：`app/reports/design-code-variables.md` **L25** 逐字「| 六基础值＝I、只有初始化能写（变量关系表 L66） | 未见独立常量；`parameters.json:1–20` 首组 `group:"感情基础值"` 含 6 项 | 部分（差：数据表在，`I 只能被初始化写` 无校验实现） |」
- 资产锚：`变量关系表.md` **L67** 逐字 `| **六基础值** | **I** | **初始化** | **无** | 回归项 |`（表头 L65、分隔行 **L66**）。⇒ **主表与源片记的 L66 是表头分隔行，逐字行实际在 L67**；本单如实记，**不就地改主表**（改主表属别的单）。
- 选条口径（**本单自定，非所有者口径**）：三态＝部分实现 ∧ 判定＝修代码 ∧ **不需要新取值**（L67 四列全是**类别与读写边**：I／初始化／无／回归项） ∧ 落点在写域内 ∧ 不与前两条重复（`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四）。**本单未新增任何数值常量／阈值／样本量**：`6` 出自 L67 首列逐字「六基础值」。

## 一、它原来缺什么（改前实测，不是推定）

留痕：`_tmp/partial-3/pre-measure.txt`（下述四行当场跑出）。

1. **名册在源件里根本不存在**：`grep -rn "六基础值" app/src --include=*.ts` ⇒ **0 命中**（改前）。
2. **没有任何「六基础值＝I」的代码形态**：`grep -rEn "INITIALIZED_BASE_VALUES|BaseValueRow|base-value-roster" app/src app/selfcheck` ⇒ **0 命中**（改前）。
3. **判据件在册、名单缺、且从未跑过真名单**：`app/src/core/table-invariants.ts:44` 有 `checkInitializedOnly`（检查四「I 只能被初始化写」），但该文件头 L4 逐字「⚠️ 哪些量是 D／I 类、谁读谁，一律由**调用方传入**——本文件**不代拟名单**」；`grep -rn "tableViolations(" app/src app/selfcheck` ⇒ **1 命中**＝`table-invariants.ts:48` 的定义本身，**src 内零调用**（selfcheck 侧只有 `check-c-batch8.mjs` 拿合成样本跑）。⇒ 六基础值这一档**从来没有名单喂给它**，源片那句「`I 只能被初始化写` 无校验实现」在名单这一半仍然成立。
4. **数据表在、代码侧无对位**：`app/data/parameters.json` 首组 `"group": "感情基础值"` 恰 **6** 项（`grep -c` ⇒ 6），但它们是**参数清单**（index／range／source），不含 L67 的「类／产生／依赖／被读」四列，也没有任何断言把「这六项＝I、只有初始化能写」钉住。

## 二、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/base-value-roster.ts`（**55 行**）：
   - `BaseValueRow`／`CellClass`：一行名册＝L67 一行的四列 ＋ `id`／`name`／`source`；
   - `INITIALIZED_BASE_VALUES`：**恰六行**，id 与 `core/id-authority.ts:36–41` 感情六维同源（`aff_intimacy`／`aff_commitment`／`aff_trust`／`aff_longing`／`aff_attach_anx`／`aff_attach_avo`），每行 `source='变量关系表 L67（主表锚记 L66）'`；
   - `baseValueViolations(rows)`／`assertInitializedBaseValues(rows)`：逐格对 L67 四列，**各自具名报错**（类≠I／产生≠初始化／依赖≠无／被读≠回归项／条数≠6／重复／trace 断开），不合 ⇒ `throw`（沿用同目录 `table-invariants.ts` 的「真报错」写法）；
   - `asQuantityShapes`／`initializedWriteViolations`：把名册交给**既有** `checkInitializedOnly`——名单是本件给的，判据不重写、也未放宽。
2. **`app/src/core/index.ts` 只在文件尾追加 14 行**导出块（含注释），既有 78 行一字未改。
3. **新件** `app/selfcheck/check-partial-3.mjs`（判据件，单进程、零 spawn、只读）。

**写入口纪律**：新件内 `node:fs` 命中 **0**、`writeFileSync|mkdirSync|appendFileSync` 命中 **0**；总闸 ⑥ 实跑仍 `条数=5;期望=5`。

## 三、断言与负控制（`app/selfcheck/check-partial-3.mjs`；被测＝`app/dist/core/base-value-roster.js`，交叉件＝`id-authority.js`／`table-invariants.js`）

| 判据 | 正样本断言（实跑 PASS） | 负控制（**必须真抛错／真报违例**，实跑 PASS） |
|---|---|---|
| B1 名册与同源 id | 恰六条；id 集合＝`AUTHORITATIVE_IDS` 里 `aff_` 六项（实跑两侧数组逐项相同）；无情绪维混入、无重复 | — |
| B2 四列逐格＋可锚回 | 类全 `I`／产生全 `初始化`／依赖全 `[]`／被读全 `['回归项']`；行行带 `L6x` 行号 | NC4 依赖非空 ⇒ 抛且点「依赖≠无」；NC5 无资产行号 ⇒ 抛且点「trace 断开」 |
| B3 真表过校验 | `baseValueViolations` 返 `[]`；`assert` 不抛；`initializedWriteViolations` 返 `[]` | NC1 类写成 `D` ⇒ 抛且点「类≠I」＋L67；NC2 `aff_trust` 改成运行时写 ⇒ 抛且点「产生≠初始化」**且同一坏样本被既有检查四抓住**（`why` 含「I 类量被运行时写入」）；NC3 少一条 ⇒ 抛且点「恰 6 条」 |
| 反空跑 | NC6 合法六行 ⇒ `violations=[]` 且 `assert` 不抛（负控制的负控制，防「一律报错」假阳性） | — |

- 五条负控制**各自抓到自己的坏样本**（报错文本分别含「类≠I」／「产生≠初始化」／「恰 6 条」／「依赖≠无」／「trace 断开」），不是被同一句兜住。

## 四、命令与读数（全部本单末尾当场跑）

| # | 命令 | 退出码 | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（= 无错） |
| 2 | `$n app/selfcheck/check-partial-3.mjs` | **0** | `[check-partial-3] 18/18 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `⑥ 写入口恰 5 条 — 条数=5;期望=5`；`文件=364；函数=828`；①–⑥ 全 PASS，负控制 7 条全有效 |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=364;dist .js=364`；`一一对应=true` |
| 5 | `$n app/selfcheck/check-all.mjs`（总闸） | **0** | `total=166, passed=143, failed=0, skipped=23` |

- 总闸本批基线为 `162／139／0／23`；本件只新增判据件一件（+1 项），其余增量系并行同伴新增判据件所致，实跑 `failed=0`。文件数 `358→364` 亦含并行同伴新增件（本单只加 1 个 `.ts`）。

## 五、指纹（`sha256_16`＝前 16 位；写后当场复算）

| 文件 | 行 | `sha256_16` |
|---|---|---|
| `app/src/core/base-value-roster.ts`（新） | 55 | `510aff146831dbcd` |
| `app/src/core/index.ts` | 92（原 78，**+14**） | `b789728296a89997` |
| `app/selfcheck/check-partial-3.mjs`（新） | 92 | `f8968f674ab4232c` |
| `app/reports/impl-partial-3.md`（本件） | `72` | `1ce29700d6087da4`（＝把该格换成占位符后自算；含该格无法自指） |

## 六、未决项（交所有者裁，本单不替定）

1. **行号口径**：主表 L43 与源片 `design-code-variables.md` L25 都写「变量关系表 L66」，实测逐字行在 **L67**（L66 是 `|---|---|---|---|---|` 分隔行）。本单**只登记、不改主表**；是否把主表/源片锚改成 L67，属所有者裁（改主表不是本单写域）。
2. **「被读＝回归项」只登记了读者名，未接消费者**：`app/src/core/numeric/regression.ts` 的 `base` 仍是「由调用方给」的入参（`:16–24`），本单**没有**把六基础值接到那条式子——接线要有「基础值取哪一项」的对照依据，本批未取得 ⇒ 不推定、不填数。
3. **名册只覆盖感情六基础值**；L67 同一张表里的「六当前值（S）」「`aff_security`（D）」「`aff_stage`（D）」三行**未纳入**本件名册（那是另外三格，属扩面，本单未扩）。
4. `asQuantityShapes` 只跑既有**检查四**；检查一／二／三（D 不在等号左／无环／每量有消费者）对这名册**未接**——接上需要「依赖」与「消费者」的完整边表，本单只给了 L67 的第 4、5 列，不代填其余边。
