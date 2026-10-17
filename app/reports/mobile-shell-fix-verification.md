# 独立复核报告：手机壳修复（task-156 产物）—— task-158

**判据冻结版＝ Lead 动手前冻结的 ①–⑨（`task-158`）**；被检七件指纹（开单核对 ＝ 逐件比对）：
| 被检件 | 冻结值（前 17） | 开工实测 | 收尾实测 |
|---|---|---|---|
| `app/src/adapters/ui-api-mobile.ts` | `5fa07677866a103bc` | ✓ | ✓ |
| `app/src/adapters/ui-api.ts` | `4f738d536d1955913` | **✓** | **`d19de15ac58e368b1…`✗（mtime 20:21:02）** |
| `app/src/adapters/local-service.ts` | `7adbaddd2bd31381d` | ✓ | ✓ |
| `phone/apk-src/assets/www/index.html` | `654a7ac260f6f64b0` | ✓ | ✓ |
| `app/selfcheck/check-apk-build.mjs` | `f8746db4053fd626d` | ✓ | ✓ |
| `phone/README.md` | `524bb6ae25ee51f27` | ✓ | ✓ |
| `phone/out/rolesim-v0-debug.apk` | `fde213886211de5ae` | ✓ | ✓（mtime 20:18:22 未动） |

## 0 · ⚠️ 结论行：**第 20 条触发 ⇒ 本版「无法判定」**

**`app/src/adapters/ui-api.ts` 在核验窗口内被改写**（`4f738d53…` → `d19de15a…`，mtime **20:21:02**）；改写内容含 **`task-159`：`/mobile` 不在这里挂——它属"唯一权威组合" `ui-api-all.ts` 的 mobile 组**（`ui-api.ts` L182）。
⇒ **按第 20 条，本单整体记「无法判定」**并**立即上报**；下列逐条读数**只作窗口内部分证据**（另六件未变，故其读数仍在其自身指纹上成立）。**`phone/out/**` 未被改写**（`check-apk-build` 正确地只写 `phone/out-check/`）。

| 判据 | 三态 | 原样读数（解析数） |
|---|---|---|
| ① `GET /mobile` ⇒ 200＋手机页标记 | **通过（组件级）** | 实起服务（含 `buildMobileRoutes`）**免鉴权**实测 `status=200`、body=**5819** 字符、含手机页标记=true |
| ② 手机页 API 全同源相对路径 | **通过** | 剔注释后 **6335** 字符；**绝对基址命中=[]**；fetch 首参=`path`（唯一 `http://` 在**注释** L10） |
| ③ 薄壳页无 `fetch(`／无 `type="module"` | **通过** | 解析数=2026 字符；fetch(=**0**；`type="module"`=**0**；`location.href` 导航=有（其 `http://` 是**运行时拼导航 URL**，非 API 基址） |
| ④ 两页都有可见失败面 | **通过** | 手机页 onerror/rejection=✓ 状态区=✓；薄壳页 onerror/rejection=✓ 状态区=✓ |
| ⑤ APK 分层 | **通过** | 总=**9**／**载荷=6**／信封=3；**`.bak`=0**；**反斜杠=0**；内嵌 `client.js=ba26db028d✓`／`transport-fetch.js=922ad2ff32✓` |
| ⑥ 既有两条检查复算 | **通过** | `check-apk-build`＝**10/10**（自报 `APK=16995 B；载荷条目=6；总条目=9`）＋**6 条负控制全"有效"**；`check-mobile-client`＝**5/5**＋**2 条负控制全"有效"** |
| ⑦ 三条新负控制真报错 | **通过（附权重说明）** | NC-1 薄壳塞 `fetch(` ⇒ **③ FAIL**；NC-2 手机页绝对基址 ⇒ **② FAIL**；NC-3 去掉 `window.onerror` ⇒ **④ FAIL** |
| ⑧ 三态＋解析数＋推读/实跑 | **通过** | 每步带解析数；**无推读** |
| ⑨ `/mobile` 只回静态 UI 文档 | **不通过（按字面词表）／通过（按"无凭据值"意图）** | 实跑响应体扫 5 词 ⇒ **命中 4**：`sessionToken`／`x-pairing-code`／`Bearer `／`hosts`。**语境（原样行）**：L111 `common=[…'hosts'…]`（渲染键名数组）／L136 `headers.authorization='Bearer '+token`／L156 `'x-pairing-code': code`／L157–158 读 `result.sessionToken` ⇒ **全是客户端"字段名/头名"**；**生成器未注入任何凭据值**（`tok-158`／`pairingCode:` 命中 **0**；仅注入 `config.serviceId`＋`protocolVersion`，L53）。 |

**负控制权重说明**：⑨ 的 NC-4（注入 `sessionToken`）虽仍 FAIL，但**基线本已因 4 处字段名而 FAIL** ⇒ 该 NC 对 ⑨ 的判别力**不独立**，如实登记（同 ⑦ 三条对 ②③④ 的判别力是独立的）。

## 1 · 登记与照实记

- **免鉴权路由现为两条**：`app/src/adapters/local-service.ts` **L32** `UNAUTH_ROUTES = ['GET /pair/qr', 'GET /mobile']` ⇒ **与 Lead 口径一致**（**Lead 已批准**：手机配对前必须能打开界面；两条均只读、无凭据；**再加第三条须走裁定**）。
- **真机验证由所有者执行**（本单只做机检＋结构验证）。**「WebView 对 `file://` 模块脚本的拦截」在无真机时不能当已证结论——只能标「假设」**（照实记录）。

## 2 · 仪器自修登记（T-036）

- **本单未发现新的仪器缺陷**（②的注释剔除、③的薄壳/手机页区分、⑤的载荷-信封分层首轮即按口径实现）。既有纪律：**缺输入判「无效」**、**每步断解析数>0**、**字段口径以实读为准**。

## 3 · 效力边界与纪律

- **边界**：**本单整体「无法判定」**（`ui-api.ts` 窗口内被改写，第 20 条）；① 的"挂载位置"尤其受 `task-159` 影响 ⇒ 必须以 `ui-api-all.ts` 为权威组合**重跑**。
- **未做／未核**：**未改 `app/src/**`、未改 `phone/**`、未重建**（`check-apk-build` 只写 `phone/out-check/`，未动 `phone/out/**`）；临时件只在 `app/verify/**` 与 `%TEMP%`；未改判据（I-001）。
- **write-log（17b 单写者）**：**本单不自行追加**；登记内容另发 Lead／archivist-2。
- **输出纪律**：只给数字／指纹／行号／原样输出行。
