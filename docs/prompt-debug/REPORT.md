# 报告：提示词分层 · 产品装配接入与不可见日志定位

> 任务单：`docs/outsourcing-prompt-integration.md`。分支：`feat/prompt-layers-product`（基于 `3f522a3`，未合主分支）。
> 审计日：2026-12-03。工作方式：独立 worktree（`_tmp/wt-layers`），产品文件零改动在主工作区。

## 结论摘要

1. **「入口有 flag、后续探针不出现」的根因是构建偏斜，不是运行分支**：沙盒里跑的 `dist` 不包含探针所在的那份源码。
   入口那一行来自上一版 dist 里已有的 `[prompt-layers] flag=…`（`git show 4a402c3` 显示它恰在该位置被删），
   而 `after-legacy` / `after-log` / `before-layer` 是之后只改在源码、没重新 `tsc` 的探针。
2. **分层 system 在产品路径上现在是可验证的**：`PRODUCT_LAYERS_V1=1` 时，本轮 `readings.promptLayers`
   回传 `{flag, applied, blocks, stableHash, gaps, systemChars, systemSha256}`，其中 chars/hash 由出话层
   `onPrompt` 用**真正送进模型的那一份 system** 回填；假模型实测同一轮两次调用 system 逐字相同。
3. **默认关仍然逐字不变**：`PRODUCT_LAYERS_V1` 未设时，`readings.promptLayers` 不出现、system 仍是原四块；
   `reply.ts` 的旧路分支只在 `systemPrompt` 显式给出时才覆盖（否则那一行与改前逐字相同）。

## 1. 根因：为什么入口有 flag、后续探针不出现

### 1.1 证据链

- 文档写作时（2026-12-03 18:52，commit `7c84105`）在跑的那份 dist 里，`runTurnRound` 只有一行
  `[prompt-layers] flag=… legacy=…`；它在 `4a402c3`（18:50）被删除，位置就在 `let layeredSystem` 之前。
  ⇒ 只看到这一行、看不到后面几行，说明**跑的是只含这一行的旧 dist**。
- 同一时刻的源码里已有/正在加 `after-legacy`／`after-log`／`before-layer` 探针，但 **dist 没有重新生成**：
  `app/dist/adapters/ui-api.js` 的 mtime 直到 18:52 之后才更新（当前 19:02，是主线程后续重建的）。
- 另一条偏斜：**成品目录的 dist 更旧**——
  `product/app/dist/adapters/ui-api.js` mtime = 2026-12-02 22:56，`grep -c PRODUCT_LAYERS_V1` = 0，
  `product/app/dist/core/prompt/layers.js` 不存在；而启动器写的是 `product/app/dist/cli/serve.js`
  （`product/desktop/launch.mjs:8`）。⇒ 若从成品启动，**连 flag 行都不会有**。

### 1.2 反证：同一份源码重新构建后，探针与分层 system 都正常

用假模型直接跑仓库 dist 的 `/turn`（不启服务、不调真模型）：

```
node _tmp/layers-repro/run.mjs <repoRoot> <distRoot> 1
```

输出（节选）：

```
[prompt-layers] blocks=7 chars=1083 stable=6832fa4cf4e9 gaps=1
[llm] speechCalls=2 sentSystemsEqual=true firstSystemHasStable=true
promptLayers={"flag":"1","applied":true,"blocks":7,"stableHash":"6832fa4c…","systemChars":2042,"systemSha256":"12afba11…"}
```

⇒ 源码与 dist 一致时，分层 system 确实进了模型；这不支持「装配早退／另一条出话链」的假设。

### 1.3 结论与边界

- **已确认**：成品 dist 落后（12-02 构建，不含分层代码）；源码修补后必须重新 `tsc`/`build-product` 才会生效。
- **推断（当时 dist 已被覆盖，无法回看）**：18:47–18:50 之间跑的是 18:38–18:46 构建的 dist，只含 flag 行。
- **未复现**「入口有 flag、后续全部缺失」的原始现场；上面给的是能解释该现象且可复核的两条偏斜。
  复核口径：起进程后 `grep '\[prompt-layers\]'` 其 stderr，并检查 `dist/core/prompt/layers.js` 是否存在。

## 2. 改动（仅本分支）

| 文件 | 改动 | 目的 |
|---|---|---|
| `app/src/core/reply.ts` | 检索循环两条分支（统一层／旧路）在跑循环前调用 `options.onPrompt(roundSystemPrompt(...))`；旧路分支新增 `systemPrompt` 覆盖（只在显式给出时生效） | 把**真正送进循环的那一份 system** 交给装配层；让旧路也能做 flag 实验，默认关逐字不变 |
| `app/src/adapters/ui-api.ts` | `PRODUCT_LAYERS_V1=1` 时构造 `promptLayers` 读数（flag／applied／blocks／stableHash／gaps／systemChars／systemSha256），由 `onPrompt` 回填最终 system；随 `readings.promptLayers` 返回 | 「送没送」不再只靠 stderr；响应里可直接核对 |
| `docs/prompt-debug/tools/e2e-layers.mjs` | 假模型 e2e（本报告附件，不在产品源码） | 一条命令验证开/关两种行为 |

设计取舍：
- **只覆盖 system**，messages 仍由原路生成；稳定前缀在最前，动态层按 `stable→state→action→emergent` 追加，
  所以「稳定前缀逐字不变」仍然成立（`stableHash` 只覆盖稳定层）。
- 读数里的 `systemChars/systemSha256` 是**最终送出那份**（含检索循环的判据段／问句段、now 行、找人段），
  不是 `buildTurnBase` 的中间产物；`stableHash` 仍是分层器口径，两者不混。

## 3. 验证

### 3.1 假模型 e2e（开）

```bash
node docs/prompt-debug/tools/e2e-layers.mjs --dist _tmp/wt-layers/app/dist --flag 1
```

实测（2026-12-03）：

```
flag=1 llmCalls=2 layeredCalls=2
PASS A1 至少有两次调用使用分层 system
PASS A2 同一轮 system 逐字相同
PASS A3 system 含稳定层 / 状态层 / 动作记忆 / 检索判据段
PASS A4 读数 applied / systemChars 一致 / systemSha256 一致
PASS A5 stableHash 非空
E2E PASS（pass=10 fail=0）
```

读数样例：

```json
{"flag":"1","applied":true,"blocks":7,
 "stableHash":"6832fa4cf4e9b82439152f3e14ea78285f0b2ea37e88c97ddae868a4a85bd6cc",
 "gaps":["涌现：仅期待涌现有读口；记忆/认知涌现未接"],
 "systemChars":2042,
 "systemSha256":"12afba118c1f055ae89558ef4250a60a8eed9da60e05915c80c9c757c0ab7b3d"}
```

### 3.2 假模型 e2e（关）

```bash
node docs/prompt-debug/tools/e2e-layers.mjs --dist _tmp/wt-layers/app/dist --flag 0
```

```
PASS B1 没有任何 system 含【稳定层】
PASS B2 响应没有 promptLayers
PASS B3 旧路 system 非空
E2E PASS（pass=3 fail=0）
```

### 3.3 快速门禁

```bash
cd _tmp/wt-layers && ../../product/desktop/runtime/node.exe app/scripts/gate-fast.mjs
```

实测（2026-12-03，本分支）：**GATE-FAST PASS（50.1s；15 步）**，含
`check-prompt-layers`、`check-prompt-layers-wire`、`check-prompt-log-v2` 与 12 步 charter/期待自检。

## 4. 合并／部署注意

- 本分支**不能直接让成品生效**：成品跑 `product/app/dist`，需要主线程在合入后跑
  `node app/scripts/build-product.mjs`（重镜像 dist/data/ui）或按产品口径重新打包；否则仍会看到旧行为。
- 若只想临时验证：从仓库根起 `node app/dist/cli/serve.js`（cwd＝仓库根，`app/runtime` 才解析对）。
- 默认关：不设 `PRODUCT_LAYERS_V1` 时响应里没有 `promptLayers`，提示词路径与改前逐字相同。

## 5. 风险与待确认

1. **动态层在 system 里，不在 messages 里**：任务单写「状态/动作/涌现放 turn context」；本次只做了
   `system = 四层 TurnBase`（稳定层在最前）。缓存前缀成立，但若要求「动态层不进 system」，需要下一步
   把 TurnBase 拆成 system＋首条 user 消息，属口径变更（**待确认**）。
2. **`stableHash` 与最终 system 的 hash 不是一回事**：前者只覆盖稳定层；后者含判据段/now/找人段。
   报告已分别记录，缓存失效判据应读 `stableHash`。
3. **e2e 用假模型与样本运行目录**：证明「送进去了」，不证明回答质量，也不覆盖真模型分支。
4. **检索循环开/关**：e2e 覆盖了开循环（本轮实际两段调用）；关循环的单段路径由同一 `rendered.system`
   覆盖，未单独加断言（**待确认**是否要补）。
5. 主线程在 18:44–19:00 已连续修了日志块 V2／边界等；本分支基于 `3f522a3`，合并时需 rebase。

## 6. 回滚

- 不合并本分支即可；flag 默认关，主分支行为不受影响。
- 若已合并：`git revert <本分支 commit>`；或临时不设 `PRODUCT_LAYERS_V1`（默认路径逐字不变）。

## 附：分支与提交

- 分支：`feat/prompt-layers-product`（worktree `_tmp/wt-layers`）
- 基线：`3f522a3`
- 提交：`d10b2a1`（`feat(prompt): 分层 system 可验证读数＋旧路覆盖（假模型 e2e 通过）`）
  - `app/src/adapters/ui-api.ts`：+33
  - `app/src/core/reply.ts`：+15/−2
- 复现工具：`docs/prompt-debug/tools/e2e-layers.mjs`（主工作区，未随分支提交；只读产品）

## 7. 追加复测：真实服务里「promptLayers 缺失」（2026-12-03 晚）

详见 [real-service/REPORT.md](real-service/REPORT.md)。结论：

- **读数在 `result.readings.promptLayers`**（`/turn` 外层是 `{code:"ok", result:{…}}`），不是顶层 `readings`；
  真服务复测已见 `applied:true`、`systemChars=1289`、`systemSha256` 与实际送出 system **一致**。
- 原证据 `_tmp/rm-cut/.../turn.json` 是 **2026-12-02 22:57** 的旧样本（早于分层代码），里面的 0 次不说明问题。
- 新增分段读数 `marks: [entry, layer-built, reply-sent, reply-done]`（失败带 `error`）：
  早退时可见「有 reading、无 reply-sent、applied:false」，不再与「没读数」混为一谈。
- 分支 `feat/prompt-layers-marks`（基线 `70a3947`，提交 `45acb73`），`GATE-FAST PASS（61.2s；16 步）`；
  复现：`node docs/prompt-debug/real-service/run.mjs --dist app/dist --flag 1`。
