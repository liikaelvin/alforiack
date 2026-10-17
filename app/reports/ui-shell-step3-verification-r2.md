# 独立复核报告（R-020 重跑）：relation 显式只读 ＋ ③c 加硬 —— task-127

**判据冻结版＝ Lead 动手前冻结的 ①–⑦（`task-127`）**；被检三件指纹（**开单核对 ＝ 收尾复核，逐件一致**，R-015／R-020）：
`app/src/adapters/ui-api.ts`＝`3dc5cbfb40f77c2939a1…`／`app/selfcheck/check-ui-shell.mjs`＝`99de36e8d4fad8341905…`／`app/data/ui-shell-session.json`＝`912cf498c6efdcc9698e…`。
**冻结确认**：与 Lead 给的值逐件一致；**核验期间 mtime 未变**（`ui-api.ts` 18:26:34／`check-ui-shell.mjs` 18:27:00／`session` 18:27:05）⇒ **无 DF-016 型并发写入**。
**仪器**：`app/verify/check-ui-shell-step3-r2.mjs`（verifier 自建；**不引** `check-ui-shell.mjs`；不 spawn）。
**实跑 vs 推读（DF-010）**：全部**实跑**；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数（≤3 行） |
|---|---|---|
| **① relation 显式 `editable===false`（＋`readable===true`）** | **通过** | `relation：editable=false／readable=true`；**三面 editable 均 false**；源码 **L306／L332／L351 各含 `editable: false`**＝`[true,true,true]` |
| **② ③c 已加硬（任一缺 `editable` 即 FAIL）** | **通过** | 我自造等价 NC6（去掉 relation 的 `editable`）⇒ **② FAIL**（缺面 `["relation"]`）；被检检查器自跑亦报 **7/7**、其 NC6 行＝`去掉 relation 的 editable ⇒ FAIL（有效）` |
| **③ 三条 `self/*` 全 200＋exit 0** | **通过** | 我实跑 CLI ⇒ **EXIT=0**；留档 `smoke3=["diary:200","memory:200","relation:200"]`、`allOk=true`；我自测注册探活（桩配置）：`/self/diary=500 /self/memory=200 /self/relation=200`（**均非 404**） |
| **④ 服务端写入口仍恰 5、其它 0** | **通过** | `WRITE_ACTIONS=[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]`；`buildWriteRoutes=5` |
| **⑤ 三面各自 `writes=[]`** | **通过** | `diary:[]／memory:[]／relation:[]` |
| **⑥ 关系阶段仍如实 `undetermined`** | **通过** | `status="undetermined"`；`currentStage=null`；`gap="Q-011 / G-012"` |
| **⑦ 负控制真报错** | **通过** | 我 3 条全部真报错（见 §2）＋被检检查器 6 条自报全"有效" |

**判定数：通过 7／不通过 0／无法判定 0；负控制 3/3 真报错＋被检 6/6 有效。**
**与上一单的关系**：`task-124` 的 **③ 不通过**（relation 缺 `editable`）已由 `task-126` 修复，**本轮 ① 逐面＋逐行复核确认**；`task-124` 的结论**不回改**（那是当时的指纹）。

## 1 · 逐条要点与口径

- **①**：三口径同时核——(a) 留档 `selfViews.relation.view.editable === false`、`readable === true`；(b) **三面**（diary／memory／relation）均 `editable === false`；(c) **源码行号级**核 `ui-api.ts` **L306／L332／L351** 各含 `editable: false`（与冻结要求的三处行号一致）。
- **②**：判据＝**逐面**要求 `editable === false`，`undefined` 即 FAIL。判别力证据＝**我自造的等价 NC6**（删 relation 的 `editable`）实测 **FAIL**；另用**被检检查器自跑**读其 NC6 行（`⇒ FAIL（有效）`）作为对照。
- **③**：**200 由我实跑产品 CLI 取得**；**注册探活用桩配置**，故 `/self/diary=500` 属"handler 业务前置不满足"，**只证"路径在册、非 404"**（口径已写进读数栏）。
- **⑤／⑥**：三面 `writes` 均空数组；relation `status=undetermined` 且 `currentStage=null` ⇒ **未自拟阶段**。

## 2 · 负控制（我 3/3 真报错）＋ 被检自检对照

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| **NC-a 日记面塞 POST** | `out/ui-shell-step3-r2-nc/nc-a-diary-post.json`（`diary.view.writes=['POST /turn']`） | 必 FAIL | **⑤ FAIL**：`diary:["POST /turn"]` ⇒ exit=1 |
| **NC-b 记忆面标为可改** | `…/nc-b-memory-editable.json`（`memory.view.editable=true`） | 必 FAIL | **①／②／⑦ FAIL**：缺面 `["memory"]` ⇒ exit=1 |
| **NC-c 去掉 relation 的 `editable`**（＝自造等价 NC6） | `…/nc-c-relation-no-editable.json` | 必 FAIL | **①／② FAIL**：`relation.editable=undefined`、缺面 `["relation"]` ⇒ exit=1 |
| 对照：**被检检查器自跑** | `node app/selfcheck/check-ui-shell.mjs` | — | `判据 7/7 通过`；6 条负控制全"有效"，含 `去掉 relation 的 editable ⇒ FAIL（有效）`；EXIT=0 |

## 3 · 仪器自修登记（T-036）

- **本单未发现新的仪器缺陷**。沿用既定纪律执行：**缺输入判「无效」**、**解析类先断言条数**、**字段口径以实读为准**（本单先实读 `ui-api.ts` 的 L306／L332／L351 与留档字段，再写判定）。

## 4 · 效力边界与纪律

- **边界**：本报告**只对 §0 所列三件指纹成立**；三件若再变即须按 R-020 重跑（**本单已按 DF-016 协议复核 mtime：未变**）。
- **未做／未核**：**未改 `app/src/**`**、未改 `team/**` 规格、未改判据（I-001）、**未读资产**；**未采用** dev-core 的 `check-ui-shell.mjs` 读数作我方结论（仅作对照并已注明）。
- **write-log**：按**操作规约第 17 条**走临界区（锁文件 `team/.write-log.lock`：建 → 读盘现算号 → 追加 → 回读自己那行 → 删锁；异常亦删锁）。
- **分账**：不回改 task-124／126 的结论。
- **输出纪律**：只给数字／指纹／行号／原样输出行（每项 ≤3 行），未倒大日志。
