# 记忆架构 v3 · 规格（H176）

出处：**本 run 简报（H176）所有者逐字**——「情景是事件的容器…事件被包含在情景内」「事件边界就是情景内的启承转，不一定有合：没合上就是期待」「事件有时效性，停留在当前情景，之后跨情景依靠话题」「话题线干了两件事：事件关联，期待牵线」「不是整体切分，是流式切分」「事件的切分关键在于下一次的启不在当前事件的合」。
仓内检索不到这段原文（复核件 §2.5 已核，grep 0 命中）⇒ 本规格不伪造行号引用。
实现：`app/src/core/subconscious/event-segmenter.ts`（切分器）、`model.ts`（类型与断言）、`app/scripts/h176-arch-v3-stream-check.mjs`（仪器）。
读盘前必读：`_tmp/h176/preregistration.md`（跑数前登记）＋本件 §6（改判据后复测记录）。

## 1. 五层结构

| # | 层 | 单位 | 归属 | 出处 |
|---|---|---|---|---|
| L1 | 细节层 | 原句（`Detail`） | 一个情景 | `team/memory-v2-structure.md` §一「保存单位＝原文」 |
| L2 | 意群层 | 句内片段（`SenseGroup`） | 一句 | `model.ts:assertSenseGroup`（本单**不改**） |
| L3 | 情景层 | 云（`Scene`，间隔 > 2400 s 或跨日断开） | — | `scene-scope.ts:SCENE_GAP_SECONDS`／`decideSceneOpen` |
| L4 | **事件层（v3 新增）** | `Event`：情景内由「启」开、由下一个「启」关 | **一个情景（硬约束）** | 简报「情景是事件的容器」 |
| L5 | **期待／话题层（v3 新增）** | `Expectation`（没合上的事件）→ 挂 `Topic.expectationIds` | 事件 → 话题（跨情景靠话题） | 简报「没合上就是期待」「话题线…期待牵线」 |

「五层」＝团队枚举（Q4 未裁）：L1→L2→L3→L4→L5，逐层派生、不可反向写。L4/L5 **不替换** L1–L3。

## 2. 流式状态机（逐句推进，不做事后批量切）

```
push(s):
  ① 情景断（s.sceneId ≠ cur.sceneId）   ⇒ closeEvent(); cur = null
  ② cur 为空：s 是「启」 ⇒ openEvent(s)；否则攒进 residual（H170 残留）
  ③ s 不是「启」                        ⇒ append(cur, s)      // 承／转都算；「转」不切分
  ④ s 是「启」且 cur 未见过「合」        ⇒ append(cur, s)      // 事件还没合上
  ⑤ s 是「启」且 cur 见过「合」：
       同对象／同承诺／同话题（或取不到键）⇒ append(cur, s)    // 追问／补充
       否则                              ⇒ closeEvent(); openEvent(s)   // **唯一的边界**
closeEvent(): state = 期间见过「合」? closed : open
              open ⇒ 生成 Expectation（text＝事件内最后一条「启」句原文；topicId 暂 null）
              单句事件 ⇒ 并回同情景上一事件／暂存待下一事件承接／保留
```

要点：**「合」不是边界，只是 `Event.state` 的标记**；「转」不切分（段内状态变化）；切分只由**下一个启**触发。
状态全在 `cur` 里增量维护：`seenHe`／`objectNouns`／`promiseTriggers`／`topicKey`／`sentenceIds`；推进只读已见句子（判据①）。

## 3. 字段

**`Event`**（`model.ts:assertEvent`，逐字段校验后冻结）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | 非空串 | 由切分器按 `ev-<sceneId>-<seq>` 生成（**不取随机、不取时钟**） |
| `sceneId` | 非空串 | **硬校验**：`sentenceIds` 里每一句的情景都必须等于它（`assertEvent(value, sceneIdOf)` 逐句断言） |
| `sentenceIds` | 非空串数组、不重复 | 本事件覆盖的句子，按出现序 |
| `state` | `open` \| `closed` | 期间见过「合」⇒ `closed`，否则 `open` |
| `startAt` / `endAt` | 有限数 | 首句／末句的 epoch 秒（调用方给，本件不取时钟） |
| `topicKey` | 非空串 \| `null` | 首句首枚内容名词；取不到 ⇒ `null`（期待先挂事件） |

**`Expectation`**（`assertExpectation`）：`id`／`eventId`（必填：没合上是事件的性质）／`topicId`（挂到话题；无话题 ⇒ `null`）／`text`（该事件最后一条「启」句原文，不改写）／`sentenceIds`／`at`。

**`Topic`** 新增**可选**键 `expectationIds: readonly string[]`（加进 `TOPIC_OPTIONAL_KEYS`）⇒ 旧话题（8 键）读盘不抛。
**`Store`** 新增**可选**键 `events`／`expectations`（加进 `STORE_OPTIONAL_KEYS`，`storeEvents`／`storeExpectations` 归一到冻结空表，`frozenStore` **缺键就仍缺**）⇒ 旧库形状逐字不变。

## 4. 与旧三层的关系与作废声明

| 实体 | 粒度 | 状态 | 本单处置 |
|---|---|---|---|
| v3 `Event`（本件） | 情景内、流式、带 `state` | **新增** | 只落类型／切分器／仪器，**不接产品链** |
| 整句层「事件点」（`event-points.ts` H168–H170） | 云内链＝事件，模板成句 | 在用（`turn-write.ts:214`、`sleep-settle.ts:46`、`topic-sleep.ts:56`） | **一行不改、不替换**：两者并存，关系待所有者裁（Q1） |
| 情景（`scene-scope.ts`） | 云 | 在用 | 只读：切分器的 `sceneId` **由调用方给**，切分器不自算情景 |
| 话题（`topic-index.ts`／`topic-sleep.ts`） | 跨情景指向 | 在用 | 只加可选键 `expectationIds`，判定逻辑不动 |

**作废声明**：本单**不作废任何旧层**。v3 事件层目前**未接线**（无消费者），不改变现有产品链的读／写路径。

## 5. 标记表（集中一处：`event-segmenter.ts:EVENT_MARK_TABLES`）

| 用途 | 表 | 源 |
|---|---|---|
| 「启」 | `Q`、`PROMISE` | `event-points.ts:EVENT_EDGE_TABLES`（H163 冻结件，sha256 `c7c5951c…47ab`），**值 import 不复制** |
| 「合」 | `AGREE`、`SAME`、`NEG`、`DONE` | 同上 |
| **不作「合」** | `BROKEN` | 它在 H163 是**边**的判定类型（须前一条先命中 `PROMISE`）；作句级标记会误命中「今晚」「晚安」 |

**团队保底·待所有者裁**（三条）：
1. 「启＝Q∪PROMISE、合＝AGREE∪SAME∪NEG∪DONE」的归类是团队对 H163 冻结表的沿用，所有者未逐字裁过 v3 的启合表；
2. `BROKEN` 排除（理由如上，实测它把 `h129-2591`「…不认今晚的话…」误判成合，该事件因此拿不到期待）；
3. 「含『晚安』的句子不作启」：全库含「晚安」164 句里 **31 句**自身命中启表（多为「明天」），不排除则判据③必红。

## 6. 改判据后复测记录（照报，不隐）

初次登记（`_tmp/h176/preregistration.md`）后按登记规则实跑，读数落在带外；三次订正均**只改结构判据、未改任何数值门限**，且每次都有出处：

| 版本 | 改动与依据 | 事件数 | 单句 | 期待 | 窗口 |
|---|---|---|---|---|---|
| V1 登记版 | 启-only? 否（惰性开）；合＝五表（含 `BROKEN`） | 1335 | 8.09% | 572 | 4 事件／**0 期待** |
| V2 | ①事件只由「启」开（简报「事件的切分…下一次的启」）；②边界加「cur 已见合」门（所有者原话「下一次的启不在当前事件的**合**」）；③`BROKEN` 排除（§5）；④期待取**最后**一条启句 | 671 | 7.75% | 296 | 3／2 ✓ |
| V3 | 单句事件暂存、由同情景下一个事件承接（H170 裁定原话是「并进本云**幸存的多成员事件**」，方向未定死） | 668 | 7.34% | 293 | 3／2 ✓ |
| V4 **定稿** | 情景开头「启」之前的承／转句作残留、并入本情景第一个事件（H170「残留并入」同款） | **685** | **2.92%** | 261 | 3／2 ✓ |

V1 两条红（事件 1335 > 800、单句 8.09% > 5%）与 V2 一条红（7.75%）都按纪律照报；V4 才落带。

## 7. 未决项（无权裁定）

- **Q1**：v3 `Event` 与 H168 整句层「事件点」是替代还是并存、作废哪一层（本单按「并存、不替换」处置）；
- **Q2**：§5 三条团队保底是否获所有者认可；
- **Q3**：「同对象／同承诺／同话题」的具体键由团队自选（内容名词取 `nounFormsOf`、承诺取 `PROMISE` 首个触发片段）；
- **Q4**：「五层」的具体枚举（§1 是团队枚举，非所有者裁定）；
- **Q5**：期待里 `topicId` 目前恒 `null`（话题线未接线），「期待牵线」待话题层接上后再落。
