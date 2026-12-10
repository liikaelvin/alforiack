# 任务派发单 · act-readings.zero 按 act-weights 重建

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-ACT-READINGS-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 执行 | 待指派 |
| 验收 | Lead（独立验收，见 §五） |
| 优先级 | **P0** —— 产品 `/turn` 当前 100% 失败 |
| 性质 | **纯数据件重建，不改代码** |
| 决策来源 | 所有者 2026-12-06 选定**方案 1**：以 `act-weights.json` 为源重建 `act-readings.json`，保留 12-05 锚点法的新基线 |

---

## 一 · 一句话

`app/data/act-readings.json` 的 `acts[*].zero.push` 必须**逐位等于** `app/data/act-weights.json` 现对应行。现在 36 格对不上，装载口直接抛，产品每一轮 `/turn` 死在装配阶段。本单要求把这 36 格按 `act-weights.json` 重写，使装载通过、`s5 → s6 → s7` 能跑。

---

## 二 · 缺陷（复现证据）

### 2.1 现象

```
Error: act-readings：行为「露」的 zero.push.d_joy=0.0055 ≠ act-weights.json 的 0.0388
（基线不许重估：zero 必须逐位等于现矩阵行）
    at assertActReadings (app/dist/core/act-feel.js:285)
    at loadActData (app/dist/core/init/act-data.js:234)
```

### 2.2 规模

- 49 格 = 7 行为 × 7 推动维；**36 格不等**（6 个行为 × `d_joy`／`d_sadness`／`d_disgust`／`d_fear`／`d_anger`／`d_relief` 六维）。
- `surprise` 七行本来就相等；`平` 行七维全 0 本来就相等。
- 不等值的比例稳定在约 **0.1418**（0.0055/0.0388、0.0307/0.2165、0.0299/0.2108 …）⇒ 是旧矩阵的缩放副本，不是随机脏值。

### 2.3 时间线

| 文件 | 最后一次改动 |
|---|---|
| `app/data/act-weights.json` | `48b36b1`（2026-12-05，锚点法重定六行为基线；该提交只改了 weights 与 source-lines） |
| `app/data/act-readings.json` | `247df49`（2026-12-01 快照），之后没再动 |

`act-readings.json` 的 `_source` 自己写着「**逐位搬自 `app/data/act-weights.json`（装载口核同一）**」——现在两边不一致，装载口按设计真抛。

### 2.4 影响面

`adapters/ui-api.ts:1763` 在 `runTurnRound` 里装配依赖时调 `actDataOf()` → `loadActData(root)`，**没有兜底**：

```ts
actDelta: true,
actData: actDataOf(),   // 缺文件／形状不符 ⇒ 装载即抛
```

⇒ 不是某个极端角色才坏，是**任何一句话进 `/turn` 都过不了装载**。

### 2.5 为什么门禁没红

`gate-fast` 的 22 步里没有任何一步装载这对数据；`build-product` 的冒烟只打 `/health`／`/v1/models`／`/app/open`，也不走 `/turn`。所以门禁绿着，产品路径是死的。

---

## 三 · 设计依据

1. **两条腿、两张客观表，端点原样**：`team/DESIGN-xinyun.md` D2.3／D2.4——`zero` 是端点 `e`，必须与 `act-weights.json` 那一格逐位相同；矩阵只决定 `(2p−1)` 的读法，不许重估端点。
2. **单一事实源**：`app/src/core/act-feel.ts:436` 的装载校验写死「基线不许重估：zero 必须逐位等于现矩阵行」；`app/src/core/init/act-data.ts:123-125` 同口径。
3. **不改数**：本单只把读法表搬回与 weights 一致，**不动任何数值本身**（weight 是多少就抄多少）。

---

## 四 · 交付要求

1. **源**：`app/data/act-weights.json` 的 `acts[act][dim]`。
2. **靶**：`app/data/act-readings.json` 的 `acts[act].zero.push[dim]`。
3. **维集**（`FEEL_DIMS`，`act-feel.ts:83` 唯一份）：`d_joy`、`d_sadness`、`d_disgust`、`d_fear`、`d_anger`、`d_relief`、`surprise`。
4. **只改数字**：`name`、`basis`、`_meta`、`_formula`、`_source`、`_implicature` 一律不动；键序、缩进（1 空格）、末尾换行保持原样。
5. **期望改动面**：恰好 36 个数字、约 84 行 diff；多一行都算越界。
6. **提交范围**：只提交 `app/data/act-readings.json`；`product/**` 不入库，由 `build-product.mjs` 生成。
7. **回报**：附 A1／A2／A4／A5 的**原始命令输出**，以及 `git show --stat` 一行。

> `_implicature.zero` 不对应 `act-weights` 的任何行（装载口对它 `row=null`、不核），**本单不碰**。

---

## 五 · 验收标准（验收方独立执行，逐条过）

### 功能验收

| # | 判据 | 怎么验 |
|---|---|---|
| A1 | 49 格逐位相等 | 读两份 JSON 逐格比对，输出 `mismatch 0` |
| A2 | 装载口通过 | `loadActData(工作区根)` 不抛 |
| A3 | 链路跑通 | 用自备探针或真实 `/turn`：`s5`、`s6`、`s7` 三段均 `produced`，无异常退出 |
| A4 | 门禁全绿 | `node app/scripts/gate-fast.mjs` ⇒ `GATE-FAST PASS（22 步）` |
| A5 | 成品同步 | `node app/scripts/build-product.mjs` 成功；`cmp app/data/act-readings.json product/app/data/act-readings.json` ⇒ `SAME` |
| A6 | 改动面干净 | `git show --stat HEAD` 只有 `app/data/act-readings.json`；`git diff` 只有数字行 |

### 反作弊验收（越界即打回）

| # | 判据 |
|---|---|
| B1 | `act-weights.json` 一字未改（它是源，改它等于把考题改了） |
| B2 | `act-matrix.json` 一字未改 |
| B3 | `act-feel.ts`／`act-data.ts` 的装载校验未放宽 |
| B4 | `product/**` 没有手改痕迹（只能是 `build-product.mjs` 的产出） |
| B5 | 没有把 36 格之外的数字、文案、结构顺带改掉（diff 逐行核） |

### 验收不通过时

验收方只贴证据（命令、原始输出、diff 行号），**不代为修改**，退回执行方。

---

## 六 · 边界（执行方）

1. **不许改 `act-weights.json`**。它是 12-05 所有者口径的落点，本单以它为源。
2. **不许改 `act-matrix.json`**。它的端点本来就不自存，引用 weights。
3. **不许手改 `product/**`**。成品只能由 `build-product.mjs` 生成。
4. **不许顺手重估** `_implicature`、`basis`、`name` 或任何 weights 数字。
5. **不许放宽** `act-feel.ts:436` 的校验（那是单一事实源的闸）。
6. 若发现除这 36 格外还有别的装载错误，**停手回报**，不自行扩范围（与仓库既有纪律 R-024 同口径）。

---

## 七 · 风险与交付

- 回滚：`git checkout -- app/data/act-readings.json`（回到 247df49 那份；装载口会重新抛，只用于撤销失误）。
- **数值会变大**：修好后感受层端点回到 weights 原值（旧读法表只有它的约 0.1418 倍）。这是设计值，不是回归。若有仪器／报告钉死了旧的缩放读数，按设计更新仪器，**不许反过来改 `act-weights.json` 迁就旧读数**。
- 残余风险：`act-weights.json` 每次重定基线都会再次与读法表脱钩。**建议另开一单**加一条门禁步（纯 JSON 比对），把这对表钉死在 `gate-fast`；本单不做，避免改门禁口径与 22 步计数。
