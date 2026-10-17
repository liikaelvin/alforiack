# `phone/` —— 手机端**可打包化**构建（无 Gradle；`task-148`）

**一句话**：本目录把"**不用 Gradle** 手工出一个可安装的 debug APK"这条流程**收编成工作区内可重复的构建**（Lead 原先的临时脚本散在 `%TEMP%`，已不再需要）。

---

## 1 · 一命令构建

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File phone/build-apk.ps1
# 或（有 pwsh 7 时同样可用）：
pwsh -NoProfile -File phone/build-apk.ps1
# 可选：-OutDir <dir>（默认 phone/out）
```

**产物**：`phone/out/rolesim-v0-debug.apk`（**调试签名**；中间件在 `phone/out/work/`）。
**失败行为**：**任一步失败即停**，并打印**失败在哪一步＋工具退出码**（脚本里每一步都有名字）。

> ⚠️ **红线（`task-148` 第 20 条）**：**`.toolchain-phone/apk-build/**` 是别人正在复核的冻结产物区** ⇒ **只读、不写、不覆盖**。本构建**产物一律写 `phone/out/`**，**从不写进 `.toolchain-phone/`**。

## 2 · 工具链从哪来（**自包含，未改系统**）

| 件 | 位置 | 说明 |
|---|---|---|
| JDK | `.toolchain-phone/jdk17.0.20_12` | **Amazon Corretto 17.0.20**（只按路径调用） |
| build-tools | `.toolchain-phone/android-sdk/build-tools/34.0.0` | **34.0.0**：`aapt2`／`d8`／`zipalign`／`apksigner` |
| platform | `.toolchain-phone/android-sdk/platforms/android-34/android.jar` | **android-34** |

- **不装任何东西**：不在系统 PATH／注册表／`JAVA_HOME` 上留痕；脚本**只在本次进程内**设 `JAVA_HOME` 与 `PATH`（因为 `d8.bat`／`apksigner.bat` 自己要找 `java`）。
- **手工构建链路**：`aapt2 compile` → `aapt2 link` → **`javac -encoding UTF-8`** → `d8` → **手工以正斜杠装 assets ＋ `classes.dex`** → `zipalign -f 4` → `apksigner sign`（调试签名，`debug.keystore` 不存在则 `keytool` 生成）。

## 3 · 为什么不用 Gradle

- 本机**没有 Gradle**，且**装不上**：`GitHub` 与 `services.gradle.org` 在本机**被网络策略挡住**（实测取不到发行包）。
- 所以走**手工链路**：**只用 build-tools ＋ JDK**（都在 `.toolchain-phone/` 里，自包含）⇒ **离线可复现**。
- 代价（照实）：**没有增量构建、没有依赖管理、没有 AAB／多 ABI**；本 v0 的壳只有一个 WebView，**不需要**这些。

## 4 · 目录

```
phone/
  build-apk.ps1      # 构建脚本（上面那条命令）
  apk-src/           # 收编自 Lead 的临时目录（.toolchain-phone/apk/）
    AndroidManifest.xml
    java/ai/dsh/rolesim/MainActivity.java     # 注释一律 ASCII（含中文会被 javac 按 GBK 读失败）
    res/values/strings.xml
    assets/www/{index.html,client.js,transport-fetch.js}
  out/               # 产物（含 work/ 中间件）——被机检核对
```

**assets 的正斜杠约定**：APK 里的条目名**必须是正斜杠**（`assets/www/client.js`）。
**实测坑**：本机 `aapt2 link -A assets` 会产出**反斜杠条目名**（`assets/www\client.js`）⇒ 所以构建里**assets 改为手工装**（`ZipArchive` + `assets/<相对路径>` 且相对路径里的 `\` 一律换成 `/`）。

## 5 · 已知缺口（照实）

| # | 缺口 | 现状 |
|---|---|---|
| 1 | **正式签名** | **仍成立**（`task-153` 核过：`build-apk.ps1` **L161** 仍是 `apksigner sign`＋**L163** `keytool` 生成 `debug.keystore`（`pass:android`）⇒ 只有**调试签名**）；上架须换正式密钥与流程 |
| 2 | **iOS** | **仍成立**（`task-153` 核过：`phone/` 下**没有任何 iOS 痕迹**——无 `.xcodeproj`／`.ipa`／`Podfile`／`.swift`；本机无 Xcode／无 macOS 工具链） |
| 3 | **商店上架**（Google Play／App Store 的元数据、隐私声明、审核材料） | **仍成立**（`task-153` 核过：无 `.aab`、无 `fastlane`、无上架元数据；`phone/out/` 只有 `rolesim-v0-debug.apk`＋`.idsig`＋`work/`） |
| 4 | ~~**手机客户端缺两条只读方法**~~ ⇒ **已实现** | **R-031 改前→改后（`task-153`）**：**改前**＝「`clients/mobile/client.ts` 目前**没有** `selfDiary()`（`GET /self/diary`）与 `irreversibleNotice()`（`GET /init/irreversible-notice`）——服务端**已有**这两条只读端点，客户端只是还没包」（**原句保留作沿革**）；**改后**＝「**已实现（`task-151`）**：`diary()`→`GET /self/diary`、`irreversibleNotice()`→`GET /init/irreversible-notice`（**两条都是 GET**），`MOBILE_CLIENT_READS` 同步补两条；**两条只读面已写进契约** `team/spec-mobile-client.md` **§3**；**机检** `check-mobile-client` **判据⑤**直接读已编译模块，断言**两条都是 GET 且写集合仍恰 5 条**」**⇒ 本缺口关闭** |

> **口径（必须知道，`task-153` 写入；依据 `task-148`／`task-151` 实测与台账 `T-313`／`T-314`）**：
> **整包 APK 指纹不可复现**——APK 的**签名块含时间戳/随机**，**同一输入两次构建也会得到不同的整包 SHA-256**
> （实测：`task-148` 产物 `b108967f…`、冻结件 `9b595a210c535ae0…`、`task-151` 产物 `d8f22936…`，三者互不相同）。
> ⇒ **任何比对（复核／回归／交接）一律以"解压后的载荷条目"为准**（逐条目解压后逐字节比），
> **不得拿整包哈希当"是否同一份"的判据**（`check-apk-build` 判据 ⑦ 就是这么做的——它按条目比，**不受签名影响**）。

> 另：**手机端"能不能连上"**要看 §`team/spec-mobile-client.md` **§4.1「手机怎么试连」**（一次性可达性验证，**不是**交付形态）。

## 6 · 机检

```powershell
node app/selfcheck/check-apk-build.mjs          # 跑一次构建后八条断言
node app/selfcheck/check-apk-build.mjs --no-build
```

- **构建到自己的独立目录（`task-154`）**：检查**只写 `phone/out-check/`**，**绝不写 `phone/out/`**（后者是**被检产物**所在）。从前它直接构建进 `phone/out/` ⇒ 复核窗口内"**复核者自己**"改写了被检件（`task-152` 因此触发第 20 条、判「**无法判定**」，且**无法归因到某个写者**）——现已修掉。
- **八条断言**：① APK 存在 ② **载荷六条目齐** ③ **无反斜杠条目** ④ 清单字段正确（`aapt2 dump badging`：包名／可启动 Activity／`INTERNET`）⑤ `classes.dex` 非空 ⑥ `apksigner verify` 通过 ⑦ **内嵌 `client.js`／`transport-fetch.js` 与 `app/dist/clients/mobile/**` 逐字节一致**（防"壳里跑的是旧客户端"）⑧ **载荷中无 `*.bak`**（备份不进包）⑨**薄壳页：含 `window.onerror`＋无 `fetch(`＋无 `type="module"`** ⑩**手机页：含 `window.onerror`＋无绝对基址（同源相对路径）**（⑨⑩＝`task-156`）。
- **正文（`task-156`）：手机界面怎么来的（**修法 B**；选了什么／代价／为什么可接受）**
  - **症状（所有者实测）**：装好 APK 后**点"配对"屏幕上毫无变化**；页内**零个** `window.onerror` ⇒ **连报错都看不见**。
  - **根因（分层，`R-006`）**：**能证的证据**＝① 旧内嵌页是 `<script type="module">` ＋ `import { createMobileClient } from './client.js'`（`task-156` 前 `phone/apk-src/assets/www/index.html` **L35–L37**）；② `MainActivity` 用 **`file:///android_asset/www/index.html`** 装载（`MainActivity.java` **L21**）；③ 该页**没有任何 `window.onerror`**。**假设未证实**＝"Android WebView 对 `file://`（opaque origin）**禁止模块脚本**"这一步**我无真机、未实测**（本条按 `R-006` 标"假设未证实"）。
  - **选了什么**：**B——界面由电脑服务提供**。新增**只读未鉴权**路由 **`GET /mobile`**（`app/src/adapters/ui-api-mobile.ts`：返回手机页 HTML；页内 **API 全用同源相对路径**，**不出现任何绝对基址**）；APK 内嵌页改成**薄壳**（只输入电脑地址 → `location.href='http://<addr>/mobile'`；**只导航、无 `fetch`、无 ES module、恒经典 `<script>`**）。
    ⚠️ 由此**免鉴权路由变成两条**：`GET /pair/qr`（配对信息）＋**`GET /mobile`（手机页文档）**；两条都**只读、只回白名单/文档、不含凭据**，且**新增仍须走裁定＋登记**。
  - **代价（照实）**：① 手机**必须能连到电脑**（同局域网）才能看到界面——**离线打不开**；② 需要**两条免鉴权只读路由**；③ APK 与网页**两份呈现代码**必须同步（内嵌 `client.js` 由构建强制同步，见上）。**为什么可接受**：这正是 `C5` 定的形态（**配套 App 连本机服务**），且第 ① 条本来就是产品前提；②③ 都已被机检钉住。
  - **备选 A（未采用）**：`WebViewAssetLoader`（＋mixed-content）或 `setAllowUniversalAccessFromFileURLs`＋经典内联。**代价更高**：前者要改 Android 侧接入与安全取舍（`WebViewAssetLoader` 需 `androidx.webkit` 依赖，而**本机无 Gradle、依赖靠手工装**）；后者**把 `file://` 的通用访问打开**（安全面明显变大）。⇒ **选 B**。
- **条目口径（必须分层，`task-154` ③ 订正）**：**载荷条目（应恰 6）＝`AndroidManifest.xml`／`resources.arsc`／`classes.dex`／`assets/www/{index.html,client.js,transport-fetch.js}`**；**总条目（应恰 9）＝载荷 6 ＋ 签名信封 3**（`META-INF/MANIFEST.MF`／`META-INF/ANDROIDD.SF`／`META-INF/ANDROIDD.RSA`）。
  **R-031 改前→改后**：**改前**（`task-152` 判据里那句）＝「载荷条目含 **11** 条」＝**错**（11 是**总条目**，而且当时还多算了 2 条 `.bak` 与 3 条签名信封）；**改后**＝「**载荷 6／总条目 9**」（修好之后）。
- **六条负控制**（必须真报错）：**反斜杠样本** ⇒ ③ FAIL；**客户端改一字节样本** ⇒ ⑦ FAIL；**载荷里塞一个 `.bak`** ⇒ ⑧ FAIL；**薄壳页塞 `fetch(`** ⇒ ⑨ FAIL；**手机页塞绝对基址** ⇒ ⑩ FAIL；**去掉 `window.onerror`** ⇒ ⑨⑩ FAIL（**防"静默失败"回归**）。
- **备份去哪了（`task-154` ①）**：同步步覆盖前把旧件备份到 **`phone/.bak/`（在 `assets/` 之外）**，并且**装包时排除 `*.bak`** ⇒ **备份仍保留、且绝不进包**。（原实现把 `.bak` 写在 `assets/www/` 里 ⇒ 会被打进 APK，复核实测到两条 `*.bak`。）
- **说明**：该检查**会起子进程**（构建本身离不开工具链）⇒ 总闸 `check-all.mjs` 按"含 `child_process` 者跳过"**跳过**它（**设计如此**）。

## 7 · 本地模型（**测试用路径，非产品默认**；`task-163`）

- **默认仍是 stub**：不带 `--model` 时行为**一字未改**（`node app/dist/cli/turn-local.js --turn "..."` ⇒ `isStub=true`）。
- **测试路径**：`node app/dist/cli/turn-local.js --turn "今天过得怎么样？" --model local` —— 复用既有 `adapters/model-local-endpoint.ts`（`Llm`）与 `adapters/http-post.ts`；**单进程内起停** `E:local-aiuntime\llama-server.exe`（**隐藏窗口**：规约第 19 条），跑完**必停**并核**残留 0**。
- **留档（必须）**：`app/data/turn-local-<stub|local>-<时间戳>.json` ＝ **prompt ＋ rawResponse ＋ usage**（本地实测 `usage={"inputTokens":91,"outputTokens":30}`）。
- **失败必须可见**：模型未起／端点不通 ⇒ **非 0 退出 ＋ 错误文本**；**绝不静默回退成 stub 冒充成功**（机检 ③ 负控制核这条）。
- **机检**：`node app/selfcheck/check-turn-model.mjs --with-local`（① 默认未变 ② 本地一轮＋留档齐＋残留 0 ③ 负控制可见失败；含子进程 ⇒ 总闸按规则跳过）。
