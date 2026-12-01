# 心云记忆 v2 · 交付状态（2026-12-01 · 给所有者一个人看的那一页）

> 看这一页就够：**做完了什么（带读数）／卡在哪（要你回什么）／你回完之后我怎么走**。
> 细节在 `docs/memory-v2-change-surface.md`（逐行清单＋执行纪录）、`docs/memory-v2-open-questions.md`（九条待裁定）、
> `docs/memory-v2-selfcheck-status.md`（老自检现状）。规格全文 `docs/memory-v2.md`。

## 一、一句话

**R1–R10 全部落地**（记录层／哈希链／提示词读法／按块开窗／词元评分／检索开关／块落库／整理改口径 v22／
投票机退役／插队一句话 steer／被想起加分），门禁现在是 **23 步**（`tsc 0` / `GATE PASS` / 负控 **NC-1…NC-22** 全 ok）。
检索按裁定开着；权重按裁定填成 6:1:3 并锁死四条不变量；真库 v6→v7 升级路径已用**生产数据**验过。

**所有者 2026-12-01 四条裁定**（逐字见 `app/data/memory-score.json:ownerRuling`）：
① 权重＝挂桩 ≫ 情绪、其余按次元重要度（已实现并锁死四条不变量；两个精度口径 `binary`／不封顶＝按你的「判了，我同意」）；
② **检索是设计的一部分，开**（已开，真机那条路已在门禁里验到读数）；
③ steer 照 DSH 做（**已做**：`POST /turn/steer` ＋ 页面不再锁输入，`gate S19` 断言原话进下一次调用）；
④ 剧本行时刻：我判断现在不做（收益依赖真要用 `types[]` 归时段，成本要改 §9.1 格式与 E2E 断言）——**仍等你需要时再说**；
⑤ 旧摘要：产品数据随便删 ⇒ 已随 R3 落地（提示词 v22 起 `summary` 一律空串，落库与校验都接受空串）。

## 二、做完了什么（每条都能自己跑出来）

| 批 | 落了什么 | 读数 | 门禁 |
|---|---|---|---|
| A0 | `core/memory/blockchain.ts`：块 `hash`＋`prevHash`、追加不可改、断链必红 | 22/22 | **S9** |
| A1 | `core/memory/record.ts`＋`adapters/memory-record-file.ts`：行式剧本（五类行）写 `app/runtime/records/<day>.md` | 49/49 | **S10** |
| A1·E2E | 冒烟**真跑一轮 `/turn`** 的产物被断言（五类行齐全、无批量重复、无空行） | 15/15 | **S16** |
| R6 | 思维链落料：`reasoning_content` 只进 `onReasoning`，**不进台词、不给用户看** | 17/17 | **S12** |
| C/R1 | 提示词读法换代：摘要行退场→块头行、**7 天滚动窗口**、先切窗后补断行 | 21/21 | **S11** |
| R8/R9p1 | `core/memory/recall-window.ts`：块键→该段**原句**，§七-2 预算 12 条/120 字 | 26/26 | **S13** |
| R9p2 | 按块开窗接进检索往返（块键分流、空块诚实回执、非块键不碰） | 16/16 | **S15** |
| R5p1/p2 | `core/memory/memory-score.ts`：§五 算式＋两个精度口径；**已接进整理链**（块里条目带 score） | 41/41 | **S14** |
| R7 | `handoff`／`propose_entry`／`propose_revision` 真发生时才留工作行（只记行、不发页面块） | 49/49 内 | **S10** |
| R8 | 检索切片**兼容 `event` 形**：真库 128 条里 82 条没有 `text`，改前进切片 **46**、改后 **128** | 12/12 | **S17** |
| R2 | 话题库 **v7** 追加 `blocks`：整理时按时段落块（条目带 ref/peg/score/tokens）、读盘**验链**、断链即抛 | 50/50 | **S18** |
| R3 | 整理改口径：提示词 **v22**（`summary` 一律空串）＋落库/校验/事实校验都接受空串；v19 保留可回退 | 41/41 内 | **S14** |
| R4 前置 | 三档遗忘 TTL 从 `tidy-vote.json` 迁到 `app/data/forget-ttl.json`（值没变）⇒ 将来删 tidy-vote 不会断遗忘逻辑 | h312 T1 | — |
| R10 | **插队一句话（steer）**：`core/steer.ts`＋`adapters/steer-bus.ts`＋`POST /turn/steer`；原话作为一条 user 消息进**下一次**模型调用（DSH 语义，不打断在飞的生成）；页面在她说的时候不再锁输入 | 18/18 | **S19** |
| R3×R4 | **端到端**：桩模型按 v22 只回空摘要 ⇒ 整理不抛、库里 `summary` 是空串、块带 score/tokens、链自洽 | 8/8 | **S21** |
| R2 | **真库 v6→v7 升级**：真库只读、副本上升级；**原句 90 句一条不丢**（第 17 轮那个数据丢失 bug 的真数据判据）、块落盘、真库 sha256 未变 | 11/11 | **S22** |
| §五·规则5 | **「命中算一次被想起加分」**：块不可改 ⇒ 次数记 `app/runtime/recall-hits.json`，读取时合成有效分 `base ＋ min(cap, perHit×次数)`；`perHit=0.05`／`cap=0.3`（数据件，团队构造·可调） | 41/41 内 | **S13** |
| R4 | `tidy-vote` 整体退役：模块 682 行 ＋ 数据件 ＋ 它那支自检全删；模型参数迁 `app/data/tidy-params.json`（值没变）；`runs≠1` ⇒ 明确拒绝 | — | 二十三步全绿 |

**真机读数**（`node app/scripts/preview-memory-prompt.mjs`，跑的是产品真库 `product/app/runtime/`）：

| 项 | 值 |
|---|---|
| 提示词记忆段字数（改前→改后） | 731 → **415** |
| 库里的时段块数 / 条目数 | 13 / 17 |
| 可回忆原料（原始记录） | **90 句 / 2991 字** |
| 按块回忆演示（`2026-11-28#晚上`） | 找到 **8 句 / 113 字**（排序口径 `time`；块的 score 已开始落，但真库还没跑过新整理） |
| 库里哈希块数 | 0（真库还没跑过 v7 整理；冒烟/h311 的副本里已经有块，读数见 S18） |

## 二·五、数据体检（2026-12-01，只读）

| 查什么 | 读数 | 处置 |
|---|---|---|
| 记忆库 `product/app/runtime/memory.json` | 128 条，其中 **82 条没有 `text`**（正文在 `event`） | **已修**：检索切片 46 → **128 条**（S17） |
| 同上：`tokens` | **8 条 `tokens: []`**（空数组 ⇒ 关键词永远打不中） | **已修**：空数组同缺字段⇒现抽（S17 T8） |
| 话题库 `topic-store.json`：条目引用的句子 | 12 处引用里 **3 处原文不在 `rawRecords`**（`2026-11-28#晚上#1/#9/#11`） | **没动**：回忆开窗遇到会记 gap 并跳过（行为已正确），但**数据本身有洞**；补数据＝改真库，等你点头 |
| 同上：乱码 | 真库 **0 条**（dev 副本有 1 条） | 已防护：含 `U+FFFD` 的句子跳过并记 gap（S13 T10） |
| 剧本 vs 归档 | `product/app/runtime` 是 Junction ⇒ 剧本随档案隔离，**不串台** | 已加断言（S10 T14） |

## 三、那三条的判定（2026-12-01 取证后结论：两条多余、一条**换做法**）

| # | 判定 | 证据 |
|---|---|---|
| ①·a 桩的面细分（`face`） | **多余，保持 `binary`** | `app/data/motifs.json` 的 faces 只有 `{id, name, poles, pegs, topic}`——**没有任何权重字段** ⇒ `face` 模式没有数据可喂，要喂就得我编一套面权重。而你的原话本就是二分的（「挂桩和不挂桩是最重要的」）。代码里那条 `face` 分支留着（改一个值就能开），但**现在开＝拿编的数排序**。 |
| ①·b 情绪封顶（`emotionCap`） | **完全无效果，保持 `null`** | 块的条目**没有 `arousal`**（`topic-store-file.ts:301` 明写：那是回合级读数、不是条目级）⇒ 情绪分量**恒 0** ⇒ 封顶封的是 0。真缺的是「条目级情绪读数」（新数据），不是这个开关。 |
| ④ 剧本行带时刻 | **原做法多余，但能力有意义 —— 建议换做法** | ④ 的唯一收益是让 `blocks[].types` 归到时段、块头右印真工具名。但**不必改 §9.1 格式**：`tryRecordToolLine({tool, atEpochSeconds})` **本来就带着时刻**——把工作行同时记一份机器可读的 side log（`app/runtime/tool-events.jsonl`），整理落块时按时段聚合即可。格式不动、E2E 断言不动、回退也简单。 |

> 结论：**不需要你再回这三条**。①·a／①·b 保持现状即可（代码里两条分支都在，将来有数据源时可开）；
> ④ 如果要「块头印真工具名」，我按 side log 做（不动剧本格式），你哪天需要就说一声。

## 三·五、还需要你回什么（只剩一件）

| # | 要你回什么 | 现状 |
|---|---|---|
| G6 | **H277 旧整理链已移入归档**（`app/src/core/memory/daypart-close-tidy.ts` 里那 341 行 ＋ 它那支自检），主树不再背死代码 | **已按你的「移入归档」办完**；归档件在 `docs/archive/memory-v2/`，要恢复照 README 贴回即可 |

> ③ steer **已做完**；`h312`／`h277` 已修绿；`h105` 已立卡 `t-mx47n303-dsqotd`（与本主线无关）。

## 四、接下来（不需要你回）

1. **真机验一轮**（要你在电脑前）：开着产品聊几轮，看 ①`app/runtime/topic-store.json` 新条目的 `summary` 是否空串（v22 生效）、
   ②`app/runtime/recall-hits.json` 是否出现计数（被想起加分生效）、③她说话时发一句看是否被插进下一次调用（steer 生效）。
2. 若你说 `face`／封顶 ⇒ 改一个数据件值 ＋ 重跑 S14（一分钟）。
3. 你说删 G6 ⇒ 删旧链 ＋ 把 h277 一并退休。

## 五、怎么自己验（照抄）

```bash
# 全量门禁（末行必须是 GATE PASS）
./product/desktop/runtime/node.exe app/scripts/gate.mjs
# 负控制（证明门禁能红）
./product/desktop/runtime/node.exe app/scripts/gate.mjs --neg-control
# 提示词改前/改后 ＋ 按块回忆的真库预览
./product/desktop/runtime/node.exe app/scripts/preview-memory-prompt.mjs
#   → _tmp/memory-preview/prompt-before-after.md
```

## 六、风险与回滚

- **没跑 `build-product`**：`product/` 仍是旧产物 ⇒ 真机行为**一个字没变**（我改的都是 `app/src` 与门禁/自检）。要上线再跑一次构建。
- **档案安全**：剧本落在 `app/runtime/records`，而 `product/app/runtime` 是目录联接（→ `product/archives/<id>/app/runtime`）⇒ 换档案时剧本跟着走，**不串台**（已加断言 T14）。
- **回滚**：所有新增件都是**新文件**＋少数几处 additive 接线（`ui-api.ts` 的剧本落盘与块头行、`retrieval-loop.ts` 的可选 `blockRecall`、`reply.ts` 的 `onReasoning` 透传、`handoff-wire`／`scribe-wire` 的各一行）。要退回：删新文件＋去掉那几处 `...(...)` 展开即可，数据结构一个没改。
- **数据一个没动**：没有改写真库任何文件（预览脚本只读）。

## 七、看板状态

设计卡 `t-mx2tu5jw-m0pn3q`：**in_review**（v17）。done 只能由你点；我没有动过 done，也没有动过 backlog 以外的任何卡。
