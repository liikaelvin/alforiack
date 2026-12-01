# REVIEW-B38 · 期待链 19 个值函数化（按 `docs/proposal/expectation.md` 定稿实现）

**一句话**：同一件失约，现在落在**这个人**身上——`fulfillOverlap` 先决定「他做的算不算数」，`weight` 决定
「这句话值多少份量」，`lossDespair = gainProtest·(1.5+(9/7)avo)` 决定「崩得多彻底」；19 个数全部由八根人格轴现算，
**中位人一个数都没动**（19/19 逐位相同，两列 sha 相同）。

## 一、改法（六处，无一处新增写盘）

| 处 | 改了什么 |
| --- | --- |
| `app/data/expectation.json` | 19 格从 `{value,…}` 改成 `{base, value, shape:{constructor, formula, derivedFrom, midpointValue, bounds}, bounds, …}`：`base`＝锚（＝中点值＝改前的数），`shape` 标「团队构造值」＋`derivedFrom`（由哪条人格轴派生）、`bounds` 是全域扫出的界。`windowSamples` 不派生，不动。 |
| `core/memory/expectation-window.ts:285 derivedParamsOf` | 19 个算式**只在这里**：`M(x)=0.75+0.5x`／`N(x)=0.85+0.3x`（中点恰为 1）；锚从 `config.shapes[键].base` 读，**代码里没有一格默认值**。`base` 读**关系位置**（亲密／承诺／avo）、`gainSatisfied` 读**反应性**（易感度／恢复／anx）——`DECISIONS #71`：两者自变量集合不同。`lossDespair`＝倍率（`despairGain=1.5+(9/7)avo`，因子 ≥1.5 ⇒ 恒 > `gainProtest`）。 |
| 同上：八根轴 `ExpectationAxes` | `requireExpectationAxes` **缺一根／越界 ⇒ 抛并点名**（带 `aff_*`／`per_*` id）；`protestSpan`＝`roundHalfUp(3+5(anx−0.5))`、`despairSpan` 同法 ⇒ **中点恰＝3**（取舍 2）。 |
| 同上：消费点 | `fulfillOverlapOf`／`longingParamsOf`／`kindParamsOf`／`trustParamsOf` 各自现算并注入；三道闸从「装载时比一次常量」改成**逐点断言**（报错带这个人的轴值）；`longingOf` 用 `clamp(0,1,lossDespair)`（1600 倍率语义，最终恒 ≤1，中点 0.75 不变）。签名一律加 `axes`（必填，缺轴抛）。 |
| `adapters/expectation-wire.ts` | `unwrapShape` 逐格校验 `base === value === shape.midpointValue` 与 `shape`／`bounds` 存在（缺 ⇒ 抛并点名）；新增 `expectationAxesOfSnapshot`：五根感情维读 `character.affection`、三根性格轴读 `initParams.personaAxes.P1/P2/P4`，**缺项抛并点名，不按 0.5 顶**。 |
| `adapters/ui-api.ts`（3 处调用点） | 传 `axes: expectationAxesOfSnapshot(snapshotRawBefore)`；缺轴时错误原文进 `expectationGap`（不断整轮 `/turn`）。 |

## 二、三份读数（`_tmp/b38/`；脚本 `check-fn.mjs` 跑**构建后的真代码**）

1. **`mid.md`** —— ① 中位人（`i=c=t=0.5、anx=avo=v=r=k=0.5`）19 个数 vs 改前：**19/19 逐位相同**，
   两列 IEEE 位串逐个相同，两列 sha256 同为 `9edf61f9…c8f56be6`。改前取**三份独立历史副本**并先对账
   （`_tmp/b38/before/`、`_tmp/b36/run/`、`_tmp/b29/diag/`；`app/data/expectation.json` 在 git 里未跟踪，`git show HEAD:` 不成立）。
2. **`extremes.md`** —— ② A 老夫老妻型（base **0.4444**／gainSat **0.2448**）vs B 回避＋高易感（base **0.2188**／
   gainSat **0.6477**）：四个值**两两反向**（不再一起高低）。③ 两人渴望 value 的 5 个关键点（m=0/1/3/4/6）：
   A `0.6608→0.5931→0.6373→0.5328→0.3237`，B `0.7098→0.3355→0.5688→0.0300→0.0300`（B 的 span=3／dSpan=1，两下到底）。
   ④ 端点读数：`despairGain` **1.5000／2.7857**，`lossDespair` 原值 **0.3938／1.2188**、消费点钳后 **0.3938／1.0000**（恒 ≤1）。
   **界对账**（另存 `bounds.md`）：2^8＝256 个参数角 ＋ 200000 随机点扫出的界与数据件 `bounds` **19/19 一致**。
3. **`neg.md`** —— ⑤ 负控制 9 条全抛且点名：纯函数口拿掉 `attachmentAnxiety`／`volatility`、avo 越界 1.4；
   断面口拿掉 `aff_attach_avo`／整块 `initParams`／无断面（**正控制**：完整断面不抛，八轴读得出来）；
   数据件拿掉 `longing.floor` 的 `shape` 段、锚与 `value` 不一致（0.31 vs 0.30）⇒ 各按名字报错。

## 三、门禁与既有判据（都是真跑）

- `tsc -p app/tsconfig.build.json` ⇒ 0 错；`check-layers.mjs --root .` ⇒ `violations: 0`／`LAYERS PASS`。
- `gate.mjs --all` ⇒ **七步全 PASS，`GATE PASS`**（S2 tsc／S3 路由／S3b 断面／S4 全链冒烟 `SMOKE PASS`／S5／S6）。
- `r60-creed-expectation-check.mjs`（既有 expectation 检件）⇒ **PASS=24 FAIL=0**；改它只加了一处：
  给每次调用补 `axes: MIDPOINT_PERSON`（中位人）——B① 三次值 `0.6000/0.6375/0.6600`、B② `0.4167/0.5333/0.6500→0.4000/0.1500/0.0500`
  与改前逐个相同（判据一条没放宽、阈值一个没动）。

## 四、与本单简报的两处口径差异（先报告，不擅自改方案）

1. **锚取 `0.30`／`0.45`，不是方案 §4.3 式子行里写的 `0.35`／`0.50`**：方案 §0.2 元规则（「每个系数＝现值×乘子」）、
   §1 表（`base` 0.3、`gainSatisfied` 0.45）与本单**第一判据**（中位人逐位不动）都指向「锚＝今天的数」；
   §4.3 那两行连同它给的界 `[0.15,0.55]`／`[0.30,0.72]` 是 `DECISIONS #71` 改形状后没重算的残值（§8 的界仍是两乘子版）。
   故按第一判据落地，界由脚本在全域上重扫（`bounds.md`）。
2. **`despairGain` 实测 `[1.5000, 2.7857]`，不是简报写的 `[1.29, 2.79]`**：公式 `1.5+(9/7)avo` 的下界就是 1.5（`avo=0`），
   `1.29` 从该式或方案 §8 的界都算不出来；上界 2.7857 与 2.79 一致。按方案式子实现，读数如实报。

**风险**：`missedLossExplicit` 上界抬到 **0.078125**（改前 0.03，2.6 倍）——方案 §4.4 已登记这个后果
（极端人格约 26 次满分量明示失约把信任从 +1 打到 −1）；改斜率 `M()` 是唯一旋钮。另：`ui-api.ts` 是并行任务的
公共落点，本单只在那三处调用点各加一行 `axes`。
