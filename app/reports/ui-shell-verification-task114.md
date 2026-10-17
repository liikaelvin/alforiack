# 独立复核报告：UI 第二步（task-114 产物）—— task-115

**判据冻结版＝ Lead 动手前冻结的 ①②③④（`task-115`）**；被检四件指纹（**开单时核对 ＝ 收尾复核，一致**，R-015／R-020）：
`app/src/cli/ui-shell.ts`＝`4f53d8e00f8376ad080e…`／`app/selfcheck/check-ui-shell.mjs`＝`268c984b6a033bf7962d…`／`app/data/ui-shell-session.json`＝`ea257ecff83e1bd15f91…`／`app/data/ui-shell-view.html`＝`8b09a162117b6c83f58b…`。
**冻结确认（本单前置）**：四件指纹与 Lead 给的一致；**核验期间 mtime 未变**（`ui-shell.ts` 17:41:49／`check-ui-shell.mjs` 17:42:12／`session`·`view` 17:42:18）⇒ **无 DF-016 型的并发写入**，本读数对上述指纹成立。
**仪器**：`app/verify/check-ui-shell-task114.mjs`（verifier 自建；**不引** `check-ui-shell.mjs`；本脚本**不 spawn**——服务在本进程内 `startLocalService()` 起、探完 `close()`）。
**实跑 vs 推读（DF-010）**：全部**实跑**；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数（≤3 行） |
|---|---|---|
| **① 两步 smoke 全 200** | **通过** | 五步 `handshake:200,archive:200,compile:200,radar:200,confirm:200`；四步 `handshake:200,turn:200,present:200,plugins:200`；两段 `allOk=true`；CLI `EXIT=0` |
| **② 写入口恰 5 条、其它 0** | **通过** | 声明 `[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]`；归类 `[初始化流程×4, 一轮对话]`；`buildWriteRoutes` 路由数＝5；**未声明 `POST /plan/edit` ⇒ 404** |
| **③ 呈现面不含写入口** | **通过** | `presentSurface.writes=[]`；view 写标记 `POST/onclick/method=/setter/mutat` **全 0**、且不含任一写路径；`actions.reads=9` 且**全 GET**；`actions.others=0` |
| **④ 负控制真报错** | **通过** | 删不可逆提示 ⇒ **④-a FAIL**；塞越权写入口 ⇒ **② FAIL**；**往呈现面塞写入口** ⇒ **③ FAIL** |

**判定数：通过 4／不通过 0／无法判定 0；负控制 3/3 真报错＋正样本 4/4 PASS。**

## 1 · 逐条要点与口径

- **①**：由产品 CLI 实跑（`node app/dist/cli/ui-shell.js --out-dir app/verify/out/ui-shell-check-115`，`EXIT=0`），我核其产物 `session.smoke.steps`／`session.smoke2.steps`：**逐条按序**核 step 名与 `status===200`，两段 `allOk===true` 同时成立才判通过。
- **②**：三口径同时成立——(a) 导入的 `WRITE_ACTIONS` 恰 5 条；(b) 逐条可归类（`/init/archive|compile|confirm|restart`⇒初始化流程、`/turn`⇒一轮对话，**无法归类 0**）；(c) `buildWriteRoutes` 路由数＝5 且**实起服务探活**：5 条均非 404、**未声明路径 404**。
  - **口径（必读）**：探活用的是**万能桩配置**，故 3 条返 **500** 属「**路由在、业务前置不满足**」，**不是"入口不存在"**；证"没有第 6 条写入口"的关键读数是**未声明 `POST /plan/edit` ⇒ 404**。
- **③**：呈现面落点＝`session.presentSurface`（其 `writes` 须为空）＋`view.html`（写标记与写路径**均不得出现**）＋`session.actions`（`reads` 全 GET、`others` 0）。
  - **口径**：`actions.others` 为 0（键名容错：`others`／`estimatedOthers`）。
- **④**：见 §2。

## 2 · 负控制（3/3 真报错）＋ 正样本

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| **NC-a 删不可逆提示** | `out/ui-shell-nc115/nc-a-no-notice-session.json`（清 `confirmPage.irreversibleNotice`＋`requiredItems[V8].reading`）＋`nc-a-no-notice-view.html`（删 V8 行） | 必 FAIL | **④-a FAIL**（三处命中：false／false／true）⇒ exit=1 |
| **NC-b 塞越权写入口** | 追加 `POST /plan/edit`（声明 ＋ 路由表） | 必 FAIL | **② FAIL**：声明 6 条、出现 `**无法归类**`、探活该路径 **200** ⇒ exit=1 |
| **NC-c 往呈现面塞写入口** | `out/ui-shell-nc115/nc-c-present-write-session.json`（`presentSurface.writes=['POST /turn']`） | 必 FAIL | **③ FAIL**：`presentSurface.writes=["POST /turn"]`（须空）⇒ exit=1 |
| **正样本（R-035）** | 真实四件 | 全过 | `[summary] mode=real 项=4 PASS=4 FAIL=0`，exit=0 |

## 3 · 仪器自修登记（T-036）

- **本单未发现新的仪器缺陷**；沿用上单（`task-113`）三条修正执行：**缺输入一律判「无效」**（不静默通过）、**解析类先断条数**、**字段名以实读为准**（本单实读确认 `smoke2.steps`、`presentSurface.writes`、`actions.others` 三处落点后才写判定）。

## 4 · 效力边界与纪律

- **边界**：本报告**只对 §0 所列四件指纹成立**；四件若再变即须按 R-020 重跑（**本单已按 DF-016 协议复核 mtime：未变**）。
- **未做／未核**：**未改 `app/src/**`**、未改 `team/**` 规格、未改判据（I-001）、**未读资产**；**未采用** dev-core 的 `check-ui-shell.mjs` 读数（只当被检对象）。
- **分账**：不回改 task-113／114 的结论。
- **输出纪律**：只给数字／指纹／行号／原样输出行（每项 ≤3 行），未倒大日志或大文件。
