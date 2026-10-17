# 交代码组：UI 收口单（4 件）

**性质**：收尾单。这 4 件**全部落在代码侧写域**（契约件／产品代码），UI 组不碰，故交代码组。
**发起**＝Lead（UI 组）。**本件只描述现状与目标，不代写代码、不改判据、不新增写入口**（写入口仍恰 5 条）。
**证据口径**：标【我实读】者＝本次由我直接读盘核对（会话 `2026-10-16`）；标【转引】者＝引自他人报告、**我未复读**，请代码组自行复核后再动手。
**共同验收底线**：每件改完跑一次能跑的检查（见 §5），退出码 0；**不许**用自检结论代替机检。

---

## F1 · 《UI 计划》§6 没回填答复

| 项 | 内容 |
|---|---|
| **现状**【我实读】 | `team/spec-ui-plan.md`:92 标题仍为 `## 6 · 需拍板（**6 条**；本件不自行裁）`；:94–:101 仍是 Q1–Q6 六行，末列仍写「不裁会阻塞什么」。 |
| **矛盾点** | `team/spec-ui-answers.md`:44 写「**0 条**。19 条均有 Lead 已定口径」。两份件对同一件事说法相反。 |
| **要改成什么** | ① §6 标题改为「**已拍板**（6 条；答复见 `team/spec-ui-answers.md`）」；② 六行逐行补上裁定：**Q1＝甲**、**Q2＝甲**、**Q3＝乙**、**Q4＝位点 P3 预留位／措辞＝资产那句 `REFUSAL_ONE_SENTENCE`、页面不得自拟**、**Q5＝甲**、**Q6＝甲**；③ 末列表头由「不裁会阻塞什么」改为「裁定后解除的阻塞」或保留原列并加注「已解」。 |
| **写域** | `team/spec-ui-plan.md`（原 `ui-plan` 单的件） |
| **验收** | ① §6 出现「已拍板」且六行各带甲／乙；② `"$n" _tmp/ui-plan/verify.mjs` ⇒ `RESULT pass`、exit 0（:88 的 `citations=44 ok=44` 与 `:104` 的 `LINES` 读数会随改动变化，**须同步更新该行读数**）；③ 全文 0 处「需拍板」。 |
| **注意** | 该件第 4 行写明「凡未载者留在 §6」——回填时**不要顺手删掉未载项**，只把已裁的 6 条标成已答。 |

---

## F2 · `spec-init-options.md` 的旧口径未作废（两个口径并存）

| 项 | 内容 |
|---|---|
| **现状**【我实读】 | `team/spec-init-options.md`:81 记该口径为「**已裁（Lead，2026-10-12）**」；:82 逐字为：<br>`> **每项均有一个从"该项文档区间／方向"推出的默认位置；界面必须显示当前值；用户不拖动＝接受该值，拖动＝覆盖它。**` |
| **矛盾点** | `team/spec-ui-answers.md`:24 的 **B2＝甲**：「现行口径『用户不拖动＝接受该值』**作废**（改必拖）」；同件 :48 自陈该旧行「不在本单写域 ⇒ 只读、一字未改」。⇒ 「不拖动＝接受」与「不拖动＝阻塞」两口径**同时挂在盘上**。 |
| **要改成什么** | 按本仓既有做法（**只加不改、旧行一字不删、行尾锚注**）：在 :82 该行**行尾**追加作废锚注，例如<br>`〔**已作废**（2026-10-16，`team/spec-ui-answers.md` B2＝甲）：改为「必拖」——不拖动＝**未选择**，阻塞下一步；拖动＝取值。旧读法仅存对照〕`<br>并在 :84 那条「相容理由」之后补一句改后口径（同 R-031 改前→改后体例）。 |
| **写域** | `team/spec-init-options.md` |
| **验收** | ① :82 行仍在、原文一字未删，且行尾带有作废锚注；② 全文检索不再存在**未加注的**「不拖动＝接受」；③ `"$n" app/selfcheck/check-citations.mjs` exit 0。 |
| **注意** | **不要删旧行**。本仓对已批口径的处置是「保留在案作对照」（:77 已有先例：「下面两法作废（**保留在案作对照，不删**）」）。 |

---

## F3 · 界面侧 `**` 记号仍会上屏（C4 只裁了服务端）

| 项 | 内容 |
|---|---|
| **问题** | C4 的裁定是「**服务端**去 Markdown 记号」，`app/src/core/compile/world.ts` 的运行期 `message` 已去；但**界面侧还有 6 处**会把 `**` 原样渲染到屏上。 |
| **处数订正** | 核验报告 `app/reports/ui-answers-verify.md`:33（偏差②）写「5 处」、行号 `32／75／77／90／91`——**【转引】那批行号已漂**（`fix-refusal-copy` 改过该文件）。**【我实读】实际是 6 处、跨 3 个文件**，逐条见下表。 |

| # | 文件:行 | 触达屏幕的那段（逐字） |
|---|---|---|
| 1 | `app/src/core/compile/world.ts`:62 | `export const WORLD_DESCRIPTION_NOTE = '世界描述＝散文补充（可选；并入档案散文区块，**不产生新参数**）';` |
| 2 | `app/src/adapters/ui-api-mobile-form.ts`:45 | `<p class="hint">${WORLD_DESCRIPTION_NOTE}。两维**无默认值**：所有者裁「…」；…</p>`（该行同时带出上条常量里的 `**`） |
| 3 | `app/src/adapters/ui-api-mobile.ts`:118 | `<p class="hint">四步顺序照 …；只读查看类**另起一段**、与初始化步骤分开。</p>` |
| 4 | `app/src/adapters/ui-api-mobile.ts`:120 | `<p class="hint">${SAMPLE_NOTICE}。点样例**一键填入**；当前选中：…</p>` |
| 5 | `app/src/adapters/ui-api-mobile.ts`:133 | `<p class="hint">*（task-c2-mobile 新增 …）* 页面用**相对路径**调接口 ⇒ …` |
| 6 | `app/src/adapters/ui-api-mobile.ts`:134 | `所以换地址＝换页面的地址（不新增接口）；…<strong>失败可见</strong>：每次失败留一行日志，**不自动回退**。</p>` |

| 项 | 内容 |
|---|---|
| **要改成什么** | 按 **C4 同一口径「源件去记号，界面层不做转换器」**：把上述 6 处字符串里的 `**` 去掉（意思不变、字数尽量不动）；`<strong>` 已在的保留。**不要**在渲染层加 Markdown 解析器（两处实现易漂移，正是 C4 要避免的）。 |
| **写域** | `app/src/core/compile/world.ts`、`app/src/adapters/ui-api-mobile-form.ts`、`app/src/adapters/ui-api-mobile.ts`（＋ `app/dist/**` 随构建同步） |
| **验收** | ① 上述 6 处字符串内不含 `**`；② 渲染 `/mobile` 后页面文本中 `**` 命中 0；③ `"$n" app/selfcheck/check-ui-shell.mjs` 与 `check-debug-page.mjs`、`check-dist-sync.mjs` 均 exit 0；④ 写入口仍恰 5 条。 |
| **注意** | 改 `world.ts` 的常量属于**改产品代码**；该常量被 `ui-api-mobile-form.ts` 直接插入 HTML ⇒ 改它会影响两页（手机页与 PC 壳）。**改前先确认没有别处依赖该常量的字面形态**（例如自检件里按字面匹配的话）。 |

---

## F4 · `spec-ui-answers.md` 的 `.ts` 行号已漂

| 项 | 内容 |
|---|---|
| **问题** | 该件对 `.ts` 件的行号锚已过期。机检器 `app/selfcheck/check-citations.mjs` **只认 `.md`**，所以这类漂移不会被任何检查抓到——只能人核。 |
| **我复核到的 1 条**【我实读】 | 该件 `:35` 写 `app/src/adapters/ui-api.ts`:100 为 `WRITE_ACTIONS`。**实际**：`ui-api.ts`:100＝`'GET /init/irreversible-notice',`（数组元素），`WRITE_ACTIONS` 在 **:112**。⇒ 漂移属实。 |
| **其余 5 条**【转引】 | 同一份核验报告 :34（偏差③）列出：`ui-api.ts`:299／`:350`（实为 `);`）／`:356`；`world.ts`:140`（`message` 已到 141）；`ui-api-mobile.ts`:217。**我未逐条复读**，请自行核后订正。 |
| **要改成什么** | 按当前文件逐条改行号；结论与口径**一字不动**。若某处改后行号仍不稳（该文件还在被并行单改），改为**只引函数名／常量名、不引行号**并在件内声明「.ts 件不引行号（防并行改单打架）」——该做法 `app/reports/fix-radar-group.md`:115 已有先例。 |
| **写域** | `team/spec-ui-answers.md` |
| **验收** | 逐条实读比对：引的行号上确实是所引符号；`.md` 侧 `check-citations.mjs` exit 0。 |

---

## 5 · 共同验收（改完请逐条跑，退出码贴进报告）

`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（核验报告 :14 用的就是它）。

| 命令 | 期望 |
|---|---|
| `"$n" _tmp/ui-plan/verify.mjs` | `RESULT pass`，exit 0（F1 后重跑） |
| `"$n" app/selfcheck/check-citations.mjs` | exit 0（F2／F4 后重跑） |
| `"$n" app/selfcheck/check-ui-shell.mjs` | exit 0（F3 后重跑） |
| `"$n" app/selfcheck/check-debug-page.mjs` | exit 0（F3 后重跑） |
| `"$n" app/selfcheck/check-dist-sync.mjs` | exit 0（F3 改 `.ts` 后必跑） |

---

## 6 · 本单不做／不断言

- **不新增写入口**（仍恰 5 条）；不改任何判据强度；不放宽断言。
- **不替代码组定**：F3 的改法有两种（源件去记号 ↔ 呈现层转换），我按 C4 先例建议**源件去记号**，但最终由代码组按其自检件判定。
- **不断言**「改完一定全绿」：我只核到上面标注【我实读】的那几处；【转引】部分请自行复核。
- **不含**「飞升后是否删掉六组名单里的空组」——那是 `app/reports/fix-radar-group.md`:84 自陈的**未裁**项，属对外口径，需所有者／Lead 另裁，不在收口范围。
