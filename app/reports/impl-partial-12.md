# impl-partial-12 —— C 类「部分实现」第 12 条：`世界系统.md` §2.4 甲 **七种天气调制表**

- 单号：`partial-12`；执行：dev-core；**模块：world**（`app/src/core/world/**`）。
- 顺序（本批硬要求）：① 先落**判据清单**（写码之前冻结）→ `_tmp/partial-12/criteria-frozen.md`（20 行，sha16 `ce8c99858a89a4d3`）→ ② 先落**骨架**（头注释＋空表头常量；`tsc` exit 0）→ ③ 再补七行表与守卫 → ④ 末尾构建＋自跑。
- 锚定写法：对资产与主表一律用**内容锚**（唯一子串）检索，**判据不依赖行号**；行号只作注释。
- 写域：`app/src/core/world/**`、`app/selfcheck/check-partial-12.mjs`、本件、`_tmp/partial-12/**`。
  **动了 3 件＋1 桶**：新件 `weather-modulation.ts`（**60 行**）、桶 `index.ts`（**追加 14 行导出**，未改既有行）、新仪器 `check-partial-12.mjs`（116 行）、本件；`_tmp/partial-12/` 下 `pre-measure.mjs`／`pre-measure.txt`／`criteria-frozen.md`。
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（先查锚再声称）

- **主表内容锚**（逐字，`app/reports/design-code-pending-master.md` WS 片）：`L177~L185︱P｜§2.4 甲 七种天气调制表（晴/雨/雾/雪/风暴/阴/多云 → …｜harness/src/types/wiring.ts:321`。检件只按内容锚 `七种天气调制表`（主表实测**恰 1 行**命中）检索，**不绑行号**。
- **资产内容锚**（逐字，`世界系统.md`）：表头 `| 天气 | 调制 | **落点** | 实现方式 |` —— 实测全件**恰 1 行**命中，故可作唯一子串；其下七行（晴／雨／雾／雪／风暴／阴／多云）的调制列七串各**恰 1 行**命中（§三 P3 逐串复算）。
- **改前实测**（`_tmp/partial-12/pre-measure.mjs` → `pre-measure.txt`，扫描面＝`app/src` 下 376 件 `.ts`，exit 0）：`正向敏感度提升`／`负面衰减速率降低`／`对模糊信号的敏感度提升`／`唤醒基线降低 + 动作密度降低`／`唤醒基线提升 + 主动行为减少`／`自我暴露降低`／`weatherModulation`／`WEATHER_MODULATION`／`改时间常数` **各 0 命中** ⇒ 这张七行表此前**没有任何代码落点**。
- **与相邻件不重复**（逐件读过文件头，不逐条重跑历批）：
  `daypart-modulation.ts` 是 **§2.4 乙 时段**那张表（唤醒基线／句长／自我暴露，记号 `↓↓` 等）；
  `modulation-paths.ts` 是 **§2.5／§2.7** 的通路与「调倾向不调值」原则；
  `weather.ts` 是七名＋静态概率＋`w₀`；`env-description.ts` 是 §5.2 环境描述。
  本件只落 **§2.4 甲「天气 → 调制／落点／实现方式」这张表**，与上述四件无交。
  C 类前序（`partial-1`～`partial-11`）无一落在本表；`partial-11`＝memory 模块（并行）。
- **选条口径（本单自定，非所有者口径）**：主表态 `P` ∧ 缺的是**结构/判据形态**（不是取值）∧ 资产这张表**没有幅度**⇒ 零新增数值 ∧ 落点在写域 `core/world/**`。

## 一、改了什么（「补」＋一处「桶追加」，无「替换」）

1. **新件** `app/src/core/world/weather-modulation.ts`（60 行）：
   `WEATHER_MODULATION_COLUMNS`（表头四列逐字）／`MODULATION_LANDINGS`（资产落点列四值＋`——`，**不另立第五种**）／
   `WeatherModulation`（`weather`／`modulation`／`landing`／`how`）／`WEATHER_MODULATIONS`（**七行，次序＝资产表行序**，
   注：资产表序 `晴/雨/雾/雪/风暴/阴/多云` **不等于** `WEATHER_NAMES` 的静态概率序 `晴/多云/雨/雾/雪/风暴/阴`，本件按资产排、不据后者）／
   `WEATHER_MODULATION_COUNT = WEATHER_NAMES.length`／`weatherModulationViolations`／`assertWeatherModulations`／
   `weatherModulationOf`（表外名抛、重复登记抛）。
2. **桶**：`app/src/core/world/index.ts` **行尾追加** 14 行导出（`export {…} from './weather-modulation.js'`），**既有导出一字未改**。
   说明：本件在**世界自己的桶**里，不是 `core/index.ts`（后者仍按 `index.ts` 文件头的纪律不引入世界）。
3. **未取任何数值**：表内三列全是字面；「七」＝`WEATHER_NAMES.length`（资产「七种天气」）；`——` 是资产的无调制记号。
   **没有阈值、幅度、偏移量、样本量**；`/\d/` 守卫把「把未载幅度写成数字」直接判违例（NC1）。
4. **写入口纪律**：新件内 `node:fs|writeFileSync|appendFileSync|mkdirSync` 命中 **0**（P6）；`app/src/adapters/ui-api.ts` **未碰**；
   `check-code-health` ⑥ 实跑 `条数=5;期望=5`。
5. **未接线**：本件无生产调用点（不改进既有机制），见 §五-1。

## 二、判据清单（写码前冻结；每条带验证命令）

原样见 `_tmp/partial-12/criteria-frozen.md`（20 行）。汇总：

| # | 判据 | 验证命令 |
|---|---|---|
| J1 | 新件 ≤60 行；写盘符号 0 | `wc -l app/src/core/world/weather-modulation.ts`；`grep -cE 'node:fs\|writeFileSync' …` |
| J2 | 表恰七行、次序＝资产表行序、名字集合＝`WEATHER_NAMES` | `$n app/selfcheck/check-partial-12.mjs`（`P1`） |
| J3 | 三列逐字对齐资产行；`多云` 行＝无调制/——/——；落点∈资产四值 | 同上（`P2`） |
| J4 | 七串各在资产 1 行命中；主表内容锚可检索 | 同上（`P3`） |
| J5 | 七名各命中；表外名抛；重复登记抛 | 同上（`P4`／`NC9`／`NC10`） |
| J6 | 真表零违例且 `assert` 不抛；坏形状各自具名报错 | 同上（`P5`／`NC1`–`NC8`／`NC11`） |
| J7 | 反空跑：合法克隆零违例 | 同上（`NC0`） |
| J8 | 写入口仍恰 5 条 | 同上（`P6`） |
| J9 | 构建 exit 0；dist 与源一一对应 | `$n …/tsc.js -p app/tsconfig.build.json`；`$n app/selfcheck/check-dist-sync.mjs` |

## 三、断言与负控制（`app/selfcheck/check-partial-12.mjs`；单进程、零 spawn、只读；被测＝`app/dist/core/world/weather-modulation.js`）

自跑 **37/37 通过，exit 0**；负控制报错文本 **11/11 互不相同**。

| 组 | 正样本断言 | 负控制（必须真抛且点中该条） |
|---|---|---|
| P1 | 表头四列逐字；行数＝`WEATHER_NAMES.length`（7）；资产表按内容锚唯一；次序＝资产行序 | — |
| P2 | 七行三列逐字对齐资产（`资产行` 由表头内容锚起**逐行解析**，不写死行号）；落点词表＝资产出现值 | — |
| P3 | 七个调制串各在资产里 1 行命中；主表 `七种天气调制表` 可检索 | — |
| P4–P5 | 七名各命中；真表零违例、`assert` 不抛 | — |
| P6 | 写入口＝5；新件写盘符号 0 | — |
| NC1–NC11 | — | 数字幅度／落点表外／砍成 6 行／重复登记／表外天气名／实现方式空／无调制行又给落点／有调制行留 `——`／查询表外名／查询遇重复／无调制行不在末位 ⇒ **11 条全部真抛且文本各异** |
| NC0 | 合法克隆零违例（反「一律报错」假阳性） | — |

## 四、命令与退出码（末尾自跑；全部在最终改动之后）

| # | 命令（原样） | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（干净构建）；产物 `app/dist/core/world/weather-modulation.js` 73 行 |
| 2 | `$n app/selfcheck/check-partial-12.mjs` | **0** | `[check-partial-12] 负控制报错文本种类=11/11`；`[check-partial-12] 37/37 通过` |
| 3 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=377;dist .js=377;.d.ts=377;.js.map=377`；`PASS —— 一一对应=true` |
| 4 | `$n app/selfcheck/check-code-health.mjs` | **0** | ①–⑥ 全 PASS：`文件=377;函数=867;写入口=5`；`越线=[]`；`core 违例=[]` |
| 5 | `$n app/selfcheck/check-all.mjs`（总闸） | **0** | `{"total":178,"passed":151,"failed":0,"skipped":27,"failures":[]}` —— **failed 数＝0** |
| 6 | `$n _tmp/partial-12/pre-measure.mjs` | **0** | 改前九个探针各 0 命中；扫描 376 件（留痕 `pre-measure.txt`） |

## 五、指纹

| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/src/core/world/weather-modulation.ts`（新） | 60 | 5182 | `361226b8aa6475bc` |
| `app/src/core/world/index.ts`（桶追加 14 行） | 369 | 11507 | `34f295df98f3867a` |
| `app/selfcheck/check-partial-12.mjs`（新，仪器） | 116 | 8965 | `38718e6cb8007966` |
| `app/dist/core/world/weather-modulation.js`（tsc 产物） | 73 | 5083 | `90ec5068c5d46480` |
| `_tmp/partial-12/criteria-frozen.md`（代码前冻结） | 20 | 2118 | `ce8c99858a89a4d3` |
| `_tmp/partial-12/pre-measure.txt`（改前留痕） | 10 | 360 | `d6d7040d8d3fd217` |

（本报告自身不自指指纹：写入正文即改变自身指纹。）

## 六、未决项（**不自证**：不声称「无损失／无影响／等价」）

1. **无生产调用点**：新件不被任何既有机制调用（把天气调制接进评价／衰减／基线／表达＝改既有机制与口径，不由我定）。⇒ 目前只有「表＋守卫」可机检。
2. **`app/dist/**` 在写域之外**：源码改动必须经 `tsc -p app/tsconfig.build.json` 落到 `app/dist/**`（**全量 outDir 重写**、非手改，已如实申报）。
3. **总闸把本检件判为「含写操作」而跳过**（`skipped` 名单里有 `check-partial-12.mjs`）：原因是检件 P6 的来源行里出现 `writeFileSync` 字面（与 `check-partial-10.mjs` 同一情形）。**单跑 exit 0（37/37）**；总闸的 178／151／0 里**不含**本检件。
4. **`check-partial-12.mjs` 116 行**：超出本批「≤60 行」的**建议值**（该值按新模块量）；仪器件与既有仪器同量级（`check-partial-10.mjs` 103 行）。**如实记，未获豁免**。
5. **主表锚仍写 `P`**：主表不在本单写域，本单只核「内容锚可检索」，**不改标记**；改标记属主表所有者／记账单。
6. **资产表序与 `WEATHER_NAMES` 序不同**是资产事实（晴/雨/雾/雪/风暴/阴/多云 vs 晴/多云/雨/雾/雪/风暴/阴）：本件按**资产表行序**落表，第七条 `多云` 是「无调制」行；**两序如何统一＝所有者口径**，本单不做。
7. **`多云` 行的「末行」判据**：资产表里它恰在末行，本件把「无调制行须在末行」落成守卫（`NC11`）；这是**对资产行序的最小机械读法**，若所有者判「行序可变」，该守卫须撤。
8. **文件计数在并行中会变**：改前实测 `app/src` 下 `.ts` **376** 件，末尾 `check-code-health`／`check-dist-sync` 读 **377** 件（含本单净增 1 件；同期另有并行单进出）。只报读数，不表态。
