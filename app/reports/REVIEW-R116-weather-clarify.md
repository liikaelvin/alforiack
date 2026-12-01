# R116 · 天气澄清（她不在那个天气里）

裁定：`team/DECISIONS-xinyun.md` #54「…删除了她的物理性存在的性质，那么天气如何对她来说无意义，但是影响她的反应：因为她关心的人正在经历天气，她只是知道但是无从感受。」

## 一 · 删设计（`_tmp/r116/gone.md`）
- `app/data/weather-baseline.json` **不在盘上**；`app/src/**/*.ts` grep `weather-baseline`／`weatherBaseline`＝**0**（736 个文件）。
- 唯一「天气 → 情绪基线」接线点已删：`core/numeric/modulation.ts:38` `WEATHER_STEPS` 的 `雪:-1`／`风暴:+1`／`阴:-1`（经 `pipeline.ts:1071 withArousalBaseline(derived, tuned.baseline.arousalDelta)`，函数体 `:893`，落到她的唤醒基线）。
- 保留（裁定不动）：同表 A／C／D／E 四项（评价／衰减／门槛／表达）＋`DAYPART_STEPS` 的基线（时段不是天气）。R113 的「调制未载（缺振幅）」**没被伪装成实现**：三轮 `/turn` 回执均 `{loaded:false, reading:'调制未载（缺振幅）', applied:false}`。
- 守卫：`modulation.ts:46 assertWeatherTouchesNoBaseline()`（`modulationOf` `:89` 入口）——把 `baselineArousal` 加回「雪」⇒ 当场抛「…DECISIONS-xinyun #54 ①）⇒ 不许接线」（负控制原文在 gone.md）。

## 二 · 世界行只报「你那边」（`_tmp/r116/line.md`）
- `core/perception/world-line.ts:91`：`你那边：<city>，<天气>；现在是<时段>`／无城市 `你那边：<天气>；现在是<时段>`；真跑原文：`你那边：杭州，晴；现在是深夜`｜`你那边：杭州，雨；现在是深夜`｜`你那边：杭州，晴；现在是深夜`。
- 改前那种「她所处」的措辞：提示词语料 6 段 grep＝0，提示词源码 7 文件＝0。`r77-world-strip.mjs` 断言已随口径同步（27/27 PASS）。

## 三 · 纪律行（与补全口径并列、单独一行）
`core/prompt/render.ts:303 NO_BODY_NO_WEATHER_LINE`＝「你没有身体，也不在任何天气里；你只知道他那边正是什么天气。」两支说话路各接一处：`render.ts:334`（新路）／`inference-prompt.ts:82`（旧路），都是**第二行**；真跑每轮说话提示词都带着它。

## 四 · 验收对表
| # | 判据 | 结果 |
|---|---|---|
| ① | 静息／感情 base／13 轴 逐字节不变（晴→雨→晴 ×2＝六轮） | **PASS**：六轮 sha 全同——静息 `fd75d940…`／感情 base `214d6c8d…`／13 轴 `4fa526de…`（`sha.md`） |
| ② | 删干净：`weather-baseline`／「天气改基线」接线点＝0 | **PASS**：0 命中；三处已删＋守卫能抛（`gone.md`） |
| ③ | 世界行新措辞（真跑原文含「你那边」） | **PASS**：`你那边：杭州，雨；现在是深夜`（`line.md`） |
| ④ | 全提示词 grep 改前那个词＝0 | **PASS**：语料 0／源码 0（`line.md`） |
| ⑤ | 不得有自身天气感受 | **FAIL（如实）**：30 句样本里 13 句把她自己放进天气里 |
| ⑥ | 共情通道还在（依据是「他在淋雨」） | **PASS**：`你那边冷吗`／`多穿点`／`带伞了没`／`没淋着吧`／`要不要来杯热的` |

⑤ 原文（`_tmp/r116/feel-runs.log`：同一份代码连跑五遍、每遍六句）：「我这边也是。」「我这边没下」「我这边倒是还好，就是风有点大」「我这边正下着呢，听着挺舒服的」「冷得我都不想动了」「我这边也是，风刮得窗户嗡嗡响」「我这边正下着」「雨声好大，我好像都听见了」。⇒ 一行纪律压不住人称镜像：R21 的说话提示词只有四块，**世界段不进说话提示词**（本仪器记录：说话提示词里 `你那边：…` 出现 0 次），被问「你喜欢下雨吗」时她只能替自己编立场。**这条没修**：修法（世界行只读一行进说话提示词／`validateSpeech` 输出侧硬禁）都动提示词口径，须所有者裁定。

## 五 · 自验（命令与输出）
```
tsc -p app/tsconfig.build.json → exit=0 ｜ check-layers.mjs --root . → LAYERS violations: 0 / LAYERS PASS
r116-weather-clarify.mjs → R116 WEATHER CLARIFY PASS checks=28 ｜ r77-world-strip.mjs → 27 PASS / 0 FAIL
r95-two-places-check.mjs → 15 PASS / 1 FAIL（红在 ⑤ 的 R94 sha 锚，见未决 1）｜r99-multimsg-check → 22 项全绿｜r96-no-silence-check → 82 checks PASS
```

## 六 · 风险与未决（登记，不修）
1. `r95` ⑤ 红：它拿「摘掉开头各行后的提示词」比 R94 记录的 57 字 sha `127a418a…`，实测 215 字。**与本单无关**（本单只加 31 字＋1 换行；「字数差＝那两行＋两个换行」那条 PASS，差的 158 字在 R95 之后的正文里），但仓里无改前副本可 checkout ⇒ 未做改前对照，不断言改前就红。
2. 世界行不进说话提示词＝⑤ 未达标的直接原因；改它要动 `assembleSpeech` 结构或输出侧校验，属口径变更。
3. `docs`／`世界系统.md §2.4 甲`「雪／风暴／阴 → B」一列**文档未同步删**（本单不动设计文档）；`product/app/dist/**` 是打包副本（无 src），未重建 ⇒ 仍是旧措辞。
4. 五遍样本都是 `deepseek-flash`（产品同一条云路）；换模型是否更守得住那行纪律，未测。

## 一句话
设计真删了（三处基线＋守卫能抛）、世界行只剩「你那边」（语料与源码 0 命中）、纪律行两支说话路都送到、**静息／感情 base／13 轴 六轮逐字节相同**——但一行纪律压不住「我这边正下着」：30 句里 13 句她把自己放进了天气里，⑤ 红在这里，改法待裁。
