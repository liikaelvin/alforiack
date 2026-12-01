# 接线批次（②③④⑥）：给实现者的施工单

前提：`app/src/adapters/ui-api.ts` 由 ① 占用中，本批次等它释放后再动。
所有改动都必须以 `gate` GATE PASS ＋ `build-product` EXIT=0 收口，并在评论里贴读数。

## ② 内容块模型（后端起）

- 事实：`app/src/core/turn-events-blocks.ts` 已就绪（6/6）。
- `adapters/turn-progress.ts` 里发阶段帧的地方，**并行**发出块帧（旧 `type:'phase'` 保留，页面兼容）：
  - `markTurnPhase(p)` ⇒ 同时 `phaseBlock(p, at)`；
  - 检索回执（`retrievalLoop` 执行前后）⇒ `toolBlock({tool:'memory.recall', status:'started'|'done', result})`；
  - worker 派活/收活 ⇒ `toolBlock({tool:'worker.dispatch', …})`；
  - 一轮结束 ⇒ `endBlock('done', at)`；失败/中断 ⇒ `endBlock('stopped'|'error', at)`。
- 页面 `team/ui/chat.html`：SSE 解析里加 `payload.type === 'block'` 分支：
  - `phase` ⇒ 现有阶段行（行为不变）；
  - `tool` ⇒ 折叠的一行小条（如「翻了 3 条记忆」）；
  - `text` ⇒ 气泡正文（若后端暂不发 text 块，则不改动现有气泡）；
  - `end` ⇒ 不做事（收口只用于读数）。
- 验收：真实一轮 SSE 里 `phase`≥2、`tool`≥1、`end`=1；页面三处位置正确；`gate` PASS。

## ③ 会话标题

- 事实：`core/conversation-title.ts` 就绪（6/6）。
- 后端：一轮结束、且该会话还没有标题时，用 `buildTitlePrompt` 发**一次**小模型调用（`maxTokens` 小、失败不影响回复），`readTitle` 收口后写进会话元数据（现有会话列表文件，不新增写入口）。
- 页面：会话列表显示标题；支持重命名（写同一个元数据字段）。
- 验收：新会话一轮后列表出现标题；模型超时/空 ⇒ 出现兜底标题；重命名生效；`gate` PASS。

## ④ 编辑／重新生成／继续生成

- 事实：`core/conversation-edit.ts` 就绪（5/5）。
- 后端：三个动作各一个**既有路由上的参数**（不新增路由）：
  - `/turn` 加可选 `{ editOf?: number, regenerateOf?: number, continueOf?: number }`；
  - 命中时先按 `planEdit`／`planRegenerate`／`planContinue` 出计划 → **先把被截断的轮写进备份目录** → 再照计划重跑。
- 页面：每条用户消息旁「编辑／重生成」，每条回答旁「继续」；点编辑把输入框填回该句。
- 验收：编辑第 2 轮后，第 3 轮消失且备份目录里能找到它；重生成不改变第 1 轮；继续不截断任何轮；`gate` PASS。

## ⑥ 历史导入导出（落盘层）

- 事实：`core/history-archive.ts` 就绪（6/6）。
- 后端：两个路由（`GET /history/export`、`POST /history/import`）：
  - 导出：`buildArchive` 造对象 → 序列化给人下载；
  - 导入：`readArchive` 校验 → `planImport` 出计划 → **先备份现有轮档** → 覆盖写。
- 页面：设置里两个按钮；导入前弹确认（带 `plan.note` 原文）。
- 验收：导出再导入能还原轮数；导错版本被拒且不动现有数据；导入前备份目录存在；`gate` PASS。

## 纪律（全批次）

- 不新增 `WRITE_ACTIONS`（仍 5 条）；不新增第 9 个提示词段；不改 `app/data/*` 数值口径；
- 看得见的文案用「方寸心云」，标识符（`xinyun-*` schema、IPC、内核目录）不动；
- 每项各自跑 `gate`，不要把四项的改动压在同一次提交里。
