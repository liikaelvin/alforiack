# mobile-render-check —— 渲染级机检（交付与读数）

判据（动手前冻结，逐字）：① 全文 `**` 命中 ＝ 0（含内嵌 `<script>` 的注释）；② 内部记号命中数（`task-` ／ `团队构造` ／ `spec-`，词表冻结）**只报数＋出处，不设阈值**。

## 一、交付物与指纹（sha256，本报告写作时刻）

| 文件 | 行 | sha256 |
|---|---|---|
| `app/selfcheck/check-mobile-render.mjs` | 53 | `c3e3ae92b183c954be9c3399bc480c5bb1a6a73101fa577b5a96130052a99db7` |
| `_tmp/mobile-render/mobile-page.html`（渲染留档，14206 字符／18196 字节） | — | `ff87445063bf420e356174e34bdbad6fd62c811dcc8e1066987a290eb6d75eee` |
| `app/dist/adapters/ui-api-mobile.js`（被渲染的构建产物） | — | `57f6350e92f22fc744697bb63284d6d4fdd84092d388a7c95a2d8b1049c806e6` |

**渲染口径**：真页＝**已构建产物** `app/dist/adapters/ui-api-mobile.js` 的 `mobilePageHtml(config)`；`GET /mobile` 的 handler 就是 `() => mobilePageHtml(config)`（`app/src/adapters/ui-api-mobile.ts:50`），故本检取的即是该路由实际吐出的文档（`config` 只影响第 108 行「服务：…」一行，与两项读数无关）。**不读源码文本、不扫字面量**——数的是整页字符串，标签／字面量／注释一视同仁。

## 二、运行证据（命令逐字 + 退出码 + 尾部）

```
$ "$n" app/selfcheck/check-mobile-render.mjs ; echo "exit=$?"
[OK ] PC 真页去掉全部 ** ⇒ PASS（期望 PASS；stars=0）
[OK ] NC1 正文注入 <p>注入**哨兵</p> ⇒ FAIL（期望 FAIL；stars=1）
[OK ] NC2 script 块注释注入哨兵 ⇒ FAIL（期望 FAIL；stars=1）

[读数] 来源 dist 渲染 · 字符 14206 · 字节 18196 · sha256 ff87445063bf420e356174e34bdbad6fd62c811dcc8e1066987a290eb6d75eee
[读数] ① 全文 ** ＝ 0（判据 0）⇒ PASS ｜ ② 内部记号：task-=7 · 团队构造=3 · spec-=1
[判定] PASS
exit=0
```

`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。前置不满足（读不到 dist）时退 2；`--html <文件>` 可对留档复算。

## 三、负控制（不报错则本检无效）

| 编号 | 样本 | 期望 | 实测 |
|---|---|---|---|
| PC（正样本） | 真页去掉全部 `**` | PASS | **PASS**（stars=0）—— 证明本检能通过，不是恒红 |
| NC1 | 干净样本 ＋ 正文 `<p>注入**哨兵</p>` | FAIL | **FAIL**（stars=1） |
| NC2 | 干净样本 ＋ `<script>/* 注入**哨兵 */</script>`（**老检查的绕过位置**） | FAIL | **FAIL**（stars=1） |

三条均按期望报出，故本检有效。NC2 是这次缺陷的复现位：老检查只扫字符串字面量，`<script>` 里的 `/* … */` 注释整段漏掉。

## 四、当前读数（判据②内部记号，逐条出处，取自同一份留档）

- `task-` ＝ **7**（出处例：`/* ★ 可见失败面（task-156）…*/`、`/* ★ 两份测试样例档案（task-160…）*/`、`/* ★ 世界·场景（S1b）：task-164… */`、`/* ★ 连接地址（task-c2-mobile…）*/`，另可见文本 `<p class="hint">*（task-c2-mobile 新增 · 设计件 §1 备用地址）*…`）
- `团队构造` ＝ **3**（其中 1 处是**按设计必须出现**的样例标注 `测试样例（团队构造，非文档所载）`；另 2 处在内嵌脚本注释／字面量里）
- `spec-` ＝ **1**（可见文本 `<p class="hint">四步顺序照 \`team/spec-ui.md\` §3 C7（冻结件 T-236）…`）

判据②按字面**只报数**，不设阈值：以上 11 处不影响 ① 的 PASS，但属**内部记号外泄客户端**的同族问题，供 Lead 判读（不在本单写域内，未动）。

## 五、结论与风险（三态）

- **通过**（就本单判据）：`**` ＝ 0；负控制 PC/NC1/NC2 全部按期望；报告与检件均已落盘。
- **时点说明**：本读数取自 2026-10-17 12:08 前后那次构建（`ui-api-mobile.ts` 12:07:44 改动、dist 12:07:47 重出）。此前同一次实跑曾为 19 处 `**`（12:07:15 实测），现为 0——即 ① 的绿是**当前 dist** 的读数，指纹见第一节；dist 若再变，须重跑本检。
- **未登记**：`check-all.mjs` 未纳入本件（本单写域仅限新建检件），是否入 `check-all` 由 Lead 定。
- **未核**：真 HTTP 起服务后 `GET /mobile` 的字节级一致性未另证（本检走同一 handler 函数，非网络路径）。
