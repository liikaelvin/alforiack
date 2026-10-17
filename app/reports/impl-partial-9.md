# impl-partial-9 —— C 类「部分实现」第 9 条：`刺激与接口.md` §2「两条结构检查」

- 单号：`partial-9`；执行：dev-core。
- **顺序照本批硬要求**：① 先落**判据清单**（写代码之前冻结）→ `_tmp/partial-9/criteria-frozen.md`（冻结时 23 行，sha16 `60a1aba255b6bc41`；落码后**只追加**订正 6 行，成 29 行）→ ② 再落骨架（`app/src/core/stimulus/guide-self-containment.ts` 首版＝节标题＋空名册 `[]`＋空违例函数）→ ③ 再补行为与负控制 → ④ 末尾构建＋自跑清单。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-9.mjs`、本件、`_tmp/partial-9/**`。**动了 3 件**：新件 `app/src/core/stimulus/guide-self-containment.ts`（**60 行**）、新件 `app/selfcheck/check-partial-9.mjs`（116 行）、本件；另 `_tmp/partial-9/` 下 `scan.mjs`（选条扫描）、`pre-measure.mjs`／`.txt`（改前实测留痕）、`criteria-frozen.md`、`health.txt`、`dist-sync.txt`。**未改任何既有文件**；写域外一字未动（`app/dist/**` 只由 tsc 生成）。
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（先查锚再声称）

- **主表锚**（逐字，`app/reports/design-code-pending-master.md` 第 67 行 SA 片内）：`L107~L119︱N｜两条结构检查（指导不引用材料／删材料指导仍完整）｜src/`。态 `N`＝未见；落点 `src/`＝**未指明具体件**。
- **资产锚**（逐字，`刺激与接口.md`）：**L107**「### 两条结构检查(**离线可跑,不需要模型**)」／**L109**「**一、指导不能引用材料。**」／**L111**「> 逐条看指导里有没有出现环境、记忆、或用户说过的话。」／**L112**「> **有,就说明这一条不是自足的**——它在靠材料补全自己。」／**L114**「**二、删掉材料,指导应当仍然完整。**」／**L116**「> **只留指导** → 模型仍知道"该怎么表达",只是不知道"在说什么"。」／**L117**「> **只留材料** → 它知道在说什么,但不知道怎么说。」／**L119**「**这两条同时验两件事**:指导是否真的自足,以及指导与材料有没有**互相夹带**。」
- **不与前 8 条重复**（人读＋机扫两道）：`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四；`partial-3`＝VA L66 六基础值＝I；`partial-4`＝DD L282~L283·L369 到达过并存；`partial-5`＝DD L586~L594 `g(d)` 全层通用；`partial-6`＝WS L631~L653 §八 更新顺序五步；`partial-7`＝WS L540~L546 §6.3 时间感知三层；`partial-8`＝FM L263~L274 §8.3 挂载点四值。本单在 **SA 片**（前 8 条无一落 SA），且不碰上述任一件。
- **与相邻但不同条目的边界**：同片 L21~L36（六类刺激源，态 P）／L121 起（§2.1 六种落点）都不是本条；本条只落 **§2 那两条离线结构检查**（L107–L119），**不含**落点表、不含六种影响方式。
- **选条口径（本单自定，非所有者口径）**：态＝未见 ∧ 判据＝两条检查的**条数／标题／引文整行／材料三类／两个行为方向**∧ **不需要任何新取值**（条数＝L107「两条」逐字、材料三类＝L111 逐字、两个方向＝L111／L116–L117 逐字）∧ 落点在写域内 ∧ 与前八条不重复。

## 一、改前实测（不是推定）

留痕：`_tmp/partial-9/pre-measure.mjs` → `_tmp/partial-9/pre-measure.txt`（扫描面＝`app/src` 下 `.ts`；exit 0）：

| 键 | 改前读数 |
|---|---|
| `STRUCTURAL_CHECKS` | 0 命中 |
| `guide-self-containment` | 0 命中 |
| `guideSelfContainedViolations` / `materialLeaks` | 各 0 命中 |
| `互相夹带` / `指导不能引用材料` | 各 0 命中 |
| `app/src/core/stimulus/` | **不存在** |
| `app/dist/core/stimulus/guide-self-containment.js` | **不存在** |

⇒ 两条结构检查此前**没有任何代码落点**；`自我夹带`／`自足/材料/指导` 相关既有命中（如 `core/protection/*` 的「夹带细节」「夹带指令」）语义不同（说的是答案里夹带安全细节／指令，不是「指导夹带材料」），故不构成本条落点。

## 二、判据清单（写代码前冻结；每条给验证命令）

原样见 `_tmp/partial-9/criteria-frozen.md`（含落码后**只追加**的订正一节）。汇总：

| # | 判据 | 验证命令 |
|---|---|---|
| J1 | 结构检查**恰 2 条**、id 次序 `一`→`二` | `$n app/selfcheck/check-partial-9.mjs`（`P1`） |
| J2 | 每条 `title` 与资产 L109／L114 **整行全等**；`quotes` 与 L111／L112／L116／L117 整行全等；行号互异有序 | 同上（`P2`） |
| J3 | 节标题 L107、L119 整行全等；主表锚行可检索 | 同上（`P3`） |
| J4 | 材料**恰三类**、名称逐字＝L111「环境、记忆、或用户说过的话」 | 同上（`P4`） |
| J5 | 行为①：指导含任一材料片段 ⇒ 违例且点名类别；干净上下文 ⇒ 0 违例 | 同上（`P5`／`NC1`–`NC3`） |
| J6 | 行为②：只留指导为空／只留材料为空 ⇒ 各自违例；两侧都非空 ⇒ 0 违例 | 同上（`P6`／`NC4`–`NC5`／`NC11`） |
| J7 | `assertStructuralChecks` 对违例**真抛**，报错文本按条区分 | 同上（`NC1`–`NC5`／`NC11`） |
| J8 | 结构校验：砍成 1 条／次序对调／引文拼接／行号越界／行号重复 ⇒ 各抛**不同**文本 | 同上（`NC6`–`NC10`） |
| J9 | 写入口仍**恰 5 条**（本单不改 `adapters/ui-api.ts`，只核读数）；新件写盘符号 0 | 同上（`P7`）＋ `$n app/selfcheck/check-code-health.mjs` |
| J10 | 构建 exit 0；`app/dist` 与源一一对应 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`；`$n app/selfcheck/check-dist-sync.mjs` |

## 三、改了什么（「补」，非替换）

1. **新件** `app/src/core/stimulus/guide-self-containment.ts`（**60 行**、零 import、零数值）：`SECTION_TITLE`（L107）／`MUTUAL_EMBEDDING_QUOTE`（L119）／`MATERIAL_KINDS`＝`['环境','记忆','用户说过的话']`（L111 逐字三值）／`STRUCTURAL_CHECKS`（恰 2 条；每条 `id`＋整行 `title`＋`titleLine`＋两条整行 `quotes`）／`materialLeaks`（指导里出现的材料片段，空片段不算）／`structuralViolations`（一＝不自足；二＝删材料后两侧缺一边）／`assertStructuralChecks`（违例即抛）／`quoteViolations`＋`assertCheckTable`（恰 2 条、id 同序、引文整行全等、行号可追且互异有序）。
2. **行为面（可机检，不是只有结构）**：`materialLeaks` 三类材料各自命中（P5／NC1–NC3）；`structuralViolations` 对干净上下文 0 条（P5、NC12）；空片段不算命中（P5）；指导为空／材料全空各自点名（P6／NC4–NC5）；两侧都空 ⇒ 双违例（NC11）。
3. **引文全部是「整行连续原文」**：`quoteViolations` 把每条 `title`／`quote` 与 `assetLines[行号-1].trim()` **全等比较**；拼接构造的样本真落「引文跨行或改动」（NC8）。
4. **未取任何数值**：检查条数＝L107「两条」；材料类数＝L111 列举的三项；两个方向＝L116／L117 逐字。阈值／幅度一律没有。
5. **写入口纪律**：新件内 `node:fs|writeFileSync|appendFileSync|mkdirSync` 命中 **0**（P7）；自跑 `check-code-health` ⑥ 实跑 `条数=5;期望=5`；`app/src/adapters/ui-api.ts` 未碰。
6. **没建桶面导出**（与 `partial-8` 不同）：`core/stimulus/` 下只有本件，无 `index.ts`；理由＝本条落点在主表里是 `src/`（未指定桶），加桶会动别人可能建的同名桶。⇒ 本件目前**只能按下深路径取用**，这是如实记的一项（见 §六-5）。

## 四、断言与负控制（`app/selfcheck/check-partial-9.mjs`；单进程、零 spawn、只读；被测＝`app/dist/core/stimulus/guide-self-containment.js`）

自跑 **36/36 通过，exit 0**；负控制报错文本 **11/11 互不相同**。

| 判据 | 正样本断言 | 负控制（必须真抛错且点中该条） |
|---|---|---|
| P1 条数／id | 恰 2 条；`一`→`二`；L107 逐字含「两条」 | NC6 砍成 1 条 ⇒ 抛「恰 2 条」；NC7 次序对调 ⇒ 抛「id 必须是「一」「二」同序」 |
| P2 引文／行号 | 六处整行全等；行号 `L109,L111,L112,L114,L116,L117`；名册违例 0 | NC8 拼接引文 ⇒ 抛「引文跨行或改动」；NC9 `L99999` ⇒ 抛「trace 断开」；NC10 行号重复 ⇒ 抛「trace 重复」 |
| P3 锚回 | L107／L119 整行全等；主表锚行可检索 | — |
| P4 材料 | 恰三类且同序，且三类都在 L111 里 | — |
| P5 行为① | 干净上下文 0 违例；环境片段被点名；空片段不算命中 | NC1 引用环境／NC2 引用记忆／NC3 引用用户原话 ⇒ 三条**不同**文本 |
| P6 行为② | 指导为空 ⇒ 点名「只留指导」；材料全空 ⇒ 点名「只留材料」 | NC4／NC5 各抛自己的文本；NC11 两侧都空 ⇒ 双违例文本 |
| P7 写入口 | `WRITE_ACTIONS` 解析得 **5**；新件写盘符号 0 | — |
| 反空跑 | NC12：合法样本 `structuralViolations` 与 `quoteViolations` 必须都为 0 | 防「一律报错」假阳性 |

## 五、命令与退出码（末尾自跑；全部在最终改动**之后**）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出；产物 `app/dist/core/stimulus/guide-self-containment.js` 75 行／sha16 `e16f9837885ffdba` |
| 2 | `$n app/selfcheck/check-partial-9.mjs` | **0** | `[check-partial-9] 负控制报错文本种类=11/11`；`[check-partial-9] 36/36 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=374；函数=858；写入口=5`；①–⑥ 全 PASS；`core 违例=[]` |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=374;dist .js=374;.d.ts=374;.js.map=374`；`一一对应=true` |
| 5 | `$n _tmp/partial-9/pre-measure.mjs` | **0** | 改前读数（§一 表） |

## 六、指纹与未决项

| 件 | 行 | sha16 |
|---|---|---|
| `_tmp/partial-9/criteria-frozen.md`（冻结版，代码前） | 23 | `60a1aba255b6bc41` |
| `app/src/core/stimulus/guide-self-containment.ts`（新） | 60 | `ce52f54932606ec7` |
| `app/selfcheck/check-partial-9.mjs`（新） | 116 | `197823babe530759` |
| `app/dist/core/stimulus/guide-self-containment.js`（tsc 后） | 75 | `e16f9837885ffdba` |
| `_tmp/partial-9/pre-measure.txt`（改前留痕） | 18 | `1ff623da6d09817b` |

**未决／如实记（不写成已通过）**：

1. **选条口径由执行单自定**（与前八单同一待遇）⇒ 解释权在所有者；本单**不自认**「本条即 C 类第 9 条之正确选条」。
2. **主表锚仍写 `N`**（`L107~L119︱N｜…`）：主表不在本单写域，本单只核「行可检索」、**不改标记**；改标记属主表所有者／记账单（`reg-runAA`）。
3. **「指导里有没有出现材料」判法＝字面子串命中**（L111「逐条看指导里有没有出现环境、记忆、或用户说过的话」的**最小机械读法**）。同义改写、指代（"刚才那句"）不在此判定内；L112 的「不自足」是**该判据的文字后果**，本单未加别的语义推理。**这不是「判据已完备」的声称。**
4. **未做「破坏 dist 再自跑」的可证伪实验**：`app/dist/**` 不在本单写域，故可证伪性只由 12 条内存负控制承担；**不声称检查器不会空跑已被真实产物层证明**。
5. **本件没有桶面导出、`core/stimulus/` 无 `index.ts`**：如需按桶取用须另单加桶（会动并行单可能建的同名件），本单不擅自加。
6. **总闸（174 项）未跑**：属全量、会重写他人产物，本单只跑上述 5 条定向命令；**不声称总闸读数**。
7. **文件计数在并行中会变**：改前实测读到 `app/src` 下 `.ts` **374** 件，末尾 `check-code-health`／`check-dist-sync` 也读到 **374** 件——本单净增 1 件，读数却持平，说明同期另有件进出（并行单所致）。本单**不对该差值表态**，只报读数。
8. **负控制编号订正过**（见 `criteria-frozen.md` 追加节）：冻结时写的是 `NC9`／`NC10` 反空跑，实际反空跑落在 `NC12`；`NC9` 首版样本用 `L999` 因资产行数 > 999 而落错分支，已换 `L99999`；`NC11` 首版样本（指导引材料＋材料全空）**不可能同时触发两条**，已换「两侧都空」。三处都是**样本选错**，不是判据放宽。
