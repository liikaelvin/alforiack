# 第 1 站 · part2 · 这段干了什么（实现者：只讲行为）

- 文件：`app/scripts/e2e-loop.mjs`（502 行，UTF-8，LF）
- 全文件 sha256：`4c6811b1b80ee9ef9e4b27bbc604dc2bda55fc18cef1d96c49da43fd60c3d39f`（sha256_16＝`4c6811b1b80ee9ef`）
- 块划分沿用 part1 的 17 块（1-30 … 481-502）；本段标题行的 `文件:起-止` 与 `sha256_16` 与 part1 逐字相同，且已用独立脚本从源文件重算 17 块比对（结果：17/17 与 part1 相同，`part1_mismatches=0`）。
- 本段只写第 2 段「干了什么」：输入 → 做了什么 → 输出 → 谁调它／它调谁 → 异常面。不写第 1／3／4 段。
- 约定：`ROOT`＝工作区根；行号均指 `app/scripts/e2e-loop.mjs`。

### 块 1 · app/scripts/e2e-loop.mjs:1-30（sha256_16=2b1b7e661c532627）

#### 2 这段干了什么
- 输入 → 只有一个隐含输入：`import.meta.url`（本文件自身位置）。本块不读命令行参数、不读环境变量、不读盘。
- 做了什么（≤5 条，人话）→
  1. 由 `import.meta.url` 反推两级得到仓库根 `ROOT`，并记下自身绝对路径 `SELF`。
  2. 记下一批相对路径常量：报表输出 `OUT`、六个外部脚本 `HID`／`WORLD`／`INIT`／`CHAIN`／`DET`／`S4`、产品 CLI `UI_SHELL` 与其输出目录 `UI_OUT`。
  3. 只 import Node 内建模块（`child_process`／`crypto`／`fs`／`path`／`url`），此时不产生任何副作用。
- 输出 → 无返回值、无 stdout；产出的是模块级常量 `ROOT`／`SELF`／`OUT`／`HID`／`WORLD`／`INIT`／`CHAIN`／`DET`／`S4`／`UI_SHELL`／`UI_OUT`，供后续各块使用。
- 谁调用它 / 它调谁 → 由 `node app/scripts/e2e-loop.mjs` 直接执行（脚本本身即入口，无导入方）；它只调 Node 内建模块，不调本仓任何文件。
- 异常面 → 本块无 `try`／`catch`。常量都是字符串字面量拼接，不抛；两条路径换算走 `fileURLToPath(new URL(...))`，当 `import.meta.url` 不是 `file:` 形态时这两行会抛 `ERR_INVALID_URL_SCHEME`。

### 块 2 · app/scripts/e2e-loop.mjs:31-60（sha256_16=7ec36c18ea3308e5）

#### 2 这段干了什么
- 输入 → `DIST(file)` 收一个仓库相对路径字符串；`loadJson(file)` 同上；`probeSeed()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `DIST` 把仓库相对路径拼到 `ROOT` 上再转成 `file://` 地址（供后面的动态 `import()` 用）；`loadJson` 读文件文本并 `JSON.parse`。
  2. `probeSeed` 动态 import 编译产物 `app/dist/core/init/world-seed.js`，取出 `resolveWorldSeed`／`sameSeed` 两个函数。
  3. 用「一个纯空白字符串」当种子调一次，拿到记录值／来源标记／是否生成这三个读数。
  4. 把这次拿到的结果原样回填，再调一次，并用 `sameSeed` 比较两次是否为同一颗种子。
  5. 再调一次「空串＋熵源返回纯空白」，外面套 `try`／`catch`，只记录「抛没抛」。本块后半起 `probe232` 的头：动态 import `s5-offset.js`／`s6-compose.js`，读 `app/data/s4-defaults.json`，逐个刻度试 `sliderFraction` 收下可用的刻度，按 `classId` 归类。
- 输出 → `probeSeed()` 返回 `{ ok, detail }`：`ok` 是 8 个条件的逻辑与（值为字符串／去空白非空／`generated===true`／`source==='random'`／回填值相同／回填 `generated===false`／`sameSeed` 为真／那次调用真抛过）；`detail` 是一行中文读数，内嵌实际取到的值。
- 谁调用它 / 它调谁 → `DIST`／`loadJson` 被后面几乎所有块调用；`probeSeed` 由块 10 的 `RINGS`（L1③ 项）当 `probe` 引用，最终由块 14 的循环 `await assertion.probe()` 调。它调产品编译产物 `world-seed.js` 与 JSON 文件 `app/data/s4-defaults.json`。
- 异常面 → `loadJson`／`DIST` 不 catch：文件不存在时 `readFileSync` 抛 `ENOENT`，JSON 坏时 `JSON.parse` 抛 `SyntaxError`（本块内不调用 `loadJson`）。`probeSeed` 只给「空串＋空白熵源」那一次调用套了 catch；其余三次调用若抛，会一路冒到块 14 的 `try`，被记成 FAIL 并在读数里写「探针真抛：<message>」。

### 块 3 · app/scripts/e2e-loop.mjs:61-90（sha256_16=086259e9d008f0d2）

#### 2 这段干了什么
- 输入 → `probe232()` 无参数（数据从 `s4-defaults.json` 里读）；`derivedTables()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `probe232` 收尾：对「每个类 × 每个可用刻度」调 `s5.offsetsForClass` 取偏移、`s6.composeClass` 合成，再用 `s6.reconcileWithS4` 把对账冲突条数累加进 `rail.conflicts`。
  2. 逐行核对合成结果：`held` 行只计数后跳过；有值行按「原值＋偏移、夹在 `low`／`high` 之间、保留 6 位小数」算出期望值，与偏移值差超过 `1e-9` 记一次 `notOffset`、与 `offset.value` 不等再记一次 `notOffset`、超出区间记 `outOfRange`、与基准值不同记 `moved`。
  3. 汇总判定：类集合非空、可用刻度非空、中线刻度不在可用集合里、总行数正好等于「槽数 × 刻度数」、`notOffset`／`outOfRange`／`conflicts` 全为 0、`moved > 0`。
  4. `derivedTables`：读 `s4-defaults.json` 的 `rows`，按 `classId` 去重分类，逐类把槽字段改名（`paramId→id`、`status→reason`）后交给产品件 `derived-current.js` 的 `deriveCurrentValues`，得到每类一张表。
  5. 把模块对象本身也一起返回，好让调用方再用它的 `derivedDigest`。
- 输出 → `probe232()` 给 `{ ok, detail }`（`detail` 含类数、刻度数、总行数、有值／挂起数、两处计数、冲突数）；`derivedTables()` 给 `{ mod, classes, rows }`（`rows`＝每类一张派生表）。
- 谁调用它 / 它调谁 → `probe232` 由 `RINGS` 的 L2② 项引用、块 14 循环调用；`derivedTables` 被本文件两个 L3 探针（块 4、块 5）各调一次，每次都会重读 JSON、重 import。它调产品件 `s5-offset.js`／`s6-compose.js`／`derived-current.js`，以及数据文件 `app/data/s4-defaults.json`。
- 异常面 → 刻度试探那行用 `try { sliderFraction(p) } catch` 吞掉异常、只把成功的刻度收进 `positions`（被吞掉的那个刻度不进列表）。`offsetsForClass`／`composeClass`／`reconcileWithS4`／`loadJson`／`deriveCurrentValues` 都不 catch，抛了会冒到块 14 记 FAIL。

### 块 4 · app/scripts/e2e-loop.mjs:91-120（sha256_16=d71a5003006f304a）

#### 2 这段干了什么
- 输入 → `probeL3Gap()` 无参数（内部先调 `derivedTables()` 取数据）。
- 做了什么（≤5 条，人话）→
  1. 定义两个小工具：`isComputed`＝状态为 `computed` 且值是有限数；`blockerOk`＝`blocker` 是非空字符串、在登记集合里、且 `reason` 去空白后非空。
  2. 从每类派生表里剔掉 `未定参数` 组，剩下的分成「已算」与「未取值」两组。
  3. 用 `DERIVED_BLOCKER_IDS` 建集合，逐个 id 试 `undeterminedSpec(id)` 看取不取得到（取不到记 false），再数出「未取值行里没登记到」的条数，并按 blocker id 汇总条数。
  4. 跑三组控制：`blocker` 为 `null`、为不存在的 id 时都应被判不合格；为第一个登记 id 时应被判合格。
  5. 逐类调 `derivedDigest(list).computed` 取条数，检查各类是否同构；上面几件事都成立才给 `ok`。
- 输出 → `{ ok, detail }`：`detail` 里带类数、每类行数、派生量行数、已算数／未取值数／未登记占位数、按 blocker 的分布、登记 id 可解析与否、每类算出条数与是否同构、控制结果。
- 谁调用它 / 它调谁 → 由 `RINGS` 的 L3② 项引用、块 14 循环调用；它调 `derivedTables()`、产品件 `derived-blockers.js`、`numeric/undetermined.js`，以及 `derived-current.js` 的 `derivedDigest`。
- 异常面 → 没有 `try`／`catch` 包住整个探针；只有 `undeterminedSpec` 的抛被 `.every` 里的 `try` 接住（只让「可解析」变 false）。import 失败、`derivedTables` 里的读盘失败、`derivedDigest` 抛错，都会冒到块 14 记 FAIL。派生表为空时 `rows[0].length` 会抛 `TypeError`（同样冒到块 14）。

### 块 5 · app/scripts/e2e-loop.mjs:121-150（sha256_16=65a540bc3616e51a）

#### 2 这段干了什么
- 输入 → `probeL3ExprDerived()` 无参数；`l4Run()` 无参数。
- 做了什么（≤5 条，人话）→
  1. 取产品件里的维度名表与 `EXPRESSION_DRIVER_PLAN`，把派生表按 `表达六维` 组切成「每类六行」。
  2. 查三件事：名字与顺序和维度表一致且每行 `formula` 里出现「表达基线」、`source` 非空；计划表里标 `readable` 的维在八类之间至少有两种不同指纹；六行每行要么已算、要么带 blocker。
  3. 造两组夹具（把六行强行改成「已算」）：一组填各类自己的静息值，另一组八类填同一个数；比指纹种数是否大于 1／等于 1。
  4. 合成 `ok`：上三步成立＋整表跨类指纹大于 1＋两组夹具方向都对（一组大于 1、一组等于 1）。
  5. `l4Run`：首次调用时 import `app/scripts/l4-turn.mjs`，用 `{ classId: 'C1', model: 'recorded' }` 跑一次 `runOnce` 并缓存，之后每次直接返回同一个缓存对象。
- 输出 → `probeL3ExprDerived()` 给 `{ ok, detail }`（含六维行数、可读维列表、跨类指纹种数、一行样例、两组夹具结果）；`l4Run()` 给 `l4-turn.mjs` 的 `runOnce` 结果对象。
- 谁调用它 / 它调谁 → `probeL3ExprDerived` 由 `RINGS` 的 L3③ 项引用、块 14 循环调用；`l4Run` 被下一块的三个 L4 探针调用。它调 `derived-current.js`／`expression-dimensions.js`／`derived-blockers.js` 与脚本 `app/scripts/l4-turn.mjs`。
- 异常面 → 两者都无 `try`／`catch`。没有任何 `readable` 维时 `readable[0]` 是 `undefined`，样例处用了可选链 `sample?.reason` 所以不抛（读数里出「—」）。`runOnce` 抛错会冒到块 14 记 FAIL，此时 `l4Cache` 仍是 `null`，下一个 L4 探针会再跑一次。

### 块 6 · app/scripts/e2e-loop.mjs:151-180（sha256_16=a98d730cf41fdf95）

#### 2 这段干了什么
- 输入 → 三个探针 `probeL4Emotion()`／`probeL4Memory()`／`probeL4Reply()` 均无参数；`l4Control()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `l4Control`：先确保 `l4Run` 跑过，再只算一次 `l4Mod.controls()` 并缓存。
  2. `probeL4Emotion`：取 `changes`，要求非空、每行 `before`／`after` 都是有限数且前后不等，再看控制项 `changed`。
  3. `probeL4Memory`：取记忆条目与 `initialActivation`，要求正文非空、重要性／初始激活／条目激活值都是有限数，再看控制项 `memoryOk`。
  4. `probeL4Reply`：把表达层块按行切开，要求回复非空、注入里的 `sections.expression` 与渲染块逐字相同、首行等于「表达六维:」、总行数为 7，再看控制项 `replyOk`。
  5. 三个探针都把各自读数拼进 `detail`（变化维的前后值、记忆正文与各数值、块行数与回复原文）。
- 输出 → 三个 `{ ok, detail }`。
- 谁调用它 / 它调谁 → 由 `RINGS` 的 L4① ② ③ 项引用、块 14 循环调用；它们调本块的 `l4Control` 与上一块的 `l4Run`，最终调 `app/scripts/l4-turn.mjs` 的 `runOnce`／`controls`。
- 异常面 → 无 `try`／`catch`。真跑结果缺字段时会直接抛 `TypeError`（如 `changes.length`、`block.split`、`entry.text`、`run.result.injection.sections.expression`）；抛出去冒到块 14 记 FAIL。

### 块 7 · app/scripts/e2e-loop.mjs:181-210（sha256_16=01495e23e2ef8a2b）

#### 2 这段干了什么
- 输入 → `l5Run()`／`l5Control()`／`probeL5Hit()`／`probeL5Activation()`／`probeL5Grounded()` 均无参数。
- 做了什么（≤5 条，人话）→
  1. `l5Run`：首次调用 import `app/scripts/l5-recall.mjs`，用 `{ classId: 'C1' }` 跑一次 `runRounds` 并缓存；`l5Control` 先确保它跑过，再用缓存跑一次 `controls(l5Cache)` 并缓存。
  2. `probeL5Hit`：调 `l5Mod.judge(run)` 拿一组布尔，只取 `hit` 那一项与控制项的 `hit`；读数里列第一轮写下的条目 id、第二轮召回条数与各自激活值、阈值、命中与否。
  3. `probeL5Activation`：只取 `judge` 的 `activation` 项与控制项，读数里给同一时刻的检索前／后两次值及其差。
  4. `probeL5Grounded`：用 `saidAnchorOf(第一轮记忆)` 取锚，再检查注入全文里有没有这个锚、回复里有没有；结合 `judge` 的 `grounded` 与控制项。
- 输出 → 三个 `{ ok, detail }`（读数含召回列表、阈值、Δ、注入正文长度、回复原文、锚是否只在注入里）。
- 谁调用它 / 它调谁 → 由 `RINGS` 的 L5① ② ③ 项引用、块 14 循环调用；它们调 `l5-recall.mjs` 的 `runRounds`／`controls`／`judge`／`saidAnchorOf`，以及本块的缓存函数。
- 异常面 → 无 `try`／`catch`。`judge` 返回值没做空检查（`ok.hit` 直接取），`run.first.result.memory` 缺失即在取属性时抛；`run.result.recalled.map` 在不是数组时抛。抛出去冒到块 14 记 FAIL。`runRounds` 抛错时 `l5Cache` 仍为 `null`，下一个探针会重跑。

### 块 8 · app/scripts/e2e-loop.mjs:211-240（sha256_16=c0e251f9da495b77）

#### 2 这段干了什么
- 输入 → `l6Run()`／`probeL6Forgetting()`／`probeL6Diary()`／`probeL6Yesterday()`／`l8Run()` 均无参数。
- 做了什么（≤5 条，人话）→
  1. `l6Run`：首次调用 import `app/testkit/l6-real.mjs`，跑一次 `runOnce()` 并缓存。
  2. `probeL6Forgetting`：取 `forgetting`／`consolidation` 两块读数，要求 `judge(run)` 的 `rising`／`control`／`consolidation` 三项都为真；读数里给三个时间点的遗忘度与保留率、曲线三参、巩固上限前后值。
  3. `probeL6Diary`：只看 `judge` 的 `diary` 项；读数里给日记条数、日键、每行的日期／状态／作者。
  4. `probeL6Yesterday`：只看 `judge` 的 `mentioned` 项；读数里给昨日日键、被选条目 id 列表、注入断面正文，并附带「第 0 天那条与今天那条都不在列表里」这一读数。
  5. `l8Run`：首次调用 import `app/scripts/l8-ascension.mjs`，跑一次 `runL8()` 并缓存。
- 输出 → 三个 `{ ok, detail }`；`l8Run()` 给 `runL8()` 的结果对象（`run.ok`／各 code 字段／哈希等）。
- 谁调用它 / 它调谁 → L6 三条由 `RINGS` 的 L6① ② ③ 项引用、块 14 循环调用；`l8Run` 被下一块的五个 L8 探针调用。它调 `app/testkit/l6-real.mjs` 与 `app/scripts/l8-ascension.mjs`。
- 异常面 → 无 `try`／`catch`。`judge(run)` 抛错、或读数对象缺字段（如 `f.atDay0.forgetting`、`run.diary.rows.map`、`run.cross.ids.includes`），都会抛并冒到块 14 记 FAIL。

### 块 9 · app/scripts/e2e-loop.mjs:241-270（sha256_16=733e9ad08faae2b6）

#### 2 这段干了什么
- 输入 → 五个 L8 探针 `probeL8Cancel()`／`probeL8Irreversible()`／`probeL8ReadOnly()`／`probeL8NotRunning()`／`probeL8Farewell()` 均无参数；`l7Run()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `probeL8Cancel`：取 `run.ok.cancel`，读数拼 `cancelCodes`／冷却起点 `at`／冷却时长 `cooldown`。
  2. `probeL8Irreversible`：取 `run.ok.irreversible`，读数拼 `earlyCode`／`grantedCode`／`againCode`／`cancelAfterCode`，以及两次墓碑哈希是否相等。
  3. `probeL8ReadOnly`／`probeL8NotRunning`／`probeL8Farewell`：分别取 `ok.readOnly`／`ok.notRunning`／`ok.farewell`，读数拼只读槽位数／视图键／面外动作拒绝码、可用动作数、告别码与字数与条目标记。
  4. `l7Run` 起头：首次调用 import `app/scripts/l7-refusal.mjs`（取值的 `return` 落在下一块）。
- 输出 → 五个 `{ ok, detail }`；`l7Run()` 返回 `runOnce()` 的结果对象。
- 谁调用它 / 它调谁 → 五个 L8 探针由 `RINGS` 的 L8① – ⑤ 项引用、块 14 循环调用；`l7Run` 由下一块的三个 L7 探针调用。它调 `app/scripts/l8-ascension.mjs`（经 `l8Run`）与 `app/scripts/l7-refusal.mjs`。
- 异常面 → 无 `try`／`catch`。`run.ok` 缺失、或读数里深取属性（`run.diary` 那类）不存在的场景会抛 `TypeError`；`run.farewell?.chars ?? '—'` 用了可选链，`farewell` 为空时不抛。抛出去冒到块 14 记 FAIL。

### 块 10 · app/scripts/e2e-loop.mjs:271-300（sha256_16=ebf671ce3498bb0b）

#### 2 这段干了什么
- 输入 → `l7Control()`／`probeL7Visible()`／`probeL7Sentence()`／`probeL7Sealed()` 无参数；另外本块开始声明常量表 `RINGS`。
- 做了什么（≤5 条，人话）→
  1. `l7Control`：先确保 `l7Run` 跑过，再只算一次 `l7Mod.controls(l7Cache)` 并缓存。
  2. `probeL7Visible`：取 `judge` 的 `visible` 项与控制项；读数拼被拒时的用户可见文本、code、这一轮是否为空、越界样本与在界样本各自的调用次数。
  3. `probeL7Sentence`：比对拒句与产品件导出的 `REFUSAL_ONE_SENTENCE`，再看资产文本 `run.asset` 是否包含该句；控制项为 `notTheSentence`。
  4. `probeL7Sealed`：取角色面键、`CHARACTER_FACE_KEYS`、`refusalDetails(...)` 的回显长度；控制项为 `leakyFace`／`foreignKey`。
  5. `RINGS` 起头：登记 L1 的 4 条（其中 1／2／4 条挂外部脚本＋`pick` 正则，第 3 条挂 `probeSeed`）与 L2 的 4 条（第 4 条挂 `UI_SHELL`，`args`／`pick` 在本块，`expect` 那三个可选字段在下一块）。
- 输出 → 三个 `{ ok, detail }`；`RINGS` 是数组，元素形状为 `{ id, name, asserts: [ { id, name, script?, probe?, args?, pick?, expect?, expectWhy?, caveat?, missing? } ] }`。
- 谁调用它 / 它调谁 → L7 三条由块 11 声明的 L7 环对象引用、块 14 循环调用；`RINGS` 被块 14 的 `for (const ring of RINGS)` 遍历。它调 `l7-refusal.mjs` 的 `controls`／`judge`／`OUT_OF_BOUNDS`／`IN_BOUNDS`。
- 异常面 → 无 `try`／`catch`。导出名缺失只得到 `undefined`（不抛），但 `run.blocked.face` 为空时取 `Object.keys(...)` 会抛 `TypeError`；`run.vis.refusalDetails` 抛错则冒到块 14。常量表本身不求值任何脚本，声明期不抛。

### 块 11 · app/scripts/e2e-loop.mjs:301-330（sha256_16=ed659d41ca9fdea0）

#### 2 这段干了什么
- 输入 → 无运行时输入；接着块 10 的 `RINGS` 数组往下写。
- 做了什么（≤5 条，人话）→
  1. 补完 L2④ 那一条的三个可选字段（`expect`／`expectWhy`／`caveat`）。
  2. 声明 L3 的 3 条，全部挂 `probe`（`probeL3Gap`／`probeL3ExprDerived`）与 `caveat` 文本。
  3. 声明 L4 的 3 条，全部挂 `probe`（三个 `probeL4*`）与 `caveat` 文本。
  4. 声明 L5 的 3 条，全部挂 `probe`（三个 `probeL5*`）与 `caveat` 文本。
  5. 声明 L6 的前 2 条（① ②，均挂 `probe` 与 `caveat`；② 的 `caveat` 收在下一块）。
- 输出 → 继续往 `RINGS` 里追加 4 个环对象（L3／L4／L5／L6）。
- 谁调用它 / 它调谁 → 模块顶层求值，无调用方；结果被块 14 遍历。`probe` 字段在声明期只是函数引用，不执行；`script`／`pick` 同理只是字符串与正则字面量。
- 异常面 → 声明期不执行探针、不读盘、不起子进程，本块不抛。所有 `caveat` 是单引号字符串字面量（本块内 0 处 `${}` 插值），无求值风险。

### 块 12 · app/scripts/e2e-loop.mjs:331-360（sha256_16=eed326bc8870d6f9）

#### 2 这段干了什么
- 输入 → 无（续数据声明）；三个小工具 `sleep(ms)`／`spawnOnce(script, args)` 各自收参数。
- 做了什么（≤5 条，人话）→
  1. 补完 L6② 的 `caveat`，声明 L6③ 并收尾该环；再声明 L7 的 3 条与 L8 的 5 条（全挂 `probe`＋`caveat`），`RINGS` 收尾。
  2. 声明 `EXTRAS`：一条旁证，挂脚本 `S4` 与 `pick` 正则。
  3. `cache` 是 `Map`；`sleep(ms)` 用 `Atomics.wait` 把当前线程阻塞 ms 毫秒。
  4. `spawnOnce`：把脚本路径拼到 `ROOT` 上；若环境变量 `E2E_DEBUG` 有值就先 `console.error` 打一行调试；然后 `spawnSync(process.execPath, [file, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 300000 })`，把 stdout 与 stderr 拼成一段文本，返回 `{ script, code, signal, text }`。
- 输出 → `RINGS` 补齐成 8 个环对象；`EXTRAS` 一条；`cache`／`sleep`／`spawnOnce` 可供下一块使用。
- 谁调用它 / 它调谁 → `spawnOnce` 只被下一块的 `runScript` 调；`sleep` 也只被 `runScript` 调；`cache` 由 `runScript` 读写。`spawnOnce` 调 `process.execPath`（即当前 node 解释器）起子进程。
- 异常面 → 子进程超时（300000 ms）不抛，而是让 `status` 为 `null`、`signal` 带信号名；子进程起不来也是返回对象而非抛。`spawnOnce` 自身无 `try`／`catch`，若 `spawnSync` 因参数非法抛（例如 `cwd` 不存在），异常冒到块 14 记 FAIL。

### 块 13 · app/scripts/e2e-loop.mjs:361-390（sha256_16=a10ca0d85f053d22）

#### 2 这段干了什么
- 输入 → `spawnOnce(script, args)`、`runScript(script, args)`、`clip(s, n = 180)`、`pickLine(probe, pick)`。
- 做了什么（≤5 条，人话）→
  1. 补完 `spawnOnce` 的返回形状（见上一块）。
  2. `runScript`：用 `[script, ...args].join(' ')` 当 key 先查 `cache`，命中即返回；不命中才起一次子进程。
  3. 判「仪器不可达」＝非 0 退出 且 输出里含 `Cannot find module` 且 该脚本文件此刻不存在（内联的 `invisible()` 就是这三个条件的合取）；满足就进 `while`：每次先 `sleep(500)` 再重起一次，最多 8 次。
  4. 把结果整理成 `{ ...attempt, retries, missingInfra, lines }`，`lines` 是把输出按换行切开、去掉空行得到的数组；`E2E_DEBUG` 有值时再打一行调试。
  5. `clip` 去首尾空白后超过 180 字符就截断并加「…」；`pickLine` 先按 `pick` 正则找一行，找不到就取第一行「不像 node 报错栈开头/footer」的行（`ABORT` 正则排除 `Node.js v`、`node:internal`、缩进的 `at `、单独 `}`、空行），都没有则返回「（无输出）」。
- 输出 → `runScript` 返回缓存对象（含 `code`／`signal`／`text`／`retries`／`missingInfra`／`lines`）；`pickLine` 返回一行字符串；`clip` 返回截断后的字符串。
- 谁调用它 / 它调谁 → 三者由块 14 的循环与 `EXTRAS` 映射调用；`runScript` 调 `spawnOnce`／`sleep`／`cache`。本块不直接把外部脚本当函数调，只把路径与参数交给子进程。
- 异常面 → `runScript` 不 catch `spawnOnce` 的抛（子进程相关异常冒到块 14）；`pickLine` 无 `try`／`catch`，`probe.lines` 不是数组时抛 `TypeError`。

### 块 14 · app/scripts/e2e-loop.mjs:391-420（sha256_16=573168b313e896cd）

#### 2 这段干了什么
- 输入 → 常量表 `RINGS`（块 10–12 声明的 8 个环）与 `EXTRAS`，以及它们引用的各 `probe` 函数与外部脚本路径。
- 做了什么（≤5 条，人话）→
  1. 双重循环遍历「环 → 断言」：有 `probe` 的走 `try { await probe() }`，抛了记 FAIL 且读数写「探针真抛：<message>」；没抛则按 `probe.ok` 记 PASS／FAIL。
  2. 既没 `probe` 也没 `script` 的断言记 SKIP，读数取它的 `missing` 字段。
  3. 有 `script` 的调 `runScript`：`missingInfra` 为真就记 SKIP 并写重试次数；否则 `status` ＝「退出码为 0」且（有 `expect` 时）`expect` 正则在输出里命中。
  4. 拼读数：脚本名、退出码、信号、重试次数、`pickLine` 挑出的那一行，必要时追加 `expectWhy` 与 `caveat` 两段。
  5. 数出每个环的 FAIL／SKIP 条数并定环状态（有 FAIL ⇒ FAIL；否则有 SKIP ⇒ SKIP；否则 PASS），压进 `rows`；再对 `EXTRAS` 各跑一次脚本，只留退出码与挑出的那一行。
- 输出 → `rows`（每项 `{ ring, items, failed, skipped, status }`）与 `extras`（每项 `{ label, script, pick, code, detail }`）。
- 谁调用它 / 它调谁 → 模块顶层直接执行（无函数包裹）；结果被块 15 打印、被块 15–16 的报表函数读取。它调所有 `probe*`、`runScript`、`pickLine`、`clip`。
- 异常面 → 只有 `probe` 那一路被 `try`／`catch` 接住（转成 FAIL，不中断）。`runScript`／`pickLine`／`clip` 的抛不会被接住，会中断整脚本（此时没有 `process.exit` 语句被执行，进程以非 0 退出）。

### 块 15 · app/scripts/e2e-loop.mjs:421-450（sha256_16=9ab8f72cdebc0197）

#### 2 这段干了什么
- 输入 → `rows`、`extras`（上一块产物）；`writeL6L8Report(sha)` 收一个指纹字符串（由块 16 传入）。
- 做了什么（≤5 条，人话）→
  1. 逐环逐条 `console.log` 一行「环 断言 — 状态｜读数」，每环再打一行合计（PASS／FAIL／SKIP 条数），最后打 `extras` 每条一行旁证。
  2. 算布尔：`anyFail`（任一环 FAIL）、`allPass`（所有环 PASS）、`ringPass(ids)`（给定 id 全绿），并用 `ringPass` 算出 `m1`／`l4`／`l5`／`m2`／`l8`／`m4` 六个标志。
  3. 打一条汇总行：骨架 OK/FAIL、已接入环全绿与否、`m1`／`m2`／`m4` 三个标志为真与否、SKIP 总条数。
  4. `writeL6L8Report` 起头：从 `rows` 里筛出 L6／L7／L8 三环，拼一张环状态表和一张逐条读数表；`md()` 把读数里的 `|` 换成全角「／」。
- 输出 → 一批 stdout 文本（每条断言一行＋每环一行＋旁证＋汇总）；`writeL6L8Report` 里生成的是正文数组（本块内还没写盘）。
- 谁调用它 / 它调谁 → 本块前段是顶层直接执行；`writeL6L8Report` 由块 16 的两个命令行分支之一调用。它只调 `console.log`，不调外部脚本、不读盘。
- 异常面 → 本块无 `try`／`catch`，没有自有抛点；`ringPass(ids)` 用 `every`，若给的 id 一个都不匹配任何环，`every` 对空集合返回 `true`（即这个标志会为真）。

### 块 16 · app/scripts/e2e-loop.mjs:451-480（sha256_16=6ef45dee96f1b6dd）

#### 2 这段干了什么
- 输入 → `sha`（脚本自身 sha256 前 16 位、大写）；`process.argv`（看有没有 `--report`／`--report-l6l8`）。
- 做了什么（≤5 条，人话）→
  1. 补完 L6–L8 报表正文：时间纪律段落、环状态表、逐条读数表、未决三条。
  2. `mkdirSync(dirname(...), { recursive: true })` 后 `writeFileSync` 写 `app/reports/loop-l6l8.md`，再打印一行字节数。
  3. 只要带 `--report` 或 `--report-l6l8`：`createHash('sha256').update(读本文件字节).digest('hex').slice(0, 16).toUpperCase()` 得指纹，再调 `writeL6L8Report(sha)`。
  4. 只带 `--report` 时：再算一次同样的指纹，拼 L1–L8 骨架报表的正文起头（结论表、逐条断言表）。
- 输出 → 文件 `app/reports/loop-l6l8.md`（带任一开关时写出）＋一行「报告 …（N B）」；`--report` 分支的正文数组（写盘在下一块）。
- 谁调用它 / 它调谁 → 由模块顶层的两个 `if (process.argv.includes(...))` 触发，只在带开关时执行；它调 `writeL6L8Report`、`mkdirSync`、`writeFileSync`、`createHash`，并 `readFileSync(SELF)` 读自己。
- 异常面 → 全部无 `try`／`catch`：`readFileSync(SELF)` 在脚本被移走或改名时抛 `ENOENT`；`mkdirSync`／`writeFileSync` 在目录或文件不可写时抛 `EACCES`／`EPERM`；任一处抛都让进程由未捕获异常结束（非 0 退出）。

### 块 17 · app/scripts/e2e-loop.mjs:481-502（sha256_16=c7b853da61123f63）

#### 2 这段干了什么
- 输入 → `rows`／`extras`／八个标志（`anyFail`／`allPass`／`m1`／`l4`／`l5`／`m2`／`l8`／`m4`）与常量 `OUT`；`process.argv`。
- 做了什么（≤5 条，人话）→
  1. 补完 `--report` 报表正文：结论表、逐条断言表、旁证列表、按环列出的 SKIP 与各自缺什么、整链一句。
  2. `mkdirSync` 建目录（`recursive: true`），`writeFileSync` 写 `app/reports/e2e-skeleton.md`，打印一行字节数。
  3. `process.exit(anyFail ? 1 : 0)`：有 FAIL 退 1，否则退 0。
- 输出 → 文件 `app/reports/e2e-skeleton.md`（仅带 `--report` 时）、一行字节数、进程退出码。
- 谁调用它 / 它调谁 → 模块顶层顺序执行的最后一段（无导入方）；它调 `mkdirSync`／`writeFileSync`／`console.log`／`process.exit`。
- 异常面 → 写盘抛错时不执行到 `process.exit`，进程由未捕获异常结束（非 0）。退出码只看 `anyFail`：只有 FAIL 会让它退 1，SKIP 不改变退出码。

---

- 本段 17 块全部只写行为（输入／做了什么／输出／调用关系／异常面）：未出现任何条文编号、规章文件名或判定用语。
- 本段不含第 1 段（代码块）、第 3 段、第 4 段的内容；那三段由另三人写。
