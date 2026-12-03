# 提示词分层 · 数据源审计报告

> 任务单：`docs/outsourcing-prompt-layers.md`。口径：`docs/prompt-layers-plan.md`。
> 审计日：2026-12-03。样本：`_tmp/rm-cut/app/runtime`（真实运行目录，未改动）。
> 产品代码基线：`master` @ `ae04168`（工作区首查 `git status` 只有既有的 `?? docs/flow-canvas2/`）。

## 0. 审计方式与边界

- **只读产品**：没有改 `app/src/**`、`product/**`、`app/runtime/**`、`app/data/**`、`prompts/**`，没启服务、没跑真机、没调模型。
- **只写**：`docs/prompt-audit/**`（本报告、CHECK、OPEN-QUESTIONS、fixtures、tools）。
- **未用独立 worktree**：任务单建议独立 worktree；本次在主工作区只读审计、只写 `docs/prompt-audit/**`，产品文件零改动。`git status` 可复核。
- 所有结论带 `文件:行` 或运行目录读数；推测一律标「待确认」，没有写「已确认」。
- 复现命令与实测输出见 `CHECK.md`；要人拍板的问题见 `OPEN-QUESTIONS.md`。

### 读数速览（`tools/census.mjs`，2026-12-03）

| 数据源 | 读数 |
|---|---|
| `snapshot.json` | character 8 键；archive 6 键；emotion 10 维；affection 5 维；derived 3 维；expression 5 键（含 `addressForm`）；world 7 键 |
| `topic-store.json` | v8；blocks 7 块（时段×2、天×2、周、月、年）；**块里没有 `types` 字段**；pegs 1 条且 `summary:""`；rawRecords 1 段 1 句 |
| `beliefs.json` | 0 条（total 0 / current 0） |
| `cognition.json` | slots.self 5 条、user 0 条、world 0 条 |
| `expectation-chains.json` | 2 条，均 `open` |
| `chat-log.json` | 4 行 |
| 预览（`preview-prompt-layers.mjs`） | 1198 字；稳定层 393 字；`stableHash de2ef84e…`；blocks 7 |
| 产品日志块（`probe-log-block.mjs`） | 输出「12月2日 ｜ 想不起来了。」——V2 块正文没进提示词 |

---

## A. 稳定层

| 项 | 来源（文件:行／读数） | 现状 | 期望 | 缺口 | 归属 |
|---|---|---|---|---|---|
| 客观身份字段 | `snapshot.character.archive`（样本 6 键：name/self_claim/birthday/user_name/user_gender/user_birth_month）；字段定义 `app/data/archive-form.json:3,16,52` | 六字段齐；`user_birth_month` 为可缺省 | 身份卡只取客观事实；`self_claim` 是否算客观要裁决 | P1 | 待定 |
| 身份卡进不进产品提示词 | `core/reply.ts:715-716`（`personaText`）、`:730-733`（塞进 fixedSections）、`core/prompt/render.ts:419-420`（`speech` 只走四块，persona 被丢） | **产品说话路径（`prompts` 注入）根本不渲染 persona**；身份只以 `selfView` 一行（来自 cognition.self）+ 会话 `{blocks}` 存在 | 稳定层身份卡需指定唯一来源，且不能与 `{blocks}` 冲突 | P0 | 主线程 |
| 档案的另一份来源 | `core/derive/archive-view.ts`（`{blocks}` → 身份/外貌/性格/称呼）；`init/init-snapshot-complete.ts` | `/turn` 的身份口径走 `{blocks}`，与 `snapshot.character.archive` 不是同一份 | 两处必须先合并口径再进稳定层 | P0 | 待定 |
| 常驻认知·self | `cognition.json`（5 条，全 `mutability:stance`）；`adapters/init-render.ts:255-260`（缺文件→空；坏文件→抛） | 产品以 `selfView` 一行进 speech（`reply.ts:737-742`；`render.ts:396-397`），「你觉得自己是：…」 | `self`/`user` 原文镜像；空槽不渲染 | P1 | 主线程 |
| 常驻认知·user | `adapters/cognition-read.ts:36-40`；全仓 `slots.world` 无读口 | `user` 只被「查认知层」工具读，而检索循环没有这个工具（`retrieval-loop.ts` 只有记忆检索） | user 若要常驻需新读口；world 先定语义 | P0 | 待定 |
| 认知词典 | `core/cognition-dictionary.ts`；`cognition-lexicon.json`（11 entries） | 词表只覆盖推动量；`materialCognitionOf` 0 调用点（`reply.ts:702-705,1146`） | 词典不得当常驻认知；分层器只读 `cognition-lexicon.json` | P1 | 审计 |
| 生效信念 | `beliefs.json`（空）；`core/memory/belief.ts`、`adapters/belief-wire.ts:87-96`（读口存在）；`core/prompt/**` 内「信念」0 命中 | 读写路径齐全，但说话提示词没有读口；空库也不出现「生效信念」块 | 取 `replacedBy===null`；空库整块不出现 | P0 | 主线程 |
| 行为规则 | `core/prompt/render.ts:363-370`（`SPEECH_HEAD_LINES` 6 行）、`:406-408`（constraint＋`MULTI_MESSAGE_RULE`） | 已在产品 speech 里逐字出现；分层器 `LAYER_INTRO.stable` 再写一段介绍 ⇒ 接入后规则会与介绍并存 | 规则原文镜像，不另写第二份 | P1 | 主线程 |
| 工具说明 | `core/retrieval-round.ts:197-209`（三工具、`〔检索〕` 行协议）；`core/prompt/tools-section.ts:23-25`（`toolsSectionText`，**0 调用点**）；`core/retrieval-loop.ts:146-160`（实际 `retrievalAskSection`）；`app/scripts/preview-prompt-layers.mjs:52-54`（通用文案） | **三份口径互相冲突**：真实协议是 `{need,queries,times}` 结构化请求；三工具声明与通用文案都不是产品实际；`toolsSectionText` 是死代码 | 只写真实协议（`retrievalAskSection`）＋真实可用工具；死代码删除或标注 | P0 | 主线程 |

**A 节结论**：稳定层五项里，规则「有且已在用」；身份/认知/信念「有数据但产品路径没接或只接了一半」；工具说明「三份、两份是死的」。

---

## B. 状态层

| 项 | 来源 | 现状 | 期望 | 缺口 | 归属 |
|---|---|---|---|---|---|
| 情绪 10 维 | `snapshot.character.emotion`（10 键 `emo_*`）；`app/data/emotion-dimensions.json`；预览 `preview…:21-24,72` 翻中文 | 样本 10 维齐；预览按数据件翻中文；`emo_surprise:0`（样本值） | 中文读数；缺维与 0 分开 | P1 | 待定 |
| 感情 5 维 | `snapshot.character.affection`（5 键）；`core/numeric/affection-impact.ts:22,71`（维度表 6 项，`aff_longing`＝`pendingDriver` 暂缺维） | 样本 5 维齐；`aff_longing` 不进式子、不出值 | 进状态层的到底是 5 维还是 6 维，先定 | P1 | 待定 |
| 整体感受 | `snapshot.character.derived`（valence/ambivalence/arousal）；`core/reply.ts:675` | 三个浮点原值；预览保留 3 位小数 | 档位化或中文读数，别给长浮点 | P1 | 主线程 |
| 表达方式 | `snapshot.character.expression`（actionDensity/metaphorTemperature/selfDisclosure/initiative/addressForm）；`reply.ts:709-710` 注：`addressForm` 已按 DECISIONS #39 废止 | 预览只搬 4 维，未搬 `addressForm`；产品 speech 只出「她此刻」两段人话，不出数字 | 数字不该进提示词；分层器别再搬 | P1 | 待定 |
| 世界 | `snapshot.world`（nature/civ/weather/daypart/section）；`reply.ts:680-681` | 只有 `s12.section` 进材料；speech 不渲染 world | 用 `section` 一行原文镜像 | P1 | 待定 |
| 时间 | `core/prompt/turn-reminder.ts`；`reply.ts:759-765`（追加 system 末行）；`ui-api.ts:1305-1309`（`roundAt`） | 「此刻：日期 星期 · 时段」追加在 system 最后一行；不重拼 | 时间只此一处，分层器别再造 | P1 | 待定 |
| 0 与缺维 | `snapshot.gaps` 自述 `emo_surprise` 无有限数值；断面却写 0 | 0 被当真值渲染（`0.000`） | 缺维/0/缺文件三态分开 | P1 | 主线程 |
| 旧路径重复 | `render.ts:419-425`（非 speech kind 仍八段＋「（本轮无）」）；`reply.ts:730-733` | 八段骨架只用于 appraisal/diary/wake/compress/creed/wall，**speech 不是八段** | 修正文档口径；接入后旧段只留回退开关 | P2 | 主线程 |

**B 节结论**：状态数据齐全、格式基本可用；主要风险是「数字与 0 值语义」以及「文档把 speech 说成八段」。

---

## C. 动作记忆层

| 项 | 来源 | 现状 | 期望 | 缺口 | 归属 |
|---|---|---|---|---|---|
| 块层级 | `topic-store.json`：7 块 = 时段 2、天 2、周 1、月 1、年 1；`mergedFrom` 逐级指向上层 | 同一段原文在 时段/天/周/月/年 重复存在（设计如此） | 展示层定「取哪一级」；跨级去重 | P1 | 待定 |
| V2 块正文进提示词 | `adapters/ui-api.ts:1176-1187`（只从 blocks 取 `types`）；样本块**没有 `types`**；`:1153-1155`（当前原文来自 chat-log） | **块正文（entries）完全不进产品提示词**；blocks 只被用来取 `types`，而真实块没有这个字段 | 直接镜像块正文或明确「块只作折叠头」 | P0 | 主线程 |
| 实测：日志块丢内容 | `probe-log-block.mjs` 实测输出「12月2日 ｜ 想不起来了。」，而库里有 7 块 | 产品读旧池 `pegs/unpegged/tooGenericPool`；样本 peg `summary:""` ⇒ 判成断裂行，V2 块被无视 | 先切到 blocks 口径，再谈分层 | P0 | 主线程 |
| 块头字段 | `core/prompt/log-block.ts:116-124`（`blockLineOf`：label ｜ types） | 有 types 印工具标识；无 types 印「其它」；摘要已按 memory-v2 退场 | 块头需要 seg/level/条数/时间范围中的哪些，先定 | P1 | 待定 |
| 未整理原文边界 | `ui-api.ts:1151-1155`（当前时段＝chat-log 里与 now 同 `daypartKey` 的行） | 边界是「当前时段」，不是「最后一块之后」；若当前段已有块，块头与原文会同时出现 | 明确边界与去重（块正文 vs 原文） | P1 | 主线程 |
| 跨级重复（预览） | `preview…:89-102`（每 level 取最新一块） | 预览只按 level 去重；`fixtures/normal` 实测同一段出现「时段」「天」两行 | 展示层选一级（或合并成一行） | P1 | 主线程 |
| 截断/改写 | `ui-api.ts:1144`（chat 只读最近 200 行）；`log-block.ts` 只 trim；预览不截断 | 正文没有摘要改写；但 200 行上限是截断点，未在读数里出现 | 截断要在读数里可见 | P1 | 待定 |
| 7 天窗口/折叠 | `log-block.ts:112-113,289-303` | 窗口＝最近 7 天滚动；窗外只给块头；折叠才出回忆区两行 | 与分层器折叠区口径对齐 | P1 | 主线程 |

**C 节结论**：库里有足够的动作记忆，**产品提示词只用了旧池的一小块**；V2 块（含正文）没有进提示词，实测会出现「想不起来了」假断裂。

---

## D. 涌现层

| 项 | 来源 | 现状 | 期望 | 缺口 | 归属 |
|---|---|---|---|---|---|
| 回忆涌现 | `core/memory/recall-emergence.ts`（三定位）；`core/memory/read-support.ts:153-234` 有接线 | 纯读数链在；speech 侧被 H106 密封（`reply.ts:682-705`），`materialEmergentOf` 无调用点（`reply.ts:1133-1138`） | 要么接回、要么明确「本层暂无来源」 | P0 | 主线程 |
| 认知涌现 | `core/cognition/material.ts`（段头＋事实行）；`reply.ts:702-705` | 同被密封；`materialCognitionOf` 无调用点（`reply.ts:1146`） | 同上 | P0 | 主线程 |
| 期待涌现 | `expectation-chains.json`（2 条 open）；`core/reply.ts`/`cycle-materials.ts`/`prompt/**` 内「期待」0 命中 | **完全没有进提示词的路径**；也不在检索工具里 | 需要新读口；限定 open 链与 points | P0 | 主线程 |
| 去重与限额 | `core/prompt/layers.ts:77-87`（id/正文去重） | 只有分层器的文本去重；产品没有限额常量 | 每源限额＋跨层去重（优先动作记忆） | P1 | 主线程 |
| 措辞 | `layers.ts:51`（`LAYER_INTRO.emergent`「仅作参考」） | 分层器文案是建议性；产品现有涌现文本（`recall.ts` 的「记忆中涌现出：」）不在这条路上 | 保持建议性，禁命令式 | P2 | 审计 |

**D 节结论**：涌现层三个来源在产品里**全部不可达**（两个被密封、一个没有读口）。「接分层器」不能只搬文案，必须先建来源。

---

## E. 返回区 / StepLog

| 项 | 来源 | 现状 | 期望 | 缺口 | 归属 |
|---|---|---|---|---|---|
| 一轮的 system | `retrieval-loop.ts:169-171`（fixedPrompt＋判据段＋问句段）；`:546`（两段逐字同一份） | 同一轮内 system 只这一份；第二段不重拼 | 与「TurnBase 一轮一次」一致 | 已符合 | — |
| 每步追加什么 | `retrieval-loop.ts:539-556`；`reply.ts:776-796` | 追加 messages：assistant 结构化请求 → user 回执（`framesSection`）→ …… | 返回区＝StepLog 视图 | 已符合 | — |
| 返回区三元组 | `retrieval-loop.ts:207-222`（framesSection：段头＋帧原文；命中回执） | **没有「时间」字段**；工具名只在条目 `tool:'memory'`，回执文本不写工具；不是（时间,工具,结果）三元组 | 补时间/工具标签，或明确不补 | P1 | 主线程 |
| 空结果 | `retrieval-loop.ts:207-212`；`noContentReceipt`（含 code/reason） | 空结果有回执（「没有相关内容」＋原因），不返回空串 | 保持；分层器别改写成「无结果」 | 已符合 | — |
| 工具失败 | `reply.ts:999-1005` | 任一段抛 ⇒ 降级：用 fixedPrompt 再出一句；读数记 `degraded` | 保持可观察 | 已符合 | — |
| steer | `retrieval-loop.ts:446-452`（每次调用前取走，取走即清） | 插队句进下一次调用，不打断在飞调用 | 与 StepLog 归属对齐 | P1 | 待定 |
| 预算 | `retrieval-loop.ts:82,96-97`（`MAX_RECEIPT_CHARS`/`MAX_RETRIEVAL_HOPS`）；`RECEIPT_BUDGET_EXHAUSTED` | 回执有字数上限；用尽时明说 | 预算读数进报告 | P1 | 待定 |
| 缓存读数 | 全仓无 `cache_read_input_tokens`／`cached_tokens` 命中 | 没有任何缓存命中读数；`stableHash` 也没有产品调用点（见 F） | 先加读数再谈优化 | P1 | 主线程 |

**E 节结论**：StepLog 的机制已成立（system 一轮一份、messages 追加）；差的是「返回区的三元组形状」和「缓存读数」。

---

## F. 缓存与空值

| 项 | 来源 | 现状 | 期望 | 缺口 | 归属 |
|---|---|---|---|---|---|
| `stableHash` 使用 | `app/src/**` 只有 `layers.ts` 自身；`app/scripts/*` 只有夹具/预览 | 产品路径完全不读 `stableHash` | 接入后用它判缓存失效 | P1 | 主线程 |
| 稳定层寿命 | `reply.ts:749-765`（每轮 `renderPrompt` 重建） | 每轮重建 system；轮内不变 | 轮内复用、跨轮按 hash 判失效 | P1 | 主线程 |
| 缺文件／坏 JSON | `topic-store-file.ts:108-120`（缺→空库；坏→抛）；`ui-api.ts:1221-1224`（catch→null）；`chat-log-wire.ts:74-88`（缺→空；坏→gaps＋空）；`belief-wire.ts:87-96`、`expectation-chain-wire.ts:65-76`（缺→undefined；坏→抛）；`init-render.ts:255-260`（认知缺→空；坏→抛） | **四态不统一**：缺文件多半静默当空；坏文件有的抛、有的被 catch 成 null；`buildPromptLogBlock` 一 catch 就整块消失 | 缺/空/null/坏分开，并留 gap 读数 | P0 | 主线程 |
| 空数组 vs null | 同上；`layers.ts:80-81` 只丢空串 id/正文 | 分层器分不清「空槽」与「缺文件」；`isGapOf`（`log-block.ts:151-160`）用 `types`/`summary` 间接判 | 上游给明确的「无内容」标记 | P1 | 主线程 |
| 「（本轮无）」 | `render.ts:39,423` | 只出现在非 speech 的八段骨架；speech 与预览都不写占位 | 分层器一律静默 | 已符合 | — |
| 旧八段与新层重复 | `render.ts:419-425`；`reply.ts:730-733` | speech 早已不是八段（四块）；但 `cycle-materials.ts:13` 等注释仍写「八段（本轮无）」 | 修正注释与交接文档；避免按错骨架接入 | P2 | 主线程 |
| 预览与产品双读口 | `preview…:12-20` 直接读 blocks；产品 `ui-api.ts:1142-1224` 读 pools | 两套口径：预览显示块头/原文，产品显示「想不起来了」 | 接 `prompt-layers-wire.ts` 后删预览重复逻辑 | P0 | 主线程 |

**F 节结论**：缓存边界目前只是「轮内不变」；`stableHash` 未接。空值四态在产品各读口表现不一致，且预览把「缺/坏」都吞成空。

---

## 隐藏问题 Top 12

| # | 级别 | 问题 | 证据 | 影响 |
|---|---|---|---|---|
| 1 | P0 | **产品日志块丢失 V2 块**：库里有 7 块，提示词却写「想不起来了」 | `probe-log-block.mjs` 实测；`ui-api.ts:1176-1187` 只取 `types`；样本块无 `types` | 模型以为没记忆；与「记住」的产品承诺矛盾 |
| 2 | P0 | **块正文根本不进提示词**：blocks.entries 无消费者 | `ui-api.ts:1153-1155` 只读 chat-log 当前段；`topic-store` blocks 只被读 `types` | 分层器的「动作记忆直接镜像」没有数据来源 |
| 3 | P0 | **身份卡双源冲突**：archive 与 `{blocks}` 各一份；speech 只渲染 selfView | `reply.ts:715-716,730-733`；`render.ts:419-420` | 稳定层取错源会造出第三份身份 |
| 4 | P0 | **生效信念没有入口**：空库 + 无提示词读口 | `beliefs.json` 0 条；`core/prompt/**` 无「信念」 | 稳定层「生效信念」子块无法兑现 |
| 5 | P0 | **工具说明三份、两份是死的**：真实协议是 `{need,queries,times}` | `retrieval-round.ts:197-209`；`tools-section.ts:23-25`（0 调用）；`retrieval-loop.ts:146-160` | 写错工具说明会让模型按不存在的协议调用 |
| 6 | P0 | **涌现层三源全不可达**：回忆/认知被密封，期待无读口 | `reply.ts:682-705`；`materialCognitionOf` 无调用；`reply.ts` 无「期待」 | 「涌现层」只能先空着，不能假装有 |
| 7 | P1 | **跨级重复块**：同一段原文在时段/天/周/月/年各一份 | 样本 blocks 7；`fixtures/normal` 预览出两行同名内容 | 块头重复占 token；层级口径未定 |
| 8 | P1 | **未整理原文边界未定**：按「当前时段」而非「最后一块之后」 | `ui-api.ts:1151-1155` | 已整理段可能又给原文；跨时段切法不明 |
| 9 | P1 | **`stableHash` 未接产品**：没有缓存失效判据，也没有缓存读数 | 全仓 grep 只在 `layers.ts`；无 `cache_read_input_tokens` | 无法证明「缓存最大化」有效 |
| 10 | P1 | **空值四态不一致**：缺文件静默、坏文件有时抛有时吞 | 见 F 表各行 | 缺数据被当成「真的没有」，无法排障 |
| 11 | P1 | **预览与产品两套读口**：同一运行目录，两边输出不同 | `preview…:12-20` vs `ui-api.ts:1142-1224` | 用预览验收会得出错误结论 |
| 12 | P2 | **自检未进快速门禁**；且 `check-layers` 与 `check-prompt-layers` 名字易混 | `gate-fast.mjs` steps 无 `check-prompt-layers` | 分层器回归不会被门禁拦住 |

## 修复顺序建议（给主线程）

1. **先统一读口**：`prompt-layers-wire.ts` 以 `topic-store.blocks` 为唯一动作记忆源；pools 只作旧数据兼容。删/停 `preview-prompt-layers.mjs` 里重复的读取逻辑。
2. **再定空值语义**：缺文件→空＋gap；坏 JSON→抛并点名；空数组→静默；null→按字段语义。四个读口统一。
3. **补身份/信念来源**：先裁决 archive vs `{blocks}`；信念取 `replacedBy===null`，空库不出块。
4. **接涌现前先建来源**：三源至少各有一个「当轮可取」的读口，否则分层器的涌现层保持空。
5. **最后接 TurnBase**：稳定层→system 前缀；状态/动作/涌现→turn context；返回区留 messages；旧四块保留回退开关。
6. **量测**：`cache_read_input_tokens / input_tokens`、每轮/每步输入 token、`stableHash` 变化记录。
