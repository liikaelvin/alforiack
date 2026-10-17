# 独立复核报告：客户端补两条只读面 ＋ 重建 APK（task-151 产物）—— task-152

**判据冻结版＝ Lead 动手前冻结的 ①–⑥（`task-152`）**；被检六件指纹：
| 被检件 | 冻结值（前 17） | 开工实测 | 收尾实测 |
|---|---|---|---|
| `app/src/clients/mobile/client.ts` | `1fb9e751085a53f90` | 同值 ✓ | 同值 ✓ |
| `app/selfcheck/check-mobile-client.mjs` | `3682f379ac40856ab` | 同值 ✓ | 同值 ✓ |
| `phone/build-apk.ps1` | `7a8f3edaa202a97dd` | 同值 ✓ | 同值 ✓ |
| `phone/apk-src/assets/www/client.js` | `ba26db028df016e35` | 同值 ✓ | 同值 ✓ |
| `phone/out/rolesim-v0-debug.apk` | `d8f22936c94a7aeb2`（21240 B） | **同值 ✓** | **`a7dc7aceb47eabb3c81a…`（21240 B，mtime 20:09:48）✗** |
| `team/spec-mobile-client.md` | `28791c9667025fd7e` | 同值 ✓ | 同值 ✓ |

## 0 · ⚠️ 结论行（**第 20 条触发**）

**被检 APK 在核验窗口内被改写**：开工自算＝`d8f22936c94a7aeb28d8…`（**与冻结值一致**）→ 收尾＝`a7dc7aceb47eabb3c81a…`（同 21240 B，mtime **20:09:48**）。
⇒ **按第 20 条，「`phone/out/rolesim-v0-debug.apk` 这一版」记「无法判定」**，并**立即上报**（另五件窗口内未变）。下述载荷级读数**仅作内容层证据**，**不作为该版"通过"的依据**。

| 判据 | 三态 | 原样读数（解析数） |
|---|---|---|
| **① 写集合仍恰 5＋新增两条皆 GET** | **通过** | 客户端 `MOBILE_CLIENT_WRITES`（解析数=5）＝服务端 `WRITE_ACTIONS`（解析数=5）＝`[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]`；新方法定义（解析数=2）＝`[diary→GET /self/diary, irreversibleNotice→GET /init/irreversible-notice]` ⇒ **无新增写方法** |
| **② `MOBILE_CLIENT_READS`＝11 且含两条新读** | **通过** | 客户端读清单（解析数=11）含 `GET /self/diary`、`GET /init/irreversible-notice`（口径：**读清单是客户端声明，不是服务端清单**） |
| **③ APK 载荷／无反斜杠／内嵌一致** | **不通过（两处）** | 见 §1：**载荷实为 8 条（非 11）**，且**含两个 `.bak`**；无反斜杠=0 ✓；内嵌一致 ✓（`client.js=ba26db028df0…`＝冻结的 apk-src 值、`transport-fetch.js=922ad2ff3284…`＝app/dist 值） |
| **④ 既有两条检查复算** | **通过** | `check-mobile-client`＝**5/5 通过**；负控制＝`多一条写入口 ⇒ FAIL（有效）`、`去 token 伪造 200 ⇒ FAIL（有效）`。`check-apk-build`＝**7/7 通过**（其自报 `APK=21240 B；条目=11`）；负控制＝`反斜杠样本 ⇒ FAIL（有效）`、`客户端改一字节 ⇒ FAIL（有效）` |
| **⑤ 同步步 fail-closed** | **通过** | 产品脚本原文四要素（解析数=176 行）：方向 `dist→apk-src`、覆盖前 `.bak`、`源缺失⇒throw`、复制后自比 SHA（行号仅提示：78／89／88／93）。**%TEMP% 副本行为验证**：**源缺失 ⇒ 抛错 `源缺失：…` EXIT=7**；**两源齐 ⇒ 成功 EXIT=0** 并打印两侧 SHA |
| **⑥ 三态＋解析数＋推读/实跑** | **通过** | 全项三态；每步带解析数；无推读 |

## 1 · ③ 的两处实质问题（须裁／须修）

**（1）载荷数口径不符**：Lead 冻结判据写「**载荷条目含 11 条**」，但实测 **总条目=11／载荷=8／签名信封=3**。⇒ `check-apk-build` 自报的「条目=11」是**总数**（含 `META-INF/*`），**不是载荷数**。
**（2）载荷里有两个 `.bak`（真实打包缺陷）**：
```
载荷清单（8）= [AndroidManifest.xml, resources.arsc, assets/www/client.js, assets/www/client.js.bak,
  assets/www/index.html, assets/www/transport-fetch.js, assets/www/transport-fetch.js.bak, classes.dex]
签名信封（3）= [META-INF/ANDROIDD.SF, META-INF/ANDROIDD.RSA, META-INF/MANIFEST.MF]
```
- **成因**：构建 Step 0 的「覆盖前备份」`Copy-Item $to "$to.bak"` 把备份**落在 `assets/www/` 内**，随后装 assets 时**一并打进 APK**。
- **影响**：包里多两个无用的 `.bak`（占体积、且属"不该出厂"的文件）；**不影响 ⑤ 的 fail-closed 性质**（备份本身是设计要求的动作，缺陷只在**落点**）。
- **建议**：把 `.bak` 落到 assets 之外（或打包时排除 `*.bak`）。

## 2 · 口径（照任务要求核实）

- **整包 APK 指纹不可复现**：签名含时间戳 ⇒ **比对应以解压后载荷条目为准**（本报告即按此给出载荷级读数）；因此**整包指纹一致不能作为判据**，同理**整包不一致也不单独构成内容漂移**——**但它构成第 20 条意义上的"被检件被改写"**，故本版记「无法判定」。

## 3 · 仪器自修登记（T-036）

1. **① 首版正则过窄**：`^\s{2}(diary|irreversibleNotice)` 要求恰好 2 个空白，实际源码缩进 4 空格 ⇒ 解析数=0 ⇒ **假 FAIL**。修为 `^\s+` 后解析数=2、判定通过。

## 4 · 效力边界与纪律

- **边界**：① ② ④ ⑤ 只对**其对应件的冻结指纹**成立（窗口内未变）；**③ 与任何"本版 APK 通过"结论均不成立**（第 20 条）。
- **未做／未核**：**未改 `app/src/**`、未改 `phone/**`、未碰 `.toolchain-phone/**`、未重建**；临时验证只在 **%TEMP% 副本**（`%TEMP%\step0-152\`）进行；未改判据（I-001）。
- **write-log（17b 单写者）**：**本单不自行追加**；登记内容另发 Lead／archivist-2。
- **分账**：不回改 task-147／150／151 的结论。
- **输出纪律**：只给数字／指纹／原样输出行（每项 ≤3 行）。
