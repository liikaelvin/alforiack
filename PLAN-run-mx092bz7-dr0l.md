# PLAN-run-mx092bz7-dr0l —— worker 事件推送接线＋联合验证（架构评审后的定稿）

任务卡：`t-mx092814-tuu2x7`（权威口径）｜仓库根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`
本文件是评审后的**定稿计划**，不是提案复述。提案里被证否的每一条都在 §2／§5 点名，并给出可判死的替代判据。

---

## 0. 结论（先看这四条）

1. **提案的方向对，落点错**：事件推送要接，但提案把「plan」当成现成可解析的东西（协议里根本没有 plan 行），又把接线点放在 `worker-runner.js` 的**拉取**路径上（那只能靠定时器才叫"每走一步"）⇒ 必须改成「宿主已有的 `agent/assistant-stream` 推流驱动 ＋ 读取时对账」。
2. **产品侧不是"已完成"，是假绿**：`POST /worker/events` 现在对**任何**合法事件都回 `bad-event`，一个字节都不会落盘。gate 之所以 PASS，是因为 `check-routes` 只用空体探活、且只判 HTTP 200。**不修这条，后面所有验证都是空转。**
3. **通知写进去了也看不见**：`worker-events.ts` 落的是 `{at,text}`，而 `chat-log/v1` 的要求是 `{at,who,text}`；`readChatLines` 当场丢弃，下一轮 `appendChatLines` 连行都抹掉。所有者要的「完成给她一条消息」**当前等于没做**。
4. **提案的接口断言、token 断言、路径断言三条都错**（下面逐条给实测）。定稿把这三条换成实测形状，并加负控制。

---

## 1. 我验过的基线（本机实测，不是读文档）

| # | 命令 | 结果 |
|---|---|---|
| B1 | `product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit` | `EXIT=0`（`--noEmit` 只为取基线，不写 dist） |
| B2 | `product/desktop/runtime/node.exe product/desktop/worker-plugin/events-push.js` | `5/5 通过`，`EXIT=0` |
| B3 | `product/desktop/runtime/node.exe product/desktop/worker-plugin/_check/sim.mjs` | `9/9 通过`，`EXIT=0` |
| B4 | `_tmp/arch-review/probe-notice-shape.mjs`（用 `app/dist` 真实现） | 落盘行 `{"at":…,"text":"干完了：成（…）"}`；`有 who 字段 = false`；`readChatLines 读到的行数 = 0`；再调一次 `appendChatLines` 后 `通知行还在 = false` |
| B5 | `_tmp/arch-review/probe-envelope.mjs`（真起 `product/app/dist/cli/serve.js`，cwd=`_tmp/arch-review/svroot`，`PRODUCT_TOKEN=probe-token`） | ① 合法 done 事件 → `HTTP 200 {"code":"ok","result":{"status":400,"body":"{\"code\":\"bad-event\"}"}}`；② 不带 Authorization → `401 {"code":"unauthenticated",…}`；③ 坏 type → `HTTP 200`（假成功）；④ `progress.json 在 = false`、`chat-log.json 不在` |

基线结论：**tsc／插件自验是绿的；事件口本身是死的。** 提案把"产品侧已完成"当既成事实，是这次评审最贵的错误。

---

## 2. 评审发现的错（P1–P7，每条：现象→证据→改法）

### P1（阻断级）事件口收到合法事件也判 `bad-event`，从不落盘
- 现象：B5① 合法 `{taskId:'w-probe',type:'done',outcome:'成'}` → 内层 `{"code":"bad-event"}`。
- 证据：`app/src/adapters/local-service.ts:247-252` 已把 body `JSON.parse` 成**对象**交给 handler；而 `app/src/adapters/ui-api.ts:689` 写的是
  `const rawBody = typeof request.body === 'string' ? request.body : ''` ⇒ 恒 `''` ⇒ `body = {}` ⇒ `taskId === ''` ⇒ 400。
  同一个文件里其它 POST（`ui-api.ts:559/583/607/2691`）都按**对象**读 body ⇒ 这一处是孤例，不是约定。
- 改法：按对象读（字符串体保留兼容），其余判定一字不动。

### P2（阻断级）通知行形状不合法：读不到，且下一轮被抹掉
- 现象：B4 三条读数（`who` 缺失、`readChatLines` 读到 0 行、`appendChatLines` 之后通知消失）。
- 证据：`app/src/adapters/worker-events.ts:125` 写 `{ at, text }`；`app/src/adapters/chat-log-wire.ts:58-62` 规定 `who ∈ {user,her}` 否则丢行，`appendChatLines`（:128）先 `readChatLines` 再整份重写 ⇒ 非法行被物理删除。
- 改法：落 `{ at, who: 'her', text }`（`text` 原文不动：`干完了：…` / `那件活没干成：…`）。宁可让她"说出来"，也不能让这条消息在 GUI 里根本不存在。所有者口径待确认项见 Q2。

### P3（阻断级）"token 可空"不成立
- 现象：B5② 不带 Authorization → `401`。
- 证据：`local-service.ts:221-226` 对所有非 `UNAUTH_ROUTES`（只有 `GET /pair/qr`、`GET /mobile`）强制 `Bearer`；产品缺省 token=`product-local-token`（`app/src/cli/serve.ts:69`）。
- 改法：插件配置给出 `eventsToken`，缺省与产品缺省同值；`verify` 侧必须显式断 401 这条负例。

### P4（判据级）响应信封与提案断言不符
- 现象：B5① 实际体是 `{"code":"ok","result":{…}}`——服务层对非 `raw` 路由统一套壳（`local-service.ts:278`）。
- 改法：`/worker/events` 改成仓库既有的「自持信封」写法（`raw:true` + `contentType` + `responseOf`，先例见 `ui-api.ts` 的 `/init/restart`），于是：
  - 200 → `{"ok":true,"state":"running|done|failed","notice":null|"干完了：…"}`
  - 400 → `{"code":"bad-event","reason":"…"}`（**必须带 `reason`**：`check-routes.mjs:216-225` 对 raw JSON 的 4xx 要求 `code`+`reason` 双非空，漏一个 gate 直接红）
- 顺带消掉 P5。

### P5（判据级）坏事件是"假成功"：HTTP 200 里塞 status 400
- 现象：B5③。
- 改法：同 P4，用真 400。**注意这是行为变更**：改后 `check-routes` 的探活体是空对象（`check-routes.mjs:184` → `bodyOf` 落到 `return {}`），会命中 400 分支 ⇒ 靠 `reason` 保持绿（这正是负控制点，见 T1-C6）。

### P6（设计级）提案的接线点只能靠轮询
- 现象：`worker-runner.js` 唯一数据源是 `port.readOutput()`（拉），只在 `host.js` 的 `GET /worker/job/<id>` 被调用时才跑（`host.js:212-215`）。要在"每走一步"推送，只能在 runner 里加定时器 —— 这与"不再轮询"直接冲突。
- 证据：`host.js:153-164` 已经订阅了 `agent/assistant-stream`（推）；`product/desktop/worker-plugin/*.js` 现在 0 处 `setInterval`。
- 改法：新建 `events-wire.js`（纯逻辑：去重、按新步骤推、done/failed 只推一次、失败不抛），由 `host.js` 在**流帧**上喂；`worker-runner.reading()` 里再喂一次做**对账**（流的已知缺陷是偶尔缺 done 行：`host.js:116-123` 已用 transcript 兜底）。**插件侧保持 0 定时器**，这条本身就是判据。

### P7（设计级）"plan" 没有来源
- 现象：`protocol.js` 只认 step 行与 done 行；worker 的 persona（`cordis.patch.yml:20-30`）也不输出 plan。提案写"解析到 plan 时推一条"，实际永远解析不到。
- 改法：`plan` 事件**只在派活体自带 `job.plan: string[]` 时**推送；没有就**不推、不编**（进度单 `plan` 为空时 `progressSummaryOf` 已按 `steps.length` 计总数，`worker-events.ts:74`）。要不要让 worker 自己先吐计划＝协议改动，另开卡（Q1）。

---

## 3. 影响面

**改动文件（三件任务，写作用域互不重叠）**

| 文件 | 任务 | 改动性质 |
|---|---|---|
| `app/src/adapters/ui-api.ts` | T1 | 只改 `/worker/events` 那一个路由块（body 读法 + `raw/responseOf`），约 15 行 |
| `app/src/adapters/worker-events.ts` | T1 | 只改通知行形状（1 行）+ 注释 |
| `product/desktop/worker-plugin/events-wire.js` | T2 | **新增** |
| `product/desktop/worker-plugin/worker-runner.js` | T2 | 加可选 `events` 端口 + 2 个小方法；`reading()` 返回值形状**不许变** |
| `product/desktop/worker-plugin/host.js` | T2 | 读 `eventsUrl/eventsToken`、造 events wire、在流帧上喂；既有三条路由不动 |
| `product/desktop/worker-plugin/cordis.patch.yml` | T2 | worker 实例 config 里**只 insert** 两行 |
| `product/desktop/worker-plugin/_check/events-sim.mjs` | T2 | **新增**离线自验 |
| `~/.dsh/profiles/desktop/node_modules/dsh-xinyun-worker/` | T2 | 部署目录：替换 4 件 + 新增 2 件，其余文件哈希不变 |

**会变的读数**
- `product/app/runtime/worker/progress.json`：从**不存在** → 出现（T1 修好后才会出现）。今天这个文件不存在的根因就是 P1。
- `product/app/runtime/chat-log.json`：验收期间会多出 3–5 行；跑前跑后都要数行数（`before/after` 差值断言，不写死绝对值）。
- `app/dist/**`、`product/app/dist/**`：由 `build-product` 重刷（它顺带删 `product/app/dist` 里过期文件）。

**失效的旧结论（必须改口，不许沿用）**
1. 「产品侧 `/worker/events` 已完成、gate PASS」→ **失效**（P1：恒 `bad-event`；gate 绿是探活体为空＋只看 200 造成的假绿）。
2. 「`events-push.js` 5/5 通过 ⇒ 推送链可用」→ **失效**（它只测形状与不抛，没测 token/信封/落盘）。
3. 「完成会给她一条通知」→ **失效**（P2：行被读丢、被下一轮抹掉）。
4. 「事件口地址/token 缺省可以用空」→ **失效**（P3）。
5. 「`product/app/runtime` 会被 build 清空」→ **失效**（`build-product.mjs:321-356`：默认**保留** runtime，只在 `--fresh` 时清；冒烟前后各快照复原）。这条必须纠正，否则会有人为了"保住数据"而不跑 build。

---

## 4. 定稿任务 DAG（3 件，一个 DAG，不再拆并行 run）

```
T1 路由与通知修复 (builder)  ─┐
                              ├─→ T3 联合验证 (builder)  ← 唯一收口
T2 插件接线+部署   (builder)  ─┘
T1 ∥ T2 可并行：写作用域不交叉，且 T2 全程不跑 build-product（见 §5-D6）。
T3 只在 T1、T2 都 `in_review` 后才能开；开跑前必须重新 `taskboard_get`。
```

### T1 —— 路由与通知修复（`app/src/adapters/`）
**写作用域**：`app/src/adapters/ui-api.ts`（仅 `/worker/events` 路由块）、`app/src/adapters/worker-events.ts`（仅通知行）。

步骤：
1. `ui-api.ts`：体按对象读（`request.body` 为 string 时再 parse，恒无 ⇒ `{}`）；校验不变（`taskId` 非空、`type ∈ {plan,step,done,failed}`）。
2. `ui-api.ts`：该路由加 `raw: true`、`contentType: 'application/json; charset=utf-8'`、`responseOf`：合法 → `{httpStatus:200, body: JSON.stringify({ok:true, state, notice})}`；不合法 → `{httpStatus:400, body: JSON.stringify({code:'bad-event', reason:'…'})}`（`reason` 必须非空、说清缺哪一格）。
3. `worker-events.ts`：通知行改 `{ at: Math.floor(now/1000), who: 'her', text: notice }`；`handleWorkerEvent` 返回值形状不变。
4. 自跑三关（**串行**，见 §5-D6）：tsc → build-product → gate。

判据（每条都给"什么算不达标"）：

| 编号 | 命令／检查 | 不达标条件 | 负控制（故意做错必须红） |
|---|---|---|---|
| T1-C1 | `node …/tsc.js -p app/tsconfig.build.json` | `EXIT≠0` | 把 `who: 'her'` 写成 `who: 'she'` ⇒ tsc 报类型错 |
| T1-C2 | `node app/scripts/build-product.mjs` | 末行不是 `EXIT=0`/非 0 退出 | 在 `ui-api.ts` 里故意写一个类型错（如 `const x: number = 'a'`）⇒ build-product 必须非 0 退出（它内部先跑 tsc）；跑完还原 |
| T1-C3 | `node app/scripts/gate.mjs` | 末行不是 `GATE PASS` | 见 T1-C6 |
| T1-C4 | 起 `product/app/dist/cli/serve.js`（一次性 cwd，`PRODUCT_TOKEN=t`），`POST /worker/events` 合法体 | 不是 `HTTP 200` 且体不等于 `{"ok":true,"state":"done","notice":"干完了：…"}`（允许 `notice` 文本随 outcome 变） | 把 `responseOf` 去掉 ⇒ 体变 `{"code":"ok","result":{…}}` ⇒ 红 |
| T1-C5 | 同上，不带 Authorization | `HTTP≠401` | 把 token 传成空串 ⇒ 变 200 ⇒ 红 |
| T1-C6 | 同上，体 `{}`（= `check-routes` 的探活体） | `HTTP≠400` 或体缺 `code`/`reason` | 400 体去掉 `reason` ⇒ `gate` 的 `POST /worker/events` 一条转红（`check-routes.mjs:216-225`）——这就是 gate 侧的负控制 |
| T1-C7 | 落盘通知行 | `readChatLines({file}).lines` 里找不到那条 `干完了：…`，或该行 `who !== 'her'` | 写回 `{at,text}` ⇒ 读到 0 行 ⇒ 红（B4 已证明当前实现必红） |
| T1-C8 | 导出面不变：`node -e "import('./app/dist/adapters/worker-events.js').then(m=>{const need=['readSheets','progressSummaryOf','handleWorkerEvent'];const miss=need.filter(k=>typeof m[k]!=='function');if(miss.length){console.log('MISS',miss);process.exit(1)}console.log('OK',need)})"` | 任一导出不是函数 | 删掉 `progressSummaryOf` 的 `export` ⇒ 打印 `MISS ['progressSummaryOf']`、退出 1（注：该函数今天**无调用方**，tsc 抓不到，必须靠这条显式断言） |

**禁止**：改 `app/data/**` 任何数值；新增任何用户侧写入口（`WRITE_ACTIONS` 一字不动）；动 `worker-events.ts` 的进度单字段（`schema:'worker-progress/v1'` 不变）。

### T2 —— 插件接线＋部署（`product/desktop/worker-plugin/`）
**写作用域**：`product/desktop/worker-plugin/**` ＋ 部署目录 `~/.dsh/profiles/desktop/node_modules/dsh-xinyun-worker/**`（**只此一处**碰 `~/.dsh`；不碰 `~/.dsh/profiles/desktop/cordis.yml`、不碰 `cordis.patch.yml`）。

步骤：
1. 新增 `events-wire.js`（ESM，纯逻辑，注入 `{post, baseUrl, token, now}`）：
   - `attach(taskId)`／`feed(taskId, text)`／`readings()`；
   - `feed` 内 `parseWorkerLines(text)`；对每个**首次见到**的 `i` 推 `{type:'step', index:i, done:true, text:did}`；对 `done !== null` 且未推过 ⇒ 推 `{type:'done', outcome, blocker}`；
   - `job.plan` 存在 ⇒ 首推 `{type:'plan', text: plan.join('\n')}`；不存在 ⇒ **不推**（P7）；
   - 推送一律 `await pushWorkerEvent(...)`，结果只累计 `{ok,status,reason}` 读数；**任何异常都吞掉并记读数**，绝不 throw、绝不改 `reading()` 的返回；
   - 同一 `(taskId,type,index)` 只推一次（流帧会重复）。
2. `worker-runner.js`：`constructor(port, config, events = null)`；`submit` 成功后 `events?.attach(taskId)`；`reading()` 拿到 output 后 `events?.feed(taskId, output)`（**先喂后返回**，但喂失败不影响返回）。
3. `host.js`：`resolved` 增 `eventsUrl`（缺省 `http://127.0.0.1:8099/worker/events`）、`eventsToken`（缺省 `product-local-token`）；`deps.post` 用 `node:http` 的 `request`，2s 超时用 `req.setTimeout(2000, …)`（**不排期任务**，见 T2-C4），失败收敛成 `{status:0}` 交给 `pushWorkerEvent` 兜；`ctx.on('agent/assistant-stream')` 里在追加 `streamed` 之后喂该会话当前 taskId 的文本；`GET /worker/job/*`、`POST /worker/job`、`GET /worker/debug` 三条既有路由**一字不改**。
4. `cordis.patch.yml`：worker 实例 config 内 `insert` 两行 `eventsUrl`／`eventsToken`（注释写明"与产品后端 `PRODUCT_TOKEN` 同值；改后端 token 要同步"）。**不动** persona prefix。
5. 新增 `_check/events-sim.mjs`（假 post，不开端口、不碰文件）。
6. 部署：把 6 件（`events-push.js`、`events-wire.js`、`worker-runner.js`、`host.js`、`cordis.patch.yml`、`_check/events-sim.mjs`）复制进部署目录；先整体 `cp -r` 部署目录到 `_tmp/arch-review/deploy-before/` 留底。

判据：

| 编号 | 检查 | 不达标条件 | 负控制 |
|---|---|---|---|
| T2-C1 | `node events-push.js` | 非 `5/5`/非 0 退出 | 在 `pushWorkerEvent` 的 payload 里去掉 `taskId` ⇒ `plan 形状` 那条必须红（若仍绿 ⇒ 说明自验是空转，那才是要修的东西） |
| T2-C2 | `node _check/sim.mjs`（**不许改这个文件**） | 非 `9/9`/非 0 | 让 `reading()` 在推送失败时 throw ⇒ sim 的 ④⑤ 转红 |
| T2-C3 | `node _check/events-sim.mjs` | 任一断言失败：① 3 步各推 1 次且顺序 1,2,3；② 重复喂同一文本不重复推；③ done 只推 1 次且带 `outcome`；④ 无 `job.plan` 时**零** plan 事件；⑤ 死端口（`http://127.0.0.1:1/worker/events`）下读数 `{ok:false}` 且 `reading()` 仍 `state:'done'`；⑥ 有 token 时 `authorization: Bearer <token>`；⑦ 全程无 throw | 去掉去重集合 ⇒ ② 红 |
| T2-C4 | `grep -c 'setInterval(' product/desktop/worker-plugin/*.js` 必须全 0；`grep -nE '([^.a-zA-Z]|^)setTimeout\\(' product/desktop/worker-plugin/*.js` 必须无命中（**允许** `req.setTimeout(...)`：http 请求自带超时方法，不排期任务。今天正文件这两项已实测为 0） | 出现全局定时器 | 加一个 1s 轮询版实现 ⇒ 红（"不再轮询"的可判形态） |
| T2-C5 | `node --check` 逐个改过的 js | 任一非 0 | — |
| T2-C6 | 部署哈希对账 | `_tmp/arch-review/deploy-before` 与部署目录里**未替换文件**的 sha256 有任一不同；或 `~/.dsh/profiles/desktop/cordis.yml`、`cordis.patch.yml` 的 sha256 变了 | 顺手改 cordis.yml ⇒ 红（纪律判据） |
| T2-C7 | 运行中的 DSH 未被重启 | 部署前后 DSH 进程 `Id+StartTime` 列表不一致，或 `http://127.0.0.1:19387` 不可连 | 调 `launch.mjs`／`start.ps1` ⇒ 红 |

**T2 明确不跑 `build-product`**（理由见 §5-D6）；它不产生 `app/src` 改动，与 tsc 无关。

### T3 —— 联合验证（不重启 DSH）
**写作用域**：只写 `_tmp/verify-worker-events/**`（脚本＋日志）与任务卡读数。**不改任何产品／插件文件**；发现要改的地方一律回 T1／T2，不在 T3 里顺手改。

前置：T1、T2 均 `in_review`；重读卡与评论。

步骤与判据（**顺序即执行顺序**）：

1. **三关（在最终树上跑一遍，读数进卡）**
   - `…/tsc.js -p app/tsconfig.build.json` → `EXIT=0`；不达标：`EXIT≠0`。
   - `node app/scripts/build-product.mjs` → `EXIT=0`；不达标：非 0。
   - `node app/scripts/gate.mjs` → 末行 `GATE PASS`；不达标：非 PASS。
   - 负控制：把 `POST /worker/events` 的 400 体 `reason` 删掉重跑 gate ⇒ 必须红（跑完立刻还原，还原后 gate 必须再次 PASS；两次读数都进卡）。
2. **起后端（一次性根，不用 `product/`）**：`cwd=_tmp/verify-worker-events/svroot`（`app/data` 与 `app/runtime/snapshot.json` 从 `product/` 复制），`node product/app/dist/cli/serve.js --port 0`（系统分配，避免硬编码端口撞车），`PRODUCT_TOKEN=worker-events-token`。
   - 判据：stdout 出现 `[serve] 起来了：http://127.0.0.1:<port>`；10s 内没出现 ⇒ 不达标（贴 stdout/stderr 尾 20 行）。
   - **为什么不用提案的 `--port 8070` + `cwd=product`**：8070 本身不是问题，问题是**硬编码端口**；真正的错在 `cwd`——事件口三个路径是相对 cwd 的，`cwd=product` 会把验收痕迹写进成品目录的 `product/app/runtime/**`（`chat-log.json` 是她的真记录）。改用一次性根，读数等价、污染归零。见 §5-D3。
3. **假插件按真实节奏推**：`_tmp/verify-worker-events/fake-plugin.mjs` 直接 `import` `product/desktop/worker-plugin/events-push.js`（**真件**，不是重写一份），`baseUrl/token` 从 `product/desktop/worker-plugin/cordis.patch.yml` 里用正则取出（证明"配置里读得到"），节奏 `plan → step1 → 300ms → step2 → 300ms → step3 → 300ms → done`。
   - C1：每步 `pushWorkerEvent` 回 `{ok:true,status:200}`，4 条全绿；任一 `ok:false` ⇒ 不达标。
   - C2：`app/runtime/worker/progress.json`（在 svroot 内）存在，且 `sheets[0]`：`taskId` 相符、`plan.length === 3`、`steps.length === 3`、3 步 `done` 全为 `true`、`state === 'done'`、`report` 非空。任一不符 ⇒ 不达标。
   - C3：`readChatLines({file: <svroot>/app/runtime/chat-log.json})` 的行里有**恰好一条** `who === 'her'` 且 `text.startsWith('干完了：')`；再对该文件调一次 `appendChatLines({at, user:'探针', her:[]})` 后**这条仍在**。找不到／不在了 ⇒ 不达标（这就是 P2 的守卫）。
   - C4：done 那次响应体逐字等于 `{"ok":true,"state":"done","notice":"干完了：…"}`（`notice` 只比前缀与 taskId 片段）。带壳（`{"code":"ok","result":…}`）⇒ 不达标。
   - 负控制（C1–C4 各一条，都必须红）：把 fake-plugin 的期望步数改成 4 → C2 红；把 token 常量改一个字符 → C1/C4 红（401）；把 `who` 断言改成 `user` → C3 红；把 C4 期望体换成带壳形状 → C4 红。四条负控制读数一并进卡。
4. **并发（替代提案的"三轮 /turn"）**：`Promise.all` 三条 `POST /worker/events`（不同 `index`，同 taskId 另一张单），三条都 `200`、单条耗时 `< 2000ms`、事后该单 `steps.length === 3`（无丢更新）。
   - 不达标：任一非 200、任一超 2s、`steps.length ≠ 3`。
   - 负控制：把三条改成同一 index ⇒ `steps.length === 1` ⇒ 判据必须报红（证明"数步数"这条不是空转）。
5. **反例 A（token 错）**：`PRODUCT_TOKEN` 与推送 token 不一致（重启一次服务即可，仍在一次性根里）⇒ 推送 `{ok:false,status:401}`；`progress.json` 的 sha256 前后不变。
   - 不达标：`ok:true`、或 progress 变了。
6. **反例 B（死端口）**：`baseUrl='http://127.0.0.1:1/worker/events'` ⇒ `pushWorkerEvent` 回 `{ok:false, status:0, reason:…}` 且**不抛**；同时 `worker-runner.reading()` 仍返回 `state:'done'`（用 `_check/events-sim.mjs` 的离线口验，避免真会话）。
   - 不达标：抛异常、或 `reading()` 变成 `failed`。
7. **"没重启 DSH"的读数**：验证前后各记一次 `Get-Process | ? {$_.ProcessName -like '*DeepSeek*'} | select Id,StartTime` 与 `http://127.0.0.1:19387` 可连性；两者都必须一致/可连。不一致 ⇒ 不达标（直接判"违规重启"）。
8. **收尾**：`kill` serve 进程；断言端口 `ECONNREFUSED`；`Get-Process` 里没有残留的本轮 `node.exe`。残留 ⇒ 不达标。
9. **卡**：把 1–8 的**命令原文＋输出尾 10 行＋判定**写进 `t-mx092814-tuu2x7` 评论；结构化报告走 `taskboard_execution_report`；`in_progress → in_review`（**不许自己 done**）。

---

## 5. 与提案的显式偏离（逐条给理由）

| 编号 | 提案 | 定稿 | 理由（可复核） |
|---|---|---|---|
| D1 | 插件侧接在 `worker-runner.js`，解析到 plan／step／done／failed 各推一条 | 逻辑落 `events-wire.js`，由 `host.js` 的**流帧**驱动、`reading()` 对账 | 提案落点只能靠定时器（P6）；且 **plan 无来源**（P7） |
| D2 | `taskId/type/step/done/outcome/blocker` 各推一条 | 同字段，外加**去重**＋`(taskId,type,index)` 幂等 | 流帧会重复；不去重会让进度单出现重复推送、通知重复 |
| D3 | 起后端 `--port 8070`、`cwd=product`，断言 `app/runtime/worker/progress.json` | `cwd` 用一次性根（`_tmp/verify-worker-events/svroot`），断言该根下的同名相对路径 | 事件口的三个路径是**相对 cwd** 的（`ui-api.ts:697`）：`cwd=product` ⇒ 痕迹落进成品目录、脏她的 `chat-log.json`。端口另改 `--port 0`（系统分配）：8070 本身不是错，硬编码端口才是脆弱点。判据等价、副作用归零 |
| D4 | "接口回 `{ok,state,notice}`" | 先修信封（P4）再断这条 | 现状是 `{"code":"ok","result":{"status":…,"body":"…"}}`，提案断言今天必红；不修就只能断壳内形状，等于把坏形状固化成判据 |
| D5 | "token 可空" | `eventsToken` 缺省＝`product-local-token`，且断 401 负例 | P3：401 会让**所有**推送静默失败（`{ok:false}` 不抛）——最坏的一种失败 |
| D6 | 每件都自跑三关 | 三关只在 T1 与 T3 跑；T2 只跑插件自验 | 两个 agent 同时跑 `build-product` 会互相覆盖 `app/dist`、`product/app/*` 与 `_tmp/b10/manifest.json`（它整棵镜像 `app/dist → product/app/dist`）。串行化两处（T1 一次、T3 一次）既满足"每件完成前有读数"，又不让两次打包互踩 |
| D7 | "判断里含三步 done 的勾选数" | 断言 `steps.length === 3 且 3 步 done` | 勾选数单独看会被"只推了 step 没推 done"骗过 |
| D8 | "`/turn` 期间连发三轮均 200" | 降级为**可选、需所有者批准**的一轮 smoke；默认不跑 | 它要真模型（`createProductModel` 读 DSH 配置、预算 600s/轮）×3，会烧额度、污染 `chat-log`（正好破坏 C3 的"恰好一条通知"），失败原因也常与本次改动无关（模型/网络）。并发这条改用 §4-T3-4 的确定判据。**这是本计划唯一"减项"，请所有者一句话裁定**（Q3） |
| D9 | 部署＝复制插件 | 部署只动部署目录；**live `cordis.yml` 不改** | 改 live 配置＝动 `~/.dsh` 且可能触发插件重载；配置键随 bundle 的 `cordis.patch.yml` 走，所有者下次重启 DSH 自然生效。本轮验证走独立假插件进程，不需要重启 |

---

## 6. 风险与未决（需要一句话的，只有这三条）

- **Q1（plan 来源）**：进度单要不要"先有计划再干"？要 ⇒ 需要 worker 协议/persona 加一行 `{"plan":[…]}`（改 agent 提示词，另开卡）；不要 ⇒ 本轮按 P7 只推 step/done，进度单 `plan` 为空，她读到的是 `0/3 步`。
- **Q2（通知归谁）**：`who:'her'`（她"说出来"，GUI 里是一条她的消息，下轮她把它当自己说过的话）vs `who:'user'`（像他说的，她更容易回应，但是误归因）。定稿取 `her`（最小惊讶＋不改读入口径）。
- **Q3（`/turn` 三轮要不要做硬门）**：见 §5-D8。默认不做；要做请给预算与"允许真模型"的明确许可。
- **R1（残留轮询）**：产品侧 `worker-dispatch-wire.ts:52-53` 仍每 1.5s 轮询 `/worker/job/<id>`、上限 15 分钟。本轮只做"事件推送并行于轮询"，**没有**去掉轮询（去掉要改跨轮等待结构，属另一张卡）。卡里不许写"已不再轮询"，只能写"插件侧 0 定时器 + 产品侧轮询降级为兜底"。
- **R2（进度单没人读）**：`progressSummaryOf`／`readSheets` 全仓库**只有定义、无调用方**（`grep` 可复现）⇒ 她其实读不到进度摘要。本卡范围不含装配（属 `/turn` 提示词装配改动），登记为后续卡。
- **R3（部署不生效窗口）**：T2 部署后到所有者重启 DSH 之前，运行中的实例仍跑旧插件代码。这是"不许重启"的必然代价，卡里如实写。
- **R4（既有工作区脏）**：`git status` 显示 `app/data/**` 等大量既有改动 ⇒ 所有"哈希证明"只针对本卡改的文件与部署目录，**不许**用全仓 `git diff` 当证据。

---

## 7. 一页判据总表（可直接抄进卡评论）

| ID | 判据 | 通过条件 | 负控制（必须红） |
|---|---|---|---|
| G1 | tsc | `EXIT=0` | `who:'she'` ⇒ 类型错 |
| G2 | build-product | `EXIT=0` | 插一个 TS 类型错 ⇒ 非 0 退出 ⇒ 红 |
| G3 | gate | 末行 `GATE PASS` | 400 体删 `reason` ⇒ 红 |
| A1 | 合法事件 | `200 {"ok":true,"state":…,"notice":…}` | 去掉 `responseOf` ⇒ 带壳 ⇒ 红 |
| A2 | 无 token | `401` | 空 token ⇒ 200 ⇒ 红 |
| A3 | 空体/坏 type | `400 {"code":"bad-event","reason":…}` | 缺 `reason` ⇒ 红 |
| P1 | step 去重 | 3 步各 1 次、顺序 1,2,3 | 去掉去重 ⇒ 重复 ⇒ 红 |
| P2 | plan 不编 | 无 `job.plan` ⇒ 0 条 plan 事件 | 硬编码一条 ⇒ 红 |
| P3 | done 一次 | done 只 1 条且带 `outcome` | 每帧推 ⇒ 多条 ⇒ 红 |
| P4 | 失败不抛 | 死端口 ⇒ `{ok:false}`，`reading()` 仍 `done` | 推送处 throw ⇒ 红 |
| P5 | 0 定时器 | 所有 `worker-plugin/*.js`：`setInterval(` 命中 0、`([^.a-zA-Z]|^)setTimeout\(` 无命中（`req.setTimeout` 允许） | 加一个全局定时器 ⇒ 红 |
| N1 | 进度单 | `plan 3 / steps 3 / 3 步 done / state done` | 期望写 4 步 ⇒ 红 |
| N2 | 通知可见可存活 | `readChatLines` 有且仅 1 条 `who:'her'`＋`干完了：`，再 append 一次仍在 | 期望 `who:'user'` ⇒ 红 |
| N3 | 并发 | 3 条并发全 200、<2s、`steps.length===3` | 同 index ⇒ 1 步 ⇒ 红 |
| N4 | token 错 | `{ok:false,status:401}`，progress sha256 不变 | 改成 `ok:true` ⇒ 红 |
| N5 | 没重启 DSH | 进程 `Id+StartTime` 前后一致、19387 可连 | 调 launch.mjs ⇒ 红 |
| N6 | 收尾 | 端口拒连、无残留进程 | 不 kill ⇒ 红 |
| H1 | 部署哈希 | 未替换文件 sha256 全同；`~/.dsh/profiles/desktop/cordis.{yml,patch.yml}` 未变 | 顺手改 cordis.yml ⇒ 红 |

**收口口径**：T3 全绿 ⇒ 评论＋`execution_report`＋`in_progress→in_review`。`done` 只由所有者点。任何一条红 ⇒ 停在 `in_progress` 并把红的那条原文贴进卡。
