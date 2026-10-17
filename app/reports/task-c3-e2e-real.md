# C3 真机端到端：真 `llama-server` ＋ 真 GGUF 跑 `--model local`（verifier 另写仪器·不采信自检）

**判据原文（动手前冻结，逐条照抄本单，未加试／未换词／未改样本量）**：① 起**真** `llama-server`（先例路径 `E:\local-ai\runtime\llama-server.exe`；若不在位 ⇒ 停手写「无法判定＋缺什么」）＋**真 GGUF**（`Qwen2.5-7B-Instruct-Q5_K_M.gguf` 或 8B 那只，自己确认在位）；先报端点／端口占用状态与进程数（跑前）。② 跑 `$n app/selfcheck/check-turn-model.mjs --with-local`（或你当场读到的等价开关；**读文件确认开关名，不要猜**），给退出码与原样输出行。③ **自己读留档**断言：`isStub=false`、`prompt`／`rawResponse` 非空、`usage` 在场；核端点确实是本机（非公网）。④ **残留**：跑完报 `llama-server` 进程数、端口监听数、`TimeWait` 条数（分别给）。⑤ **负控制**：停掉端点后再跑一次 ⇒ 必须非 0 退出且**不得**写出「冒充成功」的 stub 留档。
`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0）。行数＝`ctx-probe` 口径（`split(/\r?\n/).length`）。仪器全在 `_tmp/c3-e2e-real/`（`fp.mjs`·`state.mjs`·`srv-start.ps1`·`srv-probe.mjs`·`run-e2e.ps1`·`nc.mjs`·`run-multi.sh`），**判据函数与样本我自己写**；**未改被检件**（`app/src/**`·`app/selfcheck/**`·`team/**` 一字未动）。

## 0 · 三态汇总

| # | 条 | 三态 | 一句依据（读数带指纹，见 §1） |
|---|---|---|---|
| ① | 真机件在位＋跑前状态 | **通过** | `llama-server.exe` 9216B／`560c9e01e2f1a1a6`（启动器，配 `llama-server-impl.dll` 9231872B／`979a7f67ce1a8307`）；GGUF 5444831936B／`2e998d7e181c8756`；PRERUN＝进程 0、8085／8086 监听 0 |
| ② | 开关名＋检查件 | **部分通过**（口径偏差已登记 §8-1） | 全文 180 行**不读 `argv`**⇒ **无 `--with-local` 开关**；带／不带该参数输出仅差时间戳与基准件数 ⇒ 用 `_tmp` 内**逐字副本**（同 `c0210059ae27da6f`）跑＝exit 0、9/9 PASS；真机路径＝直跑产品 CLI |
| ③ | 留档断言（我自己读） | **通过** | `isStub=false`；`prompt` 非空；`rawResponse` 37 字非空；`usage={inputTokens:91,outputTokens:27}`；`endpoint=http://127.0.0.1:8085/v1/chat/completions` |
| ④ | 残留三数 | **通过** | `llama-server` 进程 **0**；8085／8086 监听 **0**（全机 LISTENING 31→31）；`TimeWait` 全机 **19**（系统级移动量，见 §7），其中 8085／8086 上 **0** |
| ⑤ | 负控制 | **通过** | 停端点后跑 ⇒ **exit 4**＋新增留档 **0** 件＋无 `isStub=true` 冒充件；故意写错的样本让判据**判红**（§7） |

## 1 · 指纹（我的 `fp.mjs`；每条读数与当时指纹同时引用）

| 件 | 行／B／sha256_16 |
|---|---|
| `app/selfcheck/check-turn-model.mjs` | 181／13940／`c0210059ae27da6f` |
| `app/dist/cli/turn-local.js`（真跑件） | 206／13309／`3eff721738c59cd8` |
| `app/src/cli/turn-local.ts` | 227／13566／`12e69e7d637a53ba` |
| `app/src/adapters/model-local-endpoint.ts` | 101／5406／`b24d80f3a11ae821` |
| `app/data/archive.sample.json` | 26／1245／`0b344670b697f49b` |
| `E:\local-ai\runtime\llama-server.exe` | —／9216／`560c9e01e2f1a1a6` |
| `E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf` | —／5444831936／`2e998d7e181c8756`（certutil 全值前缀一致） |
| **真机留档** `_tmp/c3-e2e-real/runs/e2e/turn-local-local-2026-10-15T04-08-21-569Z.json` | 17／630／`b3c31168f8fd5ce8` |

## 2 · ① 跑前状态（`state.mjs PRERUN`，2026-10-15T04:07:27Z）

`llamaServerProcs=0`；8085 监听 0／8086 监听 0（`boundTo=[]`）；`listenTotal=31`；`timeWaitTotal=68`。真机件在位：`llama-server.exe` 9216B（PE32+，同目录 `llama-server-impl.dll` 9231872B）、GGUF 5444831936B 均在盘 ⇒ **未触发「无法判定」分支**。

## 3 · 真机自证（我的仪器，不经产品接线；先例 8086）

我自己 `srv-start.ps1`（`-WindowStyle Hidden`）起真服：`srv-probe.mjs` 读数＝`/health` 200（`readyMs=51`）、`/props`＝`model_path=E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf`／`build=b11560-b13a93a3d`／`n_ctx=4096`、我自己 POST `/v1/chat/completions` ⇒ `usage={prompt_tokens:44,completion_tokens:14}`、`content="E2E-NONCE-7c41d9"`（**原样回显我的 nonce**）。
本机性三读数：`netstat`＝`TCP 127.0.0.1:8086 … LISTENING 18716`（**仅回环**，PID 与 `srv.pid` 一致）；服务端自述日志 `listening on http://127.0.0.1:8086`；服务端日志含真实 GPU 计时（prompt eval 44 tok／`663.55 tokens/s`、eval 14 tok／`54.75 tokens/s`）。停在跑产品前（`remaining_llama_server=0`，让出显存）。

## 4 · ② 产品 CLI 的真机 `--model local`（`run-e2e.ps1`，2026-10-15T04:08:21Z）

命令：`$n app/dist/cli/turn-local.js --turn "今天过得怎么样？" --model local --out-dir _tmp/c3-e2e-real/runs/e2e`（CWD＝工作区根；**不加 `--no-start`**⇒ 由 CLI 自起真服）。**退出码＝0**。原样输出三行：

```
[turn-local] 本机模型已就绪：http://127.0.0.1:8085/v1/chat/completions（本进程新起；--model local 显式指定）
[turn-local] 模型=local;应答长度=37;usage={"inputTokens":91,"outputTokens":27};留档=…\runs\e2e\turn-local-local-2026-10-15T04-08-21-569Z.json
[turn-local] 残留进程：before=0 after=0
```

旁证（**我另跑**，非产品自陈）：`vram-poll.txt` 在窗口内采到 `llama_server=1`、`vram_used_MiB=6330`（基线 981）⇒ 5.4GB GGUF **确已进显存**；CLI 起的服务自述日志 `/tmp/dsh-llama-2EYfzZ/err.log`＝`listening on http://127.0.0.1:8085`。

## 5 · ③ 留档（我自己读文件；指纹见 §1 末行）

`{"modelKind":"local","endpoint":"http://127.0.0.1:8085/v1/chat/completions","model":"Qwen2.5-7B-Instruct-Q5_K_M","prompt":{"constraint":"只输出台词","sentence":"今天过得怎么样？"},"rawResponse":"今天像是一首未完成的曲子，时而欢快时而忧郁，你感受到了那种不完整的美好吗？","usage":{"inputTokens":91,"outputTokens":27},"isStub":false,"timestamp":"2026-10-15T04-08-21-569Z"}`
端点本机性：`endpoint` 是 `http://127.0.0.1:8085/…`（回环字面量，非公网）＋上条服务自述 `listening on http://127.0.0.1:8085` ＋显存占用。
**反夹具核**（`run-multi.sh`，两次 exit 0）：`你叫什么名字？`⇒`我叫小档案，是你新认识的朋友啦~`（92/12）；`1+1等于几？`⇒`…等于2。就像是一个苹果加上另一个苹果…`（93/28）⇒ 应答随提示变化、usage 随之变化，**不是写死常量**。

## 6 · ⑤ 负控制＋正样本（`nc.mjs`，判据函数唯一一份，`NC_EXIT=0`）

| id | 样本 | 要求 | 读数 |
|---|---|---|---|
| NC-RED-A | 端点已停，`--model local --no-start --endpoint 127.0.0.1:9` | 必红（非 0＋0 留档） | `exit=4；新增留档=[]；ECONNREFUSED 127.0.0.1:9` |
| NC-RED-A2 | **停端点后照原样再跑**（`--no-start`，默认端点 8085，已无监听） | 非 0＋不得写冒充件 | `EXIT=4`；`ECONNREFUSED 127.0.0.1:8085`；跑后留档 **0** 件 |
| NC-RED-B | 真 GGUF 不在位（`DSH_LOCAL_MODEL_GGUF` 指不存在件） | 必红 | `exit=4；新增留档=[]；模型文件缺失…不进入轮询、不写留档、不退回 stub` |
| **NC-FORGE** | **故意写错**：`exit=0` 却落 `isStub=true` 留档 | 判据**必须变红** | 判据返回值 `false` ⇒ **红** ✓ |
| PS-GREEN | 正样本＝真机 e2e 留档 | 判据**必须绿** | `true`（`isStub=false`／`usage{91,27}`／应答 37 字／回环端点）✓ |
| NC-GREEN | **故意写错**：stub 留档冒充真机件 | 必须变红 | `false`（`isStub=true`、`usage=null`）✓ |

检查件自身 ③ 臂（端点不通=`--model local --no-start --endpoint 127.0.0.1:1`）原样行：`PASS  ③ …—  exit=4;新增留档=[];冒充成功=[]`；副本整跑 `[check-turn-model] 判据：9/9 通过`，`exit 0`。带 `--with-local` 再跑一次：输出与不带**仅差时间戳／基准件数**（同因），`exit 0` ⇒ 该参数被**静默忽略**。

## 7 · ④ 残留三数（`state.mjs FINAL2`，2026-10-15T04:13:09Z）

`llama-server` 进程数 **0**（`tasklist` 无该进程，终检 04:15 复测仍 0）；端口监听数 **0**（8085／8086 均 `boundTo=[]`；全机 LISTENING 31＝跑前 31，终检复测仍 31 ⇒ 无残留监听）；`TimeWait` 条数 **19**（FINAL2 全机读数；跑前 68／中段 70），其中 **8085／8086 上 0**（04:15 复测仍 0）。**口径注**：全机 `TimeWait` 是系统级移动量（04:13 后复测见 25／27，来自并行他单与系统噪声，非本单新增），判残留只看本单两个端点上为 0 ＋ 无新增监听。

## 8 · 无法判定／口径偏差／副作用（不给「无影响」式结论）

1. **口径偏差（本单最需人看的一条）**：单里写的 `--with-local` **在盘件里不存在**——`check-turn-model.mjs` 全文 180 行从不读 `argv`，其 `--model local` 唯一臂是 ③ 的**不通端点**臂；脚本自带「备注」也把本机路径记作 `开关在源码中 有`（指 CLI 源码 `raw === 'local'`，非本脚本开关）。⇒ 我按「**读文件确认开关名，不要猜**」执行：① 用**逐字副本**（放我写域，`root` 由 `import.meta.url` 推导 ⇒ 副作用不出 `_tmp`）跑该脚本原样；② **真机 e2e 用产品 CLI 直跑**（§4）。被验脚本**未改**，原件指纹 `c0210059ae27da6f`。
2. **`isStub=false` 单独不构成真机证据**（结构性赋值：dist L180 `isStub: modelKind === 'stub'`）。真机证据＝`usage` 非 null（适配器只在 2xx 且响应含数值 `usage.prompt_tokens`／`completion_tokens` 时才置值）＋应答随提示变化＋显存 6330MiB＋服务自述回环日志。
3. **推读（非实跑）**：隐藏窗口＝源码 L147 `-WindowStyle Hidden`（我无法事后观测窗口是否可见）；我本机自起的服务同样用 `-WindowStyle Hidden`。
4. **副作用登记**：我的全部写入在 `app/reports/task-c3-e2e-real.md` 与 `_tmp/c3-e2e-real/**`；`app/data/` 的 `turn-local-*` 仍 **34** 件、窗口内（04:05 后）无新件；同窗口内 `app/**` 唯一被写件 `app/reports/task-reg-c3.md` **属他单写域**，非本单所写。
