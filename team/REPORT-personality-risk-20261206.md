# 执行报告 · 建档性格风险提示（UI 两层）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PERSONALITY-RISK-20261206` |
| 派单 | Lead |
| 执行 | `ui-builder`（子代理，Lead 派单；Lead 独立验收） |
| 日期 | 2026-12-06 |
| 提交 | `e00377a5e9b39551804e713e3ea680a21746ff6e feat(ui): 建档风险提示＋确认弹窗，轴刻度提交前对齐 −100…100` |
| 结论 | **A1–A8、A10 全过；A9 未过（改前基线就是红的，原因与本单无关，详见 §二 A9）；其余按单执行，未扩范围** |

---

## 一 · 做了什么（一句话清单）

1. `team/ui/app.js`：新增 `backendAxisValue/backendAxes`，只在 `createArchive()` 构造 `api.profile` 载荷时把滑条 −3…+3 映射到后端 −100…100（+3→100、+2→67、+1→33，负向对称）；`classBits()`、`poleTexts()`、风险判定仍读本地 ±3。
2. `team/ui/app.js`：新增风险判定 `riskActive()`（仅 `P1===3 && P2===3`）、`RISK_CONFIRM_SECONDS = 5`（代码常量＋注释）与 `riskAcknowledged` 同一次建档标记。
3. `team/ui/app.js`：第 4 步起在 `.onboard-top` 与 `.onboard-main` 之间插 `#risk-banner`（`syncRiskHints()` 在 `render()`／`renderOnboardContent()`／拖轴时同步，条件消失即删），并给 P1／P2 两行加 `.risk`。
4. `team/ui/app.js`：第 6 步 `#step-next` 在风险成立且本次未确认时开独立 `.modal-root` 风险弹窗（自带状态；`closeModal()` 未动）：5 秒倒计时、主按钮 disabled、`aria-live`、焦点锁／Tab 循环、Esc／返回修改不建档、点外不关闭、Enter 不触发；确认后才 `createArchive()`。
5. `team/ui/app.js`：`resetForm()` 与「拖任一轴」都复位 `riskAcknowledged`（重入重新计时）。
6. `team/ui/styles.css`：`.risk-banner`、`.axis.risk`、风险弹窗文案与倒计时（含 `.risk-count` 的 aria 隐藏样式），≤600px 不溢出；未改既有 token 与其它组件样式。

改动面：`team/ui/app.js +157/−2`、`team/ui/styles.css +25/−0`；`product/**` 只由 `build-product.mjs` 镜像，未手改。

---

## 二 · 验收证据（A1–A10）

### A1 轴刻度：+3→100、+2→67、+1→33（负向对称）

页面内跑**真实函数** `backendAxisValue`（headless Edge + 桩服务，`_tmp/personality-risk/drive.mjs`）：

```
backendAxisValue 表：[[-3,-100],[-2,-67],[-1,-33],[0,0],[1,33],[2,67],[3,100]]
OK  A1 映射 −3→−100、−2→−67、−1→−33、+1→33、+2→67、+3→100
```

抓包（桩服务把 `POST /init/profile` body 原样落文件，轴全同档建三次）：

```
全 +3 档 body.axes：S1=100 S2=100 S3=100 S4=100 S5=100 S6=100 S7=100 S8=100 P1=100 P2=100 P3=100 P4=100 P5=100
全 +2 档 body.axes：S1=67 S2=67 S3=67 S4=67 S5=67 S6=67 S7=67 S8=67 P1=67 P2=67 P3=67 P4=67 P5=67
全 +1 档 body.axes：S1=33 S2=33 S3=33 S4=33 S5=33 S6=33 S7=33 S8=33 P1=33 P2=33 P3=33 P4=33 P5=33
```

原始 body 文件（绝对路径）：

- `C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-profile-body-all3.json`
- `C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-profile-body-all2.json`
- `C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-profile-body-all1.json`

### A2 全 +3 档与全 +1 档的 `resting` 有可复现差异

直接调 `app/dist/adapters/init-profile.js:profileOf`（S1–S8 全 100；P1–P5 一档 100、一档 33）：

```
┌─────────┬──────────────────┬──────────────────────┬──────────────────────┬───────────┐
│ (index) │ id               │ 全+3(100)            │ 全+1(33)             │ diff      │
├─────────┼──────────────────┼──────────────────────┼──────────────────────┼───────────┤
│ 0       │ 'emo_joy'        │ 0.25994              │ 0.2981702            │ -0.03823  │
│ 1       │ 'emo_sadness'    │ 0.24582999999999997  │ 0.21612889999999998  │ 0.029701  │
│ 2       │ 'emo_acceptance' │ 0.11485499999999998  │ 0.17290714999999998  │ -0.058052 │
│ 3       │ 'emo_disgust'    │ 0.0294               │ 0.023102             │ 0.006298  │
│ 4       │ 'emo_fear'       │ 0.21127999999999997  │ 0.17156239999999998  │ 0.039718  │
│ 5       │ 'emo_anger'      │ 0.031200000000000002 │ 0.023696000000000002 │ 0.007504  │
│ 6       │ 'emo_surprise'   │ 0.15717              │ 0.18687109999999998  │ -0.029701 │
│ 7       │ 'emo_relief'     │ 0.275                │ 0.42574999999999996  │ -0.15075  │
│ 8       │ 'emo_approach'   │ 0.29424999999999996  │ 0.27632749999999995  │ 0.017923  │
│ 9       │ 'emo_distance'   │ 0.20056              │ 0.2122448            │ -0.011685 │
└─────────┴──────────────────┴──────────────────────┴──────────────────────┴───────────┘
classId(全右)=RRRRRRRR
resting 有差异的维（10/10）：emo_joy、emo_sadness、emo_acceptance、emo_disgust、emo_fear、emo_anger、emo_surprise、emo_relief、emo_approach、emo_distance
A2 RESULT: PASS（两档静息不是同一个数）
```

原始输出：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-a2.txt`

### A3 横幅：`P1=+3 && P2=+3` 出现；`P1=+3 && P2=+2` 不出现

DOM 断言（headless，预置草稿 step 4）：

```
step4(risk)：{"step":"第 4/6","banner":true,
 "bannerText":"当前角色性格风险值较高，请谨慎设置。\n\n「易感度」和「恢复速度」都在最极端的一端：她会被推得最猛、回落最慢。",
 "riskP1":true,"riskP2":true}
OK  A3 P1=+3 && P2=+3 ⇒ #risk-banner 出现
OK  A3 横幅主行文案逐字一致
OK  A3 横幅副行文案逐字一致
OK  A3 P1／P2 两行带 risk 类｜P1=true P2=true

step4(P2=+2)：{"step":"第 4/6","banner":false,"riskP1":false,"riskP2":false}
OK  A3 P1=+3 && P2=+2 ⇒ 横幅不出现
OK  A3 条件不满足 ⇒ risk 高亮同步消失
OK  A3 拖回 +3 ⇒ 横幅即时回来
```

截图（绝对路径）：

- 出现：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-step4-banner.png`
- 不出现：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-step4-no-banner.png`

### A4 横幅从 step 4 粘到 step 6；改回去消失

```
step6(risk)：{"step":"第 6/6","banner":true, ...}
OK  A4 横幅粘到 step 6（第 6/6 步仍在）
```

截图：

- step 4：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-step4-banner.png`
- step 6：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-step6-banner.png`
- 拖回 P2=+2 后消失：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-step4-no-banner.png`

### A5 确认弹窗：5 秒内 disabled、倒计时可见、5 秒后可点

时序读数（真实计时，非虚拟时间）：

```
弹窗 1.1s：{"modal":true,"okDisabled":true,"okText":"我已知晓（4）",
 "liveText":"还可以继续：4 秒后可以确认","active":"risk-confirm"}
OK  A5 倒计时中主按钮 disabled｜text=我已知晓（4）
OK  A5 倒计时用 aria-live 播报｜还可以继续：4 秒后可以确认

弹窗 5.7s：{"modal":true,"okDisabled":false,"okText":"我已知晓，继续建档",
 "liveText":"现在可以继续建档"}
OK  A5 5 秒后主按钮可点
OK  A5 5 秒后按钮文案＝我已知晓，继续建档
OK  A5 点主按钮后真的走建档（POST /init/profile 收到 1 次）
```

截图：

- 倒计时中：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-modal-countdown.png`
- 5 秒后可点：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-modal-ready.png`

### A6 Esc／返回修改＝不建档；重入重新计时；焦点锁／Enter／点外不关

DOM 断言：

```
OK  A6 弹窗打开时焦点在弹窗内｜risk-confirm
OK  A6 Tab 把焦点锁到「返回修改」｜risk-confirm-back
OK  A6 Enter 不触发（弹窗仍在、未建档）｜modal=true calls=0
OK  A6 点弹窗外不关闭
Esc 后：{"step":"第 6/6","modal":false,"modalRoot":false,...}
OK  A6 Esc＝关弹窗、不建档、停在 step 6
重入瞬间：{"step":"第 6/6","modal":true,"okDisabled":true,"okText":"我已知晓（5）"}
OK  A6 重入重新计时（按钮回到 5 秒档）
OK  A6 返回修改＝关弹窗、不建档、停在 step 6
OK  A6 等完 5 秒后主按钮再建档成功｜calls=1
```

截图（Esc 后停在 step 6、弹窗已消失）：

`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-esc-closed.png`

补证「同一次建档确认过就不再弹」（桩服务故意让第一次 `/init/profile` 失败一次）：

```
第一次确认后建档失败：{"step":"第 6/6","modal":false} calls=1
OK  A6b 建档失败停在第 6 步（弹窗已关）
同一次建档重试：{"step":null,"banner":false,"modal":false,"screen":"chat"} calls=2
OK  A6b 再点确认开始不再弹（同一次建档只确认一次）
```

### A7 无风险（P1=+3 && P2=+2）点确认 ⇒ 不弹窗，直接建档

```
无风险点击后：{"step":null,"banner":false,"modal":false,"screen":"chat"}
OK  A7 没有弹窗节点（#risk-confirm 不存在）
OK  A7 直接写了 /init/profile｜calls=1
A7 body.axes：P1=100 P2=67 S1=33
OK  A7 无风险档也按新刻度提交（P1=100、P2=67）
```

提交 body：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-a7-profile-body.json`

### A8 `build-product.mjs` 成功；`cmp` = SAME

原始输出（关键行）：

```
[1/10] tsc 绿
[2/10] 行号清单已写
[3/10] 必需件齐（data 6 件 ＋ prompts 5 件）
[6/10] ui：9 件（只拷页面／tokens／组件稿，不拷 _render／_snap／文档）
[9/10] runtime：保留（未加 --fresh ⇒ 不动她的档案；现有 6 个状态件）
[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）
[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。
```

（未加 `--fresh`。）

```
A8 app.js SAME
A8 styles.css SAME
```

### A9 `node app/scripts/check-ui.mjs` —— **未过（改前基线即红，与本单无关）**

改后原始输出：

```
② chat 页首屏（/chat/log → 气泡）
  RED 页面渲染出来了（DOM 非空）｜len=160 ... "text":"not found" ...
  RED P1 他那句在｜staticHits=/chat.html,/favicon.ico
  ...
③ 外壳页（档案栏入口）
  RED 外壳页渲染出来了｜... "text":"not found" ...
RESULT: UI CHECK FAIL(10)
```

改前基线（**未改任何代码时**先跑了一次，同样落在这里）：`RESULT: UI CHECK FAIL(10)`；首条红完全相同（`/chat.html` → not found），不是本单引入。

结构性原因（原始证据）：

```
$ grep -n "chat.html\|app.html" app/scripts/check-ui.mjs
132:    const file = path.join(UI_DIR, clean === '' ? 'app.html' : clean);
331:    const chat = await dumpDom(browser, `${uiBase}/chat.html?api=...`)
342:    ... `${uiBase}/chat.html?api=...` ...
361:    const shell = await dumpDom(browser, `${uiBase}/app.html?api=...`)

$ ls product/ui
api.js  app.js  components-glass.html  debug.html  design-tokens.css  dev.html
dsw-tokens.css  index.html  styles.css        # 无 chat.html / app.html

$ git log -1 --format='%h %ad' --date=iso -- app/scripts/check-ui.mjs
247df49 2026-12-01 18:44:30 +0800     # 页面壳在 2026-12-05 已重写（d2bec09）
```

即：`check-ui.mjs` 仍在测 2026-12-01 之前的 `chat.html`／`app.html` 旧壳，而这两个文件在 12-05 的 UI 重写里已不存在 ⇒ 无论本单改不改都红。本单**未改 `app/scripts/check-ui.mjs`**（允许改动面只有两个 UI 文件），也未把这条红算作「首屏没被改坏」的通过证据；新的首屏在本单驱动器里另有截图与 DOM 断言（见 A3–A7、移动端两图）。

### A10 `git show --stat HEAD` 只有两个 UI 文件

```
commit e00377a5e9b39551804e713e3ea680a21746ff6e
Author: Lead <lead@local>
Date:   Sun Dec 6 15:59:12 2026 +0800

    feat(ui): 建档风险提示＋确认弹窗，轴刻度提交前对齐 −100…100

 team/ui/app.js     | 157 ++++++++++++++++++++++++++++++++++++++++++++++++++++-
 team/ui/styles.css |  25 +++++++++
 2 files changed, 180 insertions(+), 2 deletions(-)
```

---

## 三 · 反作弊自查（B1–B5）

| # | 判据 | 结论 | 证据 |
|---|---|---|---|
| B1 | `app/src/**` 0 行 diff | 通过 | `git diff --stat HEAD^ HEAD -- app/src` ⇒ 空输出（0 行） |
| B2 | 没有新增数据件／配置／阈值 | 通过 | `git show --stat HEAD` 只有两个 UI 文件；5 秒与判据都是 `team/ui/app.js` 里的常量＋注释（`RISK_CONFIRM_SECONDS`／`riskActive`），无新 JSON／配置 |
| B3 | 没有冲击模拟／第二套风险公式 | 通过 | `riskActive = () => state.axes.P1 === 3 && state.axes.P2 === 3`（单行滑条判据）；无第二套公式、无 ratio／阈值表 |
| B4 | 没改写入顺序、没新增写口 | 通过 | `createArchive()` 的 profile → archive → compile → confirm 顺序未动；唯一改动是把 `axes` 载荷换成 `backendAxes()`，写入口数量不变 |
| B5 | 既有档案数值未被动过 | 通过 | 未对真实 runtime 发起任何 `/init/*` 写（UI 证据全部走桩服务）；`build-product` 未加 `--fresh`，日志「runtime：保留（现有 6 个状态件）」；`product/archives/index.json` 仍为 12-05 的 `current:null / list:[]` |

移动端（≤600px）补充证据：390×844 下横幅 `scrollWidth=390`、`bannerRight=378`；弹窗 `modalRight=366`、`okRight=343`，均无横向溢出：

- `C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-mobile-step4.png`
- `C:\Users\lenovo\Documents\deepseek-harness\default-workspace\_tmp\personality-risk-mobile-modal.png`

驱动器末行：`RESULT: UI RISK CHECK PASS`（A1 三档抓包、A3、A4、A5、A6、A6b、A7、移动端全部 OK）。

---

## 四 · 副作用与边界

1. **副作用（照派单要写进报告）**：修完轴刻度后**新建角色**的性格会明显变强（+3 真正到 100，这是设计值）；**既有档案不受影响**（已落盘的值不动）。
2. **零后端改动**：未动 `app/src/**`、未动 `/init/*` 行为、未动 core 数值链。
3. **未新增数据件／阈值**：5 秒是 UX 常量（代码＋注释），判据就是滑条最后一档。
4. **`product/**` 只由 `build-product.mjs` 生成**，没有手改；`team/ui` 只改 `app.js`／`styles.css` 两个文件。
5. **已知不一致（派单 §附，本单不修，如实登记）**：`adapters/init-profile.ts:profileOf` 的静息走旧 `restingOf(bits)`，运行时 `adapters/preset-feed.ts` 走 `restingFromAxes`（2026-12-05 切表）。实测全右极端档 `emo_sadness` 0.246 vs 0.613、`emo_relief` 0.275 vs 0.03 —— 建档预览与运行时不是同一份静息。**本单未修、未扩范围**，建议另开一单；本功能的风险判定不依赖静息，不受影响。
6. **A9 未过**（原因见 §二 A9）：属于既有测试脚本与 12-05 新 UI 壳脱节，不是本单改动导致；本单未越界改 `app/scripts/**`。

---

## 五 · 复跑方式

```bash
export PATH="/c/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"

# 轴刻度 + 风险提示 UI 证据（静态 product/ui + 桩 API + headless Edge；截图写 _tmp/）
node _tmp/personality-risk/drive.mjs

# A2 静息对照（直接调 dist 的 profileOf）
node _tmp/personality-risk/a2.mjs

# 成品同步 + 首屏门禁（A8 / A9）
node app/scripts/build-product.mjs
cmp team/ui/app.js product/ui/app.js
cmp team/ui/styles.css product/ui/styles.css
node app/scripts/check-ui.mjs        # 本单改前基线即 FAIL(10)，见 §二 A9
```

---

## 六 · 回滚

```bash
git checkout e00377a^ -- team/ui/app.js team/ui/styles.css
node app/scripts/build-product.mjs
```

---

执行：`ui-builder`（子代理，Lead 派单；Lead 独立验收）
