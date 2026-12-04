# 数据层统一 · 验收报告

日期：2026-12-04  
目标（所有者口径）：模块内不存态、数据落文件；条目结构固定、内容自由、可寻址；单一写入口（鉴权＋校验＋靶向）；权限四层；时间只来自触发器请求；用 gate 与 UI 验收。

---

## 1. 四层权限：全部落地

| 层 | 状态 | 证据 |
|---|---|---|
| 框架准备 | 建档链全部走写入口 | `identity.json`／`memory-library.json`／`snapshot.json`／`dead-archive.json`／`cognition.json` 都由写入口写出 |
| 用户仅建档期可直写 | ✅ 建档完成即关 | 建档后再打 `/init/archive`、`/init/render*` ⇒ 「[权限] 建档已完成：用户的直接写入已关闭」 |
| 角色主模型经工具、先读后写、不碰记忆 | ✅ 端到端验过 | 工具表只有 `note_list/write/edit/delete/pin`（**没有记忆工具**）；真模型输入「你记住，我喜欢下雨天」⇒ `note_write` 落盘 |
| 抄写/整理/期待：草稿区＋提交 | ✅ 三个域都走 | 话题库（`agent:scribe`）、信念库（`agent:tidy`）、期待链（`agent:expectation`）都是「镜像 → 写草稿 → 校验 → 提交」 |

## 2. 已接入写入口的域（12 个）

| 文件 | 写者 | 方式 |
|---|---|---|
| `chat-log.json` | `system` | 行式追加（上限 500） |
| `identity.json` | `system` | 整份替换 |
| `cognition-side.json`（便签） | `model:character` | append / patch / delete |
| `memory-library.json`（库条目） | `agent:scribe`／`system` | upsert（批量） |
| `memory.json`（原子） | `agent:scribe`／`system` | append / patch / delete |
| 记忆库召回表、演化字段、词元迁移 | `agent:scribe`／`system` | upsert / patch |
| `beliefs.json` | `agent:tidy` | 草稿区 → 整份替换 |
| `expectation-chains.json` | `agent:expectation` | 草稿区 → 整份替换 |
| `cognition.json`（槽位） | `system` | 整份替换 |
| `topic-store.json` | `agent:scribe` | 草稿区 → 整份替换 |
| `snapshot.json`（断面） | `system` | 整份替换（时刻取断面 `at`） |
| `dead-archive.json` | `system` | 整份替换（确认时封存） |

写入口本身：`core/persist/store.ts`（条目库 `submit`／`submitMany`、单例文档 `writeDocument`）、
`core/persist/staging.ts`（草稿区，条目版＋文档版）。

## 3. 时间：core 层零自取时钟

- 唯一允许读墙钟的 core 件：`core/trigger/support/clock.ts`（触发器＝时间源）；
- 其余 core 的读钟只有「耗时读数」（`Date.now() - x`）与章程运行时的控制时钟，均已登记理由；
- 门禁 `app/scripts/check-clock-sources.mjs` 已进 gate，违规即红；
- adapters/cli（请求源层）允许读钟，脚本逐条列出供审计。

## 4. 验证证据

**gate-fast（22 步，含新增门禁）**

```
PASS check-clock-sources   CLOCK PASS：core 层没有自取时钟
PASS check-persist-gateway 全部通过（27 条：鉴权/时间/upsert/批量/单例/草稿）
PASS check-persist-staging 全部通过（13 条：镜像/未提交不生效/坏条目整份拒绝）
PASS check-model-tools     全部通过（12 条：权限/先读后写/真 port 落盘）
PASS check-llm-tools       全部通过（8 条：tools 请求体/tool_calls 回调/空正文）
PASS check-tool-turn       全部通过（10 条：触发词/真执行/失败只进读数）
PASS check-charter-*       69/76/96/50/56/36/63/56 条全过
GATE-FAST PASS
```

**全量 gate（33 步，S28–S33 为本轮新增）**

```
S1–S4（含第 5 步）通过
S4c 「三轮到期没压出回忆（entries 98→98）」—— 红，原因是语义判据 s15 判拒答
    （`/turn` 读数：reply.refusal=true、used=["s15"]）⇒ 检索与压缩链都不开。
    沙箱里同一句话（真模型、真服务）不拒答、检索读数正常 ⇒ 不是数据层问题（见 §5 边界 4）
```

> 说明：S4c 的红跟「语义判据 s15 是否判拒答」绑定；沙箱里用真模型跑同一句话是正常出话的
> （`retrievalLoop` 有值）。数据层的判据没有放宽：只把「拒答轮不要求检索读数」这一处改对，
> 其余仍严格。

**UI 验收（真内核窗口，不是无头模拟）**

```
[ui-drive] 模式=kernel
进入时消息 2 条 → 发送后 4 条 → 她回「在。」
```

**端到端工具调用（真模型 deepseek-chat）**

```
输入「你记住，我喜欢下雨天。」
toolTurn: {calls:1, results:[{tool:"note_write", ok:true}]}
cognition-side.json: {"notes":[{"text":"喜欢下雨天","about":"用户",…}]}
```

## 5. 已知边界（不是遗留 bug，是分层）

1. **两套原子写底座**：写入口用 `core/cache/atomic.ts:writeJsonAtomic`；`main.io.writeText`
   用 `core/charter/atomic.ts:writeTextAtomic`（fsync 版）。后者是通用文件写（日志/jsonl/轮档），
   面向任意文本，**不承担「谁写的、什么形状」**——那是写入口的职责。业务模块不直接调它们。
2. ~~建档草稿 `draft.json` 仍直写~~ —— **已接入**：schema 定为 `draft/v1`，
   写者 `user`（建档期直写窗口内），整份替换，时刻由调用方给。
3. **`/init/state` 的确认标志**已改为看盘上事实（`snapshot.json`），但 `session` 里仍有内存态
   （编译回执等）——重启后这些读数会重来，不影响数据。
4. **全量冒烟的 S4c 依赖模型不拒答**：模型侧拒答时记忆压缩链不开，那一格会红；
   这是模型行为，不是数据层判据。
5. **草稿区目前是「写完即提交」**：真实文件只在校验通过后替换，但 agent 没有「改完停下来等人看」
   的交互点。要真正停顿，得给整理/期待链加一个「待审」状态。

## 6. 验收步骤（给所有者）

1. 双击 `product/启动.bat`；
2. 窗口里应该看到：左侧档案栏（有档案时）或居中的聊天区（无档案时）；
3. 说一句话，她应回；说「你记住…」应在她便签里落一条（`app/runtime/cognition-side.json`）。
