# C3 勘察 v2（只读）：旧件复核 ＋ API 侧空缺 ＋ 两条路线共用面

口径：行数一律 `ctx-probe`（`text.split(/\r?\n/).length`）。本件只读；未改 `app/**`、`team/**`、任何账本。
写域＝本件 ＋ `_tmp/c3-survey-v2/**`。外部文献：本件 0 条（未引任何库外文献）。

## 0 · 一句话结论

旧件 `app/reports/task-c3-survey.md` 采集于 **C3 落地之前**；盘上 `turn-local.ts`／`check-turn-model.mjs` 此后已被改写（**189／135 行**），旧件 5 条自陈读数**全部不符**（见 §1）。**旧件不是错在采集，是整段前提已作废**——C3 的默认翻转已落到 `app/src`，本批「两条路线只定形状」的口径须按盘上现况重述。
另一条独立读数（本单现跑）：**`check-turn-model.mjs` 现存硬缺陷 ⇒ 该检查恒不通过，且其自检的「3/3」不可能为真**（见 §6）。

## 1 · 旧件自陈读数复核（11 条抽核；**符 6／不符 5**）

复核方式＝本单当场 `ctx-probe` 复算行数／`grep -n` 回查原文行号／`ls -l` 复算字节。真值一律带行号或字节。

| # | 旧件原话（c3-survey） | 判 | 真值（本单复算） |
|---|---|---|---|
| 1 | `turn-local.ts` **159 行**（L16） | **不符** | `ctx-probe` ＝ **189 行**／10031 B／`bc3b4816ebdbae5f`（旧件写于 C3 落地前） |
| 2 | `check-turn-model.mjs` **70 行**（L28） | **不符** | **135 行**／8637 B／`211fd54563ec8755` |
| 3 | `main.ts` **236 行**（L15） | **不符** | **237 行**／8081 B／`22601866d5492e48`（差 1） |
| 4 | `model-local-endpoint.ts` **100 行**（L22） | **不符** | **101 行**／5406 B／`b24d80f3a11ae821`（差 1） |
| 5 | `turn-local` **仅有 `--model stub\|local`、默认走 `stub`**（L16） | **不符** | L49–53：`undefined`／`local` **⇒ local**；`stub` ⇒ stub；**其他 ⇒ 用法错 2（绝不静默回退）**。L34 USAGE 逐字「（默认走本机模型；--model stub 为逃生口）」；L3 标题同 |
| 6 | `main.ts` L21 只 import stub、L146–152 非 stub 抛 `CliError(3)`、L163 唯一创造点 | **符** | `grep -n` 逐条命中 L21／L146／L149／L163，原文一字未改（main.ts 未参与 C3 改写） |
| 7 | `app/src/**` 里 `process.env` 直取 **0 处** | **符（口径需补）** | `grep -rn "process\.env" app/src/` ＝ 0 命中；**但** `turn-local.ts` L25 `import { argv, env, … } from 'node:process'`、L58–59 `read(env)`、L100 `env[name]` ⇒ 真值是「**0 处直取，但已有 2 处 env 读点**」 |
| 8 | 唯一 env 先例＝`model-remote.ts` L13 import ＋ L57–59 宿主传**变量名** | **符** | L13 `import { env } from 'node:process'`；L57 `env[config.credentialEnvName]`；L59 缺则 `missing-credential(环境变量 … 未设置)` |
| 9 | 「默认 endpoint／模型名从哪来」**既无 env 先例也无配置文件先例** | **不符** | L33–36 `SERVER_FALLBACK`／`MODEL_FALLBACK` 字面量 **＋ L57–60 `resolveLocalModel` 读 `DSH_LOCAL_MODEL_SERVER`／`DSH_LOCAL_MODEL_GGUF` 覆盖**（空串也回退）⇒ 现在**有 env 先例，仍无配置文件先例** |
| 10 | 判据① 在 L36 写死 `--model stub`、「照现状永远不可能」`isStub=false` | **不符** | L91–93 现为「**不带 `--model`**」＋L6 明写「写死 `--model stub` 会让本判据永远不可能成立」⇒ 该缺陷**已被修** |
| 11 | 判据② 仅 `--with-local` 才真跑，否则记 `skipped-without-flag` 并算 PASS | **不符** | L21：「`--with-local` 保留为**已接受的兼容参数**：三条判据自 C3 起**一律真跑**，该 flag 不再改变行为」。本单实跑 `--with-local` ⇒ **无 skipped 行**，与之一致 |

**旧件采信的判据读数「`check-turn-model` 3/3」＝本单复算 3/6（exit 1）**，见 §6；旧件与 `T-324`／`T-325` 的 3/3 均无法复现。
旧件引用的两处出处本单回查为真：`team/dsh/remaining-work-20261015.md` **L76＝C3 行**（逐字含「云模型路线＝未实现」）；`team/HANDOVER.md` **L138＝「本地模型接线已撤除…本地模型我不接入dsh了」**（对 DSH 宿主接线，与本批「测试侧裸接入」不冲突）。

## 2 · 本地侧现状（自看代码，给行号）

- **怎么起端点**：`resolveLocalModel`（L57–60）＋ 健康探测 `probeHealth`（L64–66，`/health`，`AbortSignal.timeout(1500)`）＋ L110 先看是否已在线（`复用已在线端点`）；未在线则 L118 `Start-Process llama-server.exe -m <GGUF> -ngl 99 -c 4096 --host 127.0.0.1 --port <port>`，**`-WindowStyle Hidden`**（规约第 19 条）。
- **端口／端点**：`--port` 默认 **8085**（L97）；`--endpoint` 默认由端口拼 `http://127.0.0.1:<port>/v1/chat/completions`（L98）。
- **模型文件**：`DSH_LOCAL_MODEL_GGUF` → 兜底字面量 `E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf`（L36／L59–60）。本单复算在位：**5,444,831,936 B**；`llama-server.exe` **9216 B**。
- **模型名从哪来**：**L137 与 L156 两处硬编码字符串** `'Qwen2.5-7B-Instruct-Q5_K_M'`（不含 `.gguf`）；**注意＝env 只覆盖「文件路径」，覆盖不了「报文里的模型名」** ⇒ 换 GGUF 须同时改字面量。
- **deadline 从哪来**：L104 墙钟 `nowSeconds`；L143 `deadline: { __kind:'timestamp', epochSeconds: nowSeconds + 120 }` ⇒ **固定 +120s**，无参数可调；120s 亦为起服务窗口（L130）。
- **起不来怎么办**：L130 `CliError(4)`，原文「（可见失败；**不退回 stub**）」；`finally` 停进程＋L149–153 核残留 0。
- 本单实测：8085 起前无监听（`netstat` 空）；`app/data/turn-local-*.json` 收尾时 **13 件**（真跑检查件会增件，故该数随时点变）。

## 3 · API 侧空缺清单（宽模式复核后）

**检索词与范围**（宽模式，两次）：`grep -rniE "api[-_]?key|apikey|openai|anthropic|azure|bedrock|cloud|云端|provider|baseUrl" app/src/ app/selfcheck/ app/scripts/`；`grep -rn "DSH_[A-Z_]*"`（全仓，排除 `node_modules`／`.pnpm-store`）。
**正样本（同口径必命中）**：`grep -rn "DSH_LOCAL_MODEL_SERVER" app/src/` ⇒ 命中 3 行（`turn-local.ts` L8／L17／L58）；`ops_grep` 全 `app/` ⇒ 恰 4 件。⇒ **检索有效，不是假阴性**。

**结论：API／云侧的"已有约定"＝没有。** 逐项：

1. **云 provider 选择：无**。`--model` 取值面**恰 `local|stub`**（L49–53），无 `--provider`／无 provider 注册表。scoped 检索命中 **3 行且全在 `model-local-endpoint.ts` 的注释里**（L9／L12／L39，自述「OpenAI 兼容惯例」「无凭据」）⇒ **是形状描述，不是云端点**。
2. **API key：无**。全仓 env 读点**恰 3 处**：`turn-local.ts` L58／L59（本机路径，非凭据）＋`model-remote.ts` L57（**读的是宿主传进来的变量名**）。工作区**无任何凭据类环境变量值**；账本同源：`team/theory-ledger.md` L5517「工作区内无云凭据」。
3. **baseUrl：无（云端语境）**。`baseUrl` 命中 32 处**全属手机客户端 C5 面**（`clients/mobile/**`、`mobile-client-smoke.ts`；L75 `isLocalOrPrivateBaseUrl` **明确拒公网形态**）⇒ 与云路线**方向相反**，不可复用。
4. **凭据类 CLI 先例：有 1 条**（唯一的"能接云"的现成接口面）：`probe-local.ts` `--key <credentialEnvName>`（L28／L55）→ L77 `credentialEnvName: keyName` → `model-remote.ts` L57–59；`model-remote` 已具备 `Bearer` 头（L64）、`missing-credential`（L59）、**在途超时**（L79）三点，且 `check-stage6.mjs` L199 用 `STAGE6_TEST_KEY` 做测试。
5. **env 命名约定：已有 2 个既有名**（`DSH_LOCAL_MODEL_SERVER`／`DSH_LOCAL_MODEL_GGUF`），**云侧 0 个**；全仓 `DSH_*` 恰这 2 个 ＋ `DSH_TOOLS_MODE`（工具侧，2 命中）。

## 4 · 两条路线共用面（`Llm` 端口／一轮对话调用链）

**可共用（形状已为两条路线设计，无需新增）**
- **端口契约**：`ports/llm.ts` L33–43 `complete(request: LlmRequest): Promise<string>`——**只声明不实现**，`adapters/` 各自实现。两条路线共用同一入口，`turn.ts` L80 `await deps.llm.complete(request)` 是唯一调用点。
- **请求载荷**：`types/llm.ts` L34–44 `{ system, messages[], deadline: Timestamp }`，**无 provider／模型字段** ⇒ 路线差异全落在适配器配置，不进 core。
- **截止时刻语义**：`deadline` 是**绝对时刻**（L31–33 明写为何不用毫秒）；core 定策略、适配器执行。
- **失败形状**：**端口侧只有 `Promise` reject 一种表示**（`ports/llm.ts` L9–15 裁决二）。三适配器错误串**同词干**：`deadline-exceeded(...)`／`http-<status>`／`malformed-response(...)`（local L51／L70／L81–87；remote L55／L83／L96–106 另加 `missing-credential`）⇒ **core 判「退到基线」无需分路线**。
- **留档字段**：`turn-local.ts` L151–162 的 `modelKind／endpoint／model／prompt／rawResponse／usage／isStub／timestamp` **天然容纳第三路线**（`modelKind` 已是枚举位，`isStub=false` 即可表"真模型"）⇒ **留档形状无需改**，但**错误形状须能区分路线**（见下）。
- **usage 口径**：local L94–99 与 remote **同取 `usage.prompt_tokens`／`completion_tokens`**，缺失返回 `null`（**一律不估算**）⇒ 可直接共用。

**必须分开**
- **凭据**：local **不发 `authorization`**（L66 注释＋L64 `headers` 只有 content-type）；remote **必须** `Bearer`（L64）且缺则 reject。⇒ **"要不要凭据"是路线级差异**。
- **配置来源**：local＝`DSH_LOCAL_MODEL_SERVER/GGUF` ＋ `E:` 字面量兜底；remote＝宿主注入 `url` ＋ `credentialEnvName`（**不读配置文件、不读默认端点**）。
- **超时实现深度**：local **只在发起前查截止、无在途超时**（L48–52 注释「本适配器不碰在途定时器」）；remote **有在途超时**（L78–79）。⇒ **同一条 `deadline` 契约，两条路线保证强度不同**，须在形状里写明。
- **进程副作用**：起／停本机服务只属 local（L118／finally）；云路线**无此**，不得共用 `--no-start`／`--port` 语义。

## 5 · 本单未做与边界
只读；未改 `app/src/**`、`app/dist/**`、`team/**`（机检项「写入口恰 5 条」未触碰：`ui-api.ts` L97 仍 5 条）。`app/data/` 因真跑检查件的既定副作用新增留档（非本单产出，未改任何既有件）。

## 6 · 独立读数：`check-turn-model.mjs` 现存硬缺陷（本单现跑）

命令：`node app/selfcheck/check-turn-model.mjs --with-local` ⇒ **EXIT=1；判据 3/6 通过**（①FAIL ②FAIL ③PASS／NC-1 PASS／**NC-2 报"无可篡改留档（负控制无效）"**／NC-3 PASS）。
根因（本单定位，带行号）：`check-turn-model.mjs` **L56 spawn 子进程、L57 才取 `before` 快照**（`result.before = new Set(listRecords(dir))`）⇒ `added()` 恒为空集 ⇒ 依赖"新增留档"的①、②**在任何实现下都不可能通过**，`NC-2` 随之失效。① 的 detail 自述 `新增留档=[]` 即此症状。
**最小复现（`_tmp/c3-survey-v2/probe-before-snapshot.mjs`；只调 `--model stub`、不起服务、不碰模型）**：同一 CLI、同一目录口径，`before` 在 spawn **后**取 ⇒ `added=[]`；在 spawn **前**取 ⇒ `added=["turn-local-stub-….json"]`；两次 CLI 均 `exit=0` 且目录内确有留档。⇒ **缺陷在检查件，不在产品**（`turn-local` 本身工作正常）。
⇒ 推论：旧件与 `T-324`／`T-325` 记的「3/3 通过」「EXIT=0」**现盘不可复现**；本单按「未核不得写成通过」只报本单原样读数与复现脚本，**不下"产品回归"结论**（该判据件不在 `check-all` 总闸内：`check-all.mjs` L62 跳过含 `child_process` 者）。
