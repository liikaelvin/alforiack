# 外包任务单：提示词分层产品装配接入与不可见日志定位

> 交单人：主线程（提示词分层）  
> 接收人：外部实现/调试者  
> 目的：把已经存在但**无法确认是否生效**的分层 system 覆盖，接成可验证的产品路径；只做装配与验证，不改提示词口径。  
> 使用独立 worktree/分支；不要直接改主工作区。

## 1. 现状（已核实）

- `app/src/core/prompt/layers.ts`：分层器已实现，纯夹具 PASS。
- `app/src/adapters/prompt-layers-wire.ts`：运行目录 → `PromptBlock[]`；四态夹具 PASS。
- `app/src/core/reply.ts`：已有 `systemPrompt` 覆盖（只换 system，messages 不变）。
- `app/src/adapters/ui-api.ts`：`PRODUCT_LAYERS_V1=1` 时尝试构建分层 system 并传给 `composeReplyFromReadings`；默认关。
- 产品 V2 日志块已修：`buildPromptLogBlock` 优先读 `blocks`，有回归 `check-prompt-log-v2`。

**问题**：沙盒启动时 `runTurnRound` 入口能看到 `PRODUCT_LAYERS_V1=1`，但后续 `stderr` 探针（after-legacy / after-log / before-layer / 分层构建）不出现；同一轮 stdout 的 `[turn-timing]`、`[turn.post]` 正常。  
⇒ 不能确认分层 system 是否真的送进模型；当前不能算“已接产品”。

## 2. 本单要回答/交付

1. **定位**：为什么入口日志出现、后续探针不出现？
   - 是早退、另一条出话装配、日志被吞、还是构建/覆盖块没被执行？
   - 用 `config.log`/stdout/文件落点等**可复现**的方式取证，不靠猜。
2. **接入**：让分层 system 在 `POST /turn` 真正生效且可验证：
   - 稳定层（system）一轮一次；
   - 状态/动作/涌现放 turn context，**不塞进稳定 system 前缀**；
   - 返回区留在 messages；
   - 默认关，`PRODUCT_LAYERS_V1=1` 开；旧八段保留回退。
3. **验证**：
   - 用假模型或可观测请求，证明送出的 `system` 是分层器产物（含稳定层/状态层/动作记忆/涌现层）；
   - 同一轮普通工具步不重拼 TurnBase；
   - 记录 `stableHash`、system 字数、blocks 数；不要求真实模型质量；
   - 给出最小复现命令与日志/JSON 证据。

## 3. 边界

- **不改**：`docs/prompt-audit/**`、`docs/flow-canvas2/**`、`product/**`、`app/runtime/**`、`app/data/**`。
- 可改（仅在你的 worktree/分支）：`app/src/adapters/ui-api.ts`、`app/src/core/reply.ts`、`app/src/adapters/prompt-layers-wire.ts`、`app/src/cli/serve.ts`。
- 不新增工具协议，不改身份/信念/涌现口径；这些是主线程/所有者的决定。
- 不跑真实模型也可以；**优先假模型/可观测请求**。
- 不提交主分支；交付 patch/commit 与说明，由主线程 review 后合。

## 4. 验收

- [ ] 能复现“入口有 flag、后续无探针”的根因，附命令与日志；
- [ ] 分层 system 在 `/turn` 真正送模型，有可核对证据；
- [ ] 默认关时旧路径逐字不变；
- [ ] 同一轮普通工具步不重拼 TurnBase；
- [ ] `gate-fast` 15 步 PASS（你的 worktree 内）；
- [ ] 给出 diff/commit 与回滚方式。

## 5. 交付格式

- `docs/prompt-debug/REPORT.md`：根因、证据、改动、验证、风险。
- 一个独立分支/commit（不要合主分支）。
- 复现命令与最小 JSON/日志样例。
- 不确定的地方标“待确认”，不要写成已修好。

## 6. 与主线程的分工

- 主线程：身份/信念/涌现 P0、提示词口径、最终合并。
- 外包：只做产品装配与可观测性；不改口径。
- 报告先给主线程，主线程 review 后再合。

## 7. 追加问题（2026-12-03 真实服务）

外包装配的假模型 e2e 已 11/11 PASS；但**真实模型沙盒**出现不一致，需要继续定位：

- 服务端 `PRODUCT_LAYERS_V1=1` 已确认；
- `ui-api` 模块加载标记已确认；
- `runTurnRound` 入口已确认 `flag=1 legacy=undefined`；
- 但响应 `readings.promptLayers` 缺失；
- `_tmp/rm-cut/app/runtime/cache/turn.json` 里 `promptLayers` 出现 0 次；
- 说明不是响应序列化，而是 `runTurnRound` 返回的 `readings` 本身没有这一格。

要求：

1. 用**测试档案**（所有者已允许）复现，不要动 live 档案；
2. 在 `runTurnRound` 入口后加**可观测**的分段读数（不要只靠 stderr；写进 `readings` 或缓存），定位是早退、另一条装配、还是 bundle 覆盖；
3. 修好后证明真实服务响应含 `promptLayers`，且 `applied/stableHash/systemChars` 与真实送出 system 一致；
4. 不改口径，默认关旧路不变。

证据目录建议：`docs/prompt-debug/real-service/`。

### 7.1 cloud 模型路径继续分叉（2026-12-03 深夜）

- 假模型/local 真服务：11/11 PASS，`promptLayers` 在 `result.readings`，marks/usage 完整。
- 真实 cloud 模型沙盒：仍无 `readings.promptLayers`；`duplicate=false`、`replySource=pipeline`。
- 临时在 `readings` 加 `promptLayersProbe`，cloud 响应里**连 probe 都没有** ⇒ 回传的 readings 不是当前 `runTurnRound` 的读数，或中途被 bundle/缓存覆盖。
- 已移除 probe；开关 trim 修复已提交 `83379d4`。

请在 cloud 模型路径（`PRODUCT_MODEL_TARGET=cloud`，仍是 `POST /turn`）复现，定位 readings 覆盖点；测试档案可用 `_tmp/prompt-test-runtime`。
