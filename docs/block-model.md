# 内容块模型（② 的设计，照 chat-demo 拿来）

出处：`chat-demo/src/services/chat/types.ts`（`ReplyBlock = ThinkingPart | TextPart | ServerToolBlock`）＋
`src/services/chat/reply.ts`（`updateBlock`：按 `content_block_start/index` 累积，`content_block_stop` 收口）。

## 一、它的形状（照抄字段名，减少脑内翻译）

```ts
 ThinkingPart      { type:'thinking', thinking, signature?, startedAt?, endedAt?, elapsedSeconds? }
 TextPart          { type:'text', text, citations?: TextCitation[], isTemplate? }
 ServerToolBlock   { type:'server_tool_use' | 'web_search_tool_result' | 'web_fetch_tool_result', … }
 ReplyStatus       'pending' | 'streaming' | 'done' | 'stopped' | 'error'
```

关键不是字段，是**语义**：一轮回复＝有序块列表，不是一坨字符串；块各自有生命周期（开始／流／结束），
收口由 `stop` 事件（我们这边是"本轮结束"）决定。

## 二、方寸心云能填哪些块（诚实版）

| 块 | chat-demo 来源 | 我们现在的来源 | 能不能填 |
|---|---|---|---|
| `thinking` | 模型流里的 `thinking_delta` | **我们没有流式**（`Llm.complete` 一次返回整段；`t->mww82cib-041bqn` 才有流式） | **暂不能**，先留类型 |
| `text` | `text_delta` ＋ `citations_delta` | 有（整段台词） | **能** |
| `tool`（我们自己的语义） | `server_tool_use` ＋ 结果块 | 检索回执、worker 派活/收活、时段整理 | **能** |
| `phase`（我们专有） | 无 | `turn-progress` 的 `thinking/recalling/tidying/…` | **能**，作为块的一种 |

所以 ② 落地是：**先上块信封（text／tool／phase），thinking 留位**。别为了"对齐 chat-demo"去假装有思考流。

## 三、SSE 契约（改在 `/turn/events` 上，向后兼容）

```jsonc
// 阶段（现有，保留）
{ "type":"phase", "phase":"recalling", "at":1795… }
// 工具块（新增）
{ "type":"block", "block":{ "kind":"tool", "tool":"memory.recall", "status":"started", "args":{…}, "at":… } }
{ "type":"block", "block":{ "kind":"tool", "tool":"memory.recall", "status":"done", "result":"…", "at":… } }
// 正文块（新增；一轮通常一块）
{ "type":"block", "block":{ "kind":"text", "text":"…", "citations":[], "at":… } }
// 收口
{ "type":"block", "block":{ "kind":"end", "status":"done", "at":… } }
```

页面侧（`team/ui/chat.html`）：现有"阶段行"改成渲染 `phase` 块；工具块折叠成一行小条（"她在回忆…／翻到了 3 条"），正文块仍是气泡。

## 四、与既有实现的边界

- **不新增 HTTP 路由**：仍走 `/turn/events`；
- **不新增持久化**：块列表进本轮轮档（`turns/<n>.json` 已有位置），字段名照 chat-demo；
- `thinking` 类型先定义、暂不产出；等流式（`t->mww82cib-041bqn` 第 1–5 项）落地后再填，不允许用"假思考"充数。

## 五、验收（可判）

1. 一轮真实 `/turn`：SSE 里至少出现 `phase`×N（N≥2）、`tool`×1（有检索或整理时）、`text`×1、`end`×1；
2. 页面：阶段行、工具条、正文气泡三者位置正确，且**旧字段仍兼容**（没升级的页面不会崩）；
3. 轮档里能看到同样的块列表；
4. `gate` GATE PASS、`build-product` EXIT=0。
