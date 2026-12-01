# REVIEW-R110 沉淀层（占领式加成，5 天窗口，均衡即零）

**一句话**：感情回归腿的目标由 `base` 改为 `base ＋ settle_d`；`settle_d` 由**最近 5 天**的情绪时间×强度占用算出，
十维等时间等强度 ⇒ `dev` 全 0 ⇒ 六维 settle **逐位 0**（容差 0）。窗口天数进数据件，**没有**时效/衰减/阈值任何旋钮。

## 一、算法（落位到行号，见 `_tmp/r110/algo.md`）

| 步 | 式子 | 代码 |
| --- | --- | --- |
| ① 窗口 | 最近 `windowDays` 天（数据件＝5，所有者裁定「按照用5天」） | `core/numeric/sediment.ts:occupancyOf` |
| ② 占用 | `占用_i = Σ 情绪_i(t)·Δt(t)`，Δt＝与该轮**窗口内下一轮**的间隔（末轮用「现在−该轮」），**以秒计** | 同上（`dtSeconds`／`occupancy[dim] +=`） |
| ③ 占比 | `share_i = 占用_i/Σ占用`（Σ占用用正确舍入的 `exactSum`） | `sharesOf` |
| ④ 偏离 | `dev_i = (N·占用_i − Σ占用)/(N·Σ占用)` ≡ `share_i − 1/N`（通分形；均衡时分子恰好 0） | `sharesOf` |
| ⑤ 映射 | `app/data/settle-map.json`：六维×十维，每格 `w`＋一句依据；**没写的对＝0** | `validateSettleMap`／`loadSettleMap` |
| ⑥ 偏移 | `settle_d = 端点_d·(Σ_i w·dev_i)·N/(N−1)`；端点_d＝#39 幅度表该维**最重格**的绝对值 | `endpointsOfImpulse`／`settleOf` |
| ⑦ 落地 | 回归腿目标 `base → base + settle_d`；**base 本身一格不动** | `affection-impact.ts`（`const target = base + (settleValue ?? 0)`） |

`N/(N−1)` 只为上限自洽：单维全占 ⇒ dev＝1−1/10 ⇒ ×10/9 ＝ 1 ⇒ settle 正好等于端点×w（读数验证到 1 ulp）。
**为什么化通分形**：同一式子在浮点上，`share−1/N` 十维相等时留 ~1.4e-17 残渣（会顶掉「恰好为 0」），通分形配
`exactSum` 分子恰好 0；这不是改式子、不是新参数，见 `_tmp/r110/均衡.md` 的负控制读数。

## 二、映射（`_tmp/r110/map.md`，状态：**团队构造·待确认**）

- 端点_d（#39 最重格绝对值）：亲密 0.012（攻）、承诺 0.012（退）、信任 0.020565（退）、渴望 **0（七格全 null，驱动维）**、
  焦虑 0.01（攻）、回避 0.031293（攻）。
- 权重 32 格（亲密 7／承诺 6／信任 7／焦虑 6／回避 6），逐格一句心理依据；有 §四 拉动方向的四维符号逐条随它（信任←恐惧 −0.9、焦虑←恐惧 +0.9 等），
  承诺感（§四 空白）按心理学给符号；**故意留空**的对写在数据件 `_meta.notDrawn`（惊讶／亲密←恐惧／承诺←恐惧·趋近）。

## 三、六份读数（`_tmp/r110/`）

1. **`algo.md`** ① 算式实现与行号（含接线口：`types/emotion.ts:WindowSample` → `samplesFromWindow`，占用读数与直接构造逐位相同）。
2. **`map.md`** 映射表＋逐条依据＋端点来源＋故意留空的对。
3. **`均衡.md`** ① 均衡零加成：0.4×10 轮（间隔 43201 秒）与 0.7×7 轮两份样本，**六维 settle 逐位 0**（`Object.is(x,0)`）；
   负控制：字面写法同一数据残渣 1.3877787807814457e-17 ≠ 0。
4. **`occupy.md`** ② 恐惧占大头 5 天 ⇒ 焦虑 **+0.002333**、信任 **−0.004739**（其余四维见读数；极端版 +0.009／−0.01828）；
   ③ 自然回落曲线 0.002333→0.001969→0.001562→0.001105→0.000589→**0**；
   ④ 同强度 1 小时 vs 5 天：信任 −0.0000532 vs −0.004739（**89.15 倍**）。
5. **`neg.md`** ⑤ 数据件键集只有 `_meta`/`windowDays`/`weights`、每格只有 `w`/`basis`；换词 grep 0 命中；
   加 `decay`／`strength`／空 `basis` 各真抛。⑥ base 与 13 轴逐位不变（`assertBaseUnchanged`／`assertAxesUnchanged` 放行，
   人为挪 1e-12／0.01 各真抛）；settle 落在六维外或 NaN ⇒ undetermined。⑦ 4.9 天计入（Δt＝423360 秒、占用 381024）、
   5.1 天不计入（理由原文入档）。

## 四、门禁与自验

- `node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ 0 错。
- `node app/scripts/check-layers.mjs --root .` ⇒ `LAYERS PASS`（violations 0）。
- `node app/scripts/r110-sediment-check.mjs` ⇒ **42 PASS / 0 FAIL**（含 9 条负控制）。

## 五、留白与风险（如实登记）

- **接线未做**：谁在回合末把窗口样本喂给 `sedimentOf` 并把 `settle` 传进 `affectionStep`，本单没接（`handlers/affection.ts`／
  `segments/steps.ts` 未改，不碰并行单的范围）；算法侧已给 `samplesFromWindow` 这一行接线口。⇒ 目前 `settle` 缺省＝目标仍是 `base`。
- `affectionContinuousStep` 的 `d` 是**同一个位移量**：目标改 `base+settle` 后，惯性 `g(d)` 与回归项 `−d·r` 一起按新目标算（「落点挪了」的应有之义，不是另加一条腿）；若所有者要求只改回归项、不动 `g(d)`，要另开单。
- settle 只是**目标偏移**，不写 base、不写 13 轴；|w|≤1 由装载期校验 ⇒ 上限受端点约束。映射权重（32 格）仍标
  **团队构造·待确认**：符号有 §四 依据，量值（0.2–0.9）是心理强度档的估计，等所有者点头。
