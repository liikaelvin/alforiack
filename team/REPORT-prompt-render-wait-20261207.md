# 报告 · 提示词渲染的依赖等待（R4/S1 真实接入）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PROMPT-RENDER-WAIT-20261207` |
| 日期 | 2026-12-07 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 结论 | 渲染前等**记忆库＋断面（情绪/情感）＋信念库（懒建则免）**三份；预算＝本轮 deadline；到点未对齐 ⇒ **可见失败**（不再静默用旧版本） |

---

## 一 · P1：渲染点等哪些键（原始输出）

`node app/scripts/check-request-protocol.mjs`（47 项全绿；P4 段节选）：

```
P4 提示词渲染等哪些版本（P1 三份）
  OK  等待集合声明了三份：记忆库／断面／信念库｜["file:memory.json","file:snapshot.json","file:beliefs.json"]
  OK  信念库在 ⇒ 三份都等
  OK  信念库不在（懒建）⇒ 只等记忆＋断面｜["file:memory.json","file:snapshot.json"]
  OK  负控：改回「只等 memory」⇒ 守卫必红
```

- 声明处：`adapters/request-route.ts:PROMPT_RENDER_WAIT_KEYS`（三份）；
- 实际等待：`promptRenderWaitKeysOf({ hasBeliefs })` —— 信念库文件不在时渲染本来就不读它，列进去等会**永远等不到**
  （`app/runtime/beliefs.json` 目前就不存在，属懒建）；
- 出话层调用点：`adapters/ui-api-turn-reply.ts`（\`/turn\` 出话前，紧跟工具步骤之后）；
- 探针里逐个「旧版/缺版」都验证过：`三个键都旧/缺 ⇒ 先等，到齐后放行`。

## 二 · P4：逐键「等／放行／超时」读数

```
P4 渲染点逐键等待／对齐放行／超时可见失败
  OK  三个键都旧/缺 ⇒ 先等，到齐后放行｜{"ok":true,"unmet":[],"keys":[...三份...]}
  OK  等待不是忙轮询（读版本次数有限）｜polls=9
  OK  放行时预算按传入 deadline（不是写死的 2 秒）｜now=1000.015
  OK  到 deadline 仍未对齐 ⇒ ok:false（调用方可见失败）
  OK  超时点名缺哪个键｜["file:beliefs.json（现在 还没这一版，要 ≥1）"]
```

超时原文（会被抛出去、`/turn` 当场失败，不用旧版本渲染）：

```
dependency-timeout：出话前依赖版本没对齐（file:beliefs.json（现在 还没这一版，要 ≥1））；这一轮不渲染（不用旧版本顶）
```

## 三 · P2／P3：deadline 与退避

- 预算：取**本轮 `s14.deadline`**（`pipeline.result.readings.s14`）；取不到才回落到 `now + 30s`（并如实写进 stderr 读数）；
- 退避：调度器 5ms 起、翻倍、100ms 封顶（`core/request-dispatch.ts:createWaitFor`），**没有忙轮询**；
- 读数一行：`[request-wait] ok=… keys=… deadline=…`（产品冒烟实测：
  `keys=file:memory.json、file:snapshot.json deadline=1796617696`）。

## 四 · P5：支持库同步

- `support-consumers-request.ts`：读者 \`prompt-render-waits-memory-version\` → **\`prompt-render-waits-versions\`**，
  读 \`['memory-library','snapshot']\`（信念库无独立产出登记、且懒建——已在注释里写明为何不读它）；
- `support-catalog-request.ts:S18`：trigger／calls／consumedBy／lifetime／check 都写明
  「提示词渲染前等记忆库＋断面＋信念库（懒建则免）」「超 deadline ⇒ dependency-timeout，可见失败」；
- `h110 anchors` 仍 `ok=57`（S18 的锚点文本未变）。

## 五 · G：门禁

| 项 | 结果 |
|---|---|
| `gate-fast` | **PASS（33 步；83.7s）** |
| `check-request-protocol` | PASS，**47 项**（原 38 ＋ P4 九项） |
| `check-ui` | PASS |
| `app/data/**` | 0 diff |
| 写入口／工具 | 5 条／四件（未动） |
| 成品 | `build-product.mjs` 已重建；假模型 × 真数据流冒烟 `DATAFLOW-FAKE PASS`（含 `[request-wait]` 一行） |

## 六 · \`git show --stat\`

（与同批的支持库重锚单合并提交）

| 文件 | 为什么 |
|---|---|
| `app/src/adapters/request-route.ts` | 三份等待键常量／动态集合／`assertPromptWaitKeys` 守卫／`waitForPromptRender` |
| `app/src/adapters/ui-api-turn-reply.ts` | 出话前改用三份键；预算＝本轮 deadline；超时抛 `dependency-timeout`（去掉「只等 memory＋静默 gap」） |
| `app/src/core/support-catalog-request.ts` | S18 条目同步等待集合与失败语义 |
| `app/src/core/support-consumers-request.ts` | 读者改名并列出实际集合 |
| `app/scripts/check-request-protocol.mjs` | 新增 P4 九项断言（含「只等 memory 必红」的负控尺） |

## 七 · 残余风险

1. **可见失败会让聊天报错**：这是所有者在本单选的口径（默认可见失败）。若之后改成「旧版本＋明确 gap」，
   只需把 `throw` 换成 gap ＋读数（一行改动）。
2. 信念库懒建：它第一次出现之前不参与等待；之后每次渲染都会等它（文件在就等）。
3. 等待是**串行队列**的一部分（与 `/request` 共用一个调度器），极端情况下会让 `/request` 排在一轮出话之后；
   当前无速率限制，若实测有卡顿，可给调度器加超时或给请求面单独队列（未做）。
