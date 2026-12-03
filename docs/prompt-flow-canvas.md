# 任务提示词：为「心云」画一张“能看见内部实现”的自然语言流程画布

> 直接把下面整段交给另一个做图的人/Agent。核心要求：**先读代码，再画图；图上的每张卡都要能落到真实文件/函数，不能只写模块名。**

---

## 0. 你的身份

你是「代码考古 + 可视化」工程师。只读代码、画图；**不写新功能、不改产品代码、不改档案**。

## 1. 工作目录

`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`

以**当前工作树**为准，不要拿旧文档或旧截图当事实。工作树里有：
- `app/src/**`：产品源码（TS）；
- `product/desktop/**`：启动器；
- `product/ui/**`：页面；
- `docs/memory-v2.md`、`docs/plan-memory-v2-mainline.md`：设计与计划；
- `docs/flow-canvas/index.html`：旧版自然语言画布（可参考形式，**不要照抄内容**）。

## 2. 必读范围（按这个顺序读，读实现，不读摘要）

### A. 入口与调度
- `product/desktop/launch.mjs`（启动器、起后端）
- `app/src/cli/serve.ts`（产品服务入口、charter runtime 起停）
- `app/src/core/main.ts`（main 五件套：信号、分派、单写队列、游标、阻塞门）
- `app/src/core/events.ts`（信号清单、lane）
- `app/src/adapters/trigger-wire.ts`（触发器：谁叫醒系统）
- `app/src/adapters/ui-api-wired.ts`（createWiredMain、turn.post、creed.post、后台泵）
- `app/src/adapters/ui-api.ts`（重点：`turnHandler`、`runTurnRound`、`postTurnWork`，以及 `/turn` 的 15 步左右顺序）

### B. 一轮对话的 16 段
- `app/src/core/pipeline.ts`
- `app/src/core/modules/turn-chain.ts`
- `app/src/core/appraisal.ts`（评价层）
- `app/src/core/segments/steps.ts`（情绪/感情/表达等段）
- `app/src/core/snapshot.ts`（断面：情绪、感情、记忆计数等）
- 在 `app/src/core` 里自行搜索 `emotion`、`affection`、`expression`、`appraisal` 的实际实现；**不要只凭名字猜**。

### C. 记忆 V2 三条独立链
- `app/src/core/charter/memory-write.ts`
- `app/src/core/charter/memory-tidy.ts`
- `app/src/core/charter/memory-expectation.ts`
- `app/src/core/charter/memory-belief.ts`
- `app/src/core/charter/memory-maintain.ts`
- `app/src/adapters/charter-memory-tidy-wire.ts`
- `app/src/adapters/charter-runtime.ts`
- `app/src/core/memory/pack.ts`
- `app/src/core/memory/expectation-chain.ts`
- `app/src/core/memory/expectation-continuation.ts`
- `app/src/core/memory/belief.ts`
- `app/src/core/memory/merge.ts`
- `app/src/core/memory/forget-stages.ts`
- `app/src/adapters/expectation-chain-projection.ts`
- `app/src/adapters/merge-wire.ts`
- `app/src/adapters/forget-wire.ts`

### D. 状态文件与读写关系
- `app/src/adapters/topic-store-file.ts`
- `app/src/adapters/memory-index-file.ts`
- `app/src/adapters/memory-record-file.ts`
- `app/src/adapters/belief-wire.ts`
- `app/src/adapters/expectation-continuation-wire.ts`
- `app/src/adapters/expectation-chain-wire.ts`
- `app/src/core/charter` 的台账格式
- `app/src/core/snapshot.ts`

### E. 数据与提示词
- `app/data/belief-params.json`
- `app/data/recall-emergence.json`
- `prompts/expectation-continuation.v1.md`（期待链提示词）
- 实际被读的提示词/参数件；不要列空文件。

### F. 边界与旧路
- 搜 `creed.post`、`registerCreedPending`、`expectations.json`、`recordExpectations`、`recordPromises`；
- 确认 cutover 后产品 charter 路径上什么停了、什么只做投影；
- 确认 legacy 分支是否还在、在什么条件下才会跑。

## 3. 画布必须体现的内部细节

**每张卡至少要有：**
1. 一句人话：它做什么；
2. 读什么、写什么（具体文件/数据件）；
3. 关键函数/文件:行（放在可切换的“技术细节”里，默认藏）；
4. 它和谁串行、和谁并行、在等谁；
5. 失败/超时/断电时怎么办（如果它涉及）；
6. 对情绪、感情、记忆的影响（如果它涉及）。

**必须回答的问题：**
1. 一句话进来后，**评价层**如何产生情绪、感情、表达？顺序是什么？哪些是同一拍、哪些是下一拍？
2. **main 调度器、trigger、turn.post、charter runtime、60s loop** 各管什么？谁等谁？谁在后台？
3. 维护三条链从哪分叉？**整理挂桩、期待、抄写**各自读什么、写什么？
4. 为什么**信念只等“挂桩＋期待”两条**？它继承什么、回源读什么？
5. 期待为什么**不读桩**？它的闭合条件是什么？闭合后怎样回到信任/感情？
6. 回忆支路（要不要回忆、按块取原句）和主链是什么关系？
7. 每个状态文件谁写、谁读；断电后从哪恢复？
8. 旧 `creed`、旧 `expectations` 现在是什么状态？还在哪里跑？
9. 哪些是**串行**、哪些是**并行**、哪些是**后台**？用图直接看出来，不要靠文字解释。

## 3.5 机制级要求（必须做到，否则不算交付）

所有者要确认“形状”，所以不能只画模块，要画**每一个反馈**。每条反馈必须是一张可核对的机制卡：

**每张机制卡必须写全：**
1. **输入**：哪些信号/材料（具体字段、来源文件）；
2. **读状态**：读断面/索引/链/库的哪些键；
3. **变换**：函数名 + 实际算式/阈值/增益/衰减；公式在数据件里就给参数件与键名；
4. **写状态**：写回哪个文件的哪些键（原子写/追加/覆盖）；
5. **输出**：交给谁、下一拍还是同一拍；
6. **反馈**：回到谁，正号 `+` 还是负号 `−`，延迟（同拍/下一拍/跨时段/跨天），触发条件；
7. **证据**：`文件:函数:行`（技术细节里显示），不许只写“情绪模块”；
8. **失败/缺失**：超时、坏数据、该反馈不存在/已移除时怎么表现。

**反馈边样式：**
- 橙色实线 = 正反馈（`+`）；
- 蓝色实线 = 负反馈（`−`）；
- 灰色虚线 = **本应存在但已移除/不存在**（必须带代码证据，例如“回忆加分已删除”）；
- 标签必须写：`+ / −`、延迟、条件。

**必须逐条核对的反馈清单（有就画，没有就画灰虚线并给证据；不许漏）：**

1. 评价 → 情绪（同拍）
2. 情绪 → 感情/关系（同拍/慢）
3. 感情/关系 → 表达（同拍）
4. 上一拍情绪/感情 → 下一拍评价/情绪（基线、resting drift、断面回读）
5. 回忆 → 索引里的被想起次数/档 → 信念门（只影响档，**不是加分**）
6. 回忆 → 再记忆追加原文（R15）
7. 期待闭合 → 完整挂桩（涉及条目被锁）
8. 期待闭合 → 信任位移 → 感情
9. 未兑现期待 → 渴望（`aff_longing`）→ 感情/表达
10. 信念产出 → 结账闭合链（`settledAt`）
11. 信念 → 备忘（`refs/recallTier/settledChainIds`）→ 下一拍信念门
12. 挂桩 → 索引 pegs → 遗忘档/信念材料
13. 遗忘投影 → 回忆结果 → 再记忆
14. 周期合并 → 读取时选最粗块（不是改写原块）
15. 维护失败/blocked → 台账 → 60s loop（只补 running）
16. 触发器 → turn/时段/post（确认有没有回边；没有就标“无回边”）
17. 表达/说话 → 有没有回写情绪/感情？（有就画，没有就标“无此反馈”）
18. 回忆加分：旧“被想起加分”已移除 ⇒ 必须画灰虚线“无此反馈”，并给出移除证据

**还要给一张机制表（`mech.json` 或 README 表）：**
| 机制 | 输入 | 读状态 | 变换/参数 | 写状态 | 输出 | 反馈到谁 | 符号/延迟/条件 | 代码证据 |

所有机制卡与反馈边必须能在这张表里逐行对上；对不上就是形状没画清。

## 4. 交付物

写到 `docs/flow-canvas2/`（新目录，不覆盖旧图）：

1. `index.html` —— **无界画布**：
   - 支持拖动平移、滚轮缩放、拖动卡片、看全图；
   - 离线自包含，无 CDN、无外部网络；
   - 卡片文字是中文自然语言；技术细节可一键显示/隐藏。
2. `flow.json` —— 节点、边、分组、卡片技术细节、边类型（串行/并行/读写/反馈+/反馈−/已移除）。
3. `mech.json` —— 机制表（§3.5 那张表）；每条反馈一行，能逐条核对。
4. `README.md` —— 读法、图例、覆盖清单、未覆盖文件及原因。
5. `_tmp/flow-canvas2.png` —— 用 Edge headless 截一张全图，自己先看一眼有没有重叠/断线。

**交互要求：**
- 至少一个“只看反馈”开关：只高亮 `+`／`−`／灰虚线“已移除”，其他线淡出；
- 一个“只看串行/并行”开关；
- 点反馈边能看机制卡：输入、算式/参数、写状态、延迟、代码证据。

**边样式必须区分：**
- 实线 = 串行/下一步；
- 绿色虚线 = 并行/独立；
- 棕色点线 = 读/写状态文件；
- 橙色实线 = 反馈 `+`；蓝色实线 = 反馈 `−`；灰色虚线 = 已移除/不存在；
- 边标签写“什么条件下去哪”＋反馈的延迟。

**布局要求：**
- 至少四条关系带：前台串行 / 维护并行 / 调度背板 / 状态库；
- 分组之间必须有边，不能是四块孤岛；
- 调度背板要能看出“谁叫醒、谁分派、谁在后台”；
- 并行链要能一眼看出从“打包”分出去、在哪里汇合。

## 5. 禁止

- 不改 `app/src/**`、`product/**`、`app/runtime/**`、`app/data/**`；
- 不跑 `build-product`、不启产品、不动档案；
- 不编造模块、关系、文件；代码里没有的不要画；
- 不把“文件依赖图/函数调用图”当交付；这张图是**给人读的流程关系**；
- 不省略内部实现只写“记忆模块/调度器”这种大词；
- 不用旧文档的结论替代读代码。

## 6. 验收（自己先过一遍）

- [ ] 打开 HTML，能看到评价 → 情绪 → 感情 → 表达的顺序；
- [ ] 能看到维护三条链的**并行分叉**和信念的**等待汇合**；
- [ ] 能看到 main/trigger/turn.post/charter runtime/loop 的调度关系；
- [ ] 能看到每个状态文件被谁读、被谁写；
- [ ] 每张卡的技术细节能落到真实 `文件:行`/函数；
- [ ] 图没有孤岛：每个节点至少一进一出（纯入口/纯终点除外）；
- [ ] **§3.5 的 18 条反馈逐条有落点**：有 → 画出符号/延迟/条件；没有 → 灰虚线“已移除”＋代码证据；
- [ ] 每张机制卡都写全“输入/读状态/变换或参数/写状态/输出/反馈/代码证据”；
- [ ] `mech.json` 的每一行能在图上找到对应机制卡和反馈边；
- [ ] “只看反馈”开关能只留下 `+`／`−`／灰虚线，并显示延迟；
- [ ] 图里没有“无回边但也不标注”的空白；没有回边就明确写“无回边”；
- [ ] 列出核心文件覆盖清单，未覆盖的写明原因；
- [ ] 截图里没有卡片重叠、箭头穿字看不清。

## 7. 工作顺序

1. 先读代码，列“模块/调用点/数据读写”清单；
2. 先交 §3.5 的机制表（18 条反馈逐条：有/无/已移除、符号、延迟、代码证据）给所有者确认；
3. 所有者确认形状后，再做 HTML 画布；
4. 自己截图检查，写 README，交付。

---

> 记住：所有者要的不是“模块目录”，是**能看见内部是怎么写的、每一个反馈从哪来到哪去、哪条串行哪条并行**。卡片可以抽象，但机制、算式、状态写回和代码证据必须能落到真实文件。
