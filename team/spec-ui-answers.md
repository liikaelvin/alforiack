# 给 UI 组的答复 · 19 条逐条裁定

**单**＝`ui-answers`｜**写域**＝`team/spec-ui-answers.md` ＋ `_tmp/ui-answers/**`｜**只写文档**：不碰产品代码／资产／数据件。
**性质**：本件只**照落** Lead 已定口径（19 条：A1–A6／B1–B7／C1–C6），**不自裁、不放宽判据、不新增写入口**（写入口仍恰 5 条）。
**口径**：行号＝本次实读；引文逐字；证据等级逐处标（查到／未载／未转述）。被答件＝`team/ui-questions-for-code-group.md`（19 条）。
**行号锚定**：`team/spec-ui-plan.md` 在本单写作期间正由并行单补缺（C1／C3）⇒ 本件引它的行号对应其 sha256[0:16]＝`d9cf948b464c90d0`（其余被引件：`spec-ui-handoff.md`＝`3dcdd45aaaa6f2f9`／`spec-ui.md`＝`380f7c74826d3b89`）（查到）。

## A · 计划自带 6 条（原 §6）

| # | 裁定 | 依据 | 不按此做会卡哪页 |
|---|---|---|---|
| A1 | **甲**：未建角色时「创造角色／继续」两个入口都摆；**建过角色后默认「继续」** | `team/spec-ui-plan.md`:96「未建角色则创造」（查到）＋`team/spec-ui-plan.md`:31「已确认过角色时」（查到） | **P1 首屏**分叉定不下来 |
| A2 | **甲**：「她的一天」独立成页＝**P4 不并入 P3** | `team/spec-ui-plan.md`:97「P4 独立成页」（查到）＋`team/spec-ui-plan.md`:15「从 P3 侧栏；或为 P0」（查到） | **P4／P3** 归属不定，日程 4 行控件无处安放 |
| A3 | **乙**：飞升入口**不常驻**，只在**索要权限时**出现 | `team/spec-ui-plan.md`:98「是否可见、在哪一页？」（查到）＋`team/spec-ui-plan.md`:17「用户索要管理员权限时」（查到） | **P6** 出现条件，连带 P7／P8 位点 |
| A4 | 位点＝**P3 对话页预留位**（恒留位；**不得预置文案**）；措辞＝**资产那句**＝`REFUSAL_ONE_SENTENCE`（页面**不得自拟**、一字不改） | `team/spec-ui-plan.md`:45「恒空（无拒绝时不显示任何东西）」（查到）＋`team/spec-ui-plan.md`:45「**不得**预置文案」（查到）；资产那句已批＝`team/pending-owners.md`:88「已闭（2026-10-16 所有者批）」（查到，PO-21） | **P5 越界被拦**文案 |
| A5 | **甲**：调试入口**只在开发者版** | `team/spec-ui-plan.md`:100「调试入口是否只在开发者版可见？」（查到）＋`team/spec-ui-handoff.md`:68「不另做一套 UI」（查到） | **P9 调试入口**可见性 |
| A6 | **甲**：**配色／排版／动效可自定**；**不得**动**文本与数据** | `team/spec-ui-plan.md`:101「配色/排版/动效可自定」（查到）＋`team/spec-ui-handoff.md`:57「**不得阻塞功能验收**」（查到） | **整表 §2 末列（美术自由度）效力**，波及全 9 页 |

## B · 隐藏预设件自带 7 条（原 §6）

| # | 裁定 | 依据 | 不按此做会卡哪页 |
|---|---|---|---|
| B1 | **甲**：**必拖**（未拖动＝阻塞） | `app/reports/design-hidden-preset.md`:76「未拖动＝阻塞，必拖」（查到）；冲突位点＝`app/reports/design-axes-sliders.md`:44「偏移量 m 的 0 值只属**未拖动**＝接受默认档」——该旧读法随 B2 一并作废（查到） | **P2** §2.3／§2.4 与 M2 判定基准 |
| B2 | **甲**：现行口径「用户不拖动＝接受该值」**作废**（改必拖） | `app/reports/design-hidden-preset.md`:77「作废（改为必拖）」（查到）；被作废的旧口径＝`team/spec-init-options.md`:82「用户不拖动＝接受该值，拖动＝覆盖它」（查到；该件订正不在本单写域，本单只读未改） | **P2**：两口径并存则「把预设藏起来」藏不住 |
| B3 | **甲**：判定面＝**用户面**；开发者调试字典**不计** | `app/reports/design-hidden-preset.md`:78「用户面为准（开发者调试字典不计）」（查到）＋`team/spec-ui-handoff.md`:72「不做第二套界面」（查到） | **P2** 的 M1 界面层白名单通过线（两条读法） |
| B4 | **甲**：中线＝**区间中点**（照录 low／high 算），且**中线不可选** | `app/reports/design-hidden-preset.md`:79「中线取哪个数」（查到）＋`team/spec-ui-plan.md`:34「**中线不可选**」（查到）＋`app/reports/design-axes-sliders.md`:44「中线 5.5＝**开区间**」（查到） | **P2** 12 条滑块起手位无据 |
| B5 | **甲**：拖到**端点即满量程 m＝1**（不另给 ½ 格刻度表） | `app/reports/design-hidden-preset.md`:80「端点＝1」（查到） | **P2** §3 偏移量级无据 |
| B6 | **甲**：预设名／类别标签**永不上屏** | `app/reports/design-hidden-preset.md`:81「预设名／类别标签」（查到）＋`app/reports/design-hidden-preset.md`:81「白名单第 5 条禁令」（查到） | **P2** §1 白名单边界；与 A6「不得动文本」同源 |
| B7 | **甲**：枚举维**以「未选」当阻塞**（不硬造中线） | `app/reports/design-hidden-preset.md`:82「世界同理」（查到）＋`team/spec-ui-plan.md`:38「没有默认值」（查到） | **P2** §4 世界面：世界两维是否走「中线」形状 |

## C · 计划未覆盖 6 条

| # | 裁定 | 依据 | 不按此做会卡哪页 |
|---|---|---|---|
| C1 | 补**两行控件**：①「写档案」**提交**＝`POST /init/archive`；②「编译」＝`POST /init/compile`（**未拖完滑块时禁用**）。写入口**仍恰 5 条**（只补触发位、不新增入口） | 缺口的原始位＝`team/spec-ui-plan.md`:33「档案文本域」＋`team/spec-ui-plan.md`:35「任一条未拖动时」（查到）；本单实读时两行**已在位**＝`team/spec-ui-plan.md`:40「写档案提交（C1③·补缺新增）」＋`team/spec-ui-plan.md`:41「编译（C1④·补缺新增）」（查到，由并行单落）；写入口恰 5 条＝`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS`（查到） | **P2 不可走通**：四步里的第 2 步（编译）没有入口 |
| C2 | 界面**如实画空组并标「0 项」**；**不许偷填**（本裁定**未授权**把兜底组并掉） | `app/src/adapters/radar-groups.ts` 的 `groupOf()`（原在 `app/src/adapters/ui-api.ts`；兜底「动力学」已取消＝落不进范围当场抛）＋`app/src/core/compile/param-ranges.ts`:52–158 的 `PARAM_RANGE_BANDS`（26 项 index）只落 1–19／22–28，无一落入兜底（查到：两侧本单均实读；`.ts` 件由人工核，机检器只认 `.md`） | **P2 雷达图**会出现一个恒空组，看起来像坏了 |
| C3 | 取**置灰＋旁注原因**（**保留可见**，不静默）；**不是移除** | 同件既有先例＝`team/spec-ui-plan.md`:35「无（旁注原因）」＋`team/spec-ui-plan.md`:35「原因文字（不静默）」（查到）；本单实读时该处**已按此落**＝`team/spec-ui-plan.md`:39「**确认后**重来＝**置灰＋旁注原因**」（查到，由并行单落） | **P2 第 4 步**收尾形态（确认后） |
| C4 | **服务端去 Markdown 记号**（界面层不做转换器，避免两处实现漂移） | `app/src/core/compile/world.ts` 的 `validateWorld()` 返回 `message`（原注「逐字含 `**`」；本件实读已为明文）＋`app/src/adapters/ui-api.ts` 的 `readWorldFromBody()` 抛 `worldRefusalError(…「世界两维必选（S1b）：…」)`（加前缀后进界面）（查到，`.ts` 件人工核） | **P2 拒绝语条**会露出 `**` |
| C5 | **共用一套**：同一批 GET／写入口、同一套控件，**只在布局上做响应式**；不另做第二套界面 | `team/spec-ui.md`:99「**手机在外经隧道／HTTPS 层接入**」（查到）＋`team/spec-ui.md`:202「C5 改判：解冻 → 重写 → 重新冻结」（查到）＋`team/spec-ui-handoff.md`:72「不做第二套界面」（查到） | **全 9 页**：不明确就要做两遍 |
| C6 | **以服务端为准**，删掉页内自拟句（属代码侧对齐，非新裁定） | `app/src/core/compile/world.ts` 的 `validateWorld()` 返回 `message`（权威句）↔ `app/src/adapters/ui-api-mobile.ts` 的 `serverRefusalParts()`（只切服务端明文的三个锚；页内自拟句已删）（查到，`.ts` 件人工核） | **P2 拒绝语条**：「本机拦」与「服务端拒」两条路径文案不同 |

## 仍待所有者拍板

**0 条**。19 条（A1–A6／B1–B7／C1–C6）**均有 Lead 已定口径**，本件逐条照落，**无需再拍**。

## 另记（不属 19 条的待办／待订正；非拍板，供 Lead 派单）

1. **B2 的落地位**：该件旧口径行（`team/spec-init-options.md`:82「用户不拖动＝接受该值，拖动＝覆盖它」）按 B2 应订正为「必拖」。该件不在本单写域 ⇒ **本单只读、一字未改**（查到）。
2. **B3 的行号订正**：被答件把「无配色／无动效」标为 `team/spec-ui-handoff.md` 第 60 行，本次实读在**第 72 行**（第 60 行是动效建议表的表头，查到）⇒ 建议 UI 组订正行号，**结论不变**。
3. **A6 的下游**：具体配色／字阶／间距／动效时长仍待所有者描述后再调（被答件 §E 自陈），**不进验收线**（查到）。
4. **C2 的另一半**：本裁定只裁界面侧「如实画 0 项」；**是否由代码侧把兜底组并掉＝未裁**（未载），本单不代裁。

**本件不做**：不改产品代码／数据件／资产；不新增写入口；不放宽判据；不建 dist；账本只由 `reg-runH` 写。

## F4 订正记录（2026-10-16；`.ts` 行号 → 符号名）

**声明**：本件的 `.ts` 引用**一律不引行号**（防并行改单打架），只引符号名；`.md` 引用仍带行号（机检器只认 `.md`）。**19 条结论与口径一字未动**，只换引用锚；改前原样留在下表对照。

| 条 | 改前引用（原样，仅供对照） | 实读（2026-10-16） | 处置 |
|---|---|---|---|
| C1 | `app/src/adapters/ui-api.ts`:100 的 `GET /init/irreversible-notice` | :112＝`export const WRITE_ACTIONS`（恰 5 条）；:100＝`'GET /init/irreversible-notice',` | 改引符号 `WRITE_ACTIONS` |
| C2 | `app/src/adapters/radar-groups.ts`:81 `groupOf` | 已移至 `app/src/adapters/radar-groups.ts`:81 的 `groupOf` | 改引 `radar-groups.ts` 的 `groupOf()` |
| C2 | 同件 `:356` 兜底回「动力学」 | 该兜底已取消（落不进范围当场抛；件内注「不设兜底组」） | 并入上格，不再引行号 |
| C2 | `app/src/core/compile/param-ranges.ts`:52–158 的 `PARAM_RANGE_BANDS` | **未漂**：:52 声明、:158 `];`，26 项 index 全落 1–19／22–28 | 保留原行号（实读命中） |
| C4 | `app/src/core/compile/world.ts` 的 `validateWorld()` 返回体 `message`（原 :140，逐字含 `**`） | `message` 现 :141（`validateWorld()` 返回体），且已无 `**` | 改引符号名（C4 已落地） |
| C4 | `app/src/adapters/ui-api.ts` 的 `readWorldFromBody()`（原 :299，加前缀后进界面） | :299 现为 `readWorldFromBody()` 内 `description:`；加前缀抛出在 :304 | 改引符号名 |
| C6 | `app/src/core/compile/world.ts` 的 `validateWorld()` 返回体 `message`（权威句；原 :140） | 同上，现 :141 | 改引符号名 |
| C6 | `ui-api-mobile.ts`:216 `civBox`（页内自拟句） | :216 现为 `worldSelection()` 内取 DOM；自拟句已删，切段改由 `serverRefusalParts()`（:224） | 改引符号名 |

**fix-bare 订正（本轮）**：C2 那条改前引用原本落在 `ui-api.ts` 第 350 行、符号是整段函数签名（`function groupOf(index: number): string {`），该签名已整体迁走 ⇒ 机检判 FAIL（全文无该符号）；已按本表「处置」列改为 `radar-groups.ts` 的 `groupOf`（第 81 行），行号沿革见本行右列。C6 那条补上该行实际符号 `civBox`（第 216 行＝`var civBox = document.getElementById('env_civ');`）。

**复读**：`"$n" _tmp/f4/verify.mjs` ⇒ `RESULT pass (6/6)`，exit 0（逐条核符号在位）；`"$n" app/selfcheck/check-citations.mjs` exit 0。逐条读数见 `app/reports/f4-lineno.md`。

