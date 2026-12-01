# REVIEW-B40 · 档宽＝量程上界 ÷ 3（`affection-impulse.stepWidth` 函数化）

**一句话**：一档感情现在的重量**是她自己量程的三分之一**——量程上界 `Q_i` 多大，一档就多大；中位人（易感度 0.5／承诺 0）**一档仍是 0.010677，IEEE 位串 `3f85ddd2ae8e1d65` 逐位未动**；两端一档 0.005125 ↔ 0.017937（3.5 倍），三档帽 `cap_i = Q_i` 随人走，不再挂 0.032031 这个常数。
依据：`team/DECISIONS-xinyun.md` #75（所有者「定了。」）＋ `docs/proposal/misc.md` §一。

## 一、改法

| 文件 | 改了什么 |
| --- | --- |
| `app/data/affection-impulse.json` | 顶层 `stepWidth: 0.010677`（裸常数）⇒ `{base: 0.010677, shape:{constructor:'团队构造值…', formula, derivedFrom:['per_volatility','aff_commitment'], midpointValue: 0.010677, gain:{formula, source, volatility{base,slope}, commitment{base,slope}, midpoint:1, bounds:[0.48,1.68]}, pendingSwitch:{to:0.010431,…}}, bounds:[0.00512496,0.01793736], unit}`。`_meta.stepWidth` 撤掉 `value`（只留读法与沿革，**不再是第二个取值来源**）；`_meta.version` v4→v5、加 `b40Note`。 |
| `core/numeric/affection-impulse.ts` | `stepWidth` 类型改 `ImpulseStepWidth`（四段）；新增 `validateStepWidth`（缺段／缺项／`midpointValue≠base`／constructor 未标「团队构造值」／系数与 midpoint 自相矛盾／`bounds≠base×gain.bounds` ⇒ **抛并点名**，**代码里一格默认数都没有**）；新增 `requireImpulseAxes`（缺轴／越界抛）、`commitmentScaleOf`、`rangeGainOf`、`stepWidthOf`、`rangeTopOf`、`capOf`；`impulseOfAct` 加可选 `axes`，读数加 `rangeGain`／`stepWidth`／`rangeTop`／`stepWidthWhy`（缺轴 ⇒ 三格 `null` ＋点名，**不拿中位人冒充她**）。 |
| `adapters/affection-impulse-wire.ts` | 新增 `impulseAxesOfSnapshot`（断面 `initParams.personaAxes.P1` ＋ `character.affection.aff_commitment`，缺一根⇒抛并点名）与两态口 `impulseAxesOrGap`（缺轴不抛，回原话）；`impulseTableReading` 的 `stepWidth` → `stepWidthBase`。 |
| `core/pipeline.ts`／`adapters/entry-pipeline.ts`／`adapters/ui-api.ts` | 只开搬运口：`deps.impulseAxes`（Pick 加一格）→ `impulseOfAct(..., deps.impulseAxes)`；`/turn` 用 `impulseAxesOrGap(snapshotRawBefore)`，**轴不齐就不传**（s7 记「按中位人那一档」），缺口原话进读数 `affectionImpulse.axes/axesWhy`。 |

**没做的（按纪律）**：`s_i` **没有**乘进 `affection-impulse.ts:165` 的 `raw`（方案 §4.2 明令；那会偷改「端点＝客观表那一格」，撞 #44）；
`affection-impact.ts:288-292` 的 `impactSteps` 休眠路**没动**，只在此登记「src 内仍无调用方」。

## 二、三份读数（`_tmp/b40/{mid,stepWidth,neg}.md`；脚本 `_tmp/b40/check.mjs` 跑构建后的真代码，32/32 PASS）

1. **`mid.md` ①**：中位人档宽改前/改后同为 `0.010677`，位串 `3f85ddd2ae8e1d65` 相同；`s=1`；`cap` 0.032031 不变。逐维幅度 `perDim`：21 个 (行为,力度) × 4 种轴（无轴／中点／钝人／敏人）**全部逐位相同** ⇒ 本单一个字没动幅度的活路径。
2. **`stepWidth.md` ②③④**：只动易感度 0.05→0.95：`0.006833280 → 0.014520720`（**2.125×**）；两根轴到界角（v=0／承诺 −1 与 v=1／承诺 +1）：`0.005124960 → 0.017937360`（**3.500×**）；上限 `cap_i`：中点 0.032031／钝 0.019270／敏 0.051403／界角 0.015375–0.053812（改前所有人 0.032031），触到上限的情形仍 **0/75**；端点按 `value` 统计 **0.002（要×亲密）–0.031293（攻·重×依恋回避）**，与审计 E-3 一致（不是 0.003–0.032032）。
3. **`neg.md` ⑤**：18 条负控制全抛且点名（缺易感度／缺承诺／越界／缺 `stepWidth` 段／缺 `shape`／缺 `gain`／缺 `derivedFrom`／`midpointValue` 与 base 不同／constructor 未标／系数缺一格／系数与 midpoint 矛盾／`bounds` 不符／断面缺 `initParams`／断面缺 `aff_commitment`／无断面）；**正控制**：完整断面（P1=0.62／承诺=−0.12）不抛，算出她的一档 0.011421144、`cap_i` 0.034263433。

**与方案预期不同的两处（如实报，没改数）**
- **3.5 倍只属于界角**：`[0.48,1.68]` 只在 v=0／承诺=−1 与 v=1／承诺=+1 取到。方案 §一② 点名的「易感度 0.05／承诺 −0.3 对 0.95／0.9」代进 `s` 是 0.6016 与 1.6048 ⇒ 实测 **2.67×**（不是 3.5×）。要么改述、要么把点名的人挪到界角，都归所有者／方案那一单。
- **2.3% 的底数没消**：`cap_i = Q_i` 与档宽同一 base 派生，但 `base = 0.010677`（标称锚 0.032032÷3）比「实测最大格 0.031293÷3=0.010431」大 2.3% ⇒ 最强格现记 **2.930879 档**而非 3.000000。#75② 要「与实测同口径」、第一判据要「中位人逐位不动」，两条互斥 ⇒ 按简报取后者，切换路径写在 `stepWidth.shape.pendingSwitch`（只改 `base` 一个字段）。

## 三、门禁与既有判据（都是真跑）

- `tsc -p app/tsconfig.build.json` ⇒ 0 错；`check-layers.mjs --root .` ⇒ `violations: 0`／`LAYERS PASS`。
- `gate.mjs --all` ⇒ 七步全 PASS（S1 DEPS／S2 tsc／S3 ROUTES／S3b snapshot／S4 smoke-chain／S5 model-routes／S6 layers），末行 `GATE PASS`（`_tmp/b40/gate.log`）。
- `r110-sediment-check.mjs`（用 `validateImpulseTable` 的既有检件）⇒ **42 PASS / 0 FAIL**；`b37-sediment-wire-check.mjs` ⇒ **19 PASS / 0 FAIL**；`b33-self-act-check.mjs` ⇒ **17/17 PASS**。

## 四、风险与登记

1. **真断面读不到 P1**：`app/runtime/snapshot.json` 没走过 `/init/profile` ⇒ 没有 `initParams.personaAxes.P1` ⇒ 产品侧**她的**档宽目前算不出来（两态：不算、不 500、不编中位人；读数点名缺什么）。落盘宿主属另一单，本单不代建。
2. **钳位口径**：`perDim` 的 3 档钳位仍在**客观空间**（`3 × base`）。若改用 `cap_i`（s<1 时 0.015375）会把钝人最重的一格从 0.031293 削到 0.015375（削 51%）——正是方案 §4.2 判为「假不冲突」的那类错误；接 `s_i` 的那一单里此行自然等于 `cap_i`，且按 `Q_i` 定义永不触发。
3. `app/scripts/r84-impulse-psych.mjs`（R84 生成器）仍按旧形状落盘（顶层裸 `stepWidth`），跑它＝回滚 R87 且让装载口抛；`product/app/data/*` 是旧副本。两处都在本单之外，**未改、只登记**。
