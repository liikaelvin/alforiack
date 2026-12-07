# 任务派发单 · 协议：外部请求式更改/检索（不是直连文件）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PROTOCOL-REQUEST-20261207` |
| 日期 | 2026-12-07 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 裁决 | 所有者 2026-12-07：协议＝**外部不直接动文件，只发标准请求；本机收到后按权限执行**；版本冲突**由调度器等待依赖版本对齐**避免，不用 `ifVersion`／文件锁 |
| 性质 | 请求协议＋权限＋并发；不改数值/工具清单/写入口数量 |

---

## 一 · 口径

外部（模型／UI／DSH 会话／插件）**想要什么、想改什么**，用一个标准格式的请求发进来；本机校验后执行，返回结果。外部**不拿文件路径、不直接开文件**，所以：

- 不会把文件占住（本机单写队列自己排）；
- 不会改到不能改的地方（目标/动作白名单＋保护目标只读）；
- 不会“先读后写”之间被别人插一脚（版本冲突，不是锁）。

现有基础（不是从零）：

- 模型四件工具（`edit_cognition`／`memory.recall`／`cognition.read`／`diary.read`）已经是“标准工具 schema＋本机执行＋权限＋先读后写”；
- UI 已经有本机 HTTP 请求面（`ServiceRoute`），写入口仍恰 5；
- `main` 有单写队列、原子写、游标；模型工具不暴露文件路径（只有 type/action/id/text）；
- DSH 交接是**文本**（〔找人〕），不是文件访问。

缺的是：**一套统一的请求契约**（模型工具、UI 端点、DSH 各自一套）；**版本冲突**；**调用者/审计**；**DSH 侧不能直接写产品 runtime** 的边界。

---

## 二 · 验收

### R. 请求契约

| # | 判据 |
|---|---|
| R1 | 统一请求形状（模型工具/UI/DSH 可各用传输，但**语义同一套**）：`{ id, actor, op, target, payload, requires?, idempotencyKey?, deadline? }`；响应 `{ ok, data, receipt, versions?, error:{code,message} }` |
| R2 | 请求里**没有文件路径**；`target` 是命名空间（memory／diary／cognition／world／archive／settings…），`op` 是 read／write／list／delete；路径穿越/任意文件读写 ⇒ 直接拒 |
| R3 | 白名单：写只落在既有 5 个写入口/工具写范围（note/diary/self/user）；**memory 只读**；世界状态/系统文件只读；未知 target/op ⇒ `forbidden`/`unknown-target` 并点名 |
| R4 | **调度器等待（不是 ifVersion）**：请求/步骤声明 `requires`（文件/段/版本）；调度器等到这些版本**对齐/至少更新到所需版本**后再执行下一步；提示词渲染是例子——它需要情绪/情感/记忆/信念等文件，调度器等它们落盘对齐后再渲染；依赖在 deadline 内没到 ⇒ `dependency-timeout`；**不用文件锁、不做乐观锁** |
| R5 | 调用者/审计：`actor`（model／ui／dsh／plugin）＋请求 id 进审计；幂等键防重复执行；失败码可见 |
| R6 | 本机限定：请求面只绑 `127.0.0.1`＋会话令牌；不对外网开放；模型那条是**出站客户端**，不是本请求服务 |
| R7 | DSH 边界：交接只传文本；**DSH 会话不得直接写产品 `app/runtime/**`**（门铃不暴露路径；如要改/查，走同一请求面）；有验证 |
| R8 | 模型四件工具不变；未知工具拒；`edit_cognition` 先读后写/权限表不变；5 个写入口不变；不加第六件工具 |

### S. 写进支持库（不是另起一层）

协议/等待/准入都记在 **main 的支持库**（`core/support-catalog.ts` ＋ `core/support-consumers.ts`），不另开协议层：

| # | 判据 |
|---|---|
| S1 | `support-catalog.ts` 增 `dispatch` 条目「调度器等待依赖版本对齐」：步骤声明 `requires`（文件/段/版本）；对齐后再放行；提示词渲染为例（等情绪/情感/记忆/信念）；`anchor` 指向实际等待点 |
| S2 | 增 `validation` 条目「外部请求准入」：target/op 白名单、无文件路径、保护目标只读、只落 5 写入口/工具写范围；增 `lifecycle` 条目「请求审计/幂等/依赖超时」 |
| S3 | `support-consumers.ts` 登记 produced→consumer：情绪/情感/记忆/信念的版本 → 提示词渲染；等待/依赖超时读数；不得只写在报告里 |
| S4 | `team/spec-support-graph.md`／`spec-main-boundary.md` 同步；支持库＝main 的动作目录，这些是**条目**，不是新模块；`h110-support-lib anchors` 覆盖新增条目；目录外不得有“没登记的动作” |
| S5 | `main` 实现运行期等待（版本源＝`seq`／游标／文件 hash）；条目与实现对齐；`dependency-timeout`；无忙轮询 |

### T. 外部客户端（并入本单）

| # | 判据 |
|---|---|
| T1 | 产品非流式模型调用到 `deadline` **在途失败**（能 abort 就 abort，不许无限等）；`stream` 的 sse 超时不回退 |
| T2 | 出站清单机检：云模型、模型列表、open-meteo、ip-api（HTTP 已接受）、本机 127.0.0.1、体验计划（本机文件不发送）；清单外新外发 ⇒ 红；负控证明抓得到 |

### G. 门禁

| # | 判据 |
|---|---|
| G1 | `gate-fast` 全绿（含新增机检）；`check-llm-tools`／`check-model-tools`／`check-handoff` 仍绿 |
| G2 | `app/data/**` 0 diff；写入口仍 5；档案不动；成品冒烟 |
| G3 | 不改数值/工具/模型配置；请求契约/权限/版本是新增约束，不是行为回归 |

---

## 三 · 边界

1. **外部永不拿文件路径**；本机执行、本机排队、本机原子写。
2. **memory 只读**；世界状态/系统文件只读；写只落既有 5 入口/工具写范围。
3. **不用文件锁、不用 ifVersion**：调度器等到依赖版本对齐再走下一步；外部只发请求，不拿文件。
4. DSH 只传文本；不得直接写产品 runtime；需要改/查走请求面。
5. 不加工具、不加写入口；不手改 `product/**`。

---

## 四 · 回报

1. 署名＝实际执行者；
2. R1/R2：请求/响应形状、target/op 白名单、任意路径被拒的原文；
3. R3/R4：memory 只读、写范围、调度器等待依赖版本的读数／`dependency-timeout` 原文；
4. R5/R6：审计/幂等、127.0.0.1＋令牌的证据；
5. R7：DSH 不写 runtime 的验证；
6. T1/T2：在途超时、出站清单与负控；
7. G：`gate-fast`、`check-*`、`app/data` 0 diff、成品冒烟；
8. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险

- 统一契约最容易变成“再加一层间接”：先保证语义一套，传输可各用（模型 tool_calls／UI HTTP／DSH 文本→结构化）；别为统一而重写所有端点。
- `requires` 的版本源要真实（`main` 的 `seq`／游标／文件 hash）；现在 `requires/provides` 是**装配期**契约（检查有没有人提供），要补**运行期**“版本到没到”的等待；别用忙轮询。
- DSH 侧的“不写 runtime”是边界问题：门铃只能传文本，不能把产品目录挂给那个会话。
- 出站机检要覆盖 `fetch`／`httpPost`／`https.request`／SSE；负控必须能抓新外发。
