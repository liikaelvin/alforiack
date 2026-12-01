# REVIEW-B28 · 空闲循环（复用总提示词，只换"用户原话"那一格）

日期：2026-11-23（团队自验；**不是**所有者验收） · 判据件：`app/scripts/b28-idle-struct.mjs`（14/14 PASS，指纹 `ead0005074cf9e6f`）

## 一、结构（第一判据）：不是第二份系统提示词

- 新件 `app/src/core/idle/prompt.ts`：`idleSpeechOf`／`idleSpeechPairOf`／`idleSpeechFactoryOf`。
  拼装口**只有** `core/prompt/render.ts:renderPrompt(…,'speech',…)`（内部 `assembleSpeech`→`speechPromptOf`）；
  本件只把材料的 `sentence` 槽（＝他的原话）换成"那一格"，其余材料原样、头部不重写。
- 两侧指纹（同一份材料／同一 ctx，`_tmp/b28/struct.md` ①-a）：平时 sha256 `dc4e70c9…4b115`（569 字）／空闲 `dfb51e03…3ac85c`（1207 字）。
- 逐行 diff **只有一个 hunk**（前缀 9 行＋后缀 6 行全等）：删去＝`我回来了，今天有点累。`，加上＝§一 逐字（649 字，sha256 `c8018b3d…62c81`）。
  最强一条：`idleSystem.replace(§一, 他的原话) === normalSystem` ⇒ true（换回去逐字相同）。
- 位置：她此刻 offset 281 ＜ 那一格 315 ＜ 输出要求 1050 ⇒ 是第 ③ 块，不是末尾追加；两段开头同为 `SPEECH_HEAD_LINES` 六行。
- 负控：材料 `emotion` 加一句 ⇒ 不再是"只差一格"（− 段 ≠ 他的原话），且空闲 sha 变 ⇒ 仪器能看见别处。

## 二、循环：`cycle.ts` 每次迭代"那一格 → 总提示词"

- `IdleCycleDeps.speech?(cell, index)`（现成实现 `idleSpeechFactoryOf`）＋ `ask(cell, speech?)`；
  `IdleIteration` 新增 `system: string|null`（＝总提示词全文；没接 `speech` 时为 `null`）。
- 第一次迭代前 20 行（`_tmp/b28/loop.md` ②-a）：六行纪律 → 她此刻／她和他之间 → §一 逐字（回顾＋候选清单）→ 输出要求。
- `none` ⇒ 1 次 ask 即止；`message` ⇒ 真执行 2 条后**再问一次**（第二次那一格＝§二 逐字，仍挂在总提示词里，sha `e21af999…`）。
- 上限：连说"还要" ⇒ 迭代 4 次、真问 4 次，第 5 次被拒；回执原文「不再问「还要做点什么吗」：本轮已达上限 4 次（第 5 次被拒）」。

## 三、四份读数（`_tmp/b28/`）

| 读数 | 内容 | 关键读数 |
|---|---|---|
| `struct.md` | ① 结构：两侧 sha、唯一 hunk 的逐行 diff、位置、负控 | 5/5 PASS |
| `loop.md` | ② 第一次迭代前 20 行／none 即止／说要再问 ③ 上限 | 4/4 PASS |
| `disk.md` | ④ 真写盘：2 条消息 → `turns/` 2 个轮档 `origin:'idle'`，原文回读一致；日记 → 日记库 0→1、`turns/` 2→2 | 2/2 PASS |
| `expect.md` | ⑤ 2 条悬着按到期升序（早的在前）、无维名/原始数；缺件与空账本都回「还没有在等什么」 ⑥ none 不被追问 | 3/3 PASS |

## 四、门禁（真跑，原文末行）

- `tsc -p app/tsconfig.build.json` ⇒ exit 0（无输出）
- `check-layers.mjs --root .` ⇒ `LAYERS violations: 0` / `LAYERS PASS`
- `gate.mjs` ⇒ S1–S6 全 `PASS exit 0` / 末行 `GATE PASS`
- 回归：B-27 的判据件仍 16/16 PASS（`B27 CHECK PASS`）——`ask(prompt)` 老签名没破。

## 五、登记（不是所有者裁定）

- 材料是**夹具**：装配侧真正的材料接线在 B-27 的 `adapters/idle-wire.ts`／后续接线单，本单只判"结构＝只差一格"，不判材料真假。
- `_tmp/b28/**` 是运行目录（`_tmp/b28/runtime/**`），未动 `app/runtime/**`、未动 `~/.dsh`。

**一句话**：空闲提示词现在就是平时那份说话提示词，只把"用户原话"那一格换成了 §一／§二 的逐字件（diff 一个 hunk、换回去逐字相同），循环跑起来仍是 4 次上限、真写盘 `origin:'idle'`、日记不进痕迹。
