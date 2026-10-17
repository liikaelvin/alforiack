# C3 设计 v2：本地＋API 双模的接口与配置形状（只出方案，不写产品代码）

口径：行数一律 `ctx-probe`（`text.split(/\r?\n/).length`）。本件**只列形状与可选值**，不替所有者选、不做判断性推理、**不写任何产品代码**。
本轮口径（所有者 2026-10-15 纠正）：产品**同时保留两条对话路线**——① 本地推理（本机 GGUF；测试与回归用它）② API（云端）；**本轮只定形状、不接云、默认不改（默认仍 stub）**。
红线：`team/HANDOVER.md` L138（不把模型接进 DSH、不往工作区放"接模型"脚本）· 写入口恰 5（`app/src/adapters/ui-api.ts` L97）· 本批不改 `app/src/**`／`app/dist/**`／`team/**` 账本。
在仓先例：`app/src/core/model/sources.ts` L5–L9（Lead 2026-10-12「**保留本地模型和 API 接口两个方案**」）＋ L17／L35 两个来源常量；`app/src/ports/llm.ts` L9–15 裁决二「失败只有一种表示＝`reject`」。

## 1 · 双模接口

**1.1 一轮怎么声明走哪条路线（逐条给可选值与利弊，不替所有者选）**

| 候选 | 可选值 | 利 | 弊 |
|---|---|---|---|
| **CLI 参数**（现状） | `--model` 现值 `local`／`stub`（`turn-local.ts` L50–54，其他值 ⇒ `CliError(2)`）；API 扩面候选名 `api`／`remote`／`cloud`（待定） | 一轮一处显式；`modelKind` 直接落留档（L154） | 每个入口各一套解析：`main.ts` L146–152 另有拒绝逻辑；绕过 CLI 的入口用不上 |
| **配置项** | 现无配置文件先例（`app/src/**` 里 `process.env` 直取 0 处，本单当场 grep 复核）；候选＝新增只读配置文件（路径／键名待定） | 一次配置、多次生效 | 新增文件＋读点；须防"端点／密钥写进仓库" |
| **环境变量** | 先在例：`model-remote.ts` L33／L57–59「宿主传**变量名**、凭证只从环境读」；`turn-local.ts` L8／L57–60 `DSH_LOCAL_MODEL_SERVER`／`DSH_LOCAL_MODEL_GGUF` | 与既有做法同源、不落盘 | 进程级、不便按轮切换；不进 USAGE 就不可见 |

**1.2 两条路线共用的返回形状**（留档键面＝`turn-local.ts` L152–162）

| 键 | 类型 | stub | local | api 候选（待所有者定） |
|---|---|---|---|---|
| `isStub` | boolean | `true` | `false` | `false` |
| `rawResponse` | string | 桩回声 | 模型原文；取不到 ⇒ 失败、不落档 | 同 local |
| `usage` | `{inputTokens,outputTokens}`／`null` | `null` | 真 usage，缺即 `null`、**不估算**（`model-local-endpoint.ts` L92–99） | 同 local（`model-remote.ts` L112–119） |
| `endpoint` | string／`null` | `null`（L155） | 端点 URL | 候选＝`null` 或 provider 名（待定） |
| `model` | string | `'stub'` | GGUF 名（L156 字面量） | provider 侧模型名（待定） |
| `modelKind` | 枚举 | `'stub'` | `'local'` | 第三值（名待定） |
| `prompt`／`structureNote`／`timestamp` | 混合 | 有 | 有 | 有 |

**1.3 错误信封**＝端口侧**只有一种表示**：`Promise` reject（`ports/llm.ts` L9–15）。现有错误串四种：`deadline-exceeded`／`missing-credential`／`http-<status>`／`malformed-response`（`model-remote.ts` L55／L59／L83／L96；`model-local-endpoint.ts` L51／L70／L81）。CLI 退出码（`turn-local.ts` L18）：0 成功／2 用法错／4 失败。

## 2 · API 路线的最小形状（只定形状；本环境不接云、不可真跑）

| 字段 | 现状形状（行号） | 候选／待定 |
|---|---|---|
| **provider 名** | 代码里**无此概念**：`RemoteModelConfig` 只有 `url`＋`model`（`model-remote.ts` L27–37） | 新增字段候选 `deepseek`／`openai`／自定义串（待所有者定） |
| **baseUrl** | 宿主给**整条** URL（L29）；`probe-local.ts` L14 先例＝`.../v1/chat/completions` | 是否 baseUrl＋路径拼装＝待定 |
| **密钥来源（只定从哪读）** | 宿主传**变量名** `credentialEnvName`（L33）→ 读点 L57–59 `env[name]`，未设 ⇒ reject `missing-credential`；请求头 L64 `authorization: Bearer <credential>`；CLI 先例 `probe-local.ts --key <credentialEnvName>`（L14／L28）。**不要求写入仓库、不索取密钥本身** | 变量名命名待定 |
| **超时** | core 定策略、适配器执行（`types/llm.ts` L25–29）：只**发起前**查绝对截止（L52–56）；可选注入 `delay` 做在途超时（L71–81） | (a) 仅发起前（现状）／(b) 注入 `delay` 启在途（待定） |
| **失败可见** | `http-<status>`（L82–84）与 `malformed-response`（L94–108）一律 reject，错误原文保留；**不得静默回退 stub**（`turn-local.ts` L12） | — |
| **本环境可跑性** | **不可跑**：直连外网不通、凭证格式未载（`sources.ts` L38–41）；`http-post.ts` L18–21 **只解析 `http://`**，`https://` 直接抛 | 云端要不要 https 客户端＝另立单（本批不实施） |

## 3 · 测试口径（裸接入：直连 HTTP、不经 DSH；只给方案）

- **测试侧要拉起什么**：本机 `llama-server.exe`（`DSH_LOCAL_MODEL_SERVER`，兜底字面量 `turn-local.ts` L35）＋ GGUF（`DSH_LOCAL_MODEL_GGUF`，L36）；起停在同一进程内、开**隐藏窗口**、**跑完必停并核残留**（L116–120／L169–183）。
- **怎么拿端点**：健康＝`GET http://127.0.0.1:<port>/health`（L66）；对话端点＝`http://127.0.0.1:<port>/v1/chat/completions`（`--endpoint` 直给，或 `--port` 拼，L97–98）；就绪窗口 240×500ms≈120s（L123–129），起不来 ⇒ `CliError(4)` **可见失败、不退回 stub**（L130）。
- **不经 DSH 的直连先例**：`turn-local.ts` L137（`createLocalEndpointModel` ＋ `createHostHttpPost`，**不发 authorization**，L66）由 `check-turn-model.mjs` L55 用 `spawnSync` 直驱；同形另一先例＝`probe-local.ts`（`--url` 直给端点、`--key` 只给变量名）。
- **断言什么**：`isStub === false`；`endpoint` 非空；`rawResponse` 非空；`prompt` 有值；`usage !== null`；残留 `after − before === 0`（stdout 正则 `/after=(\d+)/`）。
- **本批不写产品代码**：不新增任何 `.ts`／`.mjs`，不把模型接进 DSH 路由（红线 1）。
- **一处事实差异（供 Lead 判，不自裁）**：派发消息把先例记作"`check-turn-model.mjs` 的 `--model local` 路径"，但当场读盘该文件**已无**该路径——判据① 现为 `run([])`（L92），三条判据＝"默认即真模型／stub 逃生口／端点不通"（L6–L12），`--with-local` 仅作兼容参数（L21）。

## 4 · 默认行为：本轮不改（默认仍 stub）

- 本单只写本报告 ＋ `_tmp/c3-design-v2/**`；**不改代码、不改检查件、不改账本**。
- **口径冲突（上报 Lead）**：账本 `team/dsh/remaining-work-20261015.md` L76 记"现默认 `stub`、本地＝可选 `--model local`"，但当场读盘 `app/src/cli/turn-local.ts` L50–54：`raw === undefined ⇒ 'local'`（**代码默认是 local**）；`app/dist/cli/turn-local.js` L45–46 同形（src 23:33／dist 23:34）。两者**不同源** ⇒ "回到 stub 默认"是否需要一次产品改动，请所有者／Lead 定。
- **以后若要改需动哪几处（清单；本批一律不动）**：

| # | 件（ctx-probe 行） | 锚点 |
|---|---|---|
| 1 | `app/src/cli/turn-local.ts`（189） | L34 USAGE · L50–54 取值面＋默认分支 · L106–133 起停（仅 local） · L137 模型创造分支 · L152–162 留档键 |
| 2 | `app/src/cli/main.ts`（237） | L21 只 import stub · L146–152 非 stub ⇒ `CliError(3)` · L163 唯一模型创造点 |
| 3 | `app/src/adapters/http-post.ts`（79） | L18–21 只支持 `http://`（云端 `https://` ⇒ 改这里或另立新件） |
| 4 | `app/selfcheck/check-turn-model.mjs`（135） | L66–83 三条断言 · L86–89 前置 · L91–103 三次真跑 |
| 5 | 账本（**本批不得改**） | `team/dsh/remaining-work-20261015.md` L76 · `team/HANDOVER.md` L138／L160 |

## 5 · 判据升级草案（`check-turn-model` 将来三条；**现在不实施**）

- ① **默认仍是桩**（逐字草案）："不带 `--model` 跑一轮（`run([])`）⇒ exit 0，且该次**新增**留档里必须存在 `isStub=true`、`model='stub'`、`endpoint=null`、`rawResponse` 非空的件；该次新增里**不得**出现 `isStub=false` 的件。"
- ② **本地裸接入且真跑**（逐字草案）："`run(['--model','local'])` ⇒ exit 0，且该次**新增**留档里必须存在 `isStub=false` 的件，其 `endpoint` 非空、`prompt`／`rawResponse`／`usage` 三者齐备（`usage!==null`），且 stdout 残留读数满足 `after===before`。"
- ③ **失败可见、不得静默回退**（逐字草案）："`run(['--model','local','--no-start','--endpoint','http://127.0.0.1:1/v1/chat/completions'])` ⇒ **必须非 0 退出**，且该次**新增留档为 0 件**（尤其不得出现 `isStub=true` 的'冒充成功'件）。"
- 负控制草案（同步、同样不实施）：NC-① 默认一轮指向不通端点 ⇒ ① 仍须 exit 0 ＋ `isStub=true`（证①不是"有档就算过"）；NC-② 把 local 留档 `isStub` 篡改成 `true` ⇒ ② 必须 FAIL；NC-③ 伪造新增 `isStub=true` 件 ⇒ ③ 必须 FAIL。
- **现在不实施的依据**：红线 3（不得改 `app/**`）；①②要真起本机服务＋`E:` 盘 GGUF；且③与①②的**取值面**随"默认是否回 stub"而变 ⇒ 判据与默认口径必须同批落地。
- 本单当场冻结读数：`node app/selfcheck/check-code-health.mjs` ⇒ ⑥ **写入口=5**／② 债额=3／越线=[]（exit 0）⇒ **本批不新增写入口**。

## 6 · 本单边界

只读 ＋ 本件 ＋ `_tmp/c3-design-v2/**`；未改任何代码／检查件／账本；所有行号取自当场 `read`／`grep -n` 读数。行数一律 `ctx-probe` 口径。
行数登记：本件 `ctx-probe` 行数＝79（≤80）；sha256_16＝e071c2d932acf20a（＝第 1–77 行逐字、UTF-8、以 `\n` 结尾，不含本行）。
