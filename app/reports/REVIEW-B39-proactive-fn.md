# REVIEW-B39 · 自主行动 5 个值函数化（按 `docs/proposal/proactive.md` 定稿＋`DECISIONS #72/#73`）

**一句话**：她多久想起他，现在由**她自己多怕被丢下、多不敢靠近（τ）**，**那条记忆自己多重（等级＋情感强度，T½）**，
以及**她多容易激动（情绪腿分母）／多藏不住（连珠炮上限）／多急（间隔）**决定；**中位人一个数都没动**（6/6 逐位，含 IEEE 位串，两列 sha 相同 `c4d7f23b…0f0442`）。

## 一、改法（六个文件 ＋ 一个数据件，无新增写盘）

| 处 | 改了什么 |
| --- | --- |
| `app/data/proactive-config.json` | 五个数从裸数改成 `{base|nMin/nMax, shape:{formula, derivedFrom, constructor:'团队构造值', midpointValue}, bounds}` 段：`recallThreshold`（+`anxietyWeight`0.6／`avoidanceWeight`0.4）、`decay.halfLife`（+`intensityGain`0.5）、`emoLeg.shape`（`spanScale`0.75/1.25）、`batch.maxCandidates`（nMin1/nMax6＋四系数）、`batch.gapSeconds`（gapMin1/gapMax5＋两权重）。`timeLeg.span` **新增为固定常数 2**（#72②）；`emoLeg.full` 标 `superseded`（死键清账，不是函数化）。`_meta` 补 `b39Ruling`／`b39ShapeNote`／3 条 `gaps`。 |
| `core/proactive-rate.ts` | 新增 `ProactiveAxes`（anx／avo／P1／E1）＋`requireProactiveAxes`（缺／越界⇒抛并点名）；五个算式**只在这里**：`recallThresholdOf`／`spanOf`／`halfLifeHoursOf`／`emoSpanOf`／`batchSizeOf`／`gapSecondsOf`。锚与界全从数据件读（`requireShapeSpec` 缺段即抛），代码里没有一格默认数。`RateMemory` 加两格记忆分量 `level`／`intensity`。`proactiveRate` 出参加 `recallThreshold`／`span`／`emoSpan`（证据）。 |
| `core/proactive.ts` | 一批上限与间隔**每批现算**（同一批用同一个 `emoLeg`），`ProactiveDecision` 带出 `maxCandidates`／`gapSeconds`／`recallThreshold`／`span`。 |
| `core/refresh.ts` | `memoryDrops` 改**逐条自己的半衰期**（`halfLifeHoursOf`）＋τ 现算；`settle(...)` 加 `axes`。 |
| `core/proactive-refresh.ts`／`core/self-act.ts`／`core/main.ts` | `proactiveStamp`／`selfActLegsOf`／`decideIntent`／`selfActModule` 全部加必填 `axes`（缺⇒抛）。 |
| `adapters/proactive-refresh.ts` | `readRateMemory` 搬两格分量（级别缺⇒普通、强度 `arousal` 缺⇒该条不进时间腿）；新增 `proactiveAxesOfSnapshot`（断面原文读四根轴，缺⇒抛）与 `proactiveAxesOrGap`（**不抛**两态版，只给「整轮不该因缺轴 500」的入口）。 |
| `adapters/entry-pipeline.ts`／`snapshot-entry.ts`／`heartbeat-tick.ts`／`idle-wire.ts`／`ui-api-wired.ts`／`ui-api-proactive.ts` | 六处调用点补轴；`snapshot-entry` 与 `GET /proactive` 改成**两态**（缺轴⇒不算率、如实记缺口／回 `available:false`，不 500、不编中位人）。 |

## 二、六份读数（`_tmp/b39/`；脚本 `check-fn.mjs` 跑**构建后的真代码**）

1. **`mid.md` ①**：中位人（`anx=avo=v=ex=0.5`；上限另取 `emoLeg=0.8`）τ=2／span=2／T½=24／D=1／N=4／g=3 ——**6/6 逐位相同**，位串列 sha 前后同为 `c4d7f23b…0f0442`。改前取本单开工时冻结的副本 `_tmp/b39/before/proactive-config.json`（`app/data` 在 git 里未跟踪，`git show HEAD:` 不成立）。
2. **`tau.md` ②③**：`anx=1,avo=0 ⇒ τ=3`；`anx=0,avo=1 ⇒ τ=1`；**τ=3 与 τ=1 时 span 同为 2**（位串 `4000000000000000`，证 #72② 落地）。该人 τ 实测 2.057324（anx=0.33537／avo=0.1814）。
3. **`halfLife.md` ④**：同一窗口（24h、A₀=2.5）普通 24h／重要 40h／核心 120h（s=0）⇒ 剩余激活 1.2500 < 1.6494 < 2.1764，**不再 24h 一刀切**；s=0→1 三条各自变长（普通 24→36、核心 120→180）；界 [24,180] 与数据件一致。
4. **`emoLeg-batch.md` ⑤⑥**：同一份偏离 0.5，`v=0.1 ⇒ emoLeg 0.4167（D=1.20）`、`v=0.9 ⇒ 0.6250（D=0.80）`；2×2：`(ex,anx)=(0,0)→N=2,g=5`／`(0,1)→3,2`／`(1,0)→4,4`／`(1,1)→6,1` —— **上限只随表达性移动、间隔只随焦虑移动**；`emoLeg=0` ⇒ N=1（硬闸）。
5. **`neg.md` ⑦**：8 条负控制全抛且点名（缺 `expressivity`／越界 `volatility=1.4`／级别「第四级」／缺强度／缺 `anxietyWeight`／缺 `timeLeg.span`／无断面／断面只给一半轴）；**正控制**：完整断面（affection 两根 ＋ `personaAxes.P1` ＋ `expressionAxes.E1`）不抛，读出 `{anx:0.33537, avo:0.1814, v:0.62, ex:0.71}`。
6. **`route.md` 附**：真断面（无 `initParams`）⇒ `GET /proactive` 200 `available:false` ＋点名缺口；构造的完整断面 ⇒ 真算（`阈值 2.057324、span 2`）并落盘校验通过。

## 三、门禁与既有判据（都是真跑）

- `tsc -p app/tsconfig.build.json` ⇒ 0 错；`check-layers.mjs --root .` ⇒ `violations: 0`／`LAYERS PASS`。
- `gate.mjs --all` ⇒ **七步全 PASS**：`S1 DEPS PASS 7/7`／`S2`／`S3 ROUTES PASS 38/38`／`S3b`／`S4 SMOKE PASS`（S4/S4b/S4c/S4d 四条路径）／`S5`／`S6`，末行 `GATE PASS`（`_tmp/b39/gate.log`）。
- `b33-self-act-check.mjs`（既有 self-act／proactive 检件）⇒ **17/17 PASS**；只改了它的取数：`RateMemory` 补两格分量、三次 `selfActLegsOf` 补 `axes`（旧断面没有 P1/E1 ⇒ 脚本按中点跑，只为量「腿在算」，不冒充产品读数；判据一条没放宽）。
- `check-fn.mjs` ⇒ `B39 READ PASS（失败 0 条）`；界对账 5 项与数据件 `bounds` 一致。

## 四、必须先说的一条：`ex`（E1）与 `v`（P1）**没有落盘宿主**

`exp_expressivity` 全仓**无写入方、无读取方**（`initParams` 只写 `personaAxes` P1–P5 与 `axes` S1–S8/P1–P5；`expressionAxes` 只活在 `preset-axis.json` 的定义里）；
`per_volatility`（P1）只在走过 `POST /init/profile` 的断面里才有。本工作区真断面两者都没有。
按纪律**不按 0.5 顶**：算式口与断面口**抛并点名**（⑦ 的负控制就是它）；产品入口退成两态——`/turn` 跳过这次打点并在 `gaps` 记一条、
`GET /proactive` 回 `available:false`、心跳/送达走既有「降级并写原因」路径，**不 500、不编数**。
⇒ **后果（如实报）**：这两个轴落盘之前，本工作区的产品侧主动表达率**算不出**（改前用的是常数）；
`/init/profile` 落 `personaAxes.P1` ＋ 落一份 `expressionAxes.E1` 之后自动恢复（正控制已证）。写盘宿主属另一单，本单**不代建**。

## 五、其它口径差异（先说，不擅自改）

1. **记忆的巩固级别在记录上仍无键**（`core/memory/field-hosts.ts:70-72` 已登记）：本单读口把**未分级按普通**（方案 §0.2「今天取 0 ⇒ 普通记忆＝24h 不动」）；`s_i` 取 `memory.entries[].arousal`（0–1 那套刻度；与资产 0–10 的换算仍缺）。
2. **`maxCandidates` 是行为改动**（方案 §0.2 已登记）：改前「任何人任何时刻 ≤4」，改后「平静（emoLeg=0）⇒ 1 条」，`N=4` 只落在 `emoLeg=0.8` 那一档。
3. `N` 与 `g` 都读 `anx`（方案 §4 反例 2 自陈「同一份证据算两次」的风险）：若开口闸也读 `anx`，需一起删项——本单未动闸。
4. `app/scripts/proactive.mjs`（原型脚本）仍按旧配置形状读 `app/runtime/proactive.json`（该文件不存在，本就不在门禁链上）：**本单没改它**，登记待处置。
