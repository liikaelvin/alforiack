# 独立复核报告：手机端 v0.1 可打包化准备（task-129 产物）—— task-130

**判据冻结版＝ Lead 动手前冻结的 ①–⑦（`task-130`）**；被检六件指纹（**开单核对 ＝ 收尾复核，逐件一致**，R-015／R-020）：
`app/src/clients/mobile/transport-fetch.ts`＝`d894269bb21a32e12879…`／`app/src/clients/mobile/token-store.ts`＝`12f2e85ec961a58fa80b…`／`app/src/clients/mobile/client.ts`＝`427b9bc19c846cbf44bc…`／`app/src/adapters/ui-api.ts`＝`e6d11994c3be97f0b98a…`／`app/selfcheck/check-mobile-package-prep.mjs`＝`8fffbb8afd22290a62ea…`／`app/data/mobile-client-smoke.fetch.json`＝`4bbdd8edb41916d8e5d…`。
**冻结确认**：与 Lead 给的值逐件一致；**核验期间 mtime 未变**（18:31:44／18:31:50／18:32:53／18:32:03／18:33:45／18:33:39）⇒ **无 DF-016 型并发写入**。
**仪器**：`app/verify/check-mobile-package-prep.mjs`（verifier 自建；**不引** `check-mobile-package-prep.mjs`；不 spawn）。**每步先断言解析数>0（DF-013）**——本报告每行读数都带"解析数="。
**实跑 vs 推读（DF-010）**：全部**实跑**；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数（含解析数） |
|---|---|---|
| **① fetch 传输八步全 200＋exit 0** | **通过** | 我实跑 `--transport fetch` ⇒ **EXIT=0**；`transportKind="fetch"`；`steps（解析数=8）=[pair:200,initArchive:200,initCompile:200,initRadar:200,initConfirm:200,turn:200,presentSelf:200,plugins:200]`；`allOk=true` |
| **② 写入口仍恰 5；GET 侧含 `/pair/qr`（读=9）** | **通过** | **服务端 GET 路由**（`buildUiRoutes` 8 ＋ `buildPairRoutes` 1，解析数=**9**）含 `/pair/qr`=**true**；**客户端声明 `READ_ACTIONS`**（解析数=9＝health＋8）未变；写（解析数=5）＝`[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]` |
| **③ QR payload ⊆ 白名单且无凭据** | **通过** | 我自起服务自取：`keys（解析数=4）=["serviceId","hosts","handshakePath","protocolVersion"]`＝白名单**四键齐、无额外键**；**凭据类命中=[]** |
| **④ 过期 token ⇒ 401** | **通过** | ①`token-store.load(now)` 对过期项返 `null`（实测）②用过期 token 请求 ⇒ **实测 status=401**。**口径：过期时长未载＝登记项，不免检** |
| **⑤ fetch 传输拒公网** | **通过** | **逐条真发一次 request**（守卫在 `request` 内，非构造期）；解析数=3：`http://8.8.8.8:8080/v1/x:拒 http://0.0.0.0:8080/v1/x:拒 http://example.com/v1/x:拒`；本机地址=放行；`allowPublic:true`=放行（**仅供负控制**） |
| **⑥ 负控制真报错** | **通过** | 3/3（见 §2） |
| **⑦ 既有 8 读/5 写语义未变** | **通过** | 服务端 GET 与既有 8 条逐条比：**新增＝`["GET /pair/qr"]`（解析数=1）**；写集长度=5 |

**判定数：通过 7／不通过 0／无法判定 0；负控制 3/3 真报错＋正样本 6/6 PASS。**

## 1 · 逐条要点与口径

- **② 的"两个集合"必须分开写**（同名不同物）：**服务端 GET 路由**＝`buildUiRoutes`(8) ＋ `buildPairRoutes`(1) ＝ **9**，含 `/pair/qr`；**客户端声明 `READ_ACTIONS`** ＝ **9**（`/health` ＋ 8 数据读），**不含 qr 且未变**。两者都写出来，避免把 9 读成同一个 9。
- **③**：白名单四键逐字核（少一或多一都 FAIL）＋ 凭据词表（13 个，含 `pairingCode`／`token`／`Bearer`／`api_key` 等）机械扫。
- **④**：**不把"过期策略未载"当免检**——本轮核的是"**已过期的 token 会被拒**"这一行为（store 返 `null` ＋ HTTP 401）。
- **⑤**：`FetchTransportOptions` 只有一个字段 `allowPublic`；**守卫在请求路径内**（`createFetchTransport` 构造期不检查）。
- **小事实（非判据）**：`ui-api.ts` L380 注释写「`GET /pair/qr` —— 只读、**未鉴权**」，但我未带 token 探活得到 `{code,reason}`（401）⇒ **注释与服务的统一鉴权行为不符**；实际取用须带 token。**如实登记，不改判据。**

## 2 · 负控制（3/3 真报错）＋ 正样本

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| **NC-qr 配对码塞进 payload** | 给 payload 加 `pairingCode` | 必 FAIL | **③ FAIL**：`keys（解析数=5）=[…,"pairingCode"]`、凭据命中＝13 词全中 ⇒ exit=1 |
| **NC-public 公网放行** | 注入"放行" | 必 FAIL | **⑤ FAIL**：三个公网形态全 `**放行**` ⇒ exit=1 |
| **NC-expired 伪造过期=200** | `--fake-expired=200` | 必 FAIL | **④ FAIL**：实测 401 vs 伪造 200 ⇒ exit=1 |
| **正样本（R-035）** | 真实六件 | 全过 | `[summary] mode=real 项=6 PASS=6 FAIL=0`，exit=0 |

## 3 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）——本单 **4 处**

1. **②⑦ 首版把 `READ_ACTIONS` 当作"读=9"的载体** ⇒ 误判 FAIL。真实读集＝`buildUiRoutes`＋`buildPairRoutes`；**两个集合同名不同物**，已分栏写。
2. **⑤ 首版在构造期试（且传了不存在的 `origin` 选项）** ⇒ 假 FAIL 3 处；**守卫其实在每次 `request` 内**，改为"逐条真发一次 request"。
3. **③ 首版探活未带 token** ⇒ 得 `{code,reason}`（401）⇒ 假 FAIL。
4. **③ 首版用桩配置** ⇒ payload 只物化出 1 个键（弱读数）；改用**具体 `PairRouteConfig`** 并要求**四键齐**。

## 4 · 效力边界与纪律

- **边界**：本报告**只对 §0 所列六件指纹成立**；六件若再变即须按 R-020 重跑（**本单已按 DF-016 协议复核 mtime：未变**）。
- **未做／未核**：**未改 `app/src/**`**、未改 `team/**` 规格、未改判据（I-001）、**未读资产**；**未采用** dev-core 的 `check-mobile-package-prep.mjs` 读数作结论依据。
- **write-log**：按操作规约**第 17 条**走临界区（锁 `team/.write-log.lock`：建 → **读盘现算号** → 追加 → **回读自己那行** → 删锁；异常亦删）。
- **分账**：不回改 task-129 的结论。
- **输出纪律**：只给数字／指纹／行号／原样输出行（每项 ≤3 行），未倒大日志。
