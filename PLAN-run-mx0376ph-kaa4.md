# PLAN-run-mx0376ph-kaa4 · 认知层字典＋抄写子智能体＋工作日志（三件落地）

架构：review & refine 提案后的**最终计划**。
权威口径优先级：`docs/cognition-writeback.md`（v2）＞ 任务卡 t-mx00l4ml-17bq1n（含 2026-11-28 五条细节评论）＞ 卡 t-mwsr424n-s6kjr1（含 2026-11-28 落点更正评论）＞ 本计划 ＞ 派单提案。
提案与上述口径冲突处，一律按上层口径改，偏离逐条记在 §7。

---

## 0. 一句话结论（提案不能照做的地方）

提案的四条任务线（worklog / cogdict / scribe / verify）**骨架可用**，但有 8 处会让判据恒红或恒绿：

| # | 提案写法 | 仓内事实 | 结论 |
|---|---|---|---|
| 1 | 新增 `app/src/core/cognition/dictionary.ts` | 规格 §一：「抄写轮**只写这一处**（`core/cognition-store.ts`）；`core/cognition/**`（H78 四层结构）**不碰**」 | 删除该新文件，改为扩 `core/cognition-store.ts` |
| 2 | 落盘到 `app/runtime/cognition.json` 新增 `dictionary` 键 | `app/runtime/cognition.json` 只有 `{schema:'cognition-store/v1', slots}`；它由 `adapters/init-render.ts:352-353` 用 `{schema:'cognition-store/v1', slots}` **整份** `writeJsonAtomic` 重写，未知键**被擦掉**（同结论已写在 `adapters/cognition-side-store.ts:33-37`） | 该键会被下一次 init 擦掉 ⇒ 永不成立。真值口是 `app/runtime/cognition-lexicon.json`（`adapters/lexicon-store.ts:41`，首读 `app/data/cognition-seed.json` 10 条） |
| 3 | `assignedFormsOf`：组内全部 form 都算赋义 | `components` 里的 `assigned` 记录形状是 `{form, evidenceIds:非空}`，且 `tierOf` 对 form 做**全等**比较（`core/memory/token-two-tier.ts:150-166`、`:108`） | 必须**展开通配**（`今晚月色真{美|好}` ⇒ 两条字面）并带 `evidenceIds`；否则写入带 `{`的词形，永远不命中 |
| 4 | 「使 personalAssigned 能在有条目时 >0」（未说落点） | `adapters/salience-product.ts:98-105` 调 `loadSalienceTierSources({keyframeLexicon})`，**没给 `personal`** ⇒ 恒 0；`core/salience-wire.ts:334-337` 缺省空表 | 必须在 `salience-product.ts` 注入派生表，并按 `core/clock-holder.ts` 的 holder 先例让 `productSalienceReading()` 与产品读数一致（见 C3） |
| 5 | worklog：只改名＋按大小裁 | `adapters/worker-dispatch-wire.ts:138` 落窗口时写死 `steps: []`，插件回传的 `reading.steps` **被丢掉** | 只改名 ⇒ 工作日志永远无明细，「按 taskId 回溯」判据必红。必须把 steps 落进去（W2） |
| 6 | worklog 说明细字段含 `{i,did,result,note,ms}` | 插件一次回传全部步骤，**没有逐步时刻**；`elapsedMs` 只有整件活级（`adapters/worker-dispatch.ts:70`） | 逐步 `ms: null` ＋ `msGap` 常量原因（不编）；件级 `elapsedMs` 照实 |
| 7 | 留痕句「走：开始工作，内容为：…」 | 所有者 2026-11-28 示范原文是「开始工作，内容为：<what>」／「工作完成，结果为：<outcome>」／「详细日志位于：<引用>」；仓内现有 trace 是「派活：…」「活干完了：…」 | 对话记录用**所有者措辞**（W1 判据按字面匹配），旧措辞只留 stderr |
| 8 | 抄写「与 worker 同一条链」 | 插件一个实例＝**一个固定会话＋一个 preset**（`product/desktop/worker-plugin/cordis.patch.yml`：`preset-worker`＋`sessionId: session-xinyun-worker`＋`port: 19388`），`host.js` 无 per-job preset 覆写 | 抄写必须**再 insert 一条**（preset-scribe ＋ 第二实例 19389 / `session-xinyun-scribe`）；这需要重启 DSH ⇒ 真机验证登记为「待重启补」，验收读数走离线可判路径（D11/S1） |

---

## 1. 已核实的仓内事实（本计划的地基，全部实读）

```
tsc 基线：product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json  ⇒ exit 0（本次实跑）
编译面：app/tsconfig.json include=["src/**/*.ts"]，strict:true ⇒ 新增文件自动进 tsc，不需要登记
门禁：app/scripts/gate.mjs = S1..S6，末行唯一允许 `GATE PASS`/`GATE FAIL`；S4 在产品目录起真服务
打包：app/scripts/build-product.mjs 缺省**保留** product/app/runtime（`clearRuntime()` 只在 `--fresh` 才 reset，`build-product.mjs:347-356`；脚本头注释第 6 步「清空」是**过时**说法）；
      冒烟起真服务写 runtime，冒烟前快照 `KEEP_FILES`（6 件，含 cognition.json，`build-product.mjs:329`）、冒烟后回写 ⇒ **新状态件不在白名单**（读数顺序陷阱，见 §4）
分层：check-layers 禁 core→module 实现 import ⇒ core 里的纯函数件不许读盘（cogdict 的校验住 core，落盘住 adapters）
写入口：`WRITE_ACTIONS` 仍恰 5 条；chat-log 写入点在既有 `POST /turn` 内（`adapters/ui-api.ts:2885` → `appendChatLines`）
```

| 事实 | 位置 |
|---|---|
| 认知层八类 kind／情绪维白名单／条目 v1 形状／覆盖式 `patch` | `app/src/core/cognition-store.ts:20`、`:30`、`:47-60`、`:258-291`、`:327-341` |
| 语言经验表唯一落盘口（`cognition-lexicon.json`，seed 10 条） | `app/src/adapters/lexicon-store.ts:41-45`、`:76`、`:82`、`:95`、`:141` |
| 工具语义与校验（纯函数） | `app/src/core/lexicon-tools.ts:100`、`:119`、`:155` |
| `cognition.json` 只有 `{schema, slots}`（两份 runtime 都是）；被 init 整份重写 | `adapters/cognition-side-store.ts:33-37` |
| 档位表装配：产品侧**未注入 personal** | `adapters/salience-product.ts:92-108`；`core/salience-wire.ts:334-337`、`:372`、`:407` |
| 赋义词记录形状与冲突断言 | `core/memory/token-two-tier.ts:150-166`、`:234-254`、`:595` |
| 派活/收活编排与留痕措辞、件级 elapsedMs | `adapters/worker-dispatch.ts:53-78` |
| 窗口落盘：`worker-window/v1`、`steps: []`、6h/30 上限 | `adapters/worker-dispatch-wire.ts:27`、`:75-79`、`:132-143`；`core/worker/window.ts:16-17` |
| 派活调用点（后台、trace 只进 stderr） | `adapters/ui-api.ts:2790-2812` |
| 对话记录写口（`{at,who:'user'\|'her',text}`，500 行截断） | `adapters/chat-log-wire.ts:29-35`、`:111-137` |
| 后台整理那一拍（`pumpBackground`／`enqueueBackground`／`gatedLlm('post')`） | `adapters/ui-api-wired.ts:1229-1300`、`:1133`、`:1250` |
| 插件只有一个实例／一个 preset／无 per-job preset | `product/desktop/worker-plugin/cordis.patch.yml`、`host.js:141`、`worker-runner.js:5-7` |
| turn 档**没有**思维链字段（`thinking`/`reasoning` 不存在） | `product/app/runtime/turns/100.json` 键实读 |
| 语料耦合：关键帧库读 chat-log 每行 `text` | `adapters/salience-product.ts:34-42` |

---

## 2. 任务 DAG（一张图，四条线，一条不拆）

```
                ┌─────────── worklog ───────────┐   （独立，可即刻开跑）
                │  chat-log 两句 ＋ worklog.json │
                └───────────────┬───────────────┘
                                │（无依赖，仅共用 UI 读数区）
        ┌──────── cogdict ──────┴──────┐
        │  字典 v2 形状 ＋ 校验 ＋ 派生  │   （独立，可即刻开跑）
        └───────────────┬─────────────┘
                        │ blockedBy: cogdict（要它的 revise／validate／assignedFormsOf）
                ┌───────┴──── scribe ──────┐
                │ preset＋第二实例＋产品校验 │
                └───────────────┬──────────┘
                                │ blockedBy: worklog ＋ cogdict ＋ scribe
                        ┌───────┴──── verify ─────┐
                        │ 独立复核＋负控制 6 条    │
                        └─────────────────────────┘
```

并行安全性（写面**零重叠**，逐个核过）：

| 任务 | 写面（唯一允许改的路径） | 与谁可能撞 |
|---|---|---|
| worklog | `app/src/core/worker/window.ts`、`app/src/adapters/worker-dispatch.ts`、`app/src/adapters/worker-dispatch-wire.ts`、`app/src/adapters/ui-api.ts`（只动派活那一段＋import）、`_tmp/worklog-sim.mjs` | 无（ui-api.ts 别处不动） |
| cogdict | `app/src/core/cognition-store.ts`、`app/src/adapters/lexicon-store.ts`、`app/src/adapters/salience-product.ts`、`app/src/core/cognition-lexicon-holder.ts`（新）、`_tmp/cogdict-sim.mjs` | 无 |
| scribe | `product/desktop/worker-plugin/**`（patch 只追加 insert）、`app/src/adapters/scribe-wire.ts`（新）、`app/src/adapters/ui-api-wired.ts`（只加挂点几行）、`_tmp/scribe-sim.mjs` | 无（**不碰** `core/cognition-store.ts`，只 import cogdict 导出） |
| verify | 只读 ＋ `_tmp/verify-run/**` | 无 |

> 任何 builder 越出本表写面 ⇒ 该件判红（判据见 §4-各任务第 0 条）。

---

## 3. 逐任务最终规格

### W. worklog（builder）

**要做的四件事**（提案漏了第 2 件，这是判据的死穴）

1. **两句留痕进对话记录**：`adapters/ui-api.ts` 派活那一段把 `trace` 拆成两条通道：
   - `trace(line)` → stderr（原样，措辞不变）；
   - `traceToChat(line, atEpochSeconds)` → `appendChatLines({at, her:[line]})`（**不新增路由、不动 `WRITE_ACTIONS`**）。
   需要 `at`：把 `WorkerWireOptions.trace` 签名扩为 `trace(line, at)`，`worker-dispatch.ts` 的 `say()` 在**调用那一刻**用注入的 `nowMs` 取秒（不许事后一次性刷两条）。
   - 只写**成功**的两条（`派活：`→`开始工作，内容为：<what>`；`活干完了：`→`工作完成，结果为：<outcome>（详细日志位于：worklog:<taskId>）`）；
   - 失败三句（`没派出去：`／`活没干成：`）**只进 stderr＋工作日志**，不进对话记录（不拿噪声喂心云）。
2. **明细落库（提案缺失）**：`workerDispatchOnce` 把 `reading.steps` 写进工作日志：
   `{i, did, result, note, ms, msGap}`，`ms: null`、`msGap = '插件一次回传全部步骤，无逐步时刻；件级耗时见 elapsedMs'`；件级 `elapsedMs` 取 `reading.elapsedMs`（`null` 就写 `null`）。**不许**用 `step.length` 或序号倒推毫秒。
3. **`window.json` → `worklog.json`**：新常量 `WORKER_WORKLOG_FILE = 'app/runtime/worker/worklog.json'`、`WORKLOG_SCHEMA = 'worklog/v1'`。
   - **不设时间上限**：`WORKER_WINDOW_TTL_MS` 的过期路径从工作日志里拿掉（6h 那条旧结论作废）；
   - **设大小上限**：`WORKLOG_MAX_BYTES = 256 * 1024`，注释写明来源「所有者 2026-11-28：不设时间上限，设大小上限——按档案裁，超了就裁最早整条」；
   - 裁法：按 `at` 升序整条丢（**不许半条**），直到序列化字节 ≤ 上限；
   - 旧文件兼容：`window.json` 存在且 `worklog.json` 不存在 ⇒ 读一次并整条搬入，读数记 `legacyImported: n`；之后**只读 worklog.json**（再出现 window.json 也不再并，读数记 `legacyIgnored`）。
4. **按 taskId 回溯**：导出 `readWorklogTask(file, taskId)`，返回该件的 `what/at/state/outcome/blocker/steps/elapsedMs`。

**判据（每条都带红条件）**

| # | 命令／检查 | 通过 | 红（不达标） | 负控制（故意做错必须红） |
|---|---|---|---|---|
| W-0 | `git status --porcelain` ＋ 人工比对写面 | 只出现 §2 写面文件 | 出现别的路径 | — |
| W-1 | 假 sink 单测（`_tmp/worklog-sim.mjs`）：`say()` 在派活时被调、收活时再调 | chat sink 收到 **2** 条，`at` 单调不减，措辞逐字 `^开始工作，内容为：` / `^工作完成，结果为：.*（详细日志位于：worklog:w-` | 只 1 条／同一秒批量刷 2 条／用旧措辞「派活：」「活干完了：」 | 把 sink 改成只在收活时 flush 两条 ⇒ 断言"两次回调时刻不同"必须 FAIL |
| W-2 | 假 client 回 3 步：`steps:[{i:1..3}]` | 工作日志该 taskId `steps.length===3`，`steps.every(ms===null && msGap)` | `steps` 为 `[]`／`ms` 是编的数 | 删掉写 steps 那行 ⇒ 断言必须 FAIL |
| W-3 | 造 40 条各 12KB：写完后 `statSync(file).size` | `≤ WORKLOG_MAX_BYTES`，且**最后一条完整可解析**（`JSON.parse` 成功、`taskId` 在） | 超限／留下半条坏 JSON／按时间（6h）丢 | 把上限设成 `Infinity` ⇒ 尺寸断言必须 FAIL |
| W-4 | 旧文件兼容：放一份含 **7h 前**记录的 `window.json` | `legacyImported===1` 且该条**仍在**（无时间上限） | 被 6h 过期丢掉／没读进来 | 保留 TTL 路径 ⇒ "7h 前仍在"必须 FAIL |
| W-5 | 真机一轮（顺序见 §4）：`POST /turn` 发「帮我查一下今天的对话里最常出现的词，列出来。」 | `product/app/runtime/chat-log.json` 尾段新增 2 条 `who:'her'`，措辞同 W-1；`product/app/runtime/worker/worklog.json` 有同 taskId 且 `steps.length===插件回传步数` | 少一条／`who` 不是 `her`／worklog 里查不到该 taskId | 派活被拒一次（`PRODUCT_WORKER_URL=http://127.0.0.1:1`）⇒ 断言"chat-log **不**新增行、worklog **有**一条 failed"必须成立（反向负控制） |
| W-6 | `tsc` / `build-product` / `gate` | 三绿（§4 命令） | 任一非 0／末行不是 `GATE PASS` | — |

**影响面（必须写进卡评论）**：`worker-window/v1` 形状作废（卡 t-mwsr424n-s6kjr1 里那段窗口读数是旧口径）；`app/runtime/worker/window.json` 不再被写；对话记录每轮多 2 行 ⇒ 关键帧语料（`salience-product.ts:34-42` 读 chat-log 每行 text）会多吃这两行，`keyframeEntries` 读数可能微变，**不许**因此改 `KEYFRAME_MIN_FREQ`。

---

### C. cogdict（builder）

**落点（改掉提案的三处落点）**

| 提案 | 本计划 |
|---|---|
| 新增 `core/cognition/dictionary.ts` | **不建**（规格 §一：`core/cognition/**` 不碰） |
| `app/runtime/cognition.json` 加 `dictionary` 键 | **不建**（会被 `init-render.confirmOf` 整份重写擦掉） |
| — | 扩 `core/cognition-store.ts`（纯函数：形状＋校验＋派生）＋ 唯一落盘 `adapters/lexicon-store.ts`（`app/runtime/cognition-lexicon.json`） |

**条目 v2（`CognitionEntry` 兼容扩展，v1 字段逐字保留）**

```ts
interface CognitionReading { read: string; basis: string; at: number }
interface CognitionEntry {
  id; kind; read; tags; triggers:{form,strength}[]; effect; source; writtenAt; privateWith?;  // v1 原样
  readings?: CognitionReading[];   // v2 新增：沿革，只追加、允许多条并存、允许互相矛盾
}
```

- `forms` 不新开字段：等价说法＝`triggers[].form` 的**整组**（规格 §一/§九 已有语法，`normalize(form, true)` 保留 `{}|*`）；
- `read` 的语义改成「最新一条读法」的镜像（v2 条目必写 `read`）；v1 条目（seed 10 条）**没有** `readings` ＝ 无沿革，装载与 `lookup` 一字不改；
- 新增纯函数（全部零 I/O，`core/cognition-store.ts` 内）：
  - `validateReading(reading, where)`：`read` 非空、`≤120` 字、单行（含 `\n`／`\r` ⇒ 抛）；`basis` 非空；`at` 有限数；
  - `planEntry(input)`：校验 `kind ∈ COGNITION_KINDS`、`forms` 至少一条非空、组内**不许完全重复**、`effect.emotion` 键 ∈ `EMOTION_PUSH_DIMS`（沿用既有白名单，不自立第二套）；
  - `revise(state, {id|form, read, basis, at})`：找到条目 ⇒ `readings = [...old, new]`、`read = new.read`，**旧读数逐字不动**；找不到 ⇒ 抛并点名；同一条目 review 第二次 ⇒ `readings.length===2`；
  - `assignedFormsOf(state)`：kind ∈ `{'私人约定','典故/文学','热梗'}` 的条目 ⇒ 展开 `{a|b}`（尾部 `*` **不展开**，整条丢弃并计入 `skipped`），去重、稳定序；**输出保证不含 `{`/`|`/`*`**；
  - `personalOf(state)`：`{merged:[], assigned:[{form, evidenceIds:[entryId,…]}]}`，交给 `makeTwoTierLexicon`（冲突断言沿用既有，不静默）。
- `patch` 的覆盖语义**一字不动**（v1 回归判据 C1-8）。

**读数接进档位表（让 `personalAssigned > 0` 真的成立）**

- `adapters/lexicon-store.ts` 已有 `loadLexiconLayer(root)`；在 `adapters/salience-product.ts` 里：`productSalienceWithKeyframes()` 加 `personal: personalOf(loadLexiconLayer())`，读失败／表坏 ⇒ **不编**：`personal` 用空表＋读数 `personalSource: {ok:false, reason}`；
- 为满足卡上字面读数 `productSalienceReading().personalAssigned > 0`：新增 `core/cognition-lexicon-holder.ts`（照 `core/clock-holder.ts` 先例：core 侧只存一个已建好的 `PersonalLexicon`，**不读盘**），装配时 `setInstalledPersonalLexicon(personalOf(loadLexiconLayer()))`；`core/salience-wire.ts:334` 的缺省从「空表」改成「holder 有则用，无则空表」。⇒ 两个读数一致，core 仍零 I/O。
- 缓存纪律：`productSalienceWithKeyframes()` 进程内缓存一份 ⇒ 抄写轮写入后，下一轮读数要看到变化，须在写入回执后调 `clearProductSalienceCache()`（**唯一**新增的清缓存调用点，写在 `lexicon-store.rememberLexicon`／scribe 写入回执里，注释写明理由）。

**判据**

| # | 检查（`_tmp/cogdict-sim.mjs` ≥10 例） | 通过 | 红 | 负控制 |
|---|---|---|---|---|
| C1-1..4 | `validateReading`：`read` 空／121 字／含 `\n`／`basis` 空 | 4 例全抛且消息含具体字段名 | 任一被放过 | 放宽成 `≤200` ⇒ "121 字必须抛"必须 FAIL |
| C1-5 | `forms` 组内完全重复 | 抛 | 收下 | 去掉去重 ⇒ 必 FAIL |
| C1-6 | `effect.emotion` 键写成 `joy` | 抛，消息含 `EMOTION_PUSH_DIMS` 之一 | 收下 | 白名单放宽 ⇒ 必 FAIL |
| C1-7 | 沿革：同一条目 review 两次 | `readings.length===2`，第一条逐字未变 | 被覆盖成 1 条 | 用 `patch` 顶替 `revise` ⇒ 必须 FAIL |
| C1-8 | v1 回归：seed 10 条 `validateState` ＋ `lookup('今晚月色真美')` 命中 `moonlight`；`patch` 同 id 覆盖后只剩 1 条 | 全过 | 任一坏 | 给 `readings` 加必填 ⇒ seed 装载必须 FAIL（证明兼容不是假的） |
| C1-9 | 矛盾并存：两条互相矛盾的 read | 两条都在，不报错 | 择一／冲突消解 | 加"同 id read 去重" ⇒ 必 FAIL |
| C2-1 | `assignedFormsOf(seed)` | 含 `今晚月色真美`、`今晚月色真好`；`forms.some(f=>/[{}|*]/u.test(f))===false` | 出现 `今晚月色真{美|好}` | 不展开通配 ⇒ 必 FAIL |
| C2-2 | kind 过滤：`口语省略/倒装` 条目 | 其 form **不**在 assigned | 进了 assigned | 去掉 kind 过滤 ⇒ 必 FAIL |
| C2-3 | `personalOf` 与既有 `merged` 同形 | `makeTwoTierLexicon` 抛并点名（沿用既有断言） | 静默择一 | — |
| C3-1 | 在 `_tmp/cogdict-run/`（cwd 副本）写 `app/runtime/cognition-lexicon.json`（seed＋1 条新条目），跑真函数 `productSalienceWithKeyframes()` | `personalAssigned > 0` 且 `tierCounts.assigned > 0` 且 `assignedForms.length` ＝ 派生条数 | 仍 0／自己另算一遍 | 空表 ⇒ 必须恰 0（证明不是恒正） |
| C3-2 | `productSalienceReading().personalAssigned`（holder 装上后） | 与 C3-1 同值 | 仍 0 | 不装 holder ⇒ 必 FAIL（这条判死"两条读数一致"） |
| C4 | `tsc`/`build-product`/`gate` | 三绿 | 任一红 | — |

**影响面**：`core/salience-wire.ts:260` 注释「产品链今日该表为空」失效；`_tmp` 下任何断言 `personalAssigned===0` 的旧脚本作废（点名登记，不静默改）；`app/data/cognition-seed.json` **一个数值都不改**。

---

### S. scribe（builder，blockedBy：cogdict）

**形态**（照规格 §七，不新建第二条链）

- 插件侧 `product/desktop/worker-plugin/cordis.patch.yml` **只追加 insert**：`preset-scribe`（persona 提示词按 §七/§九：读全表 → 对照材料 → 只吐工具请求，不许吐时间）＋ 第二实例 `dsh-xinyun-scribe`（`name` 复用同包、`sessionId: session-xinyun-scribe`、`agentPreset: scribe`、`port: 19389`、`cwd` 同 worker）；
- 产品侧新增 `app/src/adapters/scribe-wire.ts`：
  - `buildScribeMaterials({chatLogFile, tidyPlan, turnsDir})` ⇒ `{dialogue:[{who,text}…], summary: string|null, thinking: null, thinkingGap: '本仓无思维链落盘（turn 档无 thinking/reasoning 字段）⇒ 不编'}`；
  - `startScribeRound(jobPort, materials, tableFile)`：`POST /worker/job`（`taskId: scribe-<ms>`），**不 await 在整理链里**，`.catch` 只记读数；
  - 收活解析：只认两类请求 `propose_entry{form,kind,read,basis,triggers?,effect?}`／`propose_revision{form,read,basis}`（顶层只许这两个键，坏行整条拒并回原因）；
  - 校验＋落盘：**复用** cogdict 导出的 `planEntry`／`validateReading`／`revise` ＋ `lexicon-store.rememberLexicon`／新 `appendReading`；非法整条拒、回执含原因；
  - **轮次上限 3**：超限停并记 `stopped:'上限'`；
  - **写路径唯一**：落盘只经 `lexicon-store`；scribe 轮内对表文件取 `sha256` 前后比对，若变化无法由本次写回执解释 ⇒ 判红（防"子智能体直写文件"绕过校验）；
- 挂点：`app/src/adapters/ui-api-wired.ts:1229` 后台整理那一拍，`enqueueBackground` 之后**并发**起 `startScribeRound`（同一 tick、不 await）；失败只写一行读数。

**判据（`_tmp/scribe-sim.mjs`，假 JobPort，全离线）**

| # | 检查 | 通过 | 红 | 负控制 |
|---|---|---|---|---|
| S-1 | 假 JobPort 回 2 合法 `propose_entry` | 表 `entries +2`，`readings[0].basis` 非空，`id` 稳定 | 多条/漏写/改写他人条目 | 把校验短路 ⇒ 必 FAIL |
| S-2 | 回 1 条非法（`read` 121 字） | 整条拒，回执原因含 `read`；表 `entries` **不变** | 部分写入 | 放宽后写进去 ⇒ 必 FAIL |
| S-3 | `propose_revision` 同一 form 第二次 | 该条 `readings.length===2`，第一条逐字未变 | `entries+1`（另开一条） | 用 `patch` ⇒ 必 FAIL |
| S-4 | 假 JobPort 连续 4 次"还要再看" | `rounds===3`、`stopped==='上限'`、总调用 ≤ 3 | 打转／无限 | 去上限 ⇒ 必 FAIL |
| S-5 | scribe 抛错（假 Port 500） | 整理返回值逐字不变，只多一行 `scribe` 读数 | 整理被判失败／异常冒泡 | 把 scribe await 进整理 ⇒ 必 FAIL |
| S-6 | 并发时序：tidy 与 scribe 同 tick 起跑 | `tidyDoneAt <= scribeSettledAt`，且 tidy 未等 scribe | tidy 在后 | 给 tidy 加 `await scribe` ⇒ 断言必 FAIL |
| S-7 | 材料快照 | `thinking===null` 且 `thinkingGap` 非空；`summary` 缺失时为 `null`＋原因 | 编造思维链／编造摘要 | 往 thinking 塞一句话 ⇒ 必 FAIL |
| S-8 | patch 只 insert | `git diff product/desktop/worker-plugin/cordis.patch.yml` **无 `-` 行** | 出现删除行 | 删一行再跑 ⇒ 必 FAIL |
| S-9 | 既有 agent 文件 0 改动 | `~/.dsh/agents/*` 7 文件 sha256 前后一致（脚本记基线并落 `_tmp/scribe-hash.txt`） | 任一变化 | — |
| S-10 | 验收读数 | 用 S-1 写出的真表跑 `productSalienceWithKeyframes()`（cwd＝`_tmp/scribe-run/`）⇒ `personalAssigned > 0` | 仍 0 | 空表 ⇒ 恰 0 |
| S-11 | `tsc`/`build-product`/`gate` | 三绿 | 任一红 | — |

**真机验证的处置（不许含糊）**：第二实例与 preset 生效需要**重启 DSH**，而重启会中断当前会话（卡 t-mwsr424n-s6kjr1 评论已记）。⇒ 本轮不重启；交件口径＝仓内 patch insert ＋ 离线 S-1..S-11 全绿 ＋ 卡评论登记一行「真机（19389 + preset scribe）待所有者重启后补，读数口径见 S-10」。**不许**把离线 sim 说成真机跑过。

---

### V. verify（reviewer，blockedBy：worklog ＋ cogdict ＋ scribe）

1. **自己重跑**（不采信自述）：`tsc`、`build-product`、`gate` 各一轮，读数照抄；
2. **逐条复核**：W-5 的 chat-log 两条、W-4 的兼容、W-3 的尺寸、C1-7 的沿革、C2-1 的通配展开、C3-2 的双读数一致、S-4 的轮次上限、S-9 的 0 改动；
3. **负控制抽查 3 条**（随机挑，必须真跑）：W-2（steps 丢）、C2-1（不展开）、S-5（scribe 失败影响整理）；
4. 任一不符 ⇒ 评论里**点名到文件:行 + 读数 vs 期望**，退回该件，**不许**在报告里写「通过」了事；
5. verify 的读数必须在**最后一次** `build-product` **之后**取；之后若又跑了打包，全部重取（§4 顺序陷阱）。

---

## 4. 全局口径（四条命令与顺序）

```bash
# ① 构建（每个 builder 交件前、verify 复核时）
product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
#     期望：无输出、exit 0

# ② 打包（缺省保留 product/app/runtime；--fresh 才清空）
product/desktop/runtime/node.exe app/scripts/build-product.mjs
#     期望：末行 `[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。`、exit 0
#     （简报里的 `EXIT=0` 是调用侧回显，脚本自己不打印 EXIT=）

# ③ 门禁
product/desktop/runtime/node.exe app/scripts/gate.mjs
#     期望：S1..S6 全 PASS，末行恰为 GATE PASS

# ④ 真机一轮（只在 ② 之后；cwd 必须是 product 目录）
cd product && PRODUCT_PORT=8072 PRODUCT_TOKEN=product-local-token \
  ../product/desktop/runtime/node.exe app/dist/cli/serve.js
#     然后 POST /turn（Authorization: Bearer product-local-token）
```

**顺序陷阱（必读，实读代码后修正）**：
- `build-product.mjs:347-356`：**不加 `--fresh` 时 runtime 原样保留**（脚本头注释第 6 步「清空」已过时，别照注释行事）；加 `--fresh` 才整目录 reset。
- 但冒烟（`build-product.mjs:426-475`）会**在产品目录起一个真服务**并写 runtime 痕迹；冒烟前后只对 `KEEP_FILES`（`build-product.mjs:329`：`snapshot/dead-archive/draft/memory/memory-library/cognition` 六件）做快照与回写。**新状态件 `cognition-lexicon.json`、`worker/worklog.json` 不在白名单**，`chat-log.json` 也不在。
⇒ 纪律：真机读数先取、原文贴进卡评论（作为不可丢的证据），再允许重跑打包；verify 若重跑 `build-product`，**所有读数必须重取**，不许引用打包前的读数，也不许把「打包后读数还在」当默认。

**读数一律写进任务卡评论**（原文贴，不改写）：
- worklog → t-mwsr424n-s6kjr1；
- cogdict / scribe → t-mx00l4ml-17bq1n。

---

## 5. 风险与未定项

| # | 风险 | 处置／判据 |
|---|---|---|
| R1 | 同一插件包**两个实例**（19388/19389）是否被 DSH 接受**未验证** | 先按 insert 两条实现；若 DSH 去重导致 19389 起不来 ⇒ 退路：复制包目录改名 `dsh-xinyun-scribe`（`package.json` name 同步），patch 里指向新包名。判据：`GET /worker/job/__probe__` 两个端口都非 0；只起得来 19388 ⇒ 判红并走退路 |
| R2 | 重启 DSH 会中断会话 | 本轮不重启；真机 scribe 验证登记为待补（S 节末） |
| R3 | `personalAssigned` 双读数口径（holder vs 产品路径）属**所有者级**口径微调 | 本计划让两者一致（C3-2），不改卡上字面读数；若所有者不同意 holder，则退为「只认产品路径读数」并改写卡上读数——这条**需要回话**，其余不必 |
| R4 | 对话记录 500 行截断（`CHAT_LOG_MAX_LINES`） | 工作日志里必须留 taskId（W-1 措辞里带 `worklog:<taskId>`），否则截断后无法回溯 |
| R5 | 子智能体若有写文件工具，可能直写表文件绕过校验 | S 节「表文件 sha256 前后比对＋写回执解释」＋preset 提示词禁写；判红条件写死 |
| R6 | 两句留痕进 chat-log 会进关键帧语料 | 允许（两行/轮，远低于 `KEYFRAME_MIN_FREQ=200`）；**不许**为它改常量，读数变化写进卡评论 |
| R7 | 规格 §七 写 `effect?` 可选，而 `assertEntry` 现要求 `effect` 至少一招 | 条目仍要求 `effect`（v1 判据不放宽），scribe 的 `propose_entry` 可省 `effect` ⇒ 产品侧补 `{style:'（抄写轮未给）'}`？**不补**——直接拒并回原因「缺 effect，须给 emotion 或 style」。口径一句话：不造假、不放宽 |
| R8 | `build-product` 的 `KEEP_FILES` 白名单（6 件）**不含**新状态件与 `chat-log.json` | 冒烟会写 runtime，只有白名单被回滚 ⇒ 新件可能被冒烟留下痕迹。处置：真机读数取完立刻把原文贴卡（不可丢证据），并在 W-5/S-10 判据里写「读数取自最后一次打包之后」；**不许**改 `build-product.mjs`（越界） |

---

## 6. 不做（防扩面）

- 不碰 `~/.dsh`（除插件部署目录）；改 patch 只许 **insert**，并用 sha256 证明既有 7 个 agent 文件 0 改动；
- 不改 `app/data/**` 的任何数值（含 `cognition-seed.json` 10 条、`KEYFRAME_MIN_FREQ`、`daypart-close.json`）；
- 不新增 `WRITE_ACTIONS`、不加新路由；
- 不新建第二份认知层存储（`core/cognition/**` 一行不碰；`cognition.json` 一个键不加）；
- 不重启 DSH；不造假数据、不编 `ms`／思维链／摘要；
- 不做「worker 完成即触发她一轮」（所有者 2026-11-28 评论第 2 条的后半句）：本仓**没有**「输入事件 → 出话一轮」的现成入口（`main.enqueue`／`enqueueBackground` 只喂后台拍，出话仍要 `/turn` 那条链），接它要动出话链＋页面推送，属超范围。**处置**：本轮只落"两句进对话记录 ＋ 工作日志可回溯"这半个可见事实，另一半在卡 t-mwsr424n-s6kjr1 登记为未做（不静默吞掉）。

---

## 7. 与提案的逐条偏离（供 verify 对账）

1. cogdict 不新建 `core/cognition/dictionary.ts`（改扩 `core/cognition-store.ts`）；
2. cogdict 不往 `app/runtime/cognition.json` 写 `dictionary` 键（会被 init 整份重写擦掉）；真值口 `app/runtime/cognition-lexicon.json`；
3. 赋义词派生加 **通配展开＋kind 过滤＋evidenceIds**，不是"整组 form 全算"；
4. `personalAssigned` 落点明确到 `salience-product.ts` ＋ holder（提案只说"接进、使 >0"）；
5. worklog 必须落 `reading.steps`（提案漏）；逐步 `ms` 一律 `null`＋原因；
6. 留痕措辞按所有者示范（不是提案的「走：」）；失败三句不进对话记录；
7. scribe 需要**第二个插件实例＋preset**（提案以为复用同一条 19388 链）；真机验证登记为待重启补，验收读数走离线 S-10；
8. 材料里 `thinking` 恒 `null`＋`thinkingGap`（提案写"材料含思维链"，仓内无此落盘）；
9. 新增 §4 读数顺序陷阱（`build-product` 缺省保留 runtime、但冒烟只回滚 `KEEP_FILES` 六件）与 R7（`effect` 必填）两条判据级约束。

---

## 8. 交件清单（每个 builder）

1. §4 三条命令的真读数（原文尾部 ~10 行）；
2. 本任务判据表逐条 `PASS/FAIL` ＋ 负控制的 FAIL 证据；
3. 影响面一行（哪些旧读数作废、哪些读数会变）；
4. 任务卡评论（原文贴读数）；
5. 越过写面的路径 = 0（`git status --porcelain` 附上）。
