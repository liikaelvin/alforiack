# 心云记忆 v2 · 待裁定清单（卡住的三件事 ＋ 两件小事）

> 写于 2026-12-01。所有者不在电脑前时，我按「不发明数字、不擅自打开会改行为/成本的开关」推进，
> 于是 v2 剩下的活有四成卡在下面这几句上。每条都给：现状 → 影响 → 我的建议 → **需要你回的一句话**。
>
> 已落地部分见 `docs/memory-v2-change-surface.md` 顶部「执行纪录」；规格全文 `docs/memory-v2.md`。

## 一、三件**卡住**的事

### ① 打分权重 —— **已裁定，只剩两个精度口径**

**所有者 2026-12-01 裁定**（逐字存 `app/data/memory-score.json:ownerRuling`）：
挂桩/不挂桩最重要、情绪是加分项、其余按次元重要程度排。

**已落地**：`w1:w2:w3 = 6:1:3`，并把裁定翻成四条**门禁断言**（`check-memory-score.mjs` T7，35/35）：
挂桩最低分 > 不挂桩最高分（`w1 > w2+w3`）、情绪能加但不翻档（`0 < w2 < w3`）、同档按 token 单调、刻度无关。

**两个精度口径（两种都已实现，改数据件一个值即可，不用改代码）**：

| 口径 | 可选值 | 现状 | 含义 |
|---|---|---|---|
| `pegGranularity` | `binary`（现选）／`face` | binary | binary＝挂了桩就 1.0；face＝再按桩面/桩分量细分（F01 与 F12 不再同分） |
| `emotionCap` | `null`（现选）／`0..1` 的数 | null | null＝情绪不封顶（最大贡献 10%）；给个数＝封顶（想「只在平手时裁决」就压到 0.05） |

- **需要你回（可选）**：要细分就说「face」；要给情绪封顶就说个上限。不回就按 binary／不封顶跑。

### ② 检索要不要在**真机**上打开 —— **已裁定：开，已开**

**所有者 2026-12-01 裁定逐字**：「检索本就是设计的一部分。况且多一次调用省掉的是上下文越来越长的成本和保证模型专注力，设计本身就要这个。」

**已落地**：
- 真入口 `cli/serve.ts` 与冒烟 `app/scripts/smoke-chain.mjs` 都给了 `retrievalLoop: {}`；
- **门禁里验到读数**：S4 冒烟真跑一轮 `/turn` 打 `[5b] 检索循环读数：decision=model need=false queries=[] modelCalls=1 hitIds=[] outcome=not-requested`；
- 冒烟里加了**硬断言**：`/turn` 响应没有 `readings.retrievalLoop` 就抛红（谁关了它，S4 立刻红）；
- 记忆切片已兼容 `event` 形（真库 128 条全部进切片，R8）；按块回忆已接通（R9-part2）。
- 读数去处：`/turn` 响应的 `readings.retrievalLoop.{decision,need,queries,modelCalls,hitIds,outcome}`。

### ③ `interrupt`（回忆中插一句话）要不要现在做

- **现状**：`team/ui/chat.html:922` 逐字写着「还没发完时进来的一律拒收（不排队、不插话）」；
  §10.7／§10.8 要求改成 **DSH 的 steer**：回忆进行中她可以被一句话打断/改向。
- **影响**：这不止是页面文案——要后端在一轮生成中**接收并插入**一条用户消息（现在的 `/turn` 是
  整轮请求-响应）。做完才有「她可以一直陷在回忆里、你随时能插一句」的体验。
- **建议**：单独一单做（它跟记忆 v2 的数据层已经解耦了，可以并行）。
- **需要你回**：一句「现在做」或「等记忆 v2 全绿再说」。

## 二、两件**不卡**但你可能想一起定的小事

### ④ R7 缺口：三个工具里已补两个，`worker.dispatch` 尚不存在

`emitToolBlock` 全仓只有 `memory.tidy` 两个调用点。**2026-12-01 已补**（只记行、不发页面块：

`adapters/memory-record-file.ts:tryRecordToolLine`）：

- `handoff`：`adapters/handoff-wire.ts` 门铃**真收下**之后写一行；
- `propose_entry` / `propose_revision`：`adapters/scribe-wire.ts` 真落库之后各写一行。

**仍未补**：`worker.dispatch` —— 全仓 `app/src` 里**根本没有这个标识**（只在文档和看板里出现），
派活子系统还没接进产品。等它接进来时，在它**真派出去**的那一处调 `tryRecordToolLine({tool:'worker.dispatch', …})` 即可（1 行）。

- **需要你回**：不用回了，等 worker 接进来时顺手补。

### ⑤ 整理改口径（R3）时，**旧摘要**怎么处置

- **选项 A（推荐，也是 §八-2 的原文）**：摘要字段留着当「块标签」（「`topic-store` 的 summary 字段降级为『块标签』，不再进提示词」），
  继续不写新的、不进提示词。
- **选项 B**：把旧摘要清空（干净，但 11-29 那次失忆事故的形状又回来了，且旧数据回不去）。
- **需要你回**：「A」或「B」。

### ⑥ 三支老自检本来就是红的（与 v2 无关，但要排期）

2026-12-01 把记忆相关老自检全跑了一遍（它们**都不在 gate 里**），逐条结果与归因在
`docs/memory-v2-selfcheck-status.md`。摘要：

| 自检 | 现状 | 要不要修 |
|---|---|---|
| `r93-retrieval-loop-check` | 这一轮修好了（证据目录没建，崩在写文件上）⇒ 19/19 PASS | 已修 |
| `h312-forget-ddl-check` | T5 要读 `_tmp/h302/pegs.jsonl`，文件早被清 ⇒ 崩 | 要：重新生成夹具，或让 T5 缺夹具时明示「未验」 |
| `h277-daypart-close-check` | 50/59；但**不是 bug**——`daypart-close-tidy.ts:206-214` 的 JSDoc 写着所有者 2026-11 口径「整理与对话异步 ⇒『等空闲』没有意义」已删掉 `idleMs`／`minTurns` 两条门控，是**这支自检陈旧** | 改判据或作废 |
| `h105-retrieval-context-check` | 3 条 FAIL，都在提示词装配面 | 随 R9-part2 重立基线 |

- **需要你回**：不用回，只是让你知道「红的不是 v2 弄红的」，以及这几支迟早要收。

**附：H277 旧整理链是死代码（已量）** —— `tidyDaypartNow`／`buildTidyPrompt`／`parseTidyReply`
在 `app/src` 里**零产品调用点**（`grep -rn "tidyDaypartNow(" app/src` 只命中它自己的文件），
只有 h277 那 59 条自检在验它。做 R3（整理改口径）时这条链应当整段删掉；
删之前要先让 h277 作废或改判据 —— 这一步等你一句话（属于「删代码」，我不擅自动）。

### ⑧ 剧本行要不要带时刻（R2 的真前置）

- **现状**：剧本是 `app/runtime/records/<YYYY-MM-DD>.md`，**一天一个文件**，行里**没有时刻**。
  而「块」是按**时段**切的（`2026-11-29#睡前`）。
- **后果**：`角色[工作：handoff]` 这种行**归不到具体时段** ⇒ 块的 `types[]`（块头右边的工具标识）
  现在只能按**天**算，块头右侧暂时印「其它」（真库预览见 `_tmp/memory-preview/prompt-before-after.md`）。
- **三个选项**：
  - **A**：行内加时刻（`[21:04] 角色[工作：handoff]`）——最直接，改剧本格式；
  - **B**：剧本按**时段**分文件（`records/2026-11-29/睡前.md`）——块与文件一一对应，但改的是 §11.1 定的 `<day>.md`；
  - **C**：保持现状，块按**天**切（`seg = 2026-11-29`），块头只能到日粒度。
- **建议**：A（改动最小、且以后任何「这条记忆是几点发生的」都用得上）。
- **需要你回**：「A」「B」或「C」。

### ⑨ 有一条记忆的原文是乱码（真库已核：**干净**；dev 副本有 1 条）

- **发现**：2026-12-01 用预览工具量库时，`app/runtime/topic-store.json`（**开发副本**）里有 1 句原文是乱码
  （`2026-11-26#晚上`、speaker `陈默`、`���ڲ���…`）。**产品真库 `product/app/runtime/topic-store.json` 已核：0 条乱码**，
  两份备份（`topic-store.before-backfill.json`／`before-restore.json`）也都是 0 条。
  ⇒ 只影响开发副本，不影响她的真机记忆。
- **已做的处置**：`core/memory/recall-window.ts` 遇到含 `U+FFFD` 的句子**跳过并记 gap**，不摆进回忆
  （乱码摆进提示词＝她会把错的当真，与「查不到就如实说查不到」同一条纪律）。自检 T10 覆盖。
- **要不要修**：真库干净 ⇒ 不用修。
- **需要你回**：不用回。

## 三、你回完之后我的顺序

1. 权重下来 ⇒ R2（块里条目带 score）＋ R5（词元分数压缩），一批做完；
2. 检索「开」⇒ R9-part2（把 `recallWindowOf` 接进 `retrieval-round.ts`，块键从块头行给她）；
3. 旧摘要 A/B ⇒ R3＋G1（整理只挂桩＋提示词 v22）；
4. ⑧ 定了 ⇒ 剧本带时刻／分文件，块的 `types[]` 才能归到时段；
5. R4（`tidy-vote` 废弃，连同 `unpeggedTtlMs`／`tooGenericTtlMs` 两个参数迁到独立数据件）；
6. ③（steer）单独一单。
