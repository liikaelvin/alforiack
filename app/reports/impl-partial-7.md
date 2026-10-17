# impl-partial-7 —— C 类「部分实现」第 7 条：`世界系统.md` §6.3 时间感知三层

- 单号：`partial-7`；执行：dev-core。
- **顺序照本批硬要求**：① 先落**判据清单**（写代码之前冻结）→ `_tmp/partial-7/criteria-frozen.md`（27 行，sha16 `a8e20d0916f6432b`）；② 再落骨架（`app/src/core/world/time-perception-layers.ts` 首版＝类型＋三个常量＋空名册 `[]`＋空违例函数）；③ 再补行为与负控制；④ 末尾构建＋自跑清单。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-7.mjs`、本件、`_tmp/partial-7/**`。**动了 3 件**：新件 `app/src/core/world/time-perception-layers.ts`（**59 行**）、`app/src/core/world/index.ts`（**只在文件尾追加 11 行**导出，347 → 358，既有 347 行一字未改）、新件 `app/selfcheck/check-partial-7.mjs`（115 行）、本件；另 `_tmp/partial-7/pre-measure.mjs`＋`pre-measure.txt`（改前实测留痕）、`criteria-frozen.md`。写域外一字未改。
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（先查锚再声称）

- **主表锚**：`app/reports/design-code-pending-master.md` **L76** 行内逐字 `L540~L544︱N｜§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）｜src/`（态 `N`＝未见）。
- **资产锚**（逐字）：`世界系统.md` **L540**「## 6.3 时间感知三层」／**L544**「| **休眠感知** | 会话开始时 | 上次休眠时间 + 休眠时长 |」／**L545**「| **心跳节律** | **每次模型调用前(步)** | 当前时间 + 会话开始时间 + 距上次心跳 |」／**L546**「| **生命周期锚定** | 会话切换时 | 记录休眠时间戳 |」／**L548**「> **注意这一层是感知层的职责,不是世界系统的。**」／**L552**「> **时基写清:**这里的 `心跳节律` 触发在**步**上(一次模型调用),」
- **主表区间偏差（如实记，不就地改主表）**：主表记 `L540~L544`；该区间只含 **L544 休眠感知**，**心跳节律在 L545、生命周期锚定在 L546**，两行落在区间外 ⇒ 主表区间**漏两行**。改主表属别的单，本单只登记。
- **选条口径（本单自定，非所有者口径）**：态＝未见 ∧ 判据＝层数／层名／触发时机／注入内容（结构＋行为）∧ **不需要新的取值**（三层＝表三行；三列**逐字**取表；注入内容只登记**字段串**，不取数值）∧ 落点在写域内 ∧ **不与前六条重复**（`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四；`partial-3`＝VA L66 六基础值＝I；`partial-4`＝DD L282~L283·L369 到达过并存；`partial-5`＝DD L586~L594 `g(d)` 全层通用；`partial-6`＝WS L631~L653 §八 更新顺序五步）。
- **与既有 `phase-order.ts`／`update-order.ts` 的边界（为什么不重复）**：后两者登记的是「**顺序**」（刺激与接口 §5.13.0 的 A–G 七相位、世界系统 §八 的 Step 1–5）；本件登记的是「**三层的触发时机与注入内容**」，出处 §6.3，**既不判次序、也不判读写面**。
- **与 `core/numeric/time-perception.ts` 的边界（防「同一件事做两遍」）**：那件是 `感情更新机制.md` §10 的**时间感知系数**（主观时长 = 客观时长 × 系数，四维方向）；本件是 `世界系统.md` §6.3 的**注入层级**（会话开始／每步／会话切换各注入什么）。**出处不同、量不同**（一个是系数、一个是字段清单）。本件文件头已写明这条边界。
- **同时与「轮／步时基」划清**：`刺激与接口.md` §2.3.1「感知层跑在轮上」不登记；本件只把 §6.3 表里那一行含「步」的事实登记为「步锚唯一＝心跳节律」（L552 逐字）。

## 一、改前实测（不是推定）

留痕：`_tmp/partial-7/pre-measure.mjs` → `_tmp/partial-7/pre-measure.txt`（扫描面＝`app/src` 下 **371 件** `.ts`；exit 0）：

| 键 | 改前读数 |
|---|---|
| `"休眠感知"` | **0 命中** |
| `"心跳节律"` | **0 命中** |
| `"生命周期锚定"` | **0 命中** |
| `"时间感知三层"` | **0 命中** |
| `app/dist/core/world/time-perception-layers.js` | **不存在** |

⇒ 本条此前**没有任何可判形态**。

## 二、判据清单（写代码前冻结；每条给验证命令）

原样见 `_tmp/partial-7/criteria-frozen.md`。汇总：

| # | 判据 | 验证命令 |
|---|---|---|
| J1 | 层数**恰 3**（＝资产表三行） | `$n app/selfcheck/check-partial-7.mjs`（`P1`） |
| J2 | 三层**名称逐字、同序** | 同上（`P1`） |
| J3 | 每行 `quote` 与资产 L544／L545／L546 **整行全等**（连续，不拼接） | 同上（`P2`） |
| J4 | `source` 互异且∈{L544,L545,L546}；主表行含 `L540~L544`＋`§6.3 时间感知三层` | 同上（`P2`／`P3`） |
| J5 | 触发时机→层（命中／表外抛／重复抛） | 同上（`P4`／`NC6`／`NC7`） |
| J6 | 步锚唯一＝心跳节律；L552 引文整行全等 | 同上（`P5`） |
| J7 | 写入口仍恰 5 条 | 同上（`P6`） |
| J8 | 负控制 ≥2（本单 8 条）全部真抛、文本互不相同；反空跑违例 0 | 同上（`NC1`–`NC9`） |
| J9 | 构建 exit 0；dist 与源一一对应 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`；`$n app/selfcheck/check-dist-sync.mjs` |

**清单外追加 1 条（如实记，不算原判据）**：`P8` 世界桶可达——`core/world/index.js` 导出 7 个值符号（第 8 个是类型，运行时不可见）。原因：本件新增模块必须能从桶面取到，否则是死件。

## 三、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/world/time-perception-layers.ts`（**59 行**，≤60）：`TimePerceptionLayer`／`TIME_PERCEPTION_LAYER_COUNT = 3`（＝表三行）／`STEP_ANCHORED_LAYER = '心跳节律'`／`STEP_ANCHOR_QUOTE`（L552 逐字）／`TIME_PERCEPTION_LAYERS`（恰 3 行，每行 `source`＋**整行连续** `quote`）／`timePerceptionViolations`／`assertTimePerceptionLayers`／`layerByTrigger`（触发时机→层；表外抛、重复抛）。
2. **行为面（可机检，不是只有结构）**：`layerByTrigger` 实跑三个触发时机各自命中（§四 P4）；`timePerceptionViolations` 对真表 0 条、对 6 类坏样本各自报**不同**文本（NC1–NC5、NC8）。
3. **`app/src/core/world/index.ts` 只在文件尾追加 11 行**导出块；既有 **347 行逐字未改**（`head -347` 与改前读数一致；文件行数 347 → 358）。新件 **零 import**（不新增依赖边；`check-code-health` ⑤ `core` 违例 0）。
4. **`quote` 全部是「整行连续原文」**（本批 C6 核验 D1 的教训：拼接后仍称「逐字引文」是缺陷）：`P2` 直接把 `quote` 与资产 L544／L545／L546 **整行 trim 后比较全等**；模块内另加「引文不得含别行整行原文」（NC3 就是拿 L544＋'；'＋L545 拼接，真抛）。
5. **未取任何数值**：层数＝表三行；触发时机／注入内容**逐字**取表；注入内容只登记**字段串**（如「上次休眠时间 + 休眠时长」），**不取任何数值、不补默认值**。
6. **写入口纪律**：新件内 `node:fs|writeFileSync|mkdirSync|appendFileSync` 命中 **0**；自跑 `check-code-health` ⑥ 实跑 `条数=5;期望=5`；`app/src/adapters/ui-api.ts` 未碰。

## 四、断言与负控制（`app/selfcheck/check-partial-7.mjs`；单进程、零 spawn、只读；被测＝`app/dist/core/world/time-perception-layers.js`）

自跑 **27/27 通过，exit 0**。

| 判据 | 正样本断言 | 负控制（必须真抛错且点中该条） |
|---|---|---|
| P1 名册 | 恰 3 层；层名 `休眠感知／心跳节律／生命周期锚定`；资产 L540 逐字 | NC1 砍成两层 ⇒ 抛「恰 3 层」；NC2 层序对调 ⇒ 抛「层名或次序」 |
| P2 引文 | 三行 `quote` 与资产 L544／L545／L546 **整行全等**；`source`＝`L544,L545,L546` | NC3 拼接引文 ⇒ 抛「引文跨行」；NC4 `source='L999'` ⇒ 抛「trace 断开」 |
| P3 锚回 | 主表行含 `L540~L544︱N｜§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）` | — |
| P4 行为 | 三个触发时机各自 → 正确层 | NC6 表外触发 ⇒ 抛「没有触发时机」；NC7 重复触发 ⇒ 抛「重复登记」 |
| P5 步锚 | 恰一层引文含「步」且＝心跳节律；`STEP_ANCHOR_QUOTE` 与 L552 整行全等；另两层不含「步」 | NC5 两层挂「步」⇒ 抛「应恰 1 层」；NC8 步锚错层 ⇒ 抛「应是」 |
| P6 写入口 | `WRITE_ACTIONS` 解析得 **5** | — |
| P7 真表 | 违例 0；`assertTimePerceptionLayers()` 不抛 | 反空跑 NC9：合法克隆违例 0（防「一律报错」假阳性） |
| P8 桶面 | 世界桶导出 7 个值符号 | — |

- 八条负控制报错文本 **8/8 互不相同**（脚本自行打印 `负控制报错文本种类=8/8`）。

## 五、命令与退出码（末尾自跑；全部在最终改动**之后**）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出；产物 `app/dist/core/world/time-perception-layers.js` 46 行／sha16 `84265a0a18993218` |
| 2 | `$n app/selfcheck/check-partial-7.mjs` | **0** | `[check-partial-7] 负控制报错文本种类=8/8`；`[check-partial-7] 27/27 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=371；函数=849；写入口=5`；①–⑥ 全 PASS |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=371;dist .js=371;.d.ts=371;.js.map=371`；`一一对应=true` |
| 5 | `$n _tmp/partial-7/pre-measure.mjs` | **0** | 改前读数（§一 表） |

## 六、指纹与未决项

| 件 | 行 | sha16 |
|---|---|---|
| `_tmp/partial-7/criteria-frozen.md`（判据清单，代码前冻结） | 27 | `a8e20d0916f6432b` |
| `app/src/core/world/time-perception-layers.ts`（新） | 59 | `8f0e4903e7ad1d9f` |
| `app/src/core/world/index.ts`（347 → 358，**只追加 11**） | 358 | `eec730c3ce425044` |
| `app/selfcheck/check-partial-7.mjs`（新） | 115 | `a1aa5c5a59bd3fd8` |
| `app/dist/core/world/time-perception-layers.js`（自跑 tsc 后） | 46 | `84265a0a18993218` |

**未决／如实记（不写成已通过）**：
1. **主表区间偏差**：主表 L76 记 `L540~L544`，而心跳节律在 **L545**、生命周期锚定在 **L546** ⇒ 区间漏两行；本单**不改主表**，只登记。
2. **P8 是清单外追加**（写清单时未列），已在此单列，不与 J1–J9 混算。
3. **注入内容的「取值」不落**：资产只给字段串，本单只登记字段串；字段的**来源与算法**（如「上次休眠时间」从哪张表取）资产未载 ⇒ **不补**。
4. **选条口径由执行单自定**（与前六单同一待遇）⇒ 待所有者认账；本单不自认「本条即 C 类第 7 条之正确选条」。
5. **总闸（172 项）未跑**：属全量、会重写他人产物，本单只跑上述 5 条定向命令；不声称总闸读数。
6. **未与同批 `partial-6` 缺陷修复件交叉验证**：本单未改 `update-order.ts`／`update-order.js`，也不对其 D1–D3 表态（那是 C6 修复单的事）。
