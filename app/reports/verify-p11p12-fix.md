判据（动手前冻结，逐字引自 `app/reports/verify-partial-11.md` §四 与 `app/reports/verify-partial-12.md` §四）：C11-D1 清单 J2 写「`P2`／`P2b`」而脚本无 `P2b`；C11-D2 清单 J5 称「4 类坏形状…`NC3`–`NC6`」、J6 指「`NC7`／`NC8`」，实跑 5 类（多「说明列空」＝`NC7`）、反空跑在 `NC8`／`NC9`；C11-D3 清单 J7 把「新件写盘符号 0」归给 `check-code-health`，实测在 `check-partial-11.mjs` 的 `P6`。C12-D1「桶追加 14 行」不实（实测 359→369＝11 行）；C12-D2 frozen 引 `NC5`/`NC6`、`NC1`–`NC4`/`NC7`、`NC8`/`NC9` 而仪器编号不符；C12-D3 frozen J6「多余行」无专用 NC 用例。

# verify-p11p12 —— 独立复核 C11／C12 修复

- 被核：`app/reports/partial-11-fix.md`（7703 B／`08ef089014fd2234`）、`app/reports/partial-12-fix.md`（7203 B／`aff53fb521c6d187`）。
- 我的仪器（另写，不 import 被验脚本）：`_tmp/verify-p11p12/{hash16,c11-check,c12-check,anchor-check,readings}.mjs`；均带 `NEG=1` 反证。
- `$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`；下表读数均为**我实跑**，非引用对方输出。

## 一、指纹（核验时自算，`hash16.mjs`）

| 件 | 行 | 字节 | `sha256_16` | 与对方自称 |
|---|---|---|---|---|
| `_tmp/p11-fix/criteria-frozen-v2.md` | 53 | 5649 | `7826cb7dcbca4162` | 一致 |
| `app/selfcheck/check-partial-11.mjs` | 132 | 8668 | `77c2fefff7536ae7` | 一致 |
| `_tmp/p11-fix/check-alignment.mjs` | 83 | 4455 | `1602add0772422c3` | 一致 |
| `_tmp/partial-11/criteria-frozen.md`（v1） | 18 | 2217 | `8de16d4529cddc3b` | 未改（如实） |
| `app/selfcheck/check-partial-12.mjs` | 138 | 11407 | `e94aaecfec3a9fd1` | 一致 |
| `_tmp/partial-12/criteria-frozen.md` | 20 | 2118 | `ce8c99858a89a4d3` | 未改（如实） |
| `app/src/core/world/index.ts` | 369 | 11507 | `34f295df98f3867a` | 一致 |
| `app/src/core/world/weather-modulation.ts` | 60 | 5182 | `361226b8aa6475bc` | 一致 |
| `app/src/core/memory/consolidation-priority.ts` | 60 | 3852 | `c38d0334a34ca874` | 一致 |
| `app/dist/core/memory/consolidation-priority.js` | 59 | 3566 | `37e710fea26230da` | 字节/hash 一致 |

## 二、C11 逐缺陷（实跑）

- **D1 通过（v2 上）**：v2 L18 写 `P2`×5；实跑 `c11.out` 中 `P2` 恰 5 条（2 常量＋3 行 `P2 行对应资产某行`）；我的 `c11-check` exit 0。残余：v1 L12 仍 `P2`／`P2b`，`impl-partial-11.md` L36 同。
- **D2 通过（v2 上）**：v2 J5＝5 类并指 `NC3`–`NC7`、J6＝`NC8`／`NC9`；实跑 `NC3`–`NC7` 全 PASS、`M3` PASS。把 J5 格改回 v1 措辞跑 `NEG=1` ⇒ exit 1、报「NC3–NC6 vs NC3–NC7」——真报错。残余：v1 L15/L16 仍旧。
- **D3 通过（v2 上）**：`P6 新件写盘符号 0` 在 `check-partial-11.mjs`（实跑 PASS）；`check-code-health.mjs` L173–177 ⑥ 只数 `WRITE_ACTIONS`（静态核，见 §八 不跑的写域理由）；`M4` PASS。残余：v1 L17 仍误归口。
- **C11 三态：部分通过**——对齐版 v2 上三缺陷真修且可证伪；但 v1 冻结清单与 `impl-partial-11.md` 未落地（写域外），缺陷原句仍在盘上。

## 三、C12 逐缺陷（实跑）

- **D1 部分通过**：独立复算 `index.ts`＝369 行；锚 `// **C 类第 12 条 \`partial-12\`**` 在 L359 且唯一；L359→EOF 非空＝**11** 行；369−358＝11（`impl-partial-7.md:92` 记录 358）；检件实跑打印「桶追加行数=11」；`NEG` 注入 1 行 ⇒ 12，三处检查转红。但 `impl-partial-12.md` L7/L31/L85 仍写「14 行」（写域外未改）；且本件 §一附「head-358 无法复核」**不实**：`head -358 | sha256sum` ＝ `eec730c3ce425044`，与 `impl-partial-7.md:92` 一致（对方漏尾换行才得 `8616b45beafe5805`）。
- **D2 通过**：frozen 引 J5＝`P4`/`NC5`/`NC6`、J6＝`P5`/`NC1`–`NC4`/`NC7`、J7＝`NC8`/`NC9`；仪器 `NC1`–`NC14`，语义逐条对号（NC1 数字／NC2 落点／NC3 缺行／NC4 多余行／NC5 查询表外名／NC6 重复登记／NC7 名字不在七名／NC8 合法克隆／NC9 空表），实跑 41/41、负控文本 14/14 互异。
- **D3 通过**：NC4 多余行专用，断言点「实得 8」；与 NC3 缺行「实得 6」两条独立用例，实跑双双 PASS。
- **C12 三态：部分通过**——D2/D3 通过；D1 真值成立但源报告读数未改、fix 报告另有 1 处 hash 口径不实。

## 四、清单↔实际（手核 ≥2）

- C11 J5：清单 5 类 ↔ 实跑 `NC3`（少一行）/`NC4`（级别重复）/`NC5`（第四优先级）/`NC6`（次序错）/`NC7`（说明列空）逐行 PASS；C11 J7：清单拆归口 ↔ `P6` 本脚本 PASS＋`check-code-health` ⑥ 静态核。
- C12 J6：清单 `NC1`–`NC4`/`NC7` ↔ 实跑 NC1 数字／NC2 落点／NC3 6 行／NC4 8 行／NC7 名字，`c12.out` 逐行文本相符；C12 J7 ↔ `NC8`/`NC9`（克隆 0 违例、空表实得 0）。
- 正负样本：我的 `c11-check`/`c12-check` 正样本 exit 0；`NEG=1`（v1 措辞／桶多 1 行）分别 exit 1（2 处、3 处不符）。

## 五、内容锚可证伪

- 资产锚 `检索优先级`（`记忆系统.md` L372）＝1 行；`| 天气 | 调制 |`（`世界系统.md` L177）＝1 行；桶锚 L359 唯一；对应断言是相等/唯一判定（`check-partial-11.mjs` L71–72、`check-partial-12.mjs` L54、L95），非恒真。
- `anchor-check.mjs` 正常 hits=1 exit 0；`NEG=1` 各造第二处 ⇒ hits=2 exit 0（期望 2），证明唯一性断言的可证伪性成立。
- `readings.mjs` 直接 import 两个 dist：13/13 绿；植入坏表（2 行／空 note／8 行／空表／带数字调制）均真抛并点中对应文本；`NEG=1` 故意错期望 ⇒ 12/13、exit 1。

## 六、三态
- C11 修复：**部分通过**。C12 修复：**部分通过**。

## 七、未核／无法判定

- J8 构建**未重跑**：`tsc` 会写 `app/dist/**`（我写域外）；只记 dist 指纹未变（`37e710fea26230da`），不声称构建 exit 0。
- `check-code-health.mjs` **未跑**：它写 `app/data/code-health.json`＋临时目录（写域外）；D3 以静态代码＋`M4` PASS 为据。
- 被验方 `M1`/`M2` 只核「脚本内 MANIFEST ↔ 自身实跑标签」（自指），v2↔实际由我的 `c11-check` 独立核。
- 未改任何被检文件；本单只新增 `app/reports/verify-p11p12-fix.md` 与 `_tmp/verify-p11p12/**`。

**缺陷 3 处**：① C11 残余——v1 清单（L12/L15/L16/L17）与 `impl-partial-11.md` L36 未落地（写域外）；② C12 残余——`impl-partial-12.md` L7/L31/L85 三处「14 行」未改；③ 新读数不实——`partial-12-fix.md` §一附的 head-358 复算口径错（漏尾换行）导致「无法复核」结论错误。
