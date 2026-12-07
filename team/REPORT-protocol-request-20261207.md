# 报告 · 协议：外部请求式更改/检索（R＋S＋T）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PROTOCOL-REQUEST-20261207` |
| 日期 | 2026-12-07 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 提交 | `cd6d389 feat(protocol): 外部请求协议（统一契约/准入/依赖版本等待/审计），出站清单机检` |
| 结论 | 统一请求契约＋准入白名单＋调度器等待依赖版本（无锁、无 ifVersion）＋审计幂等已落地并把进支持库；出站清单机检已进 `gate-fast`（29→**31 步**） |

---

## 一 · R1／R2 请求与响应形状、target/op 白名单、任意路径被拒（原始输出）

`node app/scripts/check-request-protocol.mjs`（38 项全绿；节选）：

```
R1 请求/响应形状
  OK  合法请求 ⇒ ok:true 且带 receipt｜{"ok":true,"data":{"echo":"r1-a"},"receipt":"done r1-a"}
  OK  成功响应形状 = {ok,data,receipt}
  OK  缺 id ⇒ ok:false + error.code=bad-request
  OK  失败响应形状 = {ok:false,error:{code,message}}

R2 请求里没有文件路径
  OK  负控：盘符 ⇒ path-in-payload
  OK  负控：绝对路径 ⇒ path-in-payload
  OK  负控：路径穿越 ⇒ path-in-payload
  OK  负控：path 键 ⇒ path-in-payload
  OK  负控：嵌套 ⇒ path-in-payload
  OK  未知 target ⇒ unknown-target 并点名（target=runtime）
  OK  未知 op ⇒ unknown-op
  OK  拿路径当 target ⇒ unknown-target（不是去找文件）
  OK  普通正文里的斜杠不算路径（不误杀）｜今天 3/5，还行
```

- 形状：`{id, actor, op, target, payload, requires?, idempotencyKey?, deadline?}` ⇒ `{ok, data, receipt, versions?, error:{code,message}}`；
- `target` 是命名空间（memory／diary／cognition／world／archive／settings／state），**不是路径**；
- `runtime`／`system` 之类不在表里 ⇒ 任何请求都碰不到；
- payload 里盘符／绝对路径／`..`／`path` 类键 ⇒ `path-in-payload`（错误原文点名是哪个键／哪个值）。

## 二 · R3／R4 只读与写范围、调度器等待／`dependency-timeout`

```
R3 target/op 白名单
  OK  memory 只读：write ⇒ forbidden
  OK  state 只读：write ⇒ forbidden
  OK  world 只读：write ⇒ forbidden
  OK  认知层写 ⇒ 放行并翻成 edit_cognition｜{"tool":"edit_cognition","args":{"type":"note","action":"write","text":"记一下"}}
  OK  diary 目标只收读（写日记走认知层 type=diary）⇒ forbidden
  OK  memory 读 ⇒ 翻成 memory.recall
  OK  只读命名空间可读（没有工具 ⇒ call:null，执行器接）

R4 调度器等依赖版本对齐
  OK  版本到齐后才执行（等到了才放行）
  OK  等待不是忙轮询（只读了几次版本）｜polls=3
  OK  等不到 ⇒ dependency-timeout｜{"code":"dependency-timeout","message":"依赖版本在 deadline 内没对齐：file:missing.json（现在 还没这一版，要 ≥1）"}
  OK  超时点名缺哪个键＋现在多少
```

- **写只翻成既有工具调用**（`edit_cognition` 的那几栏）⇒ 权限表与「先读后写」仍由工具执行器判，
  写入口仍 5 条、工具仍四件（`check-code-health ⑥` 仍 `条数=5`）；
- 版本键：`seq`／`cursor`（main 的号与游标）／`cache:<owner>`／`file:<相对路径>`（内容指纹 FNV-1a）；
- 等待退避 5→100ms，**不忙轮询**；到 `deadline` 仍未对齐 ⇒ `dependency-timeout` 并点名；
- 出话前的真实使用：`ui-api-turn-reply.ts` 出话前 `waitFor([{key:'file:memory.json'}])`（对齐即放行；
  2 秒内没对齐只记 gap，不阻断这一轮）。

## 三 · R5／R6 审计、幂等、本机限定

```
R5 审计与幂等
  OK  同 idempotencyKey ⇒ 只执行一次｜executed=1
  OK  第二次直接返回首次结果（回执里说明是幂等）
  OK  审计行：actor/id/ok/idempotent 都在｜{"id":"r5-b","actor":"plugin","ok":true,"idempotent":true,"waitedMs":0,...}
  OK  审计行带 waitedMs / durationMs

并发：单队列串行
  OK  最多同时一件在跑｜maxActive=1

R6 本机限定
  OK  请求面只有一条路由 POST /request
  OK  监听只许本机/私网：127.0.0.1 可以
  OK  监听负控：0.0.0.0 不行
  OK  监听负控：公网 IP 不行
```

- 传输：**唯一请求面 `POST /request`**，走服务层既有鉴权（`Authorization: Bearer <sessionToken>`，127.0.0.1）；
- 审计：每次派发一行进 stderr（`[request] id=… actor=… op=… target=… ok=… code=… waited=…ms`），
  进程内保留最近 200 条（`auditLog()`）；
- 模型那条是**出站客户端**（调用模型端点），不是请求服务。

## 四 · R7 DSH 边界

```
R7 DSH 边界（只传文本，不直接写产品 runtime）
  OK  门铃只发 HTTP（不 import fs、不写文件）
  OK  协议件零 fs
  OK  调度件零 fs／零钟（now/sleep 注入）
  OK  交接装配不写产品 runtime（只读档案索引 + 发 HTTP）
```

〔找人〕仍是台词里的一行文本；DSH 侧没有拿到产品目录，也不给写口。

## 五 · T1／T2 外部客户端

- **T1 在途超时**：非流式模型调用接上「到绝对截止时刻就失败」那道闸（注入 `delay`；SSE 本来按
  `deadlineEpochSeconds` 主动断开）。实测（挂起的 `httpPost`）：`with-delay: rejected:deadline-exceeded(在途超时:已到绝对截止时刻)`；
  不注入 `delay` 时行为与改前逐字相同（只在发起前检查）。
- **T2 出站清单机检**：`node app/scripts/check-outbound-inventory.mjs`

```
OUTBOUND-INVENTORY PASS files=12 call-sites=15
  OK  清单内 adapters/model-remote.ts｜云模型
  OK  清单内 adapters/weather-reality.ts｜open-meteo ＋ ip-api
  OK  清单内 adapters/handoff-wire.ts｜门铃（127.0.0.1:19390）
  OK  清单内 cli/serve.ts｜本机 /models 自检
  ...
  OK  S2 没有清单外的出站文件
  OK  S3 负控：假的新外发文件会被抓（判据不是恒绿）｜[{"rel":"core/sneaky-new-outbound.ts","calls":["fetch"]}]
  OK  S4 体验计划（本机文件不发送）零出站调用
```

## 六 · S 支持库（不另起一层）

- `support-catalog.ts` 增三条（id 接在各类末尾）：**S18** dispatch「调度器等待依赖版本对齐」、
  **V14** validate「外部请求准入」、**L08** lifecycle「审计/幂等/依赖超时」；为不动已被棘轮登记的
  原文件行数，三条放在 `support-catalog-request.ts` 由原表展开；
- `support-consumers.ts` 增两条读者：`prompt-render-waits-memory-version`（提示词渲染等记忆版本）、
  `request-audit-stderr`（请求审计读数），同样抽在 `support-consumers-request.ts`；
- `team/spec-support-graph.md`／`spec-main-boundary.md` 已同步（§7／§5）；
- `h110-support-lib.mjs anchors`：**新增三条全部解出**（`ANCHORS ok=3 unresolved=54 total=57`）。
  ⚠️ 那 54 条是**既有债**：它们指向已拆件的 `core/main.ts`（现 250 行），本单之前就解不出，本次未动。

## 七 · G 门禁

| 项 | 结果 |
|---|---|
| `gate-fast` | **PASS（31 步；69.2s）**（原 29 步＋两条新机检） |
| `check-request-protocol` | PASS，38 项 |
| `check-outbound-inventory` | PASS，16 项 |
| `check-ui` | PASS |
| `check-code-health` | 无新超线（债额仍 112；文件/函数都压回登记线内） |
| `app/data/**` 0 diff | ✅ |
| 写入口 | 仍 5 条（`check-code-health ⑥`） |
| 档案 | 不动（只改 `app/**`、`team/**`） |
| 成品 | `build-product.mjs` 已重建 |

## 八 · `git show --stat` 与动了哪些文件

```
21 files changed, 1351 insertions(+), 168 deletions(-)
```

| 文件 | 为什么 |
|---|---|
| `core/request-protocol.ts`（新） | 请求契约＋准入白名单＋翻成既有工具调用 |
| `core/request-dispatch.ts`（新） | 单队列＋依赖版本等待＋幂等＋审计 |
| `core/support-catalog-request.ts`（新） | S18／V14／L08 三条登记（不撑大原表） |
| `core/support-consumers-request.ts`（新） | 两条读者登记 |
| `adapters/request-route.ts`（新） | `POST /request` ＋ 产品调度器 ＋ 出话前等待口 |
| `adapters/request-executor.ts`（新） | 请求 → 注册表执行器（不新开写路） |
| `adapters/request-versions.ts`（新） | 版本源（seq／游标／文件指纹） |
| `adapters/model/delay.ts`（新） | 在途超时的等待口（定时器 unref） |
| `adapters/model-local-endpoint.ts` | 非流式调用接在途超时（`settleWithDeadline`） |
| `adapters/model/shared-client.ts`／`cli/product-model.ts` | 注入 `delay`（产品两处模型工厂） |
| `adapters/ui-api-all.ts`／`ui-api-config.ts` | 挂 `/request`、把调度器接进装配与出话前等待 |
| `adapters/ui-api-turn-reply.ts` | 出话前等记忆库版本（对齐即放行，超时只记 gap） |
| `core/support-catalog.ts`／`support-consumers.ts` | 各一行：展开新登记的条目/读者 |
| `app/scripts/check-request-protocol.mjs`（新） | R1–R7 机检（38 项，带负控） |
| `app/scripts/check-outbound-inventory.mjs`（新） | T2 出站清单（16 项，带负控） |
| `app/scripts/gate-fast.mjs` | 上述两条接进门禁（29→31 步） |
| `team/spec-support-graph.md`／`spec-main-boundary.md` | 同步新条目与边界口径 |

## 九 · 残余风险／未做

1. **既有仪器陈旧**：`h110 anchors` 的 54 条、`h49-consumers` 的 18 条红，都是 `main.ts` 拆件后的行号漂移，
   与本单无关（本单前就在）；要修需另开一单重锚。
2. **能力边界**：`world`／`settings`／`state` 的请求只读已接（读取器），`archive` 读取器未装配 ⇒ 该 target
  读请求会如实返 `executor-rejected`（不编内容）。
3. **动态预算/档位感知**未做（上一单已列为已知残留）。
4. 请求面无速率限制；审计只进 stderr＋进程内缓冲（未落盘）。
