# 验收报告 · 建档性格风险提示（Lead 独立验收）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PERSONALITY-RISK-20261206` |
| 执行 | `ui-builder`（子代理） |
| 验收 | Lead（独立执行，不复用执行方脚本） |
| 被验提交 | `e00377a feat(ui): 建档风险提示＋确认弹窗，轴刻度提交前对齐 −100…100` |
| 结论 | **通过（A9 属既有红项，非本单引入；另附两条收尾建议）** |

---

## 一 · 独立验收工具

`_tmp/lead-verify/verify.mjs`：静态服务 `team/ui` ＋ 桩 API ＋ Edge headless 走 **CDP**（`Runtime.evaluate` 点按钮、`Page.captureScreenshot` 出图），
用 `/seed` 预置 `localStorage` 草稿把页面直接落在第 4／6 步，并抓 `POST /init/profile` 原始 body。
判据全部按页面可见文本／结构取，不依赖实现内部 id（横幅按文案找、主按钮按「我已知晓」找）。

**一次跑完：`total=35 passed=35 failed=0`**（先对改前基线跑过一轮：16 项红，证明探针不是「恒绿」）。

## 二 · 逐条

| # | 判据 | 结果 | 我的证据（非执行方自述） |
|---|---|---|---|
| A1 | +3→100、+2→67、+1→33、−3→−100 | 通过 | 真实抓包 body：全 +3 ⇒ 13 轴皆 100；全 +2 ⇒ 皆 67；全 +1 ⇒ 皆 33；全 −3 ⇒ 皆 −100；P1=3/P2=2 档 ⇒ P1=100、P2=67、其余 33 |
| A2 | 全 +3 与全 +1 的 `resting` 有差异 | 通过 | 我独立用 `app/dist/adapters/init-profile.js:profileOf` 复算：100 档 `emo_relief=0.275`／`emo_sadness=0.246`，33 档 `0.42575`／`0.2161`，十维全部不同，与报告数字逐位一致 |
| A3 | P1=3&P2=3 出横幅；P1=3&P2=2 不出 | 通过 | DOM：正例主行＋副行都在、`.axis.risk` 计 2；负例横幅与高亮均无 |
| A4 | 横幅从 step 4 粘到 step 6 | 通过 | 第 4/6、5/6、6/6 三步均在场；拖 P2 回 +2 立即消失，拖回 +3 立即重现 |
| A5 | 5 秒 disabled／倒计时可见／5 秒后可点 | 通过 | 0.3s：`{text:"我已知晓（5）",disabled:true}`；5.2s 后：`{text:"我已知晓，继续建档",disabled:false}`；倒计时期间 `POST /init/profile` 0 次；`aria-live` 节点有文本；点弹窗外不关闭 |
| A6 | Esc／返回修改＝不建档；重入重新计时 | 通过 | Esc、返回修改均在「弹窗确已出现」的前提下关闭且 0 次建档；回第 4 步拖 P2 再拖回、回第 6 步点确认 ⇒ 弹窗重开且回到「我已知晓（5）」；同一次建档已确认后，建档失败重点确认不再弹窗、直接重试 |
| A7 | 无风险 ⇒ 不弹窗直接建档 | 通过 | 无 modal 节点，且恰好新增一条 `/init/profile` |
| A8 | build-product ＋ cmp = SAME | 通过 | 我实跑：`[build-product] 完成`；`cmp team/ui/app.js product/ui/app.js` ⇒ SAME；styles.css 同样 SAME |
| A9 | `check-ui.mjs` 仍 PASS | **未过（既有红，非本单）** | 见下节 |
| A10 | `git show --stat` 只有两个 UI 文件 | 通过 | `team/ui/app.js +157/−2`、`team/ui/styles.css +25/−0`，2 files changed |

反作弊 B1–B5 复核：`git show --stat HEAD` 无 `app/src/**`、无数据件／配置新增；`riskActive` 是单行滑条判据（无 ratio／阈值／冲击模拟）；`createArchive()` 顺序仍 profile → archive → compile → confirm；`product/archives/index.json` 仍是 12-05 的 `{current:null,list:[]}`（mtime 12-05 19:09），既有档案未被写。

## 三 · A9 的判定（本单唯一红项）

执行方报「改前基线即红」。我独立复验：**把 `product/ui` 换回 `HEAD~1`（4d9b7fb）的 `app.js`／`styles.css` 再跑同一脚本**：

```
（改前）RESULT: UI CHECK FAIL(10)
（改后）RESULT: UI CHECK FAIL(10)
grep RED 两份输出 → diff 为空（红项逐条相同）
```

根因可复现：`app/scripts/check-ui.mjs:132/331/342/361` 仍按 `app.html`／`chat.html` 取页，而 `product/ui` 现只有 `index.html`（12-05 UI 壳重写后这两个文件已不存在）⇒ 无论本单改不改都红。

**判定：不计为执行方缺陷**（派单允许改动面只有两个 UI 文件，改 `app/scripts/**` 会越界）。这是**测试脚本与产品壳脱节**的既有债，须另开一单；否则现在这条「UI 判据」对真实首屏零保护。

## 四 · 收尾建议（不阻塞本单）

1. **另开一单重写 `check-ui.mjs`**：改成打 `index.html` + `app.js` 的新壳，保留原有四个探针的语义（气泡、DSH 折叠、档案栏、桩 API 命中）。
2. **Enter 被一律拦掉**（连倒计时结束后也不触发）：派单只要求「倒计时期间 Enter 不触发」，现在永不走 Enter。不影响验收，但和常见键盘习惯不一致，下次改动可放行 ready 态。
3. **Esc 监听挂在弹窗根节点**：正常路径（焦点被移进弹窗、Tab 锁在弹窗内）可用；若日后有外部脚本把焦点挪出去，Esc 会失效。可考虑挂 `document` 级并判 `state.riskConfirmOpen`。

## 五 · 交付物路径

- 执行报告：`team/REPORT-personality-risk-20261206.md`
- 执行方截图（8 张，含移动端）：`_tmp/personality-risk-*.png`
- 我的独立验收截图（4 张）：`_tmp/lead-verify/shots/A3-risk-banner-step4.png`、`A4-risk-banner-step6.png`、`A5-modal-countdown.png`、`A5-modal-ready.png`
- 我的验收探针：`_tmp/lead-verify/verify.mjs`（复跑：`node _tmp/lead-verify/verify.mjs`）
- check-ui 改前／改后原始输出：`_tmp/lead-verify/checkui-baseline.txt`、`checkui-current.txt`
