# 独立复核报告：UI 第一步（task-112 产物）—— task-113

**判据冻结版＝ Lead 动手前冻结的 ①②③④（`task-113`）**；被检产物指纹（**收尾实测**，R-015）：
`app/src/cli/ui-shell.ts`＝`4f53d8e00f8376ad080e…`／`app/selfcheck/check-ui-shell.mjs`＝`268c984b6a033bf7962d…`／`app/data/ui-shell-session.json`＝`ea257ecff83e1bd15f91…`／`app/data/ui-shell-view.html`＝`8b09a162117b6c83f58b…`。
**⚠️ 并发写入留痕（R-020／R-022）**：**开单时**四件为 `5b350a6a…`／`f5cafbdc…`／`212abf94…`／`8b09a162…`；核验期间它们被改写（mtime `ui-shell.ts`＝**17:41:49**、`session/view`＝**17:42:18**）⇒ 指纹已变。**本节 4/4 的结论只对上面「收尾实测」那组指纹成立**；**按 R-022，须由实现侧明确「已停手」后该读数才可作权威**。复跑前后四件指纹一致（未再变）。
**仪器**：`app/verify/check-ui-shell-independent.mjs`（verifier 自建；**不引** `check-ui-shell.mjs`；**本脚本不 spawn**——smoke 由命令行跑产品 CLI，路由探活由本进程内 `startLocalService()` 起、探完即 `close()`）。
**实跑 vs 推读（DF-010）**：①②③④ 均为**实跑**；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数（≤3 行） |
|---|---|---|
| **① 全链路 smoke** | **通过** | CLI `EXIT=0`；`smoke.allOk=true`；步骤 `handshake/archive/compile/radar/confirm` **5/5**（各 200） |
| **② 写入口恰 5 条** | **通过** | 声明 `[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]`；归类 `[初始化流程×4, 一轮对话]`；`buildWriteRoutes` 路由数＝5；**读侧方法集＝["GET"]**；未声明 `POST /plan/edit` ⇒ **404** |
| **③ 必答项 V1–V8** | **通过** | `requiredItems` 覆盖 V1–V8（各含 `what`＋`reading`）＝**8/8**；`requiredPresent=8`；view 标签 **8/8** |
| **④ 负控制真报错** | **通过** | 删不可逆提示 ⇒ **③/④-a FAIL**；塞越权写入口 ⇒ **② FAIL**（两条都真报错，检查有效） |

**判定数：通过 4／不通过 0／无法判定 0；负控制 2/2 真报错＋正样本 4/4 PASS。**

## 1 · 逐条要点

- **①**：实跑 `node app/dist/cli/ui-shell.js --out-dir app/verify/out/ui-shell-check` ⇒ `EXIT=0`，产出 `ui-shell-session.json`＋`ui-shell-view.html`；session 内 `smoke.steps` 五步全 200、`allOk=true`。**未采用** dev-core 自检读数（其 `check-ui-shell.mjs` 我只当被检对象）。
- **② 写入口集**：三条独立口径同时成立——(a) 声明的 `WRITE_ACTIONS` 恰 5 条；(b) 逐条可归类："`/init/archive|compile|confirm|restart`"⇒**初始化流程**、"`/turn`"⇒**一轮对话**，**无法归类 0 条**；(c) **实起服务探活**：5 条路径**均非 404**（其中 3 条 500＝**探活用的是万能桩配置**、handler 的业务前置不满足，属"路由在但业务拒绝"，**非"入口不存在"**），且**未声明的 `POST /plan/edit`＝404** ⇒ 注册在册的写入口**没有第 6 条**。
- **③**：落点＝`session.requiredItems[{id,what,reading}]`（V1–V8 逐条）＋`requiredPresent=8`＋`view.html` 内 `V1…V8` 标签 8 个。三条口径**同时**成立才判通过。
- **④**：见 §2。

## 2 · 负控制（2/2 真报错）＋ 正样本

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| NC-① 删不可逆提示 | `out/ui-shell-nc/nc-no-notice-session.json`（清 `confirmPage.irreversibleNotice`＋`requiredItems[V8].reading`）＋`nc-no-notice-view.html`（删 V8 行） | 必 FAIL | **③ FAIL**（缺标签 `["V8"]`）＋**④-a FAIL**（三处命中全 false），exit=1 |
| NC-② 塞越权写入口 | 追加 `POST /plan/edit` 到声明与路由表 | 必 FAIL | **② FAIL**：声明 6 条、归类出现 `**无法归类**`、探活该路径 **200**（非 404），exit=1 |
| 正样本（R-035） | 真实四件 | 全过 | `[summary] mode=real 项=4 PASS=4 FAIL=0`，exit=0 |

## 3 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）

1. **③ 首版口径错（差点误报产品 FAIL）**：我按"session **顶层键** V1–V8"判 ⇒ 实际结构里 V1–V8 在 `requiredItems`、顶层无这些键 ⇒ 首轮报 `缺键=[V1..V8]`。**改正为按 `requiredItems`＋`requiredPresent`＋view 标签**三条口径判。
2. **输入缺失时曾静默跳过 ③④①**：view 文件不存在时，我的分支直接不进入该块 ⇒ 只跑 ②、其余无声略过（**"没东西可查却像通过"的邻近形态**）。**已改为缺输入即判「无效」**（`exit=3`），不得静默通过。
3. **① 首版读错字段名**：实际字段是 `smoke.allOk`（非 `smoke.ok`）⇒ 首轮假 FAIL。已改为两者兼容并原样打印字段值。

## 4 · 效力边界与纪律

- **边界**：本报告**只对上表四个指纹成立**；被检产物一变即须按 R-020 重跑。
- **未做／未核**：**未改 `app/src/**`**、未改 `team/**` 规格、未改判据（I-001）、**未读资产**；**未采用** dev-core 的 `check-ui-shell.mjs` 读数作结论依据。
- **分账**：不回改 task-112（也不回改 110）的结论。
- **输出纪律**：本报告只给数字／指纹／行号／原样输出行（每项 ≤3 行），未倒大日志或大文件。
