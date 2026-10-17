# C3 设计：接口变更清单＋默认行为矩阵＋判据升级方案

口径：行数一律 `ctx-probe`（`text.split(/\r?\n/).length`）。本件**只定边界与验收标准、不写实现代码**。
判据原文（`team/dsh/remaining-work-20261015.md` L76，C3 行）：**默认模式下** `node app/selfcheck/check-turn-model.mjs` 断言 `isStub=false`，且产物出现真模型留档。
红线（`team/HANDOVER.md` L138）：**不得把本地模型接入 DSH、不得往工作区放"接模型"脚本**；本批只动产品自有 CLI／适配层与检查件（产品 → 工作区外本机端点是"产品功能"，不是"接入 DSH"）。

## 0 · 架构裁定（写进实现单的前提，附理由）

- **"默认"＝可选对话入口 `app/src/cli/turn-local.ts`**：判据原文那句命令只驱动该入口；`check-turn-model.mjs` L25 的 `cli` 常量就是指它（`app/dist/cli/turn-local.js`）。
- **本单不裁定 `app/src/cli/main.ts`**（阶段 1 入口）：它 L146–152 对 `--model !== 'stub'` 抛 `CliError(3)`、L163 是唯一模型创造点，改为默认走本机属**接线级**改动；两入口是否同口径＝**口径冲突，需所有者／Lead 拍板**，上报而不自裁。
- **端点／模型名来源＝环境变量覆盖 ＋ 现状字面量兜底**（`E:\local-ai\runtime\llama-server.exe`／`Qwen2.5-7B-Instruct-Q5_K_M.gguf`）：零新概念，且**不把端点写进仓库**；命名与默认值必须写进 USAGE。
- 未定项（不在本件自裁，列入 §4 待确认）：in-flight 超时口径、`--model auto` 是否立项、时钟是否改注入。

## 1 · 接口变更清单（逐件：文件／函数／改前→改后签名／默认值）

| # | 文件 | 函数／参数 | 改前签名 | 改后签名 | 默认值变化 | 新写入口？ | 400／80 红线 |
|---|---|---|---|---|---|---|---|
| 1 | `app/src/cli/turn-local.ts`（现 160 行） | `flag()` 解析处（现 L69） | `const modelKind = flag('model') === 'local' ? 'local' : 'stub';` | `const modelKind = resolveModelKind(flag('model'));` | **`--model` 缺省 'stub' → 'local'**；显式 `--model stub` 仍走桩 | 否（该文件不经 `ui-api.ts` 的 `WRITE_ACTIONS`） | 文件 +1 行；`main` 函数**净增 0 行**（只换一行） |
| 2 | 同上 | **新增** `function resolveModelKind(raw: string \| undefined): 'local' \| 'stub'` | 无 | `(raw) => 'local' \| 'stub'`（`undefined`／`'local'` ⇒ `'local'`；`'stub'` ⇒ `'stub'`；其他值 ⇒ 抛 `CliError(2)`） | 无（新件） | 否 | 新函数约 **8 行 ≤80**；文件 ≈161 ≤400 |
| 3 | 同上 | **新增** `function resolveLocalModel(env: (name: string) => string \| undefined): { server: string; model: string }`（L33–34 的字面量改为兜底默认） | 无 | `(env) => {server, model}`，读 `DSH_LOCAL_MODEL_SERVER`／`DSH_LOCAL_MODEL_GGUF` | 无 | 否 | 新函数约 **10 行 ≤80**；文件 ≈**173 ≤400**（预估值，实现后以机检为准） |
| 4 | 同上 | `llamaCount()`（现 L48–60） | `async function llamaCount(): Promise<number>` | **签名不变** | 无 | 否 | 不动 |
| 5 | `app/src/adapters/model-local-endpoint.ts`（101 行） | — | — | **零改动**（`LocalEndpointConfig` 已是宿主注入形态，`url`/`model`/`httpPost`/`nowMilliseconds` 均由宿主给） | 无 | 否 | 100 ≤400 |
| 6 | `app/selfcheck/check-turn-model.mjs`（现 71 行） | 判据① 调用（现 L36） | `run(['--model', 'stub'])` | `run([])`（**默认模式＝不带 `--model`**） | 判据① 断言翻转（§3） | 否 | 约 **76 行 ≤400**；无函数定义（阈值② 不适用） |
| 7 | 同上 | 判据③ 负控制（现 L55） | `run(['--model','local','--no-start','--endpoint','http://127.0.0.1:1/...'])` | 同参数（**保持**），另新增"目录差分"断言 | 无 | 否 | 不动 |
| 8 | 新增 `_tmp/c3-design/**` 与 `app/reports/task-c3-design.md` | — | — | — | — | 否 | 报告自身 ≤80 |
| 9 | `app/src/cli/main.ts`（237 行） | — | — | **本单不改**（裁定见 §0） | 无 | 否 | 237 ≤400；`main` 87 行在债表（`team/eng-standards.md` L42）不动 |

**行数读数依据（`ctx-probe`＝`split(/\r?\n/).length`，本单当场现查）**：`cli/turn-local.ts` 160／`cli/main.ts` 237／`adapters/model-local-endpoint.ts` 101／`selfcheck/check-turn-model.mjs` 71／`selfcheck/check-all.mjs` 118／`selfcheck/check-code-health.mjs` 285（后者为机检件，不计入 ① 的 `app/src` 口径）。

- **写入口总数：仍恰 5 条**——清单 1–9 无一条落在 `app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS`（`check-code-health` ⑥，L48／L173–177 按该常量计数），故 ⑤⑥ 读数不变。
- **红线预估的依据**：`check-code-health.mjs` L49–50（`MAX_FILE_LINES=400`／`MAX_FUNCTION_LINES=80`）、L43–47（函数债表棘轮：新超线⇒FAIL、陈旧例外⇒FAIL）。清单 1–4 全部改 `cli/turn-local.ts` 的**新增小函数**，既不新增超线函数、也不使债表条目变陈旧。

## 2 · 默认行为矩阵（默认模式＝不带 `--model`；四种情形）

| 情形 | 期望行为 | 为什么 |
|---|---|---|
| ① 本机端点**在线**（127.0.0.1:8085 已有健康服务） | 复用**已在线**的端点（健康探测通过即不 spawn）；正常跑一轮 ⇒ exit **0**，留档 `isStub=false`、`prompt`／`rawResponse`／`usage` 齐；**不**产生额外残留进程 | 判据原文要求"默认即真模型 ＋ 真模型留档"；复用不新起进程，最能保"残留 0"（`turn-local.ts` L81／L149–153 既有口径） |
| ② **未起服务** | 走既有起停路径（`turn-local.ts` L82–105：隐藏窗口、健康轮询 ≤120s）；起来了 ⇒ 与前同；**120s 内没起来 ⇒ `CliError(4)`＋stderr 一句＋exit 4，且不写任何留档** | 沿用既有"可见失败；不退回 stub"（L103 原文）；默认化只是把这条路从可选变默认 |
| ③ **模型文件缺失**（`DSH_LOCAL_MODEL_GGUF`／兜底字面量指向的 `.gguf` 读不到） | **起服务前**先做存在性检查：缺失 ⇒ 立刻 `CliError(4)`（消息含缺失的绝对路径）＋exit 4，**不进入 120s 轮询、不写留档** | 现状是把缺失拖进 120s 窗口再报"没起来"，失败成因不可见；三分法：**①可连则连／②可起则起／③既不可连又不可起⇒非 0 退出**——**任何一支都不得落进 stub** |
| ④ 显式 `--model stub` | 照旧：exit 0，留档 `isStub=true`、`endpoint=null`、`model='stub'`（`turn-local.ts` L127–132 现状保持） | 判据② 要求逃生口仍在（离线／排障／CI 演示）；判据① 用"是否新写真模型留档"与之区分 |

- **禁止静默回退**在四格里都是硬约束：stub 只能由**显式参数**产生；默认路径上任何失败都必须非 0 退出。
- 上报的**竞争口径（不自裁）**：`--model stub` 与 `team/HANDOVER.md` L138 红线③"不得再把本地模型接入 DSH"不同源——红线管 DSH 主机侧配置，`turn-local` 是产品 CLI 的可选区测试路径；但若 Lead 认为二者冲突，判据② 需改成"冻结该逃生口"，届时本件 §1 清单 1／6 作废重排。

## 3 · 判据升级方案（`app/selfcheck/check-turn-model.mjs`：3 条 → 3 条，① 重写、②③ 保留并加严）

**判据①（改后逐字）**："**默认即真模型**：不带 `--model` 跑一轮（`run([])`）⇒ exit 0，且**新增**留档里必须存在 `isStub=false` 的真模型件，其 `prompt`／`rawResponse`／`usage` 三者齐备、`rawResponse` 非空、`endpoint` 非空 ⇒ **`isStub=true` 的默认留档一律判 FAIL**。"
机检要点：留档文件名前缀由 `turn-local-stub-` 改为按 `modelKind` 取件（`turn-local-local-*`）；**必须删掉现 L36 写死的 `--model stub`**，否则判据① 在默认模式下永远不可能断言 `isStub=false`。

**判据②（改后逐字）**："**`--model stub` 逃生口仍可用**：`run(['--model','stub'])` ⇒ exit 0，留档 `isStub=true`、`model='stub'`、`endpoint=null`、`rawResponse` 非空。"
机检要点：把现判据①（L35–39）整体降级为这条；**它不再是"默认行为未变"**，措辞必须改，否则与判据① 自相矛盾。

**判据③（改后逐字）**："**端点不通必须可见失败**：`run(['--model','default','--no-start','--endpoint','http://127.0.0.1:1/v1/chat/completions'])` ⇒ **必须非 0 退出**，且该次运行**新增的留档为 0 件**（尤其不得出现 `isStub=true` 的'冒充成功'件）。"
机检要点：现 L54–64 的"目录差分"逻辑保留并**加严为 `newAfterFail.length === 0`**；`--model default` 字样随 `resolveModelKind` 的取值面最终确定（若实现选"不带参数即默认"，此行直接去掉该 flag，**调用形态以实现单为准、断言不变**）。

**需新增的负控制**（"故意写错 ⇒ 必须报错"，不报错则该步判无效）：

- NC-1 **对判据①**：临时把默认一轮指向不通端点 ⇒ 必须**没有**新写真模型留档且 exit≠0（证明判据① 不是"只要有留档就算过"的真空判据）。
- NC-2 **对判据②**：临时把留档 `isStub` 写成 `false` 而实际走 stub ⇒ 判据② 必须 FAIL（证明判据② 真在看 `isStub`）。
- NC-3 **对判据③**：临时造一份 `isStub=true` 的新增留档 ⇒ 判据③ 必须 FAIL（现判据③ 的负控制本体，保留）。

## 4 · 回归影响清单（可能被波及的其他检查件）

| 件 | 影响 | 应对 |
|---|---|---|
| `app/selfcheck/check-all.mjs`（118 行） | **跳过规则不变**：L62–63 按含 `child_process／spawn` 跳过本检查，L66–68 按含写操作跳过 ⇒ 改 `check-turn-model` **不动总闸读数**，也**不会被总闸替我们发现回归** | 每次改后**单跑** `node app/selfcheck/check-turn-model.mjs`；总闸另行复跑留证 |
| `app/selfcheck/check-lan-binding.mjs` | 改后默认一轮多起一次 `llama-server`（绑 `127.0.0.1:<port>`）⇒ 若与 8123 同批跑可能互相干扰 | 与 LAN 检查**错开跑**；端口默认仍 8085，不用 8123 |
| `app/selfcheck/check-code-health.mjs` | ⑥ 写入口计数必须**仍为 5**；② 棘轮债额必须**仍为 3**且无新超线；① 无新越线 | 改后单跑该件，读 `写入口=`／`债额=`／`新超线=` 三个读数并落证 |
| `app/src/cli/main.ts` 及其检查件 | 本单不改；但若 Lead 裁定改为"两入口同口径"，`main.ts` L146–152／163 与阶段 1 相关检查件全部要重排 | 作为**待拍板项**上报，不在本批实施 |
| `phone/README.md`（"本机模型＝测试用路径"）与 `team/dsh/remaining-work-20261015.md` L76（C3 行）、`team/HANDOVER.md` L144 | 默认翻转后三处措辞过时 | **账本由第 4 单统一写**；本单不碰，只在实现单里列出待改锚点 |

## 5 · 本单边界与交接

产出仅本件与 `_tmp/c3-design/**`；**未改任何代码或账本**；本件行数 75（`ctx-probe`）≤80、sha256 见交接摘要。所有行号取自本单当场读数，未复算被引件指纹。
