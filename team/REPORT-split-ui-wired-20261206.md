# 报告 · 拆 `adapters/ui-api-wired.ts`（批次二·第 2 项）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-SUPPORT-20261206` §2.2 第 2 项 |
| 执行方 | `split-ui-wired` |
| 提交 | `3ae36d0`（`refactor(adapters): 拆 ui-api-wired.ts 为职责模块（单文件 ≤400／单函数 ≤80，行为不变）`；长哈希 `3ae36d050133e0cfa3d9c27ba763b5fa7b38eb60`） |
| 日期 | 2026-12-06 |

---

## 一 · before / after

| 件 | 行数 | 说明 |
|---|---:|---|
| `app/src/adapters/ui-api-wired.ts`（改前） | **2239**（基线登记 2240） | 单文件装下：产品落点常量／结算注入契约／外部事件折法／桥的类型与装配／自主行动／turn.post＋creed.post 形状／模型闸／后台泵／六段片区／三条生命周期路由 |
| `app/src/adapters/ui-api-wired.ts`（改后） | **186** | **汇总出口**：原文件头（`C1` 的改前/改后交代，155 行**逐字保留**）＋ 13 行 `export *` |
| 新文件最大者 | **329**（`ui-api-wired-bridge-settlement.ts`） | 13 个新件全部 ≤400 |
| 单函数最大者（AST 实测） | **69**（`createSignalBridge`） | 原 3 个超线函数全部回线内；全组无 >80 的函数/箭头（含 `function`／`const` 箭头／对象方法） |

**新文件清单（每个一件一职责；行数＝`wc -l`）**

| 文件 | 行数 | 职责（文件头一句话） |
|---|---:|---|
| `ui-api-wired-constants.ts` | 136 | 真入口的产品落点常量与「到期结算」注入契约（常量＋错误＋断言＋来源形状） |
| `ui-api-wired-events.ts` | 67 | 外部事件→信号折法、默认信号日志、JSON 往返与盘上缓存端口 |
| `ui-api-wired-bridge-types.ts` | 223 | 建桥的公开形状（入口模块规格／桥配置／报文／桥对象；纯类型） |
| `ui-api-wired-self-act.ts` | 254 | 自主行动（`triggers.selfAct`）的装配：三样输入各回真来源 |
| `ui-api-wired-turn-post.ts` | 229 | `turn.post` 边界件＋`creed.post` 待处理标记的磁盘形状与读取 |
| `ui-api-wired-model-gate.ts` | 178 | 进程级模型并发闸（全局 2 位、前台优先、后台自带上限 1） |
| `ui-api-wired-background.ts` | 200 | `/turn` 之后的后台会话：整理那一拍＋信念链逐拍＋抄写轮 |
| `ui-api-wired-turn-chain.ts` | 320 | 六段片区的装配侧喂入参＋端口（`turnChainWiringOf`） |
| `ui-api-wired-bridge-settlement.ts` | 329 | 到期结算装配：注入表／来源读数／落盘口后接／两个驱动入参／`jobRunners` |
| `ui-api-wired-bridge-modules.ts` | 180 | 入口模块与 B-29 的 ③⑤⑦ 三只处理器登记＋模块写口后接 |
| `ui-api-wired-bridge-run.ts` | 114 | 建桥后的一次「入队→泵→读数」（`SignalBridge.run`） |
| `ui-api-wired-signal-bridge.ts` | 184 | `createSignalBridge` 编排（唯一装配：main→触发→pump→读回） |
| `ui-api-wired-routes.ts` | 156 | 三条生命周期路由（`buildSignalRoutes`）＋`weatherReality` 转调 |

---

## 二 · 3 个机检超线函数拆成什么（名字＋AST 实修行数）

| 原函数（登记行数） | 拆到 | 拆出的子函数（实修行数） |
|---|---|---|
| `createSignalBridge`（479） | `ui-api-wired-signal-bridge.ts` 的 `createSignalBridge`（**69**） | 自主行动：`selfActWiringOf` 18；结算：`settlementInjectionOf` 30／`settlementWiringOf` 17／`bridgeIoOf` 31／`heartbeatPortsOf` 28／`createSettlementAssemblyOf` 35／`createDueSettlementOf` 30／`beatDriverOf` 30／`timerDriverOf` 21；模块：`asTriggerModule` 15／`modulePortsOf` 17／`b29ExtraOf` 20／`idleCycleExtraOf` 60／`triggersOf` 25；main 与写口：`createBridgeMainOf` 36／`installBridgeIoOf` 44；一次运行：`bridgeRunOf` 63＋`settlementReadoutOf` 8／`settlementLogOf` 5／`stepsOf` 5 |
| `turnChainWiringOf`（127） | `ui-api-wired-turn-chain.ts` 的 `turnChainWiringOf`（**30**） | `turnChainPortsOf` 21／`turnChainComposeOf` 42／`turnChainInputsOf` 55（原 `turnChainFactsOf` 38 未动） |
| `buildSignalRoutes`（88） | `ui-api-wired-routes.ts` 的 `buildSignalRoutes`（**17**） | `signalRouteHandlerOf` 41／`signalRouteWiringOf` 38 |

**全组函数长度复核（TypeScript AST，非机检的朴素解析）**：`function`／`const` 箭头／对象方法全部量过，
最大＝`createSignalBridge` 69；其次 `buildSelfActWiring` 64（原样搬）、`bridgeRunOf` 63、`readCreedPending` 61（原样搬）、
`idleCycleExtraOf` 60、`turnChainInputsOf` 55、`runBackgroundSession` 54。**无一 >80。**
（机检 ② 对这组新件 `新超线=[];变长=[]`，与 AST 复核一致。）

---

## 三 · 验证（末几行原文）

环境：`export PATH="/c/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"`；仓根运行。

### 1) `node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
```
（无输出）
TSC=0
```

### 2) `node app/selfcheck/check-code-health.mjs --json _tmp/ch-ui-wired.json`
```
PASS  ① 单文件 ≤ 400 行（棘轮：新超线／变长／陈旧登记 ⇒ FAIL；登记表可读）  —  文件=923;越线=85;新超线=[];变长=[];陈旧登记=[];登记表可读=true
PASS  ② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／变长⇒FAIL／陈旧登记⇒FAIL；债额只许减）  —  函数=4410;**债额=88**;新超线=[];变长=[];陈旧登记=[];登记表条数=88
...
PASS  ⑥ 写入口恰 5 条  —  条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]
...
CH=0
```

### 3) `node app/scripts/gate-fast.mjs`
```
PASS check-code-health（5339ms）｜…（负控制 12 条全红，判据有效）
PASS check-dist-sync（209ms）｜[dist-sync] PASS —— 一一对应=true
PASS check-support-extension（522ms）｜SUPPORT-EXTENSION PASS
PASS check-scheduler-boundary（134ms）｜SCHEDULER-BOUNDARY PASS

GATE-FAST PASS（90.5s；26 步）
GATE=0
```

### 4) `node app/scripts/build-product.mjs`（**未加 `--fresh`**）
```
[10/10] 冒烟：起服务 product/app/dist/cli/serve.js（127.0.0.1:61003）；日志 _tmp\b10\smoke-2026-12-06T11-12-40-632Z.log
[10/10] GET /v1/models ⇒ 200（data[1] 首项 id=character-engine-default）
[10/10] GET /app/open ⇒ 200（note 长度 49；wiring 块在）
[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）；服务已杀；日志 _tmp\b10\smoke-2026-12-06T11-12-40-632Z.log

[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。
BUILD=0
```

### 5) `node app/scripts/check-routes.mjs`
```
[3] 必备四条：GET /boot｜GET /boot/state｜GET /boot/skip｜GET /init/state ⇒ 在表
[4] 路由表 45 条；已探测 44 条；通过 44 条
[check-routes] 失败明细（1 条）：
  - R2 路由表里有、计划里没有（未探测）：POST /feedback
ROUTES FAIL 44/45
ROUTES=1
```
**只允许的那一条 R2**（`POST /feedback` 未入计划，既存）：与 HEAD 同一条、同一 handler、同一 path/method，本次拆分 1:1 搬移。

### 6) `node app/scripts/check-wiring.ts --product`（行为证据：真装配全链）
```
ok   P1  产品装配的必填键清单与接口一致：["lifecycle","hibernate","dialogue","selfAct","diary","extra","jobRunners"]
ok   P2  产品装配 triggers 键齐全：missing=[]
ok   P3  产品装配下 tick 链跑通：error=null
ok   P4  GET /tick handler 跑通：error=null steps=1
ok   P5  GET /tick 响应回交键集读数：triggerKeys=7 键／missingTriggerKeys=[]
[wiring] mode=product verdict=PASS missing=[] modules=["lifecycle","hibernate","dialogue","self-act","diary","wall","appraisal","emotion","affection","expression","speech","turn-write","memory-write","turn-chain","blank","schedule-action","idle","time-step"] failed=0/6
WIRING_PRODUCT=0
```
模块登记顺序里 `lifecycle` 仍第一（`createWiredMain` 内的 `registerSupportEntries` 之后依次登记，本件未动 `core/main.ts`）。

### 7) `node app/selfcheck/check-dist-sync.mjs` ＋ `node app/selfcheck/check-source-newer-than-dist.mjs`
```
[dist-sync] 源 .ts=923;dist .js=923;.d.ts=923;.js.map=923
[dist-sync] PASS —— 一一对应=true
[src-newer] 源 .ts=923；产物=2769；stale=0；missing=0；orphan=0
[src-newer] PASS —— stale=0；orphan=0
```

---

## 四 · 对外契约与行为不变的证据

1. **导出面**：从 `HEAD~1:app/src/adapters/ui-api-wired.ts` 抓 58 个声明名（值＋类型），
   其中 21 个是纯类型（运行期本就没有），**37 个运行期名字逐个都在** `dist/adapters/ui-api-wired.js` 上；
   现出口另有 52 个运行期键（`export *` 会顺带导出内部 helper，只增不减）。
   `cli/main.ts`／`cli/serve.ts`／`adapters/snapshot-entry.ts`／`ui-api-all.ts`／`ui-api-config.ts`／
   `ui-api-creed-post.ts`／`ui-api-turn-handler.ts`／`ui-api-post-turn.ts`／`ui-api-heartbeat.ts`／
   `ui-api-turn-types.ts`／`ui-api-turn-finish.ts` 等 import 全部照旧（`tsc` 覆盖；`ui-api.ts` 的 17 个再导出名不变）。
2. **常量／文案／错误类**：`MAIN_CACHE_ROOT`／`PRODUCT_*`／`TURN_PARTITION`／`SETTLEMENT_INJECTION_KEYS`／
   `MODEL_*`／`CREED_POST_TICKS_PER_SESSION` 等字面值与 `MissingWiredInjectionError`
   的文案逐字搬移；`TURN_POST_PARTITION`／`TIDY_BOUNDARY_*`／`CREED_PENDING_*` 同。
3. **行级搬移审计**：改前 2159 条非空行里，有 99 条在新件中**找不到逐字相同的行**（4.6%）；逐条核对全部属于：
   ① `export` 前缀与签名改名（`isPlainObject`／`readDataFile`／`asTriggerModule`／`creedPendingCountOf` 加 `export`）；
   ② 为拆函数把闭包变量改成显式入参（`beat`→`beatRef.current`／`feed`→`feedEmotion`／`settlementInjectionTable`→`table`）；
   ③ 责任件文件头的注释重写与 `...` 展开简写（`writeText: heartbeatWriteText`→`writeText`）。
   **没有整段语句/分支/日志丢失**。
4. `check-routes` 的 44 条探测全 200、零 500；路由表仍 45 条、顺序/方法/路径未变（三条 `GET` 全在）。
5. `app/data/**` 业务内容 0 改动（`source-lines.json` 只有开工前就存在的 `generatedAt` M，且被 `build-product` 刷新过，
   **未并进提交**）；写入口仍恰 5 条；`product/**` 只由 `build-product.mjs` 生成。

---

## 五 · 基线删掉的条目（只收紧）

`app/selfcheck/code-health-baseline.json` 删除 **4 条**（其余 85 个文件＋88 个函数不动；函数债额 **91 → 88**）：

| 类 | 条目 |
|---|---|
| 文件 | `adapters/ui-api-wired.ts`（2240 行；现 186 行） |
| 函数 | `adapters/ui-api-wired.ts::createSignalBridge`（479；现 69） |
| 函数 | `adapters/ui-api-wired.ts::turnChainWiringOf`（127；现 30） |
| 函数 | `adapters/ui-api-wired.ts::buildSignalRoutes`（88；现 17） |

没有把任何新文件/新函数登记回表；`check-code-health` 的判据与阈值一行未改（①② 的负控制 12 条仍全红）。

---

## 六 · 没做到／需要 Lead 知道（照实登）

### 1) `check-wiring.ts` 默认模式仍是红的（**既存**，本项没有修，也没有让它更红）
`node app/scripts/check-wiring.ts` ⇒ `mode=positive verdict=FAIL failed=3/13`（W1.7／W2.3 等），
与派单点名的一致：它自搓的 `createWiredMain` 建库没给 `MainDeps.cacheRoot`。本项写域不含它，未动。
**产品模式 `--product` 6/6 PASS**（§三-6），说明真装配（`createSignalBridge`）这条链没有因拆分变红。

### 2) 改了 3 个**静态扫描/读数脚本**＋新增 1 个拼文件 helper（派单允许的读口径跟进；其一在 `app/selfcheck/`，请追认）
- 新增 `app/scripts/ui-api-wired-source.mjs`：`UI_API_WIRED_SPLIT_FILES`＋`readWiredSource()`，把拆分后的实现域拼起来。
- `app/selfcheck/check-scheduler-boundary.mjs`：`read(WIRED)` → `readWiredSource(...)`；**判据与断言一个字未改**
  （仍是「wired 里不得有第二处 `createCharterRuntime` 构造」）。不这样做，该判据拆分后会变成只看汇总出口 ⇒ 真空通过。
  ⚠️ 这个文件在 `app/selfcheck/**`，**不在派单字面的提交范围**（只允许 `app/src/adapters/**`＋`app/scripts/**`＋
  `code-health-baseline.json`）；理由与上一项 `check-charter-*.mjs` 同：不改它，提交后的 `gate-fast` 判据会名存实亡。
  **请 Lead 追认或改判**；若要严格守写域，回滚这一处只影响判据强度，不影响 `gate-fast` 绿。
- `app/scripts/h74-wx-check.mjs`：静态断言读的 dist 文件 `ui-api-wired.js` → `ui-api-wired-routes.js`
  （`weatherRealityBlockOf`／`config.weatherReality` 随路由件搬走）；`wiredOk` 的两个 includes 未改。
- `app/scripts/build-code-map.mjs`：`[turn.post]` 运行读数映射的文件路径 → `ui-api-wired-background.ts`（日志搬去那里）。
- `app/scripts/h49-consumers.mjs`（未改）：它只是打印 `ui-api-wired.ts` 的指纹/行数，无断言；现打印的是汇总出口
  （186 行）。若要求指纹跟实现域，可改用同一 helper——**待 Lead 定**。
- 以上脚本都不在 `gate-fast` 的必备步之外的判据里（`check-scheduler-boundary` 在）；`gate-fast` 已全绿。

### 3) 行尾：`ui-api-wired.ts` 的仓库 blob 是 **CRLF**，新件是 LF
`git ls-files --eol app/src/adapters/ui-api-wired.ts` ⇒ `i/crlf w/lf`（改前工作树也是 CRLF，`git status` 干净）。
派单说「文件是 LF」，但实际该件是 CRLF；为不制造整文件行尾 diff，汇总出口**保留 CRLF**，
新拆出的 13 个件用 LF（与上一项 `ui-api-*.ts` 的 LF 一致）。
因此 `git diff` 里 `ui-api-wired.ts` 只有尾部替换（**27 insertions / 2080 deletions**，文件头 155 行未进 diff）；
`git diff --check` 会把这些 CRLF 新增行报成 trailing whitespace（CRLF 文件的固有现象，不是真空格）。
若验收要求统一 LF，请一句话，我单独改行尾（内容 0 变化）。

### 4) `createSignalBridge` 仍剩 69 行（≤80 但不算小）
它现在是纯编排：10 个装配动作各一行调用＋两段注释。再往下拆只会把「建桥顺序」藏进更多层，故停在这里。
`bridgeRunOf` 63、`buildSelfActWiring` 64 同理（后者原样搬，未动内部）。
