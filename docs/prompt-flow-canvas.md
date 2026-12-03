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

## 4. 交付物

写到 `docs/flow-canvas2/`（新目录，不覆盖旧图）：

1. `index.html` —— **无界画布**：
   - 支持拖动平移、滚轮缩放、拖动卡片、看全图；
   - 离线自包含，无 CDN、无外部网络；
   - 卡片文字是中文自然语言；技术细节可一键显示/隐藏。
2. `flow.json` —— 节点、边、分组、卡片技术细节、边类型（串行/并行/读写）。
3. `README.md` —— 读法、图例、覆盖清单、未覆盖文件及原因。
4. `_tmp/flow-canvas2.png` —— 用 Edge headless 截一张全图，自己先看一眼有没有重叠/断线。

**边样式必须区分：**
- 实线 = 串行/下一步；
- 绿色虚线 = 并行/独立；
- 棕色点线 = 读/写状态文件；
- 边标签写“什么条件下去哪”。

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
- [ ] 列出核心文件覆盖清单，未覆盖的写明原因；
- [ ] 截图里没有卡片重叠、箭头穿字看不清。

## 7. 工作顺序

1. 先读代码，列“模块/调用点/数据读写”清单；
2. 画关系草案（串行/并行/等待/读写），先给所有者看一版文字；
3. 再做 HTML 画布；
4. 自己截图检查，写 README，交付。

---

> 记住：所有者要的不是“模块目录”，是**能看见内部是怎么写的、谁和谁有关系、哪条串行哪条并行**。卡片可以抽象，但技术细节必须能落到代码。
