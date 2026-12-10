# 规格 · 情绪 v5（十维 · 评价八数 · 加「舒缓」）

**立件**：run「H206 · 第十维舒缓」（2026-11-10）。**性质**：产品规格，把所有者裁定落成可机检口径；解释权在所有者。
**所有者裁定（逐字）**：「加第十维『舒缓』」。依据（实测）：教师在我们 2,907 条里给 `joy` 非零的 59 条，**绝大多数是「事成了／担子卸下」**（「忙完了，今天顺」「第二版过了」「架子搭完了」），而不是「得到／被肯定」——**两类混在一维里，模型学不纯**（`joy` 非零命中只 0.46）。

## 1 · 十维

| # | 维 | id | 性质 | 更新 |
|---|---|---|---|---|
| 1–6 | 喜／悲／接纳／厌恶／恐惧／怒 | `emo_joy` `emo_sadness` `emo_acceptance` `emo_disgust` `emo_fear` `emo_anger` | 持续 | 前五维 `level += d_x × coeff`（接纳见 §5） |
| 7 | 惊讶 | `emo_surprise` | **瞬时** | 只写当轮字段，不累积 |
| 8 | **舒缓** | `emo_relief` | 持续 | `level += d_relief × coeff`，clamp 0–1 |
| 9–10 | 趋近／疏离 | `emo_approach` `emo_distance` | 持续 | **不由八数拉动**（不在 `PULL_PAIRS`） |

- 权威顺序与 id：`app/src/core/emotion10.ts:EMOTION10`（`emo_relief` 插在 `emo_surprise` 之后）；值域 0–1：`emotion10.ts:LEVEL_RANGE`；拉动配对：`emotion10.ts:PULL_PAIRS`（六对）。
- 九维件 `app/src/core/emotion9.ts` **保留不动**（回退用）；`emotion10.ts` 从它复制改造，只加一维与一条配对。
- `EMOTION_DIMENSIONS`（`app/src/core/numeric/approved-config.ts:17-30`）加 `emo_relief`；`app/data/parameters.json` 加 `emo_relief`（index 17，**团队保底·待所有者裁**：值取既有 72 格情绪静息值的中位数 **0.5**）。

## 2 · 舒缓的定义（正面表述）

**一件压着的事过去了、担子卸下了、可以松一口气。**
**它不表示高兴**——高兴是「得到／确认了想要的东西」或「被肯定」。两者可以同时出现，但是两件事，各给各的数。

### 分界例句对照（两句）

| 原句 | 为什么是舒缓 | 为什么是高兴 |
|---|---|---|
| 「第二版过了，终于不用再改」 | 压着的事过去了、担子卸下了 ⇒ `d_relief 0.6` | **不是**「得到／被肯定」⇒ `d_joy 0` |
| 「评审过了，还夸我做得细」 | 顺带也松口气 ⇒ `d_relief 0.2` | 被肯定 ⇒ `d_joy 0.6` |

三条判据（可机检的分界约定）：
1. 「事成了」但没有任何人给肯定 ⇒ **只** `d_relief`；
2. 有明确的肯定／得到（夸奖、通过了想要的、拿到想要的）⇒ **`d_joy` 为主**，`d_relief` 至多为辅；
3. 「还没过去、只是暂时不想」⇒ 既不给 `d_relief` 也不给 `d_joy`（不是卸下，是回避）。

## 3 · 编码器输出 8 个数

`{d_joy, d_sadness, d_acceptance, d_disgust, d_fear, d_anger, d_relief, surprise}`

- 七个推动量 −1…+1（0＝没被推，负＝往回推）；`d_relief` 为**新增**（第八个维度对应的那个 Δ）。
- `surprise` 0…1 **瞬时**、不带好坏；`null`＝判不了，**不补 0**。
- 提示词：`prompts/emotion.v3.md`（只给一句话、无上下文、`max_tokens≥2000`）。

## 4 · 唤醒（**舒缓不进唤醒**）

`emo_arousal = max(emo_fear, emo_anger, surprise)`（2026-11-10 所有者修正，v5 不改）。
- 舒缓是**降下来**，不是被激活 ⇒ `AROUSAL_DIMENSIONS = ['emo_fear','emo_anger']`，**不含 `emo_relief`**（`emotion10.ts:AROUSAL_DIMENSIONS`）。
- 惊讶只取当轮值（`instantSurprise !== null` 时计入；`null` 不按 0 顶）。

## 5 · 接纳／趋近／疏离（不变）

三者仍由**感情状态＋当前情绪**算，算式与 v4 逐字相同（`emotion10.ts:acceptanceOf/approachOf/distanceOf`，系数 `ACCEPTANCE_COEFFS`／`APPROACH_COEFFS`／`DISTANCE_COEFFS`）：
- 接纳 `= clamp01(0.5·aff_intimacy + 0.3·aff_trust + 0.2·(emo_joy − emo_anger))`；
- 趋近 `= clamp01(0.5·aff_intimacy + 0.3·emo_joy + 0.2·aff_attach_anx)`；
- 疏离 `= clamp01(0.4·emo_anger + 0.35·emo_disgust + 0.15·emo_fear − 0.1·aff_intimacy)`；
- **舒缓不进这三条算式**（松了口气不改变"愿不愿不设防／想不想靠近"）。

## 6 · 与 H192 的口径交叉（**团队构造 · 待所有者裁**，如实登记）

派单的八数清单含 `d_acceptance`，而仓内 **H192** 已定「`d_acceptance` 不是句子推动维，是关系向度」，并由 `core/appraisal-delta.ts:31,85-89` **对该键抛错点名**。因此：

- **编码器提示词（离线重标）**：按派单给八键（含 `d_acceptance`），见 `prompts/emotion.v3.md`；
- **运行时的 `applyDelta`**：推动维为**六个**（`d_joy/d_sadness/d_disgust/d_fear/d_anger/d_relief`），接纳由 `acceptanceOf` 算（派单 §5 也是这个口径）；
- 两者要不要统一（恢复七推动／把 `d_acceptance` 加回评价层），**由所有者一次裁定**；裁定前运行链路一律走 `emotion9.ts`，`emotion10.ts` 只落地不动调用点。

## 7 · 不改

- 意群层、遗忘曲线（`numeric/window-drift.ts` 的算式）；
- `core/appraisal-delta.ts` 的六数键集与退役键抛错（H192 判据仍绿）；
- `core/emotion9.ts`（**不删**，回退用）。

## 8 · 验收（可机检，读数见 `app/reports/h206-relief-dim.md`）

1. `tsc -p app/tsconfig.build.json` 与 `check-layers.mjs --root .` 均 **exit 0**；
2. 重标 2,907 条，解析成功率 ≥99%；
3. `d_relief` 非零占比落在 **5%–40%**（给数）；
4. 分界抽样：从「旧 `joy` 非零」的 59 条里抽 15 条，贴「原句 → 新标签 `joy`／`relief`」；
5. `arousalOf`／接纳／趋近／疏离 的既有判据仍绿；
6. `emotion9.ts` 未删、未改。
