# worker 实现口径（2026-11-26 所有者定，取代 B-02 旧实现路线）

> 所有者原话：「工具本质是一个DSH插件的接口，绑定在一个固定会话。（绑定方法参考微信桥接插件。）把这个会话的提示词接管了（我们自己创造一个agent模式。）工具不归软件管理，沿用DHS设置就好。并行用排队等待。」

## 一、结构（三层，谁管什么）

```
心云（产品后端）
  └─ worker-client（adapters/worker-client.ts）
        │  HTTP（本机）：POST /worker/job、GET /worker/job/<taskId>
        ▼
DSH 插件 dsh-xinyun-worker（Host 半）
  ├─ 固定会话：sessionId 写在插件 config 里（幂等 create/adopt，cwd 恒定为心云 workspace）
  ├─ 提示词接管：会话的 agentPreset = 我们自建的 `worker` agent 模式
  ├─ 派活：sessionController.prompt({sessionId, mode:'queue', content:[{type:'text',text:job}]})
  ├─ 收活：读该会话的 assistant 输出，按 JSONL 逐行抓取（坏行/漏 done 都拒）
  └─ 落点：写工作记忆窗口（6h 过期、按 taskId 分开、上限 30）＋动作留痕两句
        ▲
        └─ 工具：**不在插件里管**，沿用 DSH 对该 agent 模式的工具设置
```

要点：
- **工具不归我们管**：worker 能用什么工具，由 DSH 里那个 `worker` agent 模式的工具配置决定（跟 `~/.dsh/agents/*.md` 那批自定义 agent 同一套）。
- **提示词接管**：不做"每次拼提示词"，而是把那个会话的 agent 模式换掉（`agentPreset`），提示词就归我们了。
- **并行＝排队**：`prompt(mode:'queue')` 天然串行；窗口上限 30 只是历史，不是并发。

## 二、worker agent 模式（`~/.dsh/agents/worker.md`）

沿用现有自定义 agent 的 frontmatter 写法（`builder.md` 同格式），正文＝`team/spec-worker-protocol-v2.md` §二 那段狠限提示词：

```
你是一个执行器。你只输出 JSONL —— 每一行一个 JSON，不许多一个字。
…
{"i":<步号>,"did":"…","result":"成|不成|卡住|返工|超时","note":"…","thought":"…"}
…
{"done":true,"outcome":"成|不成|半成","blocker":"…"}
```

model／thinking 由所有者或默认；**工具配置走 DSH**，不在 md 里写死白名单。

## 三、契约（产品 ↔ 插件）

```ts
// POST /worker/job   （鉴权：沿用 DSH 本机的 localhost 约束＋一个共享 token）
{ taskId, what, why?, deadlineSeconds? }        ⇒ 202 { accepted:true, sessionId }

// GET /worker/job/<taskId>?since=<seq>
{ taskId, state:'queued'|'running'|'done'|'failed', steps:[{i,at,did,result,note,thought}], outcome?, blocker? }
```

解析规则（`team/spec-worker-protocol-v2.md` §三）：
- 只认 JSONL；坏行 ⇒ 记一条 `抓取失败` 读数，**不猜**；
- 每步必须带 `i`（整数）、`did`（≤40 字）、`result`（五个词之一）；
- 没有 `done` 行而流结束 ⇒ `state:'failed'`，`blocker:'没有 done 行'`；
- 重复 `i` ⇒ 按 `(taskId,i)` 幂等丢弃。

## 四、产品侧要做的三件

1. `adapters/worker-client.ts`：POST 派活、轮询取步骤；超时按 `deadlineSeconds`；失败留痕不静默。
2. 动作留痕：派活成功 ⇒ `派活：<what>。`；收活完成 ⇒ `活干完了：<outcome>。`（照 B-24 的口径，只这两句）。
3. 阶段反馈：派活到收活之间标 `working`（`turn-progress` 已有这一格，等这个调用点）。

## 五、不做的

- 不在心云里实现工具执行（不自己跑 shell／读文件）——那是 DSH 的事；
- 不把工作记忆窗口写进心云（窗口不进心云，B-02 规格已有）；
- 不做并发派活（排队）。

## 六、落地顺序

1. `~/.dsh/agents/worker.md`（agent 模式）——最先，因为插件与产品都依赖它的 id。
2. DSH 插件 `dsh-xinyun-worker`（Host 半，参考 `dsh-wechat-plugin` 的 `inject`／`sessionController` 用法）。
3. 产品侧 `worker-client` ＋ 留痕 ＋ `working` 阶段。
4. 模拟器：假插件端点 ⇒ 产品 client ⇒ 窗口与留痕，离线可跑（照 `app/scripts/creed-sim.mjs` 的做法）。
