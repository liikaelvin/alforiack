# impl-miss-world2 —— 未见 211 · 世界（第二组）：落三条结构实现

> 单号：`miss-world2`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world2.mjs`、本件、`_tmp/miss-world2/**`｜**只改世界侧**
> 口径：只落**结构**（形参／形状／判定），**不动任何数值**；未载处一律留钩子标 `未取值` 并**真抛**。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」断言**。
> 判据来源＝资产正文（`世界系统.md`／`世界预设库.md`／`世界标签库.md`）＋ `app/reports/design-diff-world.md` ＋ `app/reports/design-code-pending-master.md`（世界片 WS 行的 `N`／未见记号）。

## 0 · 与本批前两批的不重复核对（动手前先查）

| 已落 | 落点 | 本件是否重复 |
|---|---|---|
| 第一批世界三条（`impl-miss-world.md` 的 W1／W2／W3＝段时长式／段天气转移／7×8＝56） | `core/world/segment.ts` | **不碰**（本件新增独立文件，`segment.ts` 一字未改） |
| 历批（非 miss）：`daypart.ts`（八段名＋起始小时 → diff #10／#11）、`weather.ts`（七名／静态概率／集合守卫／`w₀` → diff #2／#3／#7）、`prng.ts`（`createPrngForStep` → diff #4／#9）、`world.ts`（按事件时刻派生子流 → diff #8／#9） | 见左 | **不碰** |
| 本件新增 | `anchor.ts`（diff **#6** 锚点持久化＋重建）、`env-description.ts`（diff **#13** 环境描述层）、`world-seq.ts`（WS 片 §2.6 读游标行，`design-code-pending-master.md` L74 记 `L241~L266︱N`） | 三条均为上述两批未覆盖项 |

**写域核**：只新增 `app/src/core/world/` 下三件 ＋ 桶追加导出 ＋ 一件机检 ＋ `_tmp/miss-world2/` 两件；未改 `app/src/core/world/segment.ts`／`weather.ts`／`prng.ts`／`world.ts`／`daypart.ts`，未改 `app/src/types/world.ts`（不属本单写域），未改任何资材。

## 1 · 三条（指件路径＋行号＋原样句）

| # | 资产条款（文件＋行号＋原样句） | 本轮落点（文件＋行号） |
|---|---|---|
| A（diff #6） | `世界系统.md:423`「\| 持久化 \| **只需一行锚点**:`(段序号 k₀, 起始小时 h₀, 天气 w₀)` \|」；`:424`「\| 重建 \| 从锚点向前推到当前小时——**最多几十次迭代** \|」；`世界预设库.md:132`「\| **`k₀`** \| 常数 0 \|」 | `app/src/core/world/anchor.ts:53` `export function assertSegmentAnchor(...)`（`:54` `if (anchor.k0 !== W0_STEP) {`）、`:64` `export function rebuildSegments(input: RebuildInput)`；桶导出 `index.ts` |
| B（diff #13） | `世界系统.md:476`「**理论只要求一件事:每种天气有一条可读的环境描述。**」；`:470`「**上表第三列的具体内容属于这个角色,不是理论的一部分。**」；`:502`「**调制不在世界层产生,在感知层产生。**」 | `app/src/core/world/env-description.ts:28` `export function assertWeatherDescriptions(...)`、`:43` `export function describeWeather(...)` |
| C（WS §2.6） | `世界系统.md:243`「世界事件带「单调递增序号」world_seq」；`:246`「├─ 取出序号更大的事件 → 新的」；`:248`「└─ 写回 cache_world_cursor = 当前最大序号」；`:254`「\| **`cache_world_cursor`** \| **缓存数据(她这一侧)** \| **感知层**读取时更新 \|」 | `app/src/core/world/world-seq.ts:23` `export function assertMonotonicWorldSeq(...)`、`:36` `export function newerThanCursor(...)`、`:45` `export function maxWorldSeq(...)` |

## 2 · 改前 → 改后（**补**与**替换**分开记）

- **A**：改前＝全仓 `rebuild`／`advanceTo`／「从锚点向前」0 命中（`design-diff-world.md` #6 记「全仓无 `rebuild`／`advanceTo`」）。
  **补**（新件 `anchor.ts`，净代码 55 行）：`SegmentAnchor{k0,startHour,w0}` 三字段；`assertSegmentAnchor` 守卫（`k₀` 只认 `W0_STEP`＝`世界预设库.md:132` 的常数 0；`h₀` 整数 ≥0；`w₀` 须七名之一）；`rebuildSegments` 逐段推演（每段时长走既有 `segmentDurationHours`，不重写式子），**迭代上限由调用方传 `maxIterations`**（`:68` 抛文案写明「L424「最多几十次迭代」未载具体数」⇒ 本件**不发明**上限）。
- **B**：改前＝`app/src` 无「环境描述」取值器（`core/perception/perceive.ts` 的 `environment` 只有「时刻=…;天气=…」，且感知层不属本单写域）。
  **补**（新件 `env-description.ts`，净代码 27 行）：`WeatherDescription{weather,text}` ＋ `assertWeatherDescriptions`（七名逐字同序、条数＝7、文本非空）＋ `describeWeather`。**文本一字不落**（`:470` 明写第三列是角色实例、不是理论）⇒ 文本由调用方给。
- **C**：改前＝`world_seq`／`worldSeq` 在 `app/src` 只有 `phase-order.ts:10` 的清单字符串，无判定函数。
  **补**（新件 `world-seq.ts`，净代码 24 行）：严格递增守卫（并列／回退即抛）＋「序号更大者＝新的」＋「当前最大序号」取值；**写回本身不落**（`:254` 写者＝感知层、存放处＝缓存）。
- **一处替换**：`app/src/core/world/index.ts` 桶 **追加** 6 条 `export`／`export type`（第二行起新增，原有导出一字未改、未删）。
- **未动数值**：三条落点无任何概率／阈值／系数／上限常数；A 的 `1–6`、`0` 分别取资产 L411／`世界预设库.md:132`，B／C 不含数值。

## 3 · 断言 ＋ 负控制（**≥2，且必须真报错**）

机检件＝`app/selfcheck/check-miss-world2.mjs`（145 行；**零写操作／零 spawn** ⇒ 总闸不跳过它）。被测对象＝`app/dist/core/world/**`。
**独立复算**：本件就地实现 FNV-1a ＋ xorshift32（`unit()`），段时长基准**不 import 被测模块**算。

| 判据 | 断言 | 读数 |
|---|---|---|
| A2 | `k₀` 非 L132 常数 0 ⇒ 真抛 | PASS（「只认…常数 0，收到 1」） |
| A3 | 重建 23 段覆盖 72h；逐段时长＝独立复算、起始小时累加、末段覆盖到 85 | PASS |
| A4 | `rowFor=null`（矩阵 `#62` 未取值）⇒ **真抛** | PASS（含「未接入」「未取值」） |
| A5 | 超调用方给的迭代上限 ⇒ 真抛 | PASS |
| A6 | 同锚点两次重建逐段相同；`w₀` 段天气＝`w₀` 且落七名 | PASS（`晴`） |
| A7／B6／C5 | 三条**资产原样句在场** | PASS×3 |
| B2／B3／B4／B5 | 七条齐取到该条／缺一条抛／空文本抛／次序颠倒抛 | PASS×4 |
| C2／C3／C4 | 游标 3 ⇒ `5,7`；`null` ⇒ 全取；并列与回退抛；最大序号 7 | PASS×4 |

**负控制 3 条（＋复制件正样本 1 条）**：驱动器 `_tmp/miss-world2/neg-control.mjs`，改坏器 `_tmp/miss-world2/mutate-dist.mjs`（改的是 **tmpdir 沙盒副本**，不碰工作区 `app/`）：

```
PASS NC-a（预期报红判据 A2）— mutate_exit=0 check_exit=1 报红=1 首条=FAIL A2 — k₀ 非 L132 的常数 0 ⇒ 真抛（）
PASS NC-b（预期报红判据 B3）— mutate_exit=0 check_exit=1 报红=1 首条=FAIL B3 — 缺一条 ⇒ 真抛（…）
PASS NC-c（预期报红判据 C3）— mutate_exit=0 check_exit=1 报红=1 首条=FAIL C3 — 并列 ⇒ 真抛（）；回退 ⇒ 真抛（）
PASS NC-复制件正样本 — check_exit=0（未改坏的副本必须 exit=0）
[neg-control] 三条负控制 全部真报错      ← exit 0
```

## 4 · 回归读数（本轮实跑；命令与退出码）

| 命令｜workdir | 退出码 | 读数（末 10 行内） |
|---|---|---|
| `<node> ./node_modules/typescript/bin/tsc -p tsconfig.build.json`｜`app` | **0** | 无输出（干净编译） |
| `<node> app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=187;dist .js=187;.d.ts=187;.js.map=187`／`PASS —— 一一对应=true` |
| `<node> app/selfcheck/check-miss-world2.mjs` | **0** | `[check-miss-world2] failed=0`（17 条判据全 PASS） |
| `<node> _tmp/miss-world2/neg-control.mjs` | **0** | §3 四行 ＋ `三条负控制 全部真报错` |
| `<node> app/selfcheck/check-invariants-world.mjs` | **0** | `判据：10/10 通过`；`failed=0`（含 INV-034／035「只有感知层读世界」） |
| `<node> app/selfcheck/check-all.mjs`（全闸） | **0** | `{"total":77,"passed":61,"failed":0,"skipped":16,"exit":0,"failures":[],…}` |

**failed 数＝0**；`check-miss-world2.mjs` **不在 skipList**（已确认它真被执行，非跳过）。
本批任务书给的总闸现状＝**69 项／54 过**；本轮实跑（并行各单同时在改盘）＝**77 项／61 过／0 失败／16 跳过／exit 0** —— 差值部分归因并行其它单，本件不自证归因。

## 5 · 未决项（如实报，不自裁）

1. **`#62` 转移矩阵 7×7 无值**（`参数清单.md` L327 ⚠️）⇒ A 的重建只要跨出第一段就必须有 `rowFor`；未给即抛（不退回「每段独立抽样」）。本件**不去猜权重**。
2. **「从锚点向前推到当前小时」的折算方式未载**：锚点 `(k₀, h₀, w₀)` 不带日期／时刻，故本件入参＝**向前推的小时数** `hoursAhead`，墙钟时刻→增量的折算留给调用方／事件入口。**这是一处解释，不是资产原文**，待所有者裁。
3. **迭代上限「最多几十次迭代」不是可落常数** ⇒ 由调用方传 `maxIterations`；本件不设默认值、不发明上限。
4. **`world_seq` 作为字段挂在哪未落**：`app/src/types/world.ts`（`WorldObservation`）**不属本单写域** ⇒ 本件只落纯判定（守卫＋「新的」＋最大序号），**没有**把 `world_seq` 接进 `runWorld`；接线属别单。
5. **游标「未读过」的原点常数未载** ⇒ 本件用 `null` 表示（调用方声明），**不设** `-1`／`0` 一类原点常数；`cache_world_cursor` 的写回**不在本件**（`:254` 写者＝感知层）。
6. **B 的描述文本一字未落**（`:470` 明写第三列属角色实例）⇒ 接入方须给七条文本；缺／空／错序都真抛。
7. **`percept_env` 生成式仍未载**（`世界系统.md:501`）⇒ 56 组合与描述层之间**仍无桥**；本件只补「每种天气一条」这一层。
8. 本单不下「无损失／无影响／等价」一类结论；上面 1–7 的解释权在所有者。

- 影响任务：`miss-world2`（run `run-f23a927ab7446dbda21de4682f51521b`／attempt `att-23ee7f98-9a4b-44bd-b87c-7e1de38afd8c`；调度口径 run `run-mvao6lcp-sx1y`）
- 审批状态：**待核验**（本件为实现者报告；验收／账本由核验方与本批最后一单负责）
