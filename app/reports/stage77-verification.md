# 阶段 6 收官段 独立验收（verifier）· task-77

**范围**：`task-76` 交付（真触发 ＋ 真实延迟判定）。**白名单**：`team/spec-stage6.md`／`dev-brief`／`write-log`／`team/research/stage6-real-trigger-run.md`／`app/**`。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD 真模型留档 outputs=3 条；产品侧留档 3 份 ⇒ 该轮有效`。
**命令／退出码**：`app/verify/check-stage77.mjs`（**我方独立**：自读留档＋自建注入时钟＋自算 SHA）→ **0**（`FAIL 项 = 无`）；回归 `check-stage6`(25/25)／`stage5`／`stage4`／`stage3b`／`stage3`／`compile-chain`／`import-graph`／`convert` → **全 0**。

**1 · 真触发由真模型留档驱动（不是桩）— 通过**。我方独立驱动 `createLocalRecordedModel` ＋ `runWiring`：`real-success` ⇒ `failureCount=0`、**不退基线**、判 `通过`；`real-timeout` ⇒ `failureCount=1` 且 **`fail→baseline=real-timeout`**；`real-refused` ⇒ `failureCount=1`。驱动源＝`local-model-recorded.json`（`kind` 含「真模型留档」、`source=team/research/stage6-real-trigger-run.md`、带 `sourceSha256`）✓。
　　**一并留痕（来源区分）**：失败证据**两条来源**——**产品自身客户端** 2 份（`local-model-call-fail-deadline.json` 的 `deadline-exceeded(发起前即已过期)`；`fail-refused.json` 的 `product-http-error(...) ECONNREFUSED`，`latencyMs=6`）＋**expert 的 curl 轮**（抽取件里以 `原文=curl: (7) …` 保留）。**两者都不是桩**。
**2 · 真实延迟判定 — 通过**。真实读数：**含加载 3825 ms／稳态 131 ms**（另有首答 238 ms）；与夹具样本 `[100,120,90,200,110]` **交集 0** ⇒ **未用夹具数值**；「采用哪一个」的口径**已落在产出**（`sources.ts`：同来源内真实读数、**不跨轮混用**）；实际判定用**真实稳态 131 ms ≤ 10000** ⇒ `通过`。
**3 · 阈值 — 通过**：本地 `latency-only` ＋ 上限 **10 000 ms** ＋ `kind` 带「Lead 解读／可更正」标注；**`REMOTE_THRESHOLDS === null`**。
**4 · 待前置只剩「远端凭证」— 通过**：`WIRING_PENDING_ITEMS` **1 条**（`远端凭证`）；**判定逻辑哈希未变**（`diary/library.ts 144049da…`／`memory/library.ts dd84f08e…`）。
**5 · Lead 追加：产品自己的 HTTP 客户端是否真联通 ＋「谁发的」— 通过**。①三份产品留档**均带产品特征位**：`producedBy=app/dist/cli/probe-local.js(产品代码:cli/probe-local.ts)`、`httpClient=product(adapters/http-post.ts;注入给 adapters/model-remote.ts)`、`externalToolsUsed=false`；②**请求 system 与产品提示逐字一致**——留档 `systemSha256` ＝ **我独立算的** `prompt-instance-v2.json` 的 `requestSentToModel.system` 之 SHA（`984804f4…`），且 `promptSha256` ＝ 该文件的文件 SHA（`44d1d0c6…`）；③成功轮 `ok=true`、`endpoint=127.0.0.1:8086`、应答原文 `嗯，休息一下就好了。`（`latencyMs=285`）⇒ **产品客户端对本地服务真联通**；④**「谁发的」可区分**：产品侧措辞＝`product-http-error(…)+ECONNREFUSED`（Node 套接字风格，`latencyMs=6`），curl 侧＝`curl: (7) Failed to connect … after 2036 ms` ⇒ **两条来源措辞与耗时都不同**。

**负控制（两条，实测有效）**：①**用桩替换真留档 ⇒ 报出**（真留档判真、`kind=测试输入·夹具` 的桩留档判假）；②**用夹具延迟数值代替真实读数 ⇒ 报出**（`200` 被拒，`131`／`3825` 通过）。

**排除项（逐条列出，不得沉默略过）**：① **远端凭证**（待前置：外网不通＋格式未载）；② **本地真 spawn 接入**（本轮仍「读留档」，真 spawn 留真接入轮）；③ **API 那套阈值**（待真接入）；④ **已知非确定性已单独登记**（采样参数未固定、`seed` 未发 ⇒ 服务默认随机；且「与 curl 轮读数不可直接比较」已写进 `sources.ts`）。
**无法判定**：远端 API 路的端到端指标（本机不可达）。
**R-015 取样版本（前 16 位）**：`local-model-call-record.json 8D412C73…`、`…fail-deadline FCC7EF56…`、`…fail-refused E5F973A5…`、`local-model-recorded.json 7C383032…`、`prompt-instance-v2.json 44D1D0C6…`、`sources.ts 6E3566A4…`。**未发现申报不符**（0 处）。
