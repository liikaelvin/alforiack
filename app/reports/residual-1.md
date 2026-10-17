# 残余 1 例查证：界面侧 Markdown 记号（C4 口径外）

判据原文（逐字，未改）：C4「**服务端去 Markdown 记号**（界面层不做转换器，避免两处实现漂移）」（`team/spec-ui-answers.md`:38）；本件**只查不改**，不改判据、不加试项、不新增写入口（仍恰 5 条）。

## 0. 指认对象（逐字引被核件）
`app/reports/ui-answers-verify.md` L10：「③ C4／C6 修复真实且未放宽 **通过**（附口径外残余 1 例）」；L33：「2. **界面侧残余记号（C4 口径外）**：`ui-api-mobile-form.ts:32`「两维**无默认值**」及 `ui-api-mobile.ts:75/77/90/91` 的 hint 会原样上屏 `**`。C4 只裁服务端 ⇒ 不判 C4 失败，但同一屏仍能看到记号。」

## 1. 它是什么（实读＋实跑，非推读）
把 `/mobile` 页面**真生成**出来（`mobilePageHtml()`，18258 B），抠掉注释／`<script>`／`<style>`／标签后取**可见文本**（66 段、1463 字）再数记号：
| # | 可见记号 | 源（当前行号） | 面 |
|---|---|---|---|
| 1 | `**另起一段**` | `adapters/ui-api-mobile.ts`:118 | /mobile |
| 2 | `` `team/spec-ui.md` `` | 同上 :118 | /mobile |
| 3 | `**一键填入**` | 同上 :120 | /mobile |
| 4 | `**相对路径**`、`*（task-c2-mobile 新增…）*` | 同上 :133 | /mobile |
| 5 | `**不自动回退**` | 同上 :134 | /mobile |
| 6 | `**无默认值**` | `adapters/ui-api-mobile-form.ts`:45（被核件指 `:32`，该行实为 `const selectedNature = …`） | /mobile ＋ PC 壳 |
| 7 | `**不产生新参数**` | `core/compile/world.ts`:62 `WORLD_DESCRIPTION_NOTE`（经上列 :45 上屏） | /mobile ＋ PC 壳 |
| 8 | `**实跑**`、`` `core/compile/world.js` `` | `cli/ui-shell-view.ts`:67 | PC 壳 |

**合计数（实跑）**：`REAL_PAGE_RESIDUES total=8 byKind={"bold**":6,"backtick":1,"single*":1}`——即被核件所称的「1 例」实为**一个缺陷类别、8 处可见记号**。被核件给的 5 个锚**全部不指向记号所在行**，且**不是"漂移"**：`ui-api-mobile.ts` 现指纹 **b6d31a174f6ba078** 与其自记一致（源一字未动），其 `:75/77/90/91` 实为再出口注释／`export` 语句，记号在 `:118/:120/:133/:134`；`ui-api-mobile-form.ts:32` 实为 `const selectedNature = options.selectedNature ?? null;`，记号在 `:45`。页面 `<script>` 里另有 9 处 `**`，逐条判定**全在块注释内**（不上屏），故未计入。

## 2. 是否真问题（实跑＋负控制）
**是**，且证据是"真的会显示星号"，不是推断：① `buildMobileRoutes` 走 `raw: true`，服务端 `sendText(response, 200, String(result), 'text/html')` **原样发回、无任何转换**（`adapters/local-service.ts`:194–197）；② 上列记号都在 `<p class="hint">` 的**文本位**（不是属性、不是脚本），HTML 无 Markdown 解析 ⇒ 浏览器按字面画 `**`；③ 落盘实件旁证：`app/data/ui-shell-view.html`（旧快照，8210 B）实测 **7 行**含 `**`（`**不产生新参数**`／`**无默认值**`／`**实跑**`／`**未实现**`／`**未做**`×2／`**未载**`），PC 壳上确已出现。
**仪器**（自写，未引用被验方脚本）：`_tmp/residual-1/scan.mjs`（生成页＋抠可见文本）、`_tmp/residual-1/check.mjs`（判据＝「界面可见文本不得含 Markdown 记号」＋4 控制）、`_tmp/residual-1/script-marks.mjs`（script 内注释/字符串分类）。
`"$n" _tmp/residual-1/check.mjs` ⇒ **exit 0**，尾 6 行：
`REAL red=true ok residues=8 …` / `PC-已改好 red=false ok residues=0` / `NC1-正文放回**加粗** red=true ok residues=1` / `NC2-记号只在注释/属性里 red=false ok residues=0` / `NC3-只用<strong> red=false ok residues=0` / `RESULT instrument-ok controls-broken=0 verdict=RESIDUAL_PRESENT`。
负控制全是"故意写错必须报警"：NC1 放回 `**无默认值**` ⇒ **红**；NC2 记号只在注释／属性 ⇒ 绿（证明不误报）；正控制 PC＝把 8 处换成 `<strong>/<code>/<em>` 后 ⇒ 绿（证明该检查**可通过**）。4/4 如期望，说明读数有分辨力。

## 3. 该谁做／处置（未改一码，原因见末行）
**归属**：界面文案＋模板＝UI 组（`ui-api-mobile.ts`／`ui-api-mobile-form.ts`／`ui-shell-view.ts`，即本轮 `fix-copy` 那条线）；`core/compile/world.ts`:62 常量＝compile/世界参数侧（**不要页内做转换器**，C4 原文禁）。
**补丁（逐处，交所有者裁后由上述两方落）**：① `ui-api-mobile.ts`:118/120/133/134 五处 `**X**`→`<strong>X</strong>`、`` `X` ``→`<code>X</code>`、`*X*`→`<em>X</em>`；② `ui-api-mobile-form.ts`:45 的 `**无默认值**`→`<strong>无默认值</strong>`；③ `WORLD_DESCRIPTION_NOTE` 去 `**` 改常量一处（惠两页）或页内换 `<strong>`——二者需 Lead 择一；④ `ui-shell-view.ts`:67 同法；⑤ 修后**重生** `app/data/ui-shell-view.html`（旧快照带记号，`fix-copy` 已自陈"未重生"）。
**同源扩展读数（我方实读，未据此改判 C4）**：服务端 JSON 文案本身仍含 `**`——`adapters/ui-api.ts`:175／195／200／205／210／219／226（`note`／`frozenNote`／`description`），按 C4 字面（"服务端"）属口径内但核验件只测过世界拒绝语 `message`；是否纳入 C4 需 Lead 裁，本件不代裁。
**未改码理由**：本单写域＝`app/reports/residual-1.md`＋`_tmp/residual-1/**`，源码在写域外；改它会让在核证据作废。亦**未跑** `app/selfcheck/check-citations.mjs`（其固定重写 `app/reports/citation-audit.md`，不在写域）。
**读数指纹（同一时刻，2026-10-17 11:26）**：`ui-api-mobile.ts` b6d31a174f6ba078／22461B（与被核件同指纹，源未动）｜`ui-api-mobile-form.ts` 2b9787ad19f53d01／3696B｜`core/compile/world.ts` 1757915ead62a43f｜`cli/ui-shell-view.ts` 3fee01d6fb697e13｜`adapters/ui-api.ts` a6e4c0cedd793729｜dist `ui-api-mobile.js` 0d4e36c7b99b0349（构建于 10-16 23:11，晚于源）｜`app/data/ui-shell-view.html` 798861d4c7b97413／8210B｜`ui-answers-verify.md` 1bab00539e1396ed。
