# 数据层标准（写入口 / schema / 权限 / 时间）

日期：2026-12-04  
依据：所有者口径（逐字见 `app/src/core/persist/store.ts` 文件头）。  
一句话：**一份数据文件＝一个 store；所有写走同一个入口；写者是谁由白名单定；时间只从请求来。**

---

## 1. 唯一写入口

`app/src/core/persist/store.ts:submit(spec, request)`

```
鉴权（writer 在不在白名单）
→ 时间（at 必须是调用方从请求/触发器带进来的 epoch 秒整数）
→ 读文件
→ 按动作改（append / patch / delete，没有整文件覆盖）
→ 结构校验（spec.validate）
→ 原子落盘（.tmp → rename → 回读逐字校验，复用 core/cache/atomic.ts）
```

同步执行、同一调用里读完改完写完 ⇒ 同一 store 的写**串行且原子**，不存在两份写交叉覆盖。

自检：`node app/scripts/check-persist-gateway.mjs`（鉴权、缺时间、重复 id、靶向改删、连写 20 条、文件完整性）。

## 2. 写请求形状

```jsonc
{
  "writer": "system | user | model:character | agent:scribe | agent:tidy | agent:expectation",
  "at": 1796382647,          // epoch 秒，必填；本层不读钟
  "action": "append | patch | delete | upsert",
  "entryId": "…",            // patch / delete 必填（靶向哪一条）
  "entry": { }               // append 整条；patch/upsert 要写的字段
}
```

- `upsert`：同 id 存在 ⇒ 浅合并（保留没给的字段）；不存在 ⇒ 追加。初始化一次写几十条用 `submitMany`（同一份文件一次读改写，任一不过整份放弃）。

模型／用户只给「字段、动作、内容」；文件路径、目标定位、时间戳、写者身份由代码侧拼好。

## 3. 数据文件全景

| 文件 | 形态 | 条目 id | 合法写者 | 现状 |
|---|---|---|---|---|
| `app/runtime/chat-log.json` | 行式日志（`lines[]`，只追加、上限 500） | 无（不可寻址） | `system` | **已接入** |
| `app/runtime/memory.json` | 记忆原子（`atoms[]`） | 原子 id | `system`、`agent:scribe` | **已接入**（append/patch/delete） |
| `app/runtime/memory-library.json` | 记忆库条目 | 条目 id | `system`、`agent:scribe` | **已接入**（upsert；模型不在白名单） |
| `app/runtime/cognition.json` | 认知槽位（`slots`） | 槽位 + 条目 id | `system`（建档期） | **已接入**（整份替换） |
| `app/runtime/cognition-side.json` | 便签（`notes[]`，`{version,notes}` 形状） | `note.id` | **`model:character`**（只她） | **已接入**（`shape` 钩子保 `version`/`violations`） |
| `app/runtime/beliefs.json` | 信念（结论 + 沿革） | 信念 id | `agent:tidy`（整份替换） | **已接入** |
| `app/runtime/expectation-chains.json` | 期待链 | 链 id | `agent:expectation`（整份替换） | **已接入** |
| `app/runtime/topic-store.json` | 话题块链 | 块 id | `agent:scribe`（整份替换） | **已接入** |
| `app/runtime/snapshot.json` | 单例断面 | 固定 | `system` | 待接（单例模式） |
| `app/runtime/identity.json` | 单例·不可变身份 | 固定 | `system`（建档准备） | **已接入**（`writeDocument` replace） |
| `app/runtime/draft.json` | 单例·建档草稿 | 固定 | `system`、`user`（仅建档期） | 待接 |
| `app/runtime/dead-archive.json` | 单例·死档案（确认后只读） | 固定 | 无（写一次即封存） | 待接 |
| `app/runtime/diary/` | 日记（按日一篇） | 日期 | `model:character` | 待接 |
| `app/runtime/readings/`、`turns/`、`trace/` | 读数与轨迹 | 轮次 / 段 | `system` | 待接 |

> 「待接」＝仍在用各自的 `writeFileSync`。逐个替换，不在同一个提交里动太多。

## 4. 权限矩阵

| 写者 | 能写 | 不能写 |
|---|---|---|
| `system` | 框架准备、建档落盘、快照、聊天记录、读数 | —（受各 store 白名单约束） |
| `user` | **只在建档期**（`/init/*`） | 建档后任何直接写 |
| `model:character` | 主观认知、日记、便签（经工具，先读后写） | **记忆**、信念、期待链、快照 |
| `agent:scribe` | 记忆库、话题块 | 认知槽位、信念 |
| `agent:tidy` | 信念 | 记忆原文、认知 |
| `agent:expectation` | 期待链 | 其他 |

## 4.1 草稿区 + 提交（抄写／整理／期待）

`core/persist/staging.ts`，三步，缺一步都不算生效：

```
openDraft(store, {writer, at})  → 读真实文件 → 写镜像副本到 <file>.draft-<writer>.json
（agent 改草稿：真实文件一个字节不动）
commitDraft(store, writer)      → 逐条结构校验 → 通过才原子覆盖真实文件 → 删草稿
```

- 草稿带 `meta {writer, at, source}`，提交时核对写者白名单与来源文件；
- 任一条不合结构 ⇒ **整份拒绝**，真实文件不动；
- 覆盖用原子写（`.tmp`→`rename`→回读逐字校验）⇒ 读的人只会看到旧的或新的，没有半份；
- **未提交 = 不生效**（自检里逐字比对真实文件）。

自检：`node app/scripts/check-persist-staging.mjs`（已进 gate-fast，13 条）。

## 5. 时间规则

- **触发器是唯一时间源**：`TriggerRequest.at` 由 `createTrigger(...).tick()` 那一次读钟产生（`core/trigger/types.ts`）；
- 请求进入 main 之后，`at` 只是一串编号，不再参与调度；
- 写入口**不读钟**，`at` 必须由调用方从请求带进来；缺了直接拒绝；
- 天气同步这类「必须读钟」的地方：**有读钟处必有触发器**——时间也能触发任务，不只有消息。

## 5.1 时钟门禁（可执行）

`node app/scripts/check-clock-sources.mjs`（已进 gate-fast）：

- `core/**`（触发器除外）**不许**出现真实 `Date.now()`／`new Date()`；
  唯一放行是「耗时差值」与「计时起点变量」；
- 例外逐条登记在脚本的 `CORE_ALLOW` 里，每条写理由（没有理由的例外就是绕过）；
- adapters／cli（请求源层）允许读钟，但**逐条列出**供审计。

2026-12-04 审计结果：真实调用 66 处 = core 4（触发器 1、耗时读数 2、章程运行时控制 1）
+ 请求源层 62。**没有一处是落盘的数据时间**；数据时间（turn 的 `at`、聊天记录、快照、记忆）
全部由请求带进来。

## 5.2 模型工具直通车

`core/tools/model-tools.ts` + `adapters/note-tool-port.ts`。

模型在回复里放一段标签围起来的 JSON，其余文字照常是她的话：

```
[[tool]]{"tool":"note.write","args":{"text":"他说喜欢下雨。"}}[[/tool]]
```

- 工具表**只有四个**：`note.write` / `note.edit` / `note.delete` / `note.pin`；
  **没有记忆工具**——「模型改不了记忆」不是运行时判断，是没有那条路；
- `edit`/`delete`/`pin` **必须先读**：读不到目标就拒（点名「先读再写」），不猜 id；
- 时间 `at` 与落盘口都由调用方注入；core 不碰 fs，落盘走 `cognition-side-store` → 唯一写入口；
- `stripToolBlocks` 把工具块从她「说出口的话」里去掉，不让用户看到 JSON。

自检：`node app/scripts/check-model-tools.mjs`（已进 gate-fast）——解析、strip、权限、先读后写、四个动作、真 port 落盘。

### 5.2.1 为什么还要 function calling

实测（2026-12-04）内嵌 JSON 协议**不可靠**：`deepseek-flash` 完全不调却回「记好了」；
`deepseek-chat` 会调 `note.list` 但不会接着写。⇒ 工具调用改走 API 层的 `tools`：

- `types/llm.ts` 的 `LlmRequest` 加两个**可选**字段：`tools`（OpenAI `tools` 形状）与 `onToolCalls`（回调）；
- `adapters/model-local-endpoint.ts`：给了 `tools` 才发该键（不给 ⇒ 请求体与改前逐字相同）；
  响应里取 `choices[0].message.tool_calls` 逐条回调；只回工具、正文为 null ⇒ 文本按空串（不编造）；
- 自检 `node app/scripts/check-llm-tools.mjs`（已进 gate-fast）。

> 接线（speech 段带 tools、执行后把结果作为 tool 消息再调一次）还没做——那会动 pipeline，
> 单独评估。

## 5.3 整份替换（只给「域主人」）

`writeDocument` 的 `replaceWriters`（缺省 `['system']`）：只给「这一份数据的主人一次算完全表」的域开。

| 文件 | 整份替换的写者 | 为什么 |
|---|---|---|
| `identity.json` | `system` | 建档准备 |
| `beliefs.json` | `agent:tidy` | 整理一次算完全表 |
| `expectation-chains.json` | `agent:expectation` | 期待链一次推进全表 |
| `snapshot.json` | `system` | 每轮断面 |

其余写者只能 `patch`。`stampSchema:false` 用于自带 `kind`/`version` 形状的文件（信念库、期待链），不额外盖 `schema` 字段。

## 6. 下一批要做的

1. 快照 / 身份 / 草稿 / 死档案 → store 的**单例模式**（当前只支持条目数组）；
2. 记忆库、认知槽位、信念、期待链接入（各域写者白名单）；
3. ~~建档完成后关闭用户的直接写~~ —— **已完成**（`core/init/write-window.ts`：断面落盘即关，`/init/archive`、`/init/render*` 拒绝并点名「用户直写已关闭」）；
4. ~~业务层读钟收口~~ —— **已完成**：`core/**` 零自取时钟，门禁 `check-clock-sources.mjs` 已进 gate-fast。
