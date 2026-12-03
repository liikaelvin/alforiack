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

## 本次改动（分支 `feat/prompt-layers-marks`，基于 `70a3947`，提交 `45acb73`＋`a4110ee`）

`app/src/adapters/ui-api.ts`：

- `PromptLayersReading` 增加：
  - `marks: string[]`：`entry` → `layer-built`／`layer-failed` → `reply-sent` → `reply-done`；
  - `error?: string`：构建失败原文（不静默）；
  - `contextChars?: number`：拆出去的上下文层字数（system／context 已分离）。
- **入口先落一条 reading**（`marks:['entry']`）：此后无论构建失败、世界拒绝、还是正常出话，响应与缓存里都能看到走到哪一步；
  `layer-failed` 会带 `error`，`reply-sent` 才代表分层 system 真进了模型。
- 每轮落一份盘上读数 `app/runtime/prompt-layers.json`（cache 之外；写失败只记 stderr、不影响这一轮）：
  响应与文件两处可对照，用来区分「响应路径错／看错进程」与「没跑到」。
- 默认关不变：未设 `PRODUCT_LAYERS_V1` 时 `promptLayers` 这一格与落盘文件都不出现。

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

## 7.1 cloud 模型路径（2026-12-03 深夜）

复现命令：

```bash
node docs/prompt-debug/real-service/run.mjs --dist _tmp/wt-layers/app/dist \
  --target cloud --runtime _tmp/prompt-test-runtime --flag 1
```

实测（`PRODUCT_MODEL_TARGET=cloud`，模型端点仍指本地假服务；测试档案 `_tmp/prompt-test-runtime`）：

```
[turn] status=200 reply="我在。"
[turn] promptLayers={"flag":"1","applied":true,"blocks":8,
  "stableHash":"8121c4141758f6d8…","systemChars":1364,
  "contextChars":527,"marks":["entry","layer-built","reply-sent","reply-done"]}
[file] prompt-layers.json={…同上…}
[model] calls=3 layered=2
[model] matches: chars=true sha=true stableHash=true
```

用 **成品 dist**（`product/app/dist`，20:47 构建）跑同一档案同样有读数。⇒ **cloud target 本身不会覆盖 readings**；
「cloud 响应缺」要按「响应来自哪个进程/哪份代码/哪个运行目录」去查，而不是模型分支。

### 三个检查点（按顺序）

| 检查点 | 位置 | 含义 |
|---|---|---|
| 1 | `result.readings.promptLayers` | 响应路径：`/turn` 外层是 `{code:"ok", result:{…}}` |
| 2 | 运行目录 `app/runtime/cache/turn.json` 最后一笔 `data.readings.promptLayers` | 本轮模块产物 |
| 3 | **新增** 运行目录 `app/runtime/prompt-layers.json` | 与响应无关的盘上证据；响应被挡/看错进程时仍能判断「这轮到底跑没跑」 |

`marks` 判定树：

- 文件在、响应没有 ⇒ 响应路径/外层/另一个进程（不是本轮的 readings）。
- 文件也没有 ⇒ 没走到（`marks` 停在 `entry`/`layer-failed`）或进程不是这份代码。
- `turn.json` 的 `trace.at` 是旧时间 ⇒ 看错了运行目录（`_tmp/prompt-test-runtime/cache/turn.json` 是 **12-02 22:57** 的旧样本）。

### 环境侧已见风险（不是代码分支问题）

- 启动器 `product/desktop/launch.mjs:241`：`PRODUCT_LAYERS_V1: process.env.PRODUCT_LAYERS_V1 ?? '0'`
  ⇒ 不显式给 `1`，成品默认关，响应里当然没有 `promptLayers`。
- `83379d4` 的 trim 修复若没进成品 dist（成品构建时间要晚于它），带空白/CR 的环境值会被判成非 `1`。
- 历史 `product/state/logs/main.err.log` 有 `EADDRINUSE 8099`：旧服务进程占端口时，新进程起不来，
  请求会打到旧进程（旧代码/旧 env），表现就是「连 probe 都没有」。

### 坑：诊断文件不能写进 cache 目录

把 `prompt-layers.json` 放进 `app/runtime/cache/` 会让缓存泵报
`片区 schema 不符（app/runtime/cache/prompt-layers.json）` ⇒ `/turn` 500。
诊断文件必须放 cache 之外（本次放运行目录根：`app/runtime/prompt-layers.json`）。

## 7.2 真实 cloud 进程复现（2026-12-03 21:1x）——旧进程占位

**结论：同一份 `_tmp/rm-cut/app/dist`＋同一运行目录，新起一个进程走真实 cloud 模型，读数正常。**
阻断点是「回答你请求的那个进程」不是当前 dist：机器上同时挂着 4 个旧的 `serve.js`（20:51–21:05 启动），
它们各自在启动时加载了当时的代码；`_tmp/rm-cut/app/dist` 在 **21:06** 才被重建。

```
# 进程（PowerShell Get-CimInstance 导出，cwd 都是 _tmp/rm-cut）
27044 | 20:51:06 | node.exe app/dist/cli/serve.js --port 18115
25476 | 20:51:59 | node.exe app/dist/cli/serve.js --port 18116
16872 | 20:57:40 | node.exe app/dist/cli/serve.js --port 18120
14824 | 21:05:44 | node.exe app/dist/cli/serve.js --port 18123
# dist：_tmp/rm-cut/app/dist/adapters/ui-api.js  mtime = 21:06
# 入口探针：_tmp/rm-cut/app/runtime/layers-entry.json = {"flag":"1",at:21:07}
```

同一目录、同样 flag、同样真实 cloud（`--real-cloud 1`），**新进程**（worktree 当前 dist）实测：

```
[turn] status=200 reply="怎么累的？累了就去睡吧。……我们还不太认识。"
[turn] promptLayers={"flag":"1","applied":true,"blocks":7,
  "stableHash":"2d3e19836cb4ee…","systemChars":1289,"contextChars":569,
  "instance":"mx7kuvz6-vbgbzpj2",
  "cwd":"…\\_tmp\\real-service\\run",
  "entry":"…\\_tmp\\wt-layers\\app\\dist\\cli\\serve.js",
  "flagRaw":"1",
  "marks":["entry","layer-built","reply-sent","reply-done"],
  "inputTokens":1173,"outputTokens":103,"cacheReadInputTokens":1024}
[file] prompt-layers.json={…同上…}
[model] calls=0（真实 cloud，无假端点）
```

### 新增进程指纹（`feat/prompt-layers-buildstamp`）

`PromptLayersReading` 增加四个字段，直接回答「这句话是谁答的」：

| 字段 | 含义 |
|---|---|
| `instance` | 进程实例指纹（模块加载时生成；同一进程内不变） |
| `cwd` | 进程的 cwd（判断是哪个运行目录） |
| `entry` | 进程入口文件（判断加载的是哪份 `serve.js`） |
| `flagRaw` | `PRODUCT_LAYERS_V1` **原始值**（带空白/CR 时看得见） |

### 处置

1. 杀掉上述旧进程（至少 18115/18116/18120/18123 四个），确认端口只剩一个服务；
2. 用**当前** dist 起一个进程（或跑 `build-product` 后由启动器起）；
3. `POST /turn` 后看 `result.readings.promptLayers`：现在会带 `instance/cwd/entry/flagRaw`，
   与 `Get-CimInstance` 的启动时间/命令行对得上，就不会再「以为是同一份代码在答」。

注意：这些旧进程共用同一 `_tmp/rm-cut/app/runtime`，`turn.json` 是「最后写完的进程」覆盖，
多开时读数互相踩；定位阶段应只保留一个进程。

## 分支／门禁

- 分支 `feat/prompt-layers-marks`（worktree `_tmp/wt-layers`），基线 `70a3947`；已由主线程合入 `adb516f`。
- 提交：`45acb73`（marks/error/contextChars）＋ `a4110ee`（读数落盘到 `app/runtime/prompt-layers.json`，cache 之外）。
- 追加分支 `feat/prompt-layers-buildstamp`（基于 `8d5e406`，提交 `055c49a`）：进程指纹 `instance/cwd/entry/flagRaw`。
- 门禁：`GATE-FAST PASS（65.7s；16 步）`。
- 证据：`samples/real-on.log`／`real-off.log`／`real-refuse.log`／`real-cloud-{on,off}.log`／`real-cloud-real.log`。
