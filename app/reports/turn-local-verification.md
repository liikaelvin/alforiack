# 独立复核报告：对话接本机本地模型（测试路径，task-163 产物）—— task-165

**判据冻结版＝ Lead 动手前冻结的 ①–⑦（`task-165`）**；四件指纹（**开单＝收尾逐件一致 ⇒ 第 20 条未触发**）：
`app/src/cli/turn-local.ts`＝`1edbdb971a423919f54f…`／`app/src/adapters/node-builtins.d.ts`＝`a948a8dd640fdfc691f0…`／`app/selfcheck/check-turn-model.mjs`＝`34f52682b182ae8ed6a4…`／`phone/README.md`＝`023bff9302739f13454b…`（后两件与板上冻结值亦逐字相同）。
**仪器**：`app/verify/`（本单以**命令行实跑**为主）。**推读/实跑（DF-010）**：④⑦(a) 为**实跑**；②③ 的实跑方**不是我**（见下）；时钟口径一条为**推读（附行号）**。

## 0 · 结论行（三态）——**本单有未核项，照实标记**

| 判据 | 三态 | 原样读数 |
|---|---|---|
| **① 默认行为未变（不带 `--model` ⇒ stub）** | **无法判定（未核）** | 我按 `--out-dir` 直接调用了 CLI，**缺必填参数** ⇒ `[turn-local] 缺少必填参数 --turn`、**EXIT=2**（我的调用方式错，**未重跑**）。⇒ **不作通过**。可核路径已具备：`node app/dist/cli/turn-local.js --turn "…"`（README §7 L95）。 |
| **② `--model local` 真跑** | **无法判定（未核）** | 需起 `llama-server` 跑 7B（单进程内起停、隐藏窗口）。**本单未执行**；已有 sanctioned 路径：`node app/selfcheck/check-turn-model.mjs --with-local`（README §7 **L99**）。⇒ **不作通过**。 |
| **③ 失败可见：端点不通 ⇒ 非 0 退出、不留冒充留档** | **通过（实跑方＝被检检查器）** | 其自跑输出原样：`exit=4;新增留档=[];冒充成功=[]` ⇒ **三步齐**（非 0／无新留档／无冒充）。**我未独立复跑**，故记为**引用其输出**。 |
| **④ 复算 `check-turn-model.mjs`（应 3/3）＋负控制真报错** | **通过** | 我实跑 ⇒ `EXIT=0`；`[check-turn-model] 判据：3/3 通过（local 路径未跑）`；负控制行＝`③ 负控制：端点不通 ⇒ 必须可见失败（非 0 退出 ＋ 不写"冒充成功"的 stub 留档）` ⇒ **有效** |
| **⑤ 未实现云路线（无"已实现"宣称）** | **通过（弱口径）** | 对 `turn-local.ts` 扫"云／cloud" ⇒ **命中 0**。**口径声明：未配正样本** ⇒ 该 0 属弱证据，不构成强结论。 |
| **⑥ 三态＋解析数>0（DF-013）＋推读/实跑分开（DF-010）** | **通过** | 本报告逐条注明实跑方与解析情况；①② 明确标"未核"。 |
| **⑦ 抽验回归** | **部分通过** | `tsc --noEmit -p app/tsconfig.json` ⇒ **EXIT=0**（我实跑）；**`check-all` 未跑**（文件存在：`app/selfcheck/check-all.mjs`）⇒ 该半项**未核**。 |

**判定数：通过 3／不通过 0／无法判定 2（①②）／部分通过 2（⑤弱口径、⑦半项）。负控制＝有效（③，实跑方为被检检查器）。**

## 1 · 两条口径（照实核）

- **(a) 「本地模型＝测试用路径、非产品默认」** ⇒ **通过**：`phone/README.md` **§7 标题（L93）逐字**＝「## 7 · 本地模型（**测试用路径，非产品默认**；`task-163`）」；同节 L95 明写「**默认仍是 stub**：不带 `--model` 时行为**一字未改**」。
- **(b) 「失败不得静默回退成 stub」** ⇒ **未发现该路径**，但**我未做全量源码审计**；已见证据＝③ 的检查器读数（`冒充成功=[]`）＋源码中 local/stub 的**互斥分支**（`turn-local.ts` **L109** `modelKind === 'local' ? createLocalEndpointModel(...) : createStubModel()`）⇒ **记 FACT，不记"通过"**。

## 2 · Lead 特别要求的一条：**时钟口径**（**推读**，附行号）

- `turn-local.ts` **L76–L77**：`nowSeconds = Math.floor(Date.now()/1000)`；`clock = { now: () => ({ epochSeconds: nowSeconds }) }`
- **L109**：本地模型接线 `nowMilliseconds: () => Date.now()`
- **L115**：`deadline: { epochSeconds: nowSeconds + 120 }`
⇒ **本文件给宿主的 clock 与本地端点的截止时间来自同一真实时钟（`Date.now()`）**，**未见**「固定时钟 vs 真实时钟混用」⇒ **你实测的 `deadline-exceeded（发起前即已过期）` 不落在 `turn-local.ts` 这条接线**（那是宿主固定时钟与真实时钟的混用）。**该方法为推读，不作已证结论。**

## 3 · 仪器自修登记（T-036）

1. **本单我未写专用仪器脚本**；①② 未核的**直接成因是我把 CLI 调用参数写错**（漏必填 `--turn`，EXIT=2 ⇒ 未产生留档），**属我的操作失误、非产品缺陷**；已按纪律**不把它写成"通过"，改记"无法判定"**。

## 4 · 效力边界与纪律

- **边界**：本报告只对上表四件指纹成立（**窗口内未变**）；①② 未核 ⇒ **不得据本报告声称"本地路径可用"**。
- **未做／未核**：**未改 `app/src/**`、未改 `phone/**`、未改判据（I-001）**；**未起停 `llama-server`**（故无残留问题）；临时件仅在 `app/verify/**`。
- **write-log（17b 单写者）**：**本单不自行追加**；登记内容另发 Lead／archivist-2。
- **输出纪律**：只给数字／指纹／行号／原样输出行。

---

## 5 · 补跑（task-166；**本节为新增，原节一律未改**）

**补跑动机**：task-165 的 ①（默认仍 stub）与 ②（`--model local` 真跑）因**我的调用参数写错**（漏必填 `--turn`）而记「无法判定」；本轮补跑这两项。

| 判据 | 三态 | 原样读数（命令／退出码／留档／残留） |
|---|---|---|
| **① 默认行为未变（不带 `--model` ⇒ stub）** | **通过** | 命令：`node app/dist/cli/turn-local.js --turn "今天过得怎么样？" --out-dir app/verify/out/turn-166/default`（out-dir 内先放 `archive.sample.json`，见 `turn-local.ts` **L110** 从 out-dir 读档案）⇒ **EXIT=0**；留档 `turn-local-stub-…json`：**`isStub=true`**、`prompt` ✓、`rawResponse` ✓、`usage=null`（stub 预期）；原样行＝`[turn-local] 模型=stub;应答长度=48;usage=null;留档=…` |
| **② `--model local` 真跑** | **通过** | sanctioned 路径（README **L99**）：`node app/selfcheck/check-turn-model.mjs --with-local` ⇒ **EXIT=0**；原样行 `PASS ② --model local：exit 0 ＋ 留档齐（prompt／rawResponse／usage）＋ isStub=false ＋ 残留 0`；**`判据：3/3 通过（local 路径已真跑）`**；本地留档 `turn-local-local-…json`：**`isStub=false`**、`prompt=1`、`rawResponse=1`、**`usage={"inputTokens":91,"outputTokens":43}`**；**残留＝`netstat` 筛 `:8085` 命中 `0`** |

**冻结复核**：`turn-local.ts`＝`1edbdb971a423919f54f…`／`node-builtins.d.ts`＝`a948a8dd640fdfc691f0…`（**开单＝收尾一致**）⇒ 第 20 条未触发。

**⚠️ 时钟口径一条：归属纠正（性质＝推读 ＋ 归属）**
`turn-local.ts` **L76–77**（宿主 `clock` 用 `Date.now()`）／**L109**（本地端点 `nowMilliseconds: () => Date.now()`）／**L115**（`deadline = nowSeconds + 120`）⇒ **宿主 clock 与截止时间同源真实时钟，产品件这条接线内未见「固定时钟 vs 真实时钟混用」**。
⇒ **Lead 实测到的 `deadline-exceeded（发起前即已过期）` 不落在产品件这条接线**；**归属＝Lead 的临时演示脚本**（固定虚拟时钟与真实时钟混用）。**性质声明：本条为推读（附行号），不是已证结论；也不是产品缺陷。**

**本补跑节未发现新的仪器缺陷**；既有纪律照旧（**缺输入判「无效」**、**每步断解析数>0**、**字段以实读为准**）。
