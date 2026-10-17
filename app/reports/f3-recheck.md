判据（动手前冻结，逐字）：渲染后 `**` 真为 0（自跑）／页面无内部记号（抽 `task-`／`团队构造`）／构建在单末尾完成且 `dist-sync` PASS；跑 `check-citations.mjs`；负控制 ≥2。
复核者：verifier（另写仪器 `_tmp/f3-recheck/vf-render.mjs`，不复用 `check-mobile-render.mjs`／`probe1.mjs`）。动手前指纹：src `0f76e5b3…22247b`、dist `57f6350e…c806e6`、`fix-mobile-stars.md`=4429B、`mobile-render-check.md`=4414B。

## 结论（三态）：**部分通过**
① PASS ｜ ② **FAIL** ｜ ③ PASS ｜ `check-citations.mjs` exit=0 ｜ 负控制 3/3 真报错（本检有效）

## ① 渲染 `**`＝0 —— 自跑，PASS
仪器走**真实路由表**入口（非直调 `mobilePageHtml`）：`buildMobileRoutes({serviceId,protocolVersion})['/mobile'].handler()`；落盘 `_tmp/f3-recheck/mobile.html`（sha256 `bd1f3151c1a509d4b468af4e53261ba4daa4f81cd13a02c7bcc625e2ed86f752`，18187B）。
读数（实跑）：`bytes=18187  starstar=0  starstar_in_script=0` ⇒ 内嵌 `<script>` 注释已计入扫描（前一批的绕过路径闭合）。
交叉核（实跑）：同一 dist 用被验方配置 `{mobile-render-check,1}` 渲染 ⇒ `18196B / ff874450…5eee`，与其留档 `_tmp/mobile-render/mobile-page.html` **逐字节相同**；页面唯一差异行是配置注入的 `<p id="service">`。两次渲染同哈希 ⇒ 输出确定，非时间戳随机。

## ② 页面无内部记号 —— **FAIL**（读数＋出处）
`task-`＝**7** ／ `团队构造`＝**3**（判据要求 0；扣除页面必备标注「测试样例（团队构造，非文档所载）」两处后余 1 处）。
- 可见正文泄漏 1 处：`mobile.html:37` `<p class="hint">*（task-c2-mobile 新增 · 设计件 §1 备用地址）* 页面用相对路径调接口…`
- `<script>` 注释泄漏（task- 6 ＋ 团队构造 2）：`:78`「可见失败面（task-156）」、`:87`「两份测试样例档案（task-160…；团队构造）」、`:115`「task-164 … task-172」
判 FAIL 而非 PASS：任务号／设计件号属内部工程说明，已随 HTML 出到客户端（与 `fix-stars2` 报告 §3「未决项」自述同向，此处独立量得）。`**` 清零 ≠「无内部记号泄漏」，F3 口令后半截未达成。

## ③ 构建在单末尾 ＋ `dist-sync` —— PASS
- 实跑 `check-dist-sync.mjs`：`源 .ts=283;dist .js=283;.d.ts=283;.js.map=283` / `PASS —— 一一对应=true`，exit=0。该检查只核**名集对应**，故另做内容级证明：
- 实跑内容级证明（**不改 app/dist**）：`tsc -p app/tsconfig.build.json --outDir _tmp/f3-recheck/emit --rootDir …/app/src` ⇒ `TSC_EXIT=0`、283 个 .js；与 `app/dist/**/*.js` 全树逐个 sha256 比对 ⇒ `diff` 0 行 ⇒ **dist 恰等于当前 src 的编译结果**，无窗口期。抽样：emit 与 dist 的 `adapters/ui-api-mobile.js` 同为 `57f6350e…c806e6`。
- 时序旁证（推读）：src mtime `12:07:44.171` < dist mtime `12:07:47.866` ⇒ 改后即建，构建在单末尾完成。

## `check-citations.mjs`
实跑：`total=1665 exact=1130 lineoff=200 textmismatch=0 undecided=335`，exit=0。
**披露**：该脚本自身重写 `app/reports/citation-audit.md`（脚本固有输出，非我手写），在本人写域之外 —— 跑前 `60d9a9b2…5e2f`、跑后 `ead3f52c…4f0e`。

## 负控制（≥2；不报错则本检无效）
| 样本 | 注入 | node exit | 期望 | 实得 |
|---|---|---|---|---|
| PC 干净样本 | 无 | 0 | PASS | PASS（starstar=0，记号=0） |
| NC1 | `<script>` 内注释插 `哨兵**注入**` | **1** | FAIL | FAIL（starstar=2） |
| NC2 | `</body>` 前插 `task-999 团队构造` | **1** | FAIL | FAIL（task- 7→8，团队构造 3→4） |
NC1 证明「扫整页、注释不豁免」有效；NC2 证明记号计数会变红。三条全按期望 ⇒ 本检有效。

## 偏差（3 例）
1. **内部记号仍在客户端**：`task-`×7、`团队构造`×1，其中 1 处直接可见 —— F3 未干净，同 `fix-stars2` 未决项。
2. **留档配置标注与实物不符**：`_tmp/mobile-render/probe1.mjs` 用 `{probe,0}`，而留档 `mobile-page.html` 实为 `{mobile-render-check,1}` 的渲染（复现该配置才字节相同）。指纹本身可复现，属标注偏差。
3. `check-citations.mjs` 改写 `app/reports/citation-audit.md`（脚本固有输出，写域外，已披露）。

## 未核（不写成通过）
- 真 HTTP 网络路径（`GET /mobile` 打真 socket）未另证；读数取自路由 handler（与 HTTP 处理器同函数）。
- `**` 修复的「最小性」（是否只动 6 行注释）未核，不在本单判据内。
