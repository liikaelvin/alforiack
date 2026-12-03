# 真实服务复测：`readings.promptLayers` 为什么「看不见」

> 对应 `docs/outsourcing-prompt-integration.md` §7。复测日：2026-12-03 晚。
> 复现：`docs/prompt-debug/real-service/run.mjs`（真服务 `cli/serve.js` ＋ 假模型端点，不碰 live 档案）。

## 结论

**分层 system 在真实服务里是生效的；`promptLayers` 也在响应里——只是位置是 `result.readings.promptLayers`，不是顶层 `readings`。**
另外，原先用来证明「缺失」的 `_tmp/rm-cut/.../turn.json` 是 **2026-12-02 22:57** 的旧样本（早于分层代码），里面有 0 次是必然的。

复测读数（repo dist，`_tmp/rm-cut` 副本，`PRODUCT_LAYERS_V1=1`）：

```
[turn] status=200 reply="我在。"
[turn] bodyKeys=["code","result"]
[turn] promptLayers={"flag":"1","applied":true,"blocks":6,
  "stableHash":"2d3e19836cb4ee…",
  "systemChars":1289,
  "systemSha256":"28406380562a3f…",
  "contextChars":527,
  "marks":["entry","layer-built","reply-sent","reply-done"],
  "inputTokens":1234,"outputTokens":5,"cacheReadInputTokens":0}
[turn] readings keys=["promptLayers","feed",…]
[cache] turn.json entries=1 promptLayers={…同上…}
[model] calls=3 layered=2
[model] systemChars=1289 head="【稳定层】…"
[model] matches: chars=true sha=true stableHash=true
```

`PRODUCT_LAYERS_V1` 未设时：`promptLayers=null`、`readings` 里没有该键、模型收到的 system 不含【稳定层】。

**早退仍然可见**（`--refuse 1`：让壁判「越界」，这一轮不送话）：

```
[turn] reply="用户的消息被世界拒绝了。"
[turn] promptLayers={"flag":"1","applied":false,"blocks":6,
  "systemChars":329,"contextChars":527,
  "marks":["entry","layer-built","reply-done"]}   ← 没有 reply-sent
```

⇒ 读数区分得开三件事：`layer-failed`（构建失败）、`reply-done` 无 `reply-sent`（这一轮没送话）、`reply-sent`（分层 system 真进了模型）。

## 三个「看起来缺失」的来源

| # | 来源 | 证据 | 结论 |
|---|---|---|---|
| 1 | **响应是包着的** | `/turn` 回 `{code:"ok", result:{…}}`；读数在 `result.readings.promptLayers` | 若检查 `body.readings` 会得到 `undefined`。复测里 `bodyKeys=["code","result"]` |
| 2 | **证据文件是旧样本** | `_tmp/rm-cut/app/runtime/cache/turn.json` mtime = **2026-12-02 22:57**，早于分层代码（12-03 18:38+） | 真实运行写的是运行目录自己的 cache；副本跑完后 `entries=1` 且含 `promptLayers` |
| 3 | **早退时旧读数可能为空** | 构建失败 ⇒ 旧实现 `promptLayersReading=null`；世界拒绝/睡眠闸 ⇒ 没有 `onPrompt`，`applied=false` | 只看「有没有」会把「没送话」误判成「没读数」 |

## 本次改动（分支 `feat/prompt-layers-marks`，基于 `70a3947`，commit `45acb73`）

`app/src/adapters/ui-api.ts`：

- `PromptLayersReading` 增加：
  - `marks: string[]`：`entry` → `layer-built`／`layer-failed` → `reply-sent` → `reply-done`；
  - `error?: string`：构建失败原文（不静默）；
  - `contextChars?: number`：拆出去的上下文层字数（system／context 已分离）。
- **入口先落一条 reading**（`marks:['entry']`）：此后无论构建失败、世界拒绝、还是正常出话，响应与缓存里都能看到走到哪一步；
  `layer-failed` 会带 `error`，`reply-sent` 才代表分层 system 真进了模型。
- 默认关不变：未设 `PRODUCT_LAYERS_V1` 时 `promptLayers` 这一格完全不出现。

## 复现步骤

前提：repo `app/dist` 已按当前源码构建（`tsc -p app/tsconfig.build.json`）。

```bash
# 开（真实服务 + 假模型端点）
node docs/prompt-debug/real-service/run.mjs --dist app/dist --flag 1

# 关
node docs/prompt-debug/real-service/run.mjs --dist app/dist --flag 0

# 早退（壁判越界，这一轮不送话）
node docs/prompt-debug/real-service/run.mjs --dist app/dist --flag 1 --refuse 1
```

脚本做的事：
1. 复制 `app/data` ＋ `--runtime`（缺省 `_tmp/rm-cut/app/runtime`）到 `_tmp/real-service/run`；
2. **清掉副本的 settlement／signals／subconscious／cache**：样本里带着比本机墙钟晚的结算水位，会触发
   「时钟不得倒退」早退（本轮复测踩到过；只动副本，源盘不动）；
3. 起假 OpenAI 端点：`wall` 判「不越界」、检索第一段回 `need:false`、其余回台词；
4. 以 cwd＝副本起 `app/dist/cli/serve.js`（`PRODUCT_MODEL_TARGET=local`、`DSH_LLM_BASE_URL` 指假端点）；
5. `POST /turn`，读 `result.readings.promptLayers` 与副本 `app/runtime/cache/turn.json`，并核对假模型实际收到的 system 字数/hash。

## 限制与待确认

- 假模型端点不是真模型：只证明「装配与读数」，不证明回答质量；wall／检索第一段的回复是脚本按提示词特征固定回的。
- 样本时间水位问题：换别的档案时同样要先对齐副本水位（脚本已处理），否则会看到「world 拒绝」而不是分层问题。
- 产品（`product/app/dist`）需要主线程重建/重镜像后才会带这些读数；本报告只用 repo dist 验证。
- 响应外层 `{code,result}` 是既有契约，本次不改；检查口径应为 `result.readings.promptLayers`。

## 分支／门禁

- 分支 `feat/prompt-layers-marks`（worktree `_tmp/wt-layers`），基线 `70a3947`，提交 `45acb73`
  （`feat(prompt): 分层读数分段标记（entry/layer-built/reply-sent/reply-done）＋失败留痕`，1 文件 +31/−1）。
- 门禁：`GATE-FAST PASS（61.2s；16 步）`（含 `check-stable-identity` 等；脚本日志见 `samples/`）。
- 证据：`samples/real-on.log`／`real-off.log`／`real-refuse.log`。
