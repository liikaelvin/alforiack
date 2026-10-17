# C3 勘察（只读）：默认接本机模型要动哪些件、有哪些待定项

口径：行数一律 `ctx-probe`（`text.split(/\r?\n/).length`）。本件只查事实、不写代码、不改账本。
判据原文（出处 `team/dsh/remaining-work-20261015.md` L76，C3 行）：**默认模式下** `node app/selfcheck/check-turn-model.mjs` 断言 `isStub=false`，且产物出现真模型留档。
红线（出处 `team/HANDOVER.md` L138 起）：不得把本地模型接入 DSH、不得往工作区放"接模型"脚本；本批只动产品 CLI／适配层与检查件。

## 0 · 一句话结论

"默认改成走本机模型"**不只是翻一个默认值**：`app/selfcheck/check-turn-model.mjs` 的判据① 在 L36 **写死** `--model stub`，照现状**永远不可能**在默认模式下断言 `isStub=false` ⇒ 判据件本身必须改；而 `app/src/cli/main.ts` **完全没有**本机 `Llm` 的创造点（只 `import createStubModel`，L21／L163），L146–152 还把任何非 `stub` 的 `--model` 直接判成退出码 3 ⇒ 若"默认入口"指 `main.ts`，那是**接线级改动**，不是取值改动。

## 1 · 入口层参数表（各自接受什么、默认走什么、模型实例哪里创建）

| 件 | 接受参数 | 默认 | 模型实例创建点 |
|---|---|---|---|
| `app/src/cli/main.ts`（236 行） | 必填 `--archive --state --input --now --deadline`；可选 `--constraint`（默认 `只输出台词`，L131）`--model`（默认 `'stub'`，L132）`--record --print-injection --help`（L24–44 USAGE） | **只走 stub**：L146–152 对 `opts.model !== 'stub'` 抛 `CliError(3)` | L163 `const stub = createStubModel()`（唯一一处）；L21 只 import stub，**本机适配器零引用** |
| `app/src/cli/turn-local.ts`（159 行） | `--turn`（必填，L67–68）`--model stub\|local`（L69，**凡非 `local` 一律 `stub`**）`--out-dir`（默认 `app/data`，L70）`--port`（默认 `8085`，L71）`--endpoint`（默认由 port 拼，L72）`--no-start`（L73）`--help` | **`stub`**（L69 三元式） | L109：`local` ⇒ `createLocalEndpointModel({url:endpoint, model:'Qwen2.5-7B-Instruct-Q5_K_M', httpPost:createHostHttpPost(), nowMilliseconds:()=>Date.now()})`；否则 `createStubModel()` |
| 同类既有入口 | `probe-local.ts`（`--prompt --url --model --key --deadline --out`，L28，key＝**凭证环境变量名**）／`extract-real.ts`（`--endpoint --model --out --deadline-seconds --max-tokens`，L38–39，用 `createLocalEndpointModel`） | 无默认模型；全部必填 | 各自 L60 附近 |

- 起本机服务只在 `turn-local.ts` L82–105：`SERVER`／`MODEL` 是**硬编码绝对路径**（L33–34，`E:\local-ai\...`），先 `llamaCount()`（L48–60，spawn powershell 查进程），健康轮询 240×500ms≈120s（L91–102），起不来抛 `CliError(4)`（L103，明写"可见失败；**不退回 stub**"）；`finally` L141–147 跑完必停；L149–153 核残留必须 0。
- 实测（本单现查）：`/e/local-ai/runtime/llama-server.exe` 9216 B 与 `Qwen2.5-7B-Instruct-Q5_K_M.gguf` 5444831936 B **在位**；`app/data/turn-local-local-*.json` 现存 4 份，最近一份（2026-10-14T14-10-48-407Z）实测 `isStub=false`／`model=Qwen2.5-7B-Instruct-Q5_K_M`／`endpoint=http://127.0.0.1:8085/v1/chat/completions`／`usage={"inputTokens":91,"outputTokens":36}`／`rawResponse` 长 57 ⇒ **"真模型留档"确实存在过，只是不产生在默认模式**。当前 8085／8123 **无监听**（netstat 空）。

## 2 · 适配层接线（`app/src/adapters/model-local-endpoint.ts`，100 行）

- 参数全由**宿主注入**：`LocalEndpointConfig`＝`url`／`model`／`httpPost`／`nowMilliseconds`，可选 `maxTokens`／`temperature`（L24–37）。**该文件不读环境变量、不读配置文件**。
- 全仓现况：`app/src/**` 里 `process.env` 直取 **0 处**；唯一的环境变量先例是 `model-remote.ts` L13 `import { env } from 'node:process'` ＋ L57–59：**宿主传的是"变量名"**（`credentialEnvName`），凭证本身只从环境读、不进代码与文件；`probe-local.ts` 用 `--key <credentialEnvName>` 把这个先例做成了 CLI 参数。⇒ 「默认 endpoint／模型名从哪来」目前**既无 env 先例也无配置文件先例**（本机路径是字面量）。
- 契约细节：L48–52 只在**发起前**查绝对截止时刻（`deadline-exceeded`）；L66 明写**不发 `authorization`**；L69–71 非 2xx ⇒ `http-${status}`；L80–99 取不到 `choices[0].message.content`／`usage` 即失败（usage 缺失返回 `null`，**不估算**）。HTTP 由 `adapters/http-post.ts` 的 `createHostHttpPost`（只解析 `http://`，L24–32）提供，**不起定时器**。

## 3 · 检查件三条判据（`app/selfcheck/check-turn-model.mjs`，70 行）

- ① **默认**：L35–39 —— `run(['--model','stub'])`（L36，**显式传 stub**），断言 `status===0 && isStub===true && rawResponse 非空`；留档取 `app/data/turn-local-stub-*` 的新增件（L37–38）。
- ② **`--model local`**：L42–51 —— `run(['--model','local'])`（L43），断言 `status===0 && isStub===false && 应答非空 && usage!==null && prompt!==undefined && after 残留===0`（L48，残留从 stdout 正则 `/after=(\d+)/` 抠，L46–47）；**仅 `--with-local` 才真跑**，否则 L50 记 `skipped-without-flag` 并算 PASS。
- ③ **失败必须可见（负控制）**：L54–64 —— `run(['--model','local','--no-start','--endpoint','http://127.0.0.1:1/v1/...'])`（L55），断言 `status!==0` **且**新增留档里**没有** `isStub===true` 的"冒充成功"件（L57–64）。
- 参数面：`run` 固定带 `--turn '今天过得怎么样？' --out-dir <root>/app/data`（L29，`root` 取脚本上一级，与 cwd 无关）；**无 `--model-kind`／无 `--endpoint` 默认值参数**。
- 总闸口径：`app/selfcheck/check-all.mjs` L62–63 把含 `child_process|spawn` 者**跳过**（另 L67 跳过含写操作者）⇒ 本检查**不在总闸内**，改它不会动总闸读数，但也**不会**被总闸替我们发现问题。

## 4 · 关键问题清单（6 条；只列可选值与利弊，不替你选）

1. **"默认"指哪个入口？**（a）`turn-local.ts` 翻默认 ⇒ 改动最小，但"默认"仍是那个可选区 CLI、判据① 需重写；（b）`main.ts` 改成默认走本机 ⇒ 与判据原文最贴，但要动 L21／L146–152／L163 的模型创造点（**接线级**，且 `main` 有 87 行债额在册 `team/eng-standards.md` L42）；（c）只改检查件、不动产品 ⇒ 成本最低但**判据是产品默认行为**，改判据等于自证，独立核验大概判无效。
2. **默认 endpoint／模型名的来源？**（a）沿用字面量（现状）⇒ 零新概念，但绑 `E:` 盘与工作区外文件、不可移植；（b）环境变量（`model-remote.ts` 的"传变量名"先例）⇒ 与既有做法同源，但全仓现无 env 读点，要新立命名与默认值口径；（c）配置文件 ⇒ 要新增文件与其读点，且要防"把端点写进仓库"。
3. **本机服务没起时怎么办？**（a）自动起（`turn-local.ts` L82–105 现成）⇒ 好用的默认，但**每次默认对话都 spawn llama-server ＋ 120s 窗口**，且要保"隐藏窗口"（规约第 19 条）与"跑完必停＋残留 0"；（b）只探测已起的服务，不通即报错 ⇒ 副作用小，但"默认能不能用"取决于外部状态；（c）静默退回 stub ⇒ **被 L103／判据③ 明确禁止**（会把判据变成假绿），不建议。
4. **要不要保留 `--model stub` 逃生口？**（a）保留 ⇒ 离线／排障可用，但"默认"与"逃生"两套语义要写清（现 L69 是"非 local 即 stub"，反过来后语义会翻转）；（b）废掉 ⇒ 判据干净，但无网／无 `E:` 盘环境下产品连演示都跑不起来；（c）保留但默认值改成 local ⇒ 等价于 1(a)，另需定"显式 stub 时留档怎么写"。
5. **留档与"只读口径"会不会被写留档破？** 事实：判据① 现要求**新增** `app/data/turn-local-*.json` ⇒ 真跑一次默认就是**写盘**；`check-all.mjs` L67 正是按"含写操作"跳过的。风险＝若把"默认接模型"塞进总闸，总闸就不再是只读件（现值 `check-all` 有 9 条 skip，出处 `team/INDEX.md` T-334）。可选项：(a) 默认判据仍靠真跑＋留盘、明确登记"该件不在只读总闸内"；(b) 留档改写到 `_tmp/**`／临时目录 ⇒ 总闸口径不破，但产物不再进 `app/data`（与判据原文"产物出现真模型留档"指向可能不符）；(c) 留档改为可选、判据只核 stdout ⇒ 不写盘但不留痕。
6. **时钟与超时口径、云路线要不要一起定？**（a）`turn-local.ts` L76–77 用 `Date.now()` 真墙钟、L115 deadline＝`now+120s` ⇒ 与 `fixed-clock` 的"宿主给时钟、不读真实时间"口径不同源，默认化了要不要改为注入时钟？（b）`model-local-endpoint` L49–52 只在发起前查截止、无在途超时（同 `model-remote` "待裁"）⇒ 默认路径是否接受"不保证在途超时"？（c）云 provider 路线（判据原文允许"真模型"，C3 行含"云 provider"选项）现状＝**未实现、无凭据**（出处 `team/theory-ledger.md` L5521）⇒ 若选云，本勘察的 1–5 条大部分要重做。

## 5 · 本单边界

只读；未改任何代码、检查件、账本；产出仅本件与 `_tmp/c3-survey/**`。上表所有行号取自本单当场 `read`／`sed -n` 读数，未复算文件指纹（本单不改被引件）。
