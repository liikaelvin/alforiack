# impl-miss-world —— 未见 211 · 世界模块：落三条结构实现

> 单号：`miss-world`｜写域：`app/src/core/world/**`、`app/src/core/compile/world.ts`、`app/selfcheck/check-miss-world.mjs`、本件、`_tmp/miss-world/**`｜**只改世界侧**
> 口径：只落**结构**（式子／形参／枚举），**不动数值**；系数未定处一律留钩子标 `未取值`。
> 判据来源＝资产正文（`世界系统.md`、`参数清单.md`）＋冻结快照 `team/dsh/design-code-coverage-20261015.md`（`world-system` 片 `design-code-world-system.md`）。
> 本件自陈：**只报「改了什么／跑了什么／未决项」，不下「无损失／无影响／等价」一类断言**（那属核验方）。

## 1 · 选取（3 条，均自「未见 211」且**不需新取值**）

| # | 资产条款（行号＋原样句） | 片内三态 | 本轮动什么 |
|---|---|---|---|
| W1 | `世界系统.md:411`「`段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )        # 1–6 小时`」 | 未见（`"dur"`／`段时长` 在 `app/src` 0 命中） | **补**：段时长式的纯函数落地（式子是资产逐字给的，不含自定系数） |
| W2 | `世界系统.md:412`「`段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )   # 马尔可夫`」＋`:421` 表行「转移 ｜ 加权随机(不是每段独立抽样)」 | 未见（`马尔可夫`／`markov`／`转移` 0 命中；`selectWeather` 无 k−1 形参） | **补**：`段天气(k-1)` 形参 ＋「矩阵未取值即真抛」的钩子（**不落数值**） |
| W3 | `世界系统.md:500`「**组合数是 7 × 8 = 56 种。** 这个量适合**模板化描述**,不需要模型。」 | 未见（`56`／`7 × 8` 在 `app/src`＋`app/data` 0 命中） | **补**：7×8＝56 组合的枚举（两半都取**已在册**常数，不新增取值） |

**为什么是这三条**：三条都属「结构能做、取值不做」——
`#63 天气时长 1–6 小时`＝`参数清单.md:328` 状态栏 **✅ 已取值**（式子的 `1`／`6` 是资产给的）；
`#66 天气概率分布`＝`:331` **✅**；而 `#62 天气转移概率矩阵 7×7`＝`:327` 状态栏 **⚠️ 无值**
（`app/reports/chain-3-world.md:24`「B2｜无值」）⇒ W2 **只落形参＋钩子**，数值处标 `未取值`。

## 2 · 改前 → 改后（逐条＋依据）

### W1 段时长式（`app/src/core/world/segment.ts`）

- **改前**：全仓 0 命中。既有 `core/world/prng.ts:76 createPrngForStep(seed, step, domain)`（子流派生）已可复用，
  但**没有任何调用点**把 L411 的式子落下来；`weather.ts` 只用了 `"wx"` 域。
- **改后**（新件 `segment.ts`）：
  - `:27` `export const SEGMENT_HOURS_MIN = 1;`｜`:28` `SEGMENT_HOURS_MAX = 6;`｜`:31` `SEGMENT_DURATION_SPAN = SEGMENT_HOURS_MAX;`
  - `:34` `export const DUR_DOMAIN = 'dur';`
  - `:46` `export function segmentDurationHours(seed: string, step: number): number` → `:49` `createPrngForStep(seed, step, DUR_DOMAIN).nextFloat()`，
    `:51` `return SEGMENT_HOURS_MIN + Math.floor(u * SEGMENT_DURATION_SPAN);`（＝`1 + floor(u * 6)`，逐字）
  - `:48–50` `u` 不在 `[0,1)` ⇒ 抛（不自夹、不兜底）
- **依据（逐字）**：`世界系统.md:411` 式子本身；`:419` 表行「时长 ｜ 1–6 小时(**由种子决定**)」；
  `:415`「**关键性质:同一个 k,永远得到同一个结果。**」；`参数清单.md:328` `#63` 状态栏 ✅（**故这不是自定数值**）。
- **一处替换而非补**：无 —— 本件是**新增文件**，未改 `prng.ts`／`weather.ts` 一个字符。

### W2 段天气转移式（同件 `segment.ts`）

- **改前**：`weather.ts:108 selectWeather(uniform, weights)` 签名两参、**无 `k-1`**；`world.ts:102–103` 每事件独立抽样；
  `马尔可夫／markov／转移／transition` 在 `app/src` 0 命中。
- **改后**：
  - `:55` `export interface WeatherTransitionWeights { from: string; weights: readonly WeatherWeight[] }`（`from` ＝「上一段那一行」）
  - `:63` `export const TRANSITION_MATRIX_STATUS = '未取值：#62 天气转移概率矩阵 7×7 无值（参数清单.md L327 ⚠️）';`
  - `:74` `export function segmentWeather(seed, step, previous: string, transition: WeatherTransitionWeights | null): string`
    → `:81` `previous` 不属七名 ⇒ 抛；`:84` `transition === null` ⇒ **抛**（含 `未取值` 标记）；
    `:87` `transition.from !== previous` ⇒ 抛（用错行）；`:90` `assertWeatherVocabulary(transition.weights)` 先跑类别守卫；
    `:91` `selectWeather(createPrngForStep(seed, step, 'wx').nextFloat(), transition.weights)`
- **依据（逐字）**：`世界系统.md:412`（`PRNG(种子,k,"wx")` ＋ `段天气(k-1)`）；`:421` 表行「**不是每段独立抽样**」；
  `世界标签库.md:13`「集合不许增删」；`参数清单.md:327` `#62` ⚠️（**数值未取值 ⇒ 钩子真抛，不静默退化**）。
- **不动既有签名**：`selectWeather`／`initialWeather` 一字未改（`weather.ts:15–17` 自陈「签名一字不改」，本件守住）。

### W3 天气 7 × 昼夜 8 ＝ 56（同件 `segment.ts`）

- **改前**：`56`／`7 × 8` 在 `app/src`＋`app/data` 0 命中；`设计↔代码` 片记「乘积**无从生成**」。
  各半**已存在**：`weather.ts:26 WEATHER_NAMES`（七名）、`daypart.ts:21 DAYPART_NAMES`（八段）。
- **改后**：
  - `:24` `import { DAYPART_NAMES } from './daypart.js';`
  - `:107` `export const ATMOSPHERE_COMBO_COUNT = WEATHER_NAMES.length * DAYPART_NAMES.length;`
  - `:110` `export function worldAtmosphereCombos(): readonly string[]` → 双层循环 push `` `${weather}×${daypart}` ``
  - 桶导出：`core/world/index.ts:27–39`（追加式）
- **依据（逐字）**：`世界系统.md:500`「**组合数是 7 × 8 = 56 种。**」；`:482`「两者是**独立变量**」；
  七名＝`世界系统.md:454–460` 逐行（已在册）、八段＝`:526–533` 逐行（已在册）⇒ **本件不新增任何取值**，`56` 是乘积本身。
- **落点归属（换过一次，如实记）**：最初把 `worldAtmosphereCombos()` 写在 `app/src/core/compile/world.ts`
  （该片报告把它记在 `world.ts` 上）。**该写法违反 INV-034／035**（`check-invariants-world.mjs:45`
  「只有感知层读世界（除托管侧 cli／adapters 外无人 import `core/world`）」）——实跑报红：
  `非感知层／非托管侧=["core/compile/world.ts -> core/world/weather.js","core/compile/world.ts -> core/world/daypart.js"]`。
  ⇒ **改回世界侧归类**（本条目属 `world-system` 片）：`compile/world.ts:154–158` 只留一段**说明性注释**（不留 import、不留函数），
  逻辑落 `core/world/segment.ts`。**`compile/world.ts` 的代码面＝改前原样。**
- **未落**：描述文本。`percept_env` 生成式**未载**（`世界系统.md:501`；`app/reports/chain-5-merge.md` ③8 的「-6」）⇒ 描述层不在本件。

## 3 · 断言 ＋ 负控制（**≥2，且必须真报错**）

机检件：`app/selfcheck/check-miss-world.mjs`（128 行，**零写操作／零 spawn** —— 否则总闸按「含写操作」跳过它）。
被测对象＝`app/dist/core/world/**`（构建产物）；判据号 W1a–W3e 共 **17 条**。
**独立复算**：本件就地实现 FNV-1a ＋ xorshift32（`unit()`），**不 import 被测模块**算基准。

| 判据 | 断言 | 读数 |
|---|---|---|
| W1b／W1c | `1–6` 且 6 段探针逐段＝独立复算 | `2,6,3,5,5,4` |
| W1d | 同一个 k 恒得同一结果（L415） | PASS |
| W1e／W2f／W3e | 三条**资产原样句在场** | PASS×3 |
| W2a | `段天气` 形参个数＝4（含 `k-1`） | PASS |
| W2b | 矩阵未取值 ⇒ **真抛**（含 `未接入`／`未取值`） | PASS |
| W2c／W2e | 非法 `k-1` ／ 三行权重表 ⇒ 真抛 | PASS |
| W3a／W3b／W3c | 56／56／去重后仍 56 且与「七名×八段」逐一相符 | `首键=晴×凌晨；末键=阴×深夜` |

**负控制 3 条（＋复制件正样本 1 条）**：驱动器 `_tmp/miss-world/neg-control.mjs`，
改坏器 `_tmp/miss-world/mutate-world-dist.mjs`（改的是**沙盒副本**，不碰工作区 `app/`）：

```
PASS NC-w1 — mutate_exit=0 check_exit=1 报红判据=2 首条=FAIL W1b — 1–6 小时…：7,7,7,7,7,7
PASS NC-w2 — mutate_exit=0 check_exit=1 报红判据=1 首条=FAIL W2b — 转移矩阵未取值 ⇒ **真抛**（…null…）
PASS NC-w3 — mutate_exit=0 check_exit=1 报红判据=1 首条=FAIL W3c — 56 键去重后仍 56 且与「七名 × 八段」逐一相符（首键=晴；末键=阴）
PASS NC-复制件正样本 — check_exit=0（未改坏的副本必须 exit=0）
[neg-control] 三条负控制 全部真报错      ← exit 0
```

## 4 · 回归读数（本轮实跑；命令与退出码）

| 命令 | 退出码 | 读数（末 10 行内） |
|---|---|---|
| `<node> ./node_modules/typescript/bin/tsc -p tsconfig.build.json`（workdir=`app`） | **0** | 无输出（干净编译） |
| `<node> app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=172;dist .js=172;.d.ts=172;.js.map=172`／`PASS —— 一一对应=true` |
| `<node> app/selfcheck/check-miss-world.mjs` | **0** | `[check-miss-world] failed=0` |
| `<node> _tmp/miss-world/neg-control.mjs` | **0** | 上表 4 行 + `三条负控制 全部真报错` |
| `<node> app/selfcheck/check-invariants-world.mjs` | **0** | `9/10 → 10/10`（首轮因 W3 落点报红；改回后转绿） |
| `<node> app/selfcheck/check-all.mjs`（全闸） | **0** | `{"total":69,"passed":54,"failed":0,"skipped":15,"exit":0,"failures":[]}` |

**check-all 对照**：本批任务书给的总闸现状＝**65 项／50 过／0 失败／15 跳过**；
本轮实跑（含并行各单同时改盘）＝**69 项／54 过／0 失败／15 跳过／exit 0**。
**failed 数＝0**；`check-miss-world.mjs` **不在 skipList**（已确认它真被执行，非被跳过）。

## 5 · 未决项（如实报，不自裁）

1. **`#62` 天气转移概率矩阵 7×7 无值**（`参数清单.md:327` ⚠️）⇒ W2 的加权抽取**只有形参没有数**：
   接入方必须给一行 `WeatherTransitionWeights`；未给即抛（本单不去猜权重、不退回「每段独立抽样」）。
2. **`percept_env` 生成式未载**（`世界系统.md:501`）⇒ 56 组合无描述文本；本件只到「组合键」这一层。
3. **既有指件行号两处偏一位**（本单**未改**，只登记）：`weather.ts:10,31` 引 `参数清单.md L330 · #66`，实读 `#66` 在 **L331**、L330 是 `#65`；
   本单新件一律改写为 `:327`（`#62`）／`:328`（`#63`）／`:331`（`#66`）。
4. **W2 的「转移」语义边界**：资产 `世界系统.md:412` 的 `加权抽取(…, 段天气(k-1))` 是否要求**按上一段整行归一**
   （＝行归一口径）**未载**；本件只落「形参 ＋ 不用错行 ＋ 类别守卫」，**未裁归一方式**。
5. **`worldAtmosphereCombos()` 暂无产品调用点**（与既有 `worldCombos()` 同类：`设计↔代码` 片记其「产品路径 0 调用」）；
   本件只落枚举，**不接线**（接线属别的单）。
6. **本单不下「无损失／无影响／等价」一类结论**；上面 1–5 的解释权在所有者。

- 影响任务：`miss-world`（run `run-mvan0o24-l2pb`／attempt `att-0f5725b7-50d9-41d3-a100-a06f51a2c941`）
- 审批状态：**待核验**（本件为实现者报告；验收／账本由核验方与本批最后一单负责）
