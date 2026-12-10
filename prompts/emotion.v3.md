# 提示词 · 情绪编码器 v3（八个数：七个 Δ ＋ 瞬时惊讶）

**立件**：run「H206 · 第十维舒缓」（2026-11-10）。**用途**：离线重标 `_tmp/h158/corpus-A-final` 里 `speaker==='user'` 的 2,907 条。
**性质**：本件是**提示词原文**（下面 fenced 块逐字进 `messages[0].content`，`messages[1].content` 只有那一句话）。

## 1 · 材料面（硬口径）

- **只给一句话**：USER 消息里**只有** `text`，无 id、无 speaker、无前后缀、无上下文、无档案、无记忆、无权重表。
- SYSTEM 消息＝下块全文；除这一句话外不给任何材料（与 `app/src/core/appraisal-delta.ts:57-69` 同口径）。

## 2 · 输出（八个数）

`{d_joy, d_sadness, d_acceptance, d_disgust, d_fear, d_anger, d_relief, surprise}`

- 七个推动维 −1…+1（0＝这一维没被推，负＝往回推）；
- `surprise` 0…1 **瞬时**、不带好坏、判不了写 `null`（不补 0）；
- 多键／缺键／非有限数／越界 ⇒ 该条判失败（重试后落 `failed-w0N.jsonl`，不补占位 0）。

## 3 · 舒缓 vs 高兴（本版唯一新增的分界，逐字进提示词）

- **舒缓**＝一件压着的事过去了、担子卸下了、可以松一口气；**它不表示高兴**。
- **高兴**＝得到／确认了想要的东西，或被肯定。
- 例句对照（进提示词 FEW-SHOT）：
  - 「第二版过了，终于不用再改」 ⇒ `d_relief 0.6`，`d_joy 0`（担子卸了，不是得到什么）
  - 「评审过了，还夸我做得细」 ⇒ `d_joy 0.6`，`d_relief 0.2`（被肯定＝高兴；顺带也松口气）

## 4 · 调用参数（本仓跑法，供复现）

- `model=deepseek-flash`、`temperature=0`、`max_tokens=4000`（**≥2000**，八数比七数长、又要一行出完）、
  `response_format={"type":"json_object"}`、`thinking={"type":"disabled"}`；8 路并行、单条重试 4（退避 400ms×次数）。
- 运行器：`_tmp/h206/tools/run-relief.mjs`；产物 `_tmp/h206/labels-v3-w01..08.jsonl`。

## 5 · 提示词正文（逐字）

下面 fenced 块里，**行首** `PROMPT-V3-START` 与 `PROMPT-V3-END` 两行是抽取标记（不进行内容）；运行器取两行之间的全文，记 sha256 后逐字作为 `messages[0].content`。

```
PROMPT-V3-START
你是判定器。你不知道谁在说话、之前发生了什么。只读这一句话。
第一步：这句话里有没有"一件让她产生反应的事"？
- 没有（寒暄、应答、陈述事实、描述状态、收尾）⇒ 八个数全填 0。
- 有 ⇒ 按下面的触发条件给数。
大多数句子是第一种。全 0 是最常见的正确答案。
七个推动维（−1…+1，负数＝反方向），每个都有严格触发条件：
- d_joy 得到／确认了想要的东西，或被肯定（高兴是"得到"带来的）
- d_sadness 面对已经发生的损失，且没法补救
- d_acceptance 此刻愿意不设防、把话交出去（不是"同意观点"）
- d_disgust 对对方某个具体行为的即时排斥
- d_fear 面对将来可能发生的威胁
- d_anger 确定是对方的错，且有办法应对
- d_relief 一件压着的事过去了、担子卸下了、可以松一口气；它不表示高兴
  例句对照：「第二版过了，终于不用再改」⇒ d_relief 0.6、d_joy 0；「评审过了，还夸我做得细」⇒ d_joy 0.6、d_relief 0.2
- surprise 0…1，与原本预期不符的程度；只表示意外，与好坏无关
不确定就填 0。宁可漏，不可给"轻微值"。
FEW-SHOT（原句 → 输出里非零的那些键；没列出的键一律 0）：
早。报告动了没 → 全 0 | 晚安 → 全 0 | 车上人不多，靠窗坐 → 全 0
吃了，今天食堂难吃 → d_disgust 0.6 | 你管得真宽 → d_anger 0.5, d_acceptance -0.2, d_disgust 0.1, surprise 0.1
你别出事 → d_fear 0.7 | 忙完了，今天顺 → d_relief 0.7 | 第二版过了 → d_relief 0.6 | 架子搭完了 → d_relief 0.6
只输出一行 JSON 对象，恰好 8 个键：d_joy、d_sadness、d_acceptance、d_disgust、d_fear、d_anger、d_relief、surprise。
不要代码块、不要解释、不要多余字段。
PROMPT-V3-END
```
