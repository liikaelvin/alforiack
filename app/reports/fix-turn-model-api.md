# 修 check-turn-model：api 可见失败 ＋ stub 不依赖本地模型

写域：`app/src/adapters/model-remote.ts` · `app/src/cli/turn-local.ts` · `app/selfcheck/check-turn-model.mjs` · `app/reports/fix-turn-model-api.md` · `_tmp/fix-turn-api/**`

## 0 · 一句话

**两个源文件（`turn-local.ts`／`model-remote.ts`）一字未改**：api 的可见失败与 stub 的"不依赖本地模型"**盘上已是所需形态**；
真红的是**检查件**——`check-turn-model.mjs` 的每条 run **都没给 `--deadline`**，而 CLI 自 2026-10-16 起 `--deadline` 为必填（缺 ⇒ 用法错 exit 2），
故 ①/② 恒 exit 2（连 NC-2 也因"无可篡改留档"而无效）。本单＝**补上 `--deadline` ＋ 给 ⑤ 加控制臂**，并**另写**负控制复算 api 路的接线形态。

## 1 · 失败细节（改动前实测；原件另存 `_tmp/fix-turn-api/check-turn-model.before.mjs`，sha256_16=`c0210059ae27da6f`）

命令：`$n app/selfcheck/check-turn-model.mjs`（`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）⇒ **EXIT=1**，末尾原样：

```
FAIL  ① 默认仍 stub：不带 --model ⇒ exit 0 ＋ 新增 isStub=true／model=stub／endpoint=null 留档，且无 isStub=false 件  —  exit=2;新增留档=[];…
FAIL  ② --model stub 逃生口：exit 0 ＋ isStub=true ＋ model=stub ＋ endpoint=null ＋ 应答非空  —  exit=2;新增留档=[];…
PASS  ③ 端点不通必须可见失败：非 0 退出 ＋ 新增留档 0 件（不得"冒充成功"）  —  exit=2;新增留档=[];冒充成功=[]
FAIL  ④ --model api 未接线必须可见失败：…非 0 退出 ＋ stderr 含 missing-credential ＋ 新增留档 0 件  —  exit=2;新增留档=[];stderr含missing-credential=false;冒充成功=[]
PASS  ⑤ 生效证明（对比臂）：未知 --model 取值 ⇒ exit 2（证明 exit 0 不是空转）  —  exit=2（期望 2）
PASS  NC-1（对①）  —  负控制报错=true
FAIL  NC-2（对②） 无可篡改留档（负控制无效）  —  负控制报错=false
```

**归因（当场核）**：①/②/④ 的 `exit=2` 全部来自 `requiredDeadline`——本件 `run()` 的 spawn 参数里没有 `--deadline`。
**③/⑤ 的 PASS 是"假过"**：它们要的就是"非 0 退出"，而缺参恰好也非 0（**exit 2 与 exit 4 被混为一谈**）。

## 2 · 两路各改成什么

| 路 | 改动 | 判据现在的读数 |
|---|---|---|
| **api** | **源文件未改**。`turn-local.ts` L113–120 `assertApiWired` 已有两条 `CliError(4)`：凭证变量未设 ⇒ `missing-credential`；已设 ⇒ "api 未接线（不真调云端）"。本单**补的是让它真被跑到**（run 给 `--deadline`），并**另写**复算（§3 的 NC-A 直调 `model-remote.ts` 的凭证读点） | ④ `exit=4;stderr含missing-credential=true;新增留档=[];冒充成功=[]` |
| **stub** | **源文件未改**。`stub-model.ts` 的桩只按请求形状回声（**不碰 llama-server、不碰本机 gguf**），`--model` 省略或 `=stub` 均走它 | ① `exit=0;isStub=true;model=stub;endpoint=null;rawResponse长度=48`；② 同形（`turn-local-stub-*.json`） |

**检查件改动（`app/selfcheck/check-turn-model.mjs`；153→194 行）**
1. **补**`deadlineSeconds()`＝`Math.floor(Date.now()/1000)+3600`（**现读本轮钟＋1 小时**，绝对时刻、非固定步长预算），并在 `run()` 的 spawn 参数里插入 `--deadline <该值>` ⇒ ①–④＋NC-2 都回到被测路径。
2. **补**`runMissingDeadline()` **控制臂** ＋ ⑤ 断言改为**双臂**（非法 `--model` ⇒ exit 2 **且** 缺 `--deadline` ⇒ exit 2）：两臂同形 ⇒ ⑤ 的 `exit 2` 不再混同"别的参数错"。
3. **补**头注一段，写明"每条 run 必给 `--deadline`"及该控制臂的用途。

## 3 · 单跑与总闸读数（均**改后**终态现跑；读数不经管道、不写"无影响"一类断言）

| 命令 | 退出码 | 末尾原样行 |
|---|---|---|
| `$n app/selfcheck/check-turn-model.mjs` | **0** | `[check-turn-model] 判据：9/9 通过（默认路径＝stub，已真跑；--model local ＝显式测试路径；--model api＝未接线可见失败）`；⑤行 `exit=2（期望 2）;控制臂缺 --deadline 的 exit=2（期望 2）` |
| `$n _tmp/fix-turn-api/neg-controls.mjs`（**本单另写**） | **0** | `PASS  NC-A 远端适配器：凭证变量未设 ⇒ reject  —  错误=missing-credential(环境变量 DSH_FIX_TURN_API_KEY_NEVER_SET 未设置)`；`PASS  NC-A′ … httpPost 调用次数=0（期望 0）`；`PASS  api 路（凭证已设）：非 0 退出  —  exit=4;…`；`PASS  api 路（凭证已设）：新增留档 0 件 ＋ 无 isStub=true 冒充件` |
| `$n app/selfcheck/check-all.mjs`（总闸；第 1 次） | **1** | `{"total":105,"passed":86,"failed":1,…,"failures":[{"file":"check-dist-sync.mjs","code":1,"error":""}]}` |
| 同上（**第 2 次**，同命令同终态） | **0** | `{"total":105,"passed":87,"failed":0,"skipped":18,"exit":0,"failures":[]}` |
| 同上（**第 3 次**） | **1** | `{"total":105,"passed":86,"failed":1,…,"failures":[{"file":"check-dist-sync.mjs","code":1,"error":""}]}`（**同一件两度红、两度绿**；`check-dist-sync` 单独跑恒绿，源/dist 计数每次都在变：239→240 ⇒ 同期有别的单在重编 `app/dist/**`） |
| `$n app/selfcheck/check-dist-sync.mjs`（单独复核） | **0** | `[dist-sync] 源 .ts=239;dist .js=239;.d.ts=239;.js.map=239` / `PASS —— 一一对应=true` |
| `$n app/selfcheck/check-citations.mjs` | **0** | `CITATIONS total=1168 exact=402 lineoff=474 textmismatch=0 undecided=292` |

- 总闸第 1 次的 `check-dist-sync` 红**在单独复核与第 2 次总闸里不重现**（读数如实登记；本单未改任何 `.ts`／`app/dist/**`）。
- `--model api` 在当前盘面上**从不真调云端**：两条分支都在写留档**之前** `exit 4`（④ 与另写实测两处独立读数一致）。
  因此"api 接线到远端适配器"本轮**只到读点／形状**，**真调云端的通路未做**（见 §4-1）。

## 4 · 未决项（**不替所有者定**）

1. **api 的真通路**：`turn-local.ts` **没有** import `createRemoteModel`；`DSH_API_MODEL_PROVIDER/URL/NAME` 只用于错误文本。
   本单**未**把它接成"真调用"——派单第 3 条与检查件③④同口径（**不得假装成功**），且真调用需要网络＋真凭据（本环境不可跑）。
   若所有者要"真接线"，需要先定：端点／模型名兜底、退出码、凭据来源 ⇒ **改一处 `assertApiWired` 即可**。
2. **`--deadline` 与"检查件形态"**：本件让 `run()` 自带 `--deadline`（＋1 小时）。若所有者认定"CLI 不该必填 `--deadline`"，
   则该改的是 `turn-local.ts` 的 `requiredDeadline`（**不在本单口径内**：那是 2026-10-16 的裁定）。
3. **api 缺凭据的退出码**＝**4**（沿用本件既有 `4＝失败`）；此值**无独立出处**（`task-c3-impl2.md` §4-1 已登记同一未决项）。
4. **未改件**（当场复算）：`app/src/cli/turn-local.ts` 255 行（未动）；`app/src/adapters/model-remote.ts` 120 行（未动）；未写账本、未碰 `app/data/**` 之外路径。
5. **本单不得自证**："无损失／无影响／不影响别处"一律由核验方判；本单只报改动件、命令、退出码与读数。
6. **红线仍红（不在本单写域）**：`check-code-health.mjs` ⇒ **EXIT=1**，`FAIL ① 单文件 ≤ 400 行 … 越线=["cli/ui-shell.ts:406","core/expression.ts:425"]`；
   `PASS ⑥ 写入口恰 5 条`（**本单未新增写入口**）。
7. **本单自带的脆弱点**（如实登记）：`runMissingDeadline` 与 `runApiUnwired` 用 `spawnSync` 默认 `encoding:'utf8'` 取 `stderr`，**不另接管道**（属检查件内部读数，非子进程捕获）；`deadlineSeconds()` 取 **现读钟＋1 小时**，
   若单次 `spawnSync` 跨过 1 小时才会误报——本件无出处可依，故只按"不给固定步长预算"的口径写死为**相对现读钟**。
