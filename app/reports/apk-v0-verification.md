# 独立复核报告：第一个 APK（冻结件 v0）—— task-147

**判据冻结版＝ Lead 动手前冻结的 ①–⑥（`task-147`）**；被检件指纹（**开工先自算 ＝ 收尾复核，一致**）：
`.toolchain-phone/apk-build/rolesim-v0-debug.apk`＝**`9b595a210c535ae0383a078dfaedab7fa0810d2aa8d918e6a0f811097a73722d`**（**16995 B**，前 16＝`9b595a210c535ae0` ✓ 与冻结值相符 ⇒ **不停、可继续**）；mtime `2026-10-13 19:59`（窗口内未变）。
**仪器**：`app/verify/check-apk-v0.mjs`（verifier 自建：**自写 ZIP 读取器**，只读被检件）。
**②④ 由命令行实跑**：`aapt2 dump badging`（EXIT=0）／`apksigner verify --print-certs`（EXIT=0），仪器只读其**原样输出文件**。
**推读/实跑（DF-010）**：全部实跑；无推读。**每步断解析数>0**（DF-013）。**未重建、未改动被检件、未碰 `.toolchain-phone/**`**（只读）。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数 |
|---|---|---|
| **① 合法 ZIP＋条目恰 6 且无反斜杠** | **不通过（按字面）** | 合法 ZIP ✓、**无反斜杠** ✓、6 条载荷**全在** ✓；但**条目实为 9 条**：另含 **`META-INF/MANIFEST.MF`／`META-INF/ANDROIDD.SF`／`META-INF/ANDROIDD.RSA`** ⇒ 按"**恰含** 6 条"字面判 **FAIL**（**张力见 §2**） |
| **② 清单** | **通过** | `package=ai.dsh.rolesim`｜`sdkVersion:'24'`｜`targetSdkVersion:'34'`｜`uses-permission INTERNET` |
| **③ classes.dex 非空且含 MainActivity** | **通过** | 方法＝**对 dex 原始字节做 UTF-8 字节串检索**（不用 dexdump）；解压后 **2100 B**（>0）；`'MainActivity'` **首现偏移 953** |
| **④ 签名** | **通过** | `apksigner verify --print-certs` **EXIT=0**；`Signer #1 certificate DN: CN=Android Debug, O=Android, C=US`（**调试证书**） |
| **⑤ 内嵌客户端逐字节一致** | **通过** | `client.js: apk=80ff9ce72a7b disk=80ff9ce72a7b ✓`｜`transport-fetch.js: apk=922ad2ff3284 disk=922ad2ff3284 ✓` |
| **⑥ 两条负控制真报错** | **通过** | 见 §3（NC-A ⇒ ① FAIL；NC-B ⇒ ⑤ FAIL） |

**判定数：通过 4／不通过 1（①，按字面）／无法判定 0；负控制 2/2 真报错。**

## 1 · ① 的完整条目清单（判据张力的事实基础）

```
解析数=9｜条目=[AndroidManifest.xml, resources.arsc, assets/www/client.js, assets/www/index.html,
  assets/www/transport-fetch.js, classes.dex, META-INF/ANDROIDD.SF, META-INF/ANDROIDD.RSA, META-INF/MANIFEST.MF]
反斜杠条目=[]（0 条）
```

## 2 · ⚠️ 判据张力（须 Lead 裁定；**我未自行放宽**）

- **事实**：多出的 3 条**全部是 v1（JAR）签名信封** `META-INF/*`；而 **④ 要求 `apksigner verify` 通过**。
- **张力**：**任何已签名 APK 都必然带 `META-INF/*`** ⇒ 「条目**恰含** 6 条」与「签名通过」**不可能同时成立**。
- **两种读法（我都列出，不替 Lead 选）**：
  - **(字面)**「恰 6 条」⇒ **① FAIL**（本报告采用的判定）。
  - **(意图)**「**必须含**这 6 条载荷、**无反斜杠**、且**无其它载荷条目**（**签名信封 `META-INF/*` 除外**）」⇒ 本件 **① PASS**（6 条齐、反斜杠 0、另 3 条全是签名信封）。
- **若裁为"意图"读法，请在冻结账里写明**——否则下一份经 v2 签名的 APK（`META-INF` 条目名不同）会再次撞同一处。

## 3 · 负控制（2/2 真报错）＋ 正样本

> 负控制样本＝**我自建的最小 ZIP**（自写 writer，**不触碰被检 APK**），位于 `app/verify/out/apk-147-nc/`。

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| **NC-A 反斜杠条目** | `nc-a-backslash.apk`（`assets/` 路径全改 `\`） | ① 必 FAIL | **① FAIL**：`反斜杠条目=["assets\www\index.html","assets\www\client.js","assets\www\transport-fetch.js"]`（连带 ⑤ 因条目名不再匹配而 FAIL）⇒ exit=1 |
| **NC-B client.js 改一字节** | `nc-b-clientbyte.apk`（翻转 client.js 首字节） | ⑤ 必 FAIL | **⑤ FAIL**：`client.js: apk=7a3157668f3b disk=80ff9ce72a7b ✗` ⇒ exit=1 |
| **正样本（R-035）** | 真 APK ＋ 两支工具实跑输出 | ②③④⑤ 全过 | `[summary] mode=real 项=5 PASS=4 FAIL=1`（唯一 FAIL ＝ ① 的字面张力） |

## 4 · 仪器自修登记（T-036）

- **本单未发现新的仪器缺陷**（自写 ZIP 读取器首轮即正确解析 9 条并正确抓出反斜杠／字节差异）。既有纪律照旧：**缺输入判「无效」**、**每步断解析数>0**、**字段以实读为准**。

## 5 · 效力边界与纪律

- **边界**：本报告**只对被检 APK 的 `9b595a21…` 指纹成立**；该件若变即须按 R-020 重跑（**本单窗口内未变**：开工＝收尾同值、mtime 19:59）。
- **未做／未核**：**未重建**、**未改动被检件**、**未碰 `.toolchain-phone/**` 任何文件**（只读该 APK 与 SDK 工具）、未改 `app/**` 产品代码、未改判据（I-001）。
- **证据表口径**（采纳 task-132 建议）：以**符号名/条目名为主**；本文所引**行号仅作提示、会随时间过期**。
- **write-log（17b 单写者）**：**本单不自行追加**；登记内容另发 Lead／archivist-2 代写。
- **分账**：不回改 task-129／133／135 的结论。
- **输出纪律**：只给数字／指纹／原样输出行（每项 ≤3 行）。
