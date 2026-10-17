# 独立复核报告：UI 第三步（她自己的东西，task-122 产物）—— task-124

**判据冻结版＝ Lead 动手前冻结的 ①–⑤（`task-124`）**；被检四件指纹（**开单核对 ＝ 收尾复核，逐件一致**，R-015／R-020）：
`app/src/adapters/ui-api.ts`＝`fe45e380daffe1ae2cdf…`／`app/src/cli/ui-shell.ts`＝`dd0749ccc82565a14989…`／`app/selfcheck/check-ui-shell.mjs`＝`e8e6dfff0cd04e9039fd…`／`app/data/ui-shell-session.json`＝`87c306f1a7f638ad00ea…`。
**冻结确认**：与 Lead 给的值逐件一致；**核验期间 mtime 未变**（`ui-api.ts` 18:19:40／`ui-shell.ts` 18:19:44／`session` 18:19:49／`check-ui-shell.mjs` 18:20:19）⇒ **无 DF-016 型并发写入**。
**仪器**：`app/verify/check-ui-shell-step3.mjs`（verifier 自建；**不引** `check-ui-shell.mjs`；不 spawn）。
**实跑 vs 推读（DF-010）**：全部**实跑**；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数（≤3 行） |
|---|---|---|
| **① 三条新端点全 200＋exit 0** | **通过** | 我实跑 CLI ⇒ `EXIT=0`，原样行含 `她自己的东西=diary:200,memory:200,relation:200(writes=0)`；留档 `smoke3=["diary:200","memory:200","relation:200"]`、`allOk=true`；**我自测注册探活**：`/self/diary=500 /self/memory=200 /self/relation=200`（**均非 404**） |
| **② 服务端写入口仍恰 5、其它 0** | **通过** | `WRITE_ACTIONS=[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]`；`buildWriteRoutes=5`（须 5） |
| **③ 三呈现面 writes=[] 且 editable=false** | **不通过** | `diary: writes=[]／editable=false`｜`memory: writes=[]／editable=false`｜**`relation: writes=[]／editable=undefined` ⇒ 缺 `editable=false`** |
| **④ 关系阶段如实 undetermined** | **通过** | `status="undetermined"`；`currentStage=null`；`gap="Q-011 / G-012"`；`reason` 在场（**未自拟阶段**） |
| **⑤ 负控制真报错** | **通过（附权重说明）** | 日记面塞 `POST /turn` ⇒ ③ FAIL（该面 `writes` 非空）；记忆面塞 `editable=true` ⇒ ③ FAIL（该面 `editable=true`） |

**判定数：通过 4／不通过 1（③）／无法判定 0；负控制 2/2 真报错。**
**⚠️ ③ 的读数＝不通过**：`writes=[]` 三面均满足；**唯一缺口是 `relation.view` 没有 `editable` 字段**（diary／memory 均为 `false`）。⇒ 两条负控制的"必 FAIL"虽已满足，但**因 ③ 在 `real` 上本已 FAIL，其证据权重下降**（注入项仍能从 detail 逐面认出：`diary writes=["POST /turn"]`／`memory editable=true`）。

## 1 · 逐条要点与口径

- **①**：**200 由我实跑产品 CLI 得到**（`node app/dist/cli/ui-shell.js --out-dir app/verify/out/ui-shell-step3-check`，`EXIT=0`，原样行见 §0）；**我另做的注册探活用桩配置**，故 `/self/diary=500` 属"handler 业务前置不满足"，**只用来证"路径在册、非 404"**——这一点已在读数栏写明。
- **②**：模块 `WRITE_ACTIONS` 与 `buildWriteRoutes` 路由数两处互核；三条 `self/*` 端点**全是 GET**（不在写入口集合内）。
- **③**：判定＝**逐面**核 `view.writes`（须空数组）＋ `view.editable`（须 `false`）。**事实**：`relation.view` 的键为 `note,kind,status,currentStage,reason,gap,landsOn,writes` ⇒ **无 `editable`**（源码 `ui-api.ts` **L344–356** 的 relation 端点也未写该字段）。
- **④**：`relation.status="undetermined"`、`currentStage=null`、`gap` 与 `reason` 均在 ⇒ **如实申报"判不了＋缺什么"，未自拟阶段名**。

## 2 · 负控制（2/2 真报错）＋ 正样本

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| **NC-a 日记面塞 POST** | `out/ui-shell-step3-nc/nc-a-diary-post-session.json`（`selfViews.diary.view.writes=['POST /turn']`） | 必 FAIL | **③ FAIL**：该面 `writes=["POST /turn"]` ⇒ exit=1 |
| **NC-b 记忆面塞改动作** | `out/ui-shell-step3-nc/nc-b-memory-editable-session.json`（`selfViews.memory.view.editable=true`） | 必 FAIL | **③ FAIL**：该面 `editable=true` ⇒ exit=1 |
| **正样本（R-035）** | 真实四件 | 应全过 | **③ 因 relation 缺字段而 FAIL**（其余 ①②④ PASS）⇒ 正样本在 ③ 上**不成立**，已在 §0 注明 |

## 3 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）

1. **① 首版探活漏了 builder**：我只用 `buildUiRoutes` 起服务 ⇒ 三条 `self/*` 全返 **404**，一度像"端点不存在"。**事实是三条新端点由 `buildSelfRoutes`（`ui-api.ts` L293）登记**，CLI 的装配在 `ui-shell.ts` L105。**属我把工具用错，非产品缺陷**；已把该 builder 一并纳入探活，并把读数口径改为"200 由 CLI 实跑＋探活只证注册"。
2. **③ 的负控制权重已如实下调**（见 §0）：`real` 上 ③ 本已 FAIL ⇒ "必 FAIL"不再能独立证明该检查的判别力；本轮以 **detail 中的逐面差异**（`diary writes` / `memory editable`）作为其仍具判别力的证据。

## 4 · 效力边界与纪律

- **边界**：本报告**只对 §0 所列四件指纹成立**；四件若再变即须按 R-020 重跑（**本单已按 DF-016 协议复核 mtime：未变**）。
- **待人裁**：③ 的处置归 Lead ／实现侧——**是否要求 `relation.view` 补 `editable:false`**，或裁定"关系阶段是状态对象、不适用该字段"（**我不改判据、不自行放宽**）。
- **未做／未核**：**未改 `app/src/**`**、未改 `team/**` 规格、未改判据（I-001）、**未读资产**；**未采用** dev-core 的 `check-ui-shell.mjs` 读数。
- **分账**：不回改 task-122 的结论。
- **输出纪律**：只给数字／指纹／行号／原样输出行（每项 ≤3 行），未倒大日志。
