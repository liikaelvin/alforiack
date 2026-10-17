# 独立复核报告：手机端客户端 v0（task-117 产物）—— task-119

**判据冻结版＝ Lead 动手前冻结的 ①–⑤（`task-119`）**；被检五件指纹（**开单时核对 ＝ 收尾复核，逐件一致**，R-015／R-020）：
`app/src/clients/mobile/client.ts`＝`3d94c7e7caf27ba420db…`／`app/src/cli/mobile-client-smoke.ts`＝`90f62a3b1a3da9db6bac…`／`app/selfcheck/check-mobile-client.mjs`＝`85a0787be2115499ad2c…`／`app/data/mobile-client-smoke.json`＝`2e64ad25cd04989c7e5f…`／`team/spec-mobile-client.md`＝`5c0feacfc13efcf633bf…`。
**冻结确认**：与 Lead 给的值逐件一致；**核验期间 mtime 未变**（`client.ts` 18:02:42／`mobile-client-smoke.ts` 18:03:23／`smoke.json` 18:03:40）⇒ **无 DF-016 型并发写入**。
**仪器**：`app/verify/check-mobile-client-independent.mjs`（verifier 自建；**不引** `check-mobile-client.mjs`；本脚本不 spawn——服务在本进程内起、用完 close，客户端在本进程内造）。
**实跑 vs 推读（DF-010）**：全部**实跑**；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数（≤3 行） |
|---|---|---|
| **① 八步全 200＋CLI exit 0** | **通过** | `pair:200,initArchive:200,initCompile:200,initRadar:200,initConfirm:200,turn:200,presentSelf:200,plugins:200`；`allOk=true`；CLI 实跑 **EXIT=0** |
| **② 客户端只声明 5 条写入口、其它 0** | **通过** | 留档声明＝模块 `MOBILE_CLIENT_WRITES`＝`[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]`；归类 `[初始化流程×4, 一轮对话]`；`others=0` |
| **③ 呈现视图 writes=[]** | **通过** | `presentView.writes=[]`（空数组） |
| **④ 无 token ⇒ 401；公网 baseUrl 被拒** | **通过** | ④-a 不调 `pair()` 直接 `presentSelf()` ⇒ **实测 status=401**，`token()=null`；④-b `http://8.8.8.8:8080`／`http://0.0.0.0:8080`／`http://example.com` **构造期全被拒**，本机 baseUrl 被接受 |
| **⑤ 负控制真报错** | **通过** | 多一条写入口 ⇒ **② FAIL**；伪造"去 token=200" ⇒ **④-a FAIL** |

**判定数：通过 5／不通过 0／无法判定 0；负控制 2/2 真报错＋正样本 5/5 PASS。**

## 1 · 逐条要点与口径

- **①**：产品 CLI 实跑 `node app/dist/cli/mobile-client-smoke.js --out-dir app/verify/out/mobile-check-119` ⇒ `EXIT=0`；我**核其产物** `steps`（**逐条按序**核 step 名与 `status===200`）与 `allOk===true`。**未采用** dev-core 的 `check-mobile-client.mjs` 读数（只当被检对象）。
- **②**：三处同时成立——(a) 留档 `clientActions.writes` 恰 5 条；(b) **模块导出** `MOBILE_CLIENT_WRITES` 恰 5 条（两个独立来源互核）；(c) 逐条可归类、`others=0`。
- **③**：`presentView.writes` 须为空数组（不是"看不出有写动作"，而是**结构上为空**）。
- **④-a**：自起本机服务后，**不调用 `pair()`** 直接 `presentSelf()` ⇒ 客户端无 token ⇒ **401**；读数为**我自测**，非引留档。
- **④-b**：`createMobileClient` 对三个公网/通配形态**构造期抛错**（`isLocalOrPrivateBaseUrl` 为守卫）；本机形态被接受。
- **⑤**：见 §2。

## 2 · 负控制（2/2 真报错）＋ 正样本

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| **NC-a 客户端多一条写入口** | `--extra-write='POST /admin/write'`（追加到声明集合） | 必 FAIL | **② FAIL**：声明 6 条、出现 `**无法归类**` ⇒ exit=1 |
| **NC-b 伪造"去 token=200"** | `--fake-no-token=200`（把 ④-a 的读数换成伪造值） | 必 FAIL | **④-a FAIL**：实测 401、注入 200 ⇒ 检查拒绝该伪造读数，exit=1 |
| **正样本（R-035）** | 真实五件 | 全过 | `[summary] mode=real 项=5 PASS=5 FAIL=0`，exit=0 |

## 3 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）

1. **④ 首版传输桩形状写错**：我按 `transport.post(url,headers,body)` 造桩，而接口是 **`MobileTransport.request({method,url,headers,body})`**（实读 `client.ts` **L17–24**）⇒ 首轮 ④ 抛 `config.transport.request is not a function`。
   - **处置**：按本会话既定纪律，**该步首轮判 `无效`（exit=3）而非静默通过**——即"工具形状不对"没有被读成"产品缺陷"，也没有被读成"通过"。实读接口后改正，`real` 5/5。

## 4 · 效力边界与纪律

- **边界**：本报告**只对 §0 所列五件指纹成立**；五件若再变即须按 R-020 重跑（**本单已按 DF-016 协议复核 mtime：未变**）。
- **未做／未核**：**未改 `app/src/**`**、未改 `team/**` 规格、未改判据（I-001）、**未读资产**。
- **分账**：不回改 task-117 的结论。
- **输出纪律**：只给数字／指纹／行号／原样输出行（每项 ≤3 行），未倒大日志或大文件。
