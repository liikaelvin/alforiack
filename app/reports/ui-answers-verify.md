# 核验：ui-ans-verify —— 答复一致＋控件↔写入口＋C2/C4/C6 修复

判据原文（Lead 口径，逐字，未改）：A1 **甲**（未建角色两入口都摆；建过后默认「继续」）／A2 **甲**（她的一天独立成页）／A3 **乙**（飞升入口**不常驻**，只在索要权限时出现）／A4 位点＝P3 预留位、措辞＝资产那句／A5 **甲**（调试入口只在开发者版）／A6 **甲**（配色排版动效可自定；**不得**动文本与数据）。B1 **甲**／B2 **甲**（**必拖**；旧口径“不拖动＝接受”**作废**）／B3 **甲**（判定面＝用户面；调试字典不计）／B4 **甲**（中线＝区间中点，**不可选**）／B5 **甲**（端点＝满量程 m=1）／B6 **甲**（预设名**永不上屏**）／B7 **甲**（枚举维以“未选”当阻塞）。**C1** 补两行控件（`POST /init/archive`、`POST /init/compile`；未拖完禁用）／**C2** 界面**如实画 0 项**并标注（不许偷填）／**C3** 取**置灰＋旁注原因**（符合六态）／**C4** 服务端**去 Markdown 记号**／**C5 共用一套**（响应式布局，不另做第二套）／**C6 以服务端为准**，删页内自拟句。

## 结论（三态）
| 核 | 结论 | 依据（本机实跑／实读） |
|---|---|---|
| ① 19 条 vs Lead 口径 | **通过**（抽足 19 条＝全量） | 19 行齐；逐行首判词（甲／乙）与关键词全中，0 处改判 |
| ② 两行补控件 ↔ 恰 5 写入口 | **通过** | 补缺行 2 行；端点集={archive,compile}；计划全集端点 ⊆ 5；源码 `WRITE_ACTIONS`＝5 |
| ③ C4／C6 修复真实且未放宽 | **通过**（附口径外残余 1 例） | 运行期 message 无 `**`；两缺/单缺/两齐三态码未改；页内 0 处自拟句、锚与服务器逐字一致 |
| ④ C2 空组 | **通过**（走「已标注」支） | 六组中「动力学」仍 0 项但带 `zeroNote`；图内画「0 项（见「零项注」）」；未偷填；越界 index 当场抛 |

**仪器**（自写，未引用被验方脚本）：`_tmp/ui-ans-verify/verify.mjs`（四核＋5 负控制）、`_tmp/ui-ans-verify/advisory.mjs`（残余记号扫描）。
**命令与退出码**（工作区根实跑，$n＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`）：
- `"$n" _tmp/ui-ans-verify/verify.mjs` ⇒ **exit 0**；尾 3 行：`NEGATIVE CONTROLS … NC5 空组零项注被删: RED(ok)` / `RESULT pass` / `counts ok=43 fail=0 nc_red=5/5`
- `"$n" app/selfcheck/check-citations.mjs` ⇒ **exit 0**；尾 3 行：`CITATIONS total=1569 exact=1058 lineoff=194 textmismatch=0 undecided=317` / `REPORT …citation-audit.md` / `HOTSPOTS …`（热区无本件、无 `spec-ui-answers.md`）
- `test -s app/reports/ui-answers-verify.md` ⇒ **exit 0**（ARTIFACT_OK non-empty）

## 读数带指纹（同一时刻）
`spec-ui-answers.md` d0216211e255a8ee/9119B｜`spec-ui-plan.md` d9cf948b464c90d0/14096B（104 split 行）｜`ui-api.ts` a6e4c0cedd793729｜`ui-api-mobile.ts` b6d31a174f6ba078｜`radar-groups.ts` 0a829e6883261517｜`world.ts` 1757915ead62a43f｜`parameters.json` 4c1cacb9c29a67ce｜dist `radar-groups.js` 174823f49b662b81｜dist `world.js` 58ebdffc39958cd5。**实跑读数**（非推读）：`GROUP SUMMARY [["感情基础值",6],["称呼阈值",3],["情绪静息值",10],["依恋机制",3],["调制",4],["动力学",0,"zeroNote"]]`。
抽查（全部实读，非推读）：`world.ts:141` 运行期 message＝`世界两维是强制必选、无默认值（所有者裁：「…」）——缺：…。请各挑一类：…`（**插值处已用 `…` 代替**，非逐字全文；无 `**`）；`ui-api.ts:112` `WRITE_ACTIONS`＝5；`ui-api-mobile.ts:69/70` 锚＝`——缺：`／`。请各挑一类：`；`ui-api-mobile-form.ts:38` 页面拒绝语＝`validateWorld().message`。
**推读**（未运行、仅静态断言）：`/init/radar` 的 HTTP 回包形状未起服务抓（handler 与仪器同源调用 `groupViews(PARAM_RANGE_BANDS, PARAM_RANGE_GAPS)`，见 `ui-api.ts:216–222`）。

## 负控制（≥2；全部必须真报错）
1. 答复 B2 改回旧口径「不拖动＝接受」⇒ **RED**（`B2 关键词=false 缺:必拖/作废`）
2. 计划补一行新写入口 `POST /init/reset` ⇒ **RED**（`超出 5 条的=POST /init/reset`）
3. 服务端 message 放回 `**` ⇒ **RED**（`message 无 Markdown 记号＝false`）
4. 页内放回自拟句「—— 还缺：」 ⇒ **RED**（`页内自拟句锚「还缺：」出现=true`）
5. 空组零项注被删 ⇒ **RED**（`空组带 zeroNote`）→ 5/5 红；反之真件 43 项全绿，证明检查器有分辨力。

## 偏差（3 例；均未推翻四核判据）
1. **口径外扩权（需 Lead 追认）**：`fix-radar` 除「如实画 0 项＋标注」外**取消兜底组**（`radar-groups.ts` `groupOf` 越界当场抛）。C2 字面只裁界面侧，答复件自己把这一半标为「未裁」⇒ 属超出已冻结口径的代码侧改动。实测**未放宽执行**：覆盖断言不抛、六组归属与 `parameters.json` 对账 0 处不一致（源=`{1–6,7–9,10–19,21–24,25–29,20}`）。
2. **界面侧残余记号（C4 口径外）**：`ui-api-mobile-form.ts:32`「两维**无默认值**」及 `ui-api-mobile.ts:75/77/90/91` 的 hint 会原样上屏 `**`。C4 只裁服务端 ⇒ 不判 C4 失败，但同一屏仍能看到记号。
3. **答复件 `.ts` 行号锚已漂移**（机检只认 `.md`，故未被任何检查捕获）：`ui-api.ts:100`（实为 `GET /init/irreversible-notice`，`WRITE_ACTIONS` 在 112）、`:299`、`:350`（实为 `);`）、`:356`；`world.ts:140`（message 已到 141）；`ui-api-mobile.ts:217`。**结论不变、口径不变**，仅锚过期 ⇒ 建议 UI 组按当前文件订正行号。

**本件不做**：不改产品代码／数据件／资产；不放宽判据；不新增写入口；只写 `app/reports/ui-answers-verify.md` 与 `_tmp/ui-ans-verify/**`。
