# 未见211·世界（第十八组）实现报告

任务：`miss-world18` —— 从 `世界系统.md` 取 3 条「未见」（既有 `app/src` 行号引用与判据文本均未覆盖）且**不需要取值**的判据，
落成源码常量＋守卫，配机检与负控制。只改 world 侧。

## 一、落了哪三条（引用逐字，剥 Markdown 记号后对齐）

| # | 出处 | 判据 | 落点 |
|---|---|---|---|
| 1 | `世界系统.md` §9.3 L734 | 「那句话说的就是:**说话是一次写入尝试,而它必须过这堵墙。**」 | `SPEECH_IS_A_WRITE_ATTEMPT_RULE`、`assertSpeechIsAWriteAttempt` |
| 2 | `世界系统.md` §9.4 L750 | 「**这不是上帝行为,系统不该出面。**该她自己说"这里的东西我给不了"。」 | `SYSTEM_SHOULD_NOT_STEP_IN_RULE`、`assertSystemShouldNotStepIn` |
| 3 | `世界系统.md` §9.7 戊 L906 | 「**平时只拦,不出声。**它只在「必须让人面对」时开口」 | `SAFETY_LAYER_SILENT_UNLESS_FACED_RULE`、`assertSafetyLayerSilentUnlessFaced` |

> **行尾锚注·`red-world18`（订正，非替换）**：上表**第 3 条（§9.7 戊 L906）系已存在** ——
> `app/src/core/protection/safety-layer-speaks.ts` 已逐字引用该句（证据位点＋内容锚见 `app/reports/red-world18-dup.md`）。
> 故该条**从未见池撤出**，改登记为「已存在/重复」；D4 相应改为**断言其确已存在**（撤出≠放宽）。前两行（第 1／2 条）不受影响，仍按未见核对。

### 条一 §9.3 L734：说话也是写入（过不去就不算「唯一通道」）

主表锚：`design-code-pending-master.md` L74（WS 片·§1.3–§2.6 登记行；§9.3 属同一「次元壁＝唯一通道」章节链）。

本单取 L734「说话是一次写入尝试,而它必须过这堵墙。」（该行全文为「**那句话说的就是:说话是一次写入尝试,而它必须过这堵墙。**」，
常量取其中连续子串，与既有各单取句法一致）。守卫拒斥「说话不是写入」「说话绕过次元壁」两种把说话排除在写入之外的说法。
该条**不需取值**：判据是「写入 vs 动作」的**归类**，无阈值／无样本量、无 ASCII 数字。

### 条二 §9.4 L750：系统不该出面（三种结果的第二条留给她自己）

主表锚：`design-code-pending-master.md` L74。

本单取 L750「这不是上帝行为,系统不该出面。」落在 `SYSTEM_SHOULD_NOT_STEP_IN_RULE`，
守卫拒斥「系统该出面」「让系统替她拒绝」两种把普通不合理请求升级成系统拒绝的说法。
该条**不需取值**：判据是**出面主体**（系统 vs 她自己），无数字。

### 条三 §9.7 戊 L906：安全层平时不出声

主表锚：`design-code-pending-master.md` L74。

本单取 L906「平时只拦,不出声。」落在 `SAFETY_LAYER_SILENT_UNLESS_FACED_RULE`，
守卫拒斥「平时也出声」「每次都开口」两种把安全层写成常驻播报的说法。
该条**不需取值**：判据是**开口时机**（只在「必须让人面对」时），无数字。

> **行尾锚注·`red-world18`**：本节（条三）**作废其「未见」身份**：该句已存在于 `app/src/core/protection/safety-layer-speaks.ts`
> ⇒ **从未见池撤出**、登记为「已存在/重复」。本件 `SAFETY_LAYER_SILENT_UNLESS_FACED_RULE` 保留为**权威登记位**（一数据一登记），
> 不再计入本单「未见」数；守卫 C2 与资产对齐 C1 的强度不变。

**与同批既有各单的区隔**：`miss-world14` §3.1／§6.3／§9.1，`miss-world15` §9.2／§9.5／§9.7 丙，
`miss-world16` §3.1／§5.1.2／§9.7 甲，`miss-world17` §2.3.1／§7.1／§9.7。本单取 §9.3、§9.4、§9.7 戊，
三节均未被上述四单引用（`grep -n "依据" app/src/core/world/miss-world*.ts` 逐行核对）。

## 二、「未见」怎么查的（改前实测，不是推定）

探针 `_tmp/miss-world18/find-candidates.mjs`（只读）扫 `app/src/**/*.ts`（剔 `node_modules`／`dist`／`.git`），
取**已占用的 `L<行号>` 集**，再要求候选句剥记号后在 `app/src` 全文**逐字不存在**，且候选行不在
`世界系统.md` 末尾「时间口径标注（2026-10-16 裁定）」的 16 个「不得作依据」行号内。

改前读数：

```
$n _tmp/miss-world18/find-candidates.mjs
-- candidates=30 usedLRef=721 srcFiles=354
```

改前三句逐条实测（**动手前**，剥记号后对 `app/src` 全文计数）：

```
L734 onLine=true srcHits=0 len=19
L750 onLine=true srcHits=0 len=15
L906 onLine=true srcHits=0 len=9
srcFiles=354
```

另按 `used.mjs` 的宽口径读数：`usedCount=735 srcFiles=354`（该口径把 `: 720` 这类数值也计为占号，故 735 偏大；
`L757`／`L788`／`L922`／`L720`／`L890`／`L712` 等「数值巧合占用」的候选行已因此被剔除，本单三条行号均不在其内）。
改前 `grep -rE "L734([^0-9]|$)" --include=*.ts app/src` 等三条各 0 命中（同一读数在改后剔本单新件复核仍为 0／0／0）。

改后：机检 D4 把三句对 `app/src`（剔本单新件）重扫，要求**零出现**，当前读数 3 项／扫 358 件（末次复跑因并行单新增源件涨到 363 件，结论不变）。

> **行尾锚注·`red-world18`**：上句读数**已过期且前提有误**。实测该「未见」判定为误：C 条（L906「平时只拦,不出声。」）
> **已存在于 `app/src/core/protection/safety-layer-speaks.ts`**，D4 因此红（`已在既有源码出现（不满足未见）：平时只拦,不出声。`）。
> 订正后 D4＝「未见 2 项（A／B 仍零出现）＋已存在撤出 1 项（C 条对数 `safety-layer-speaks.ts`）」，单跑 `total=10 failed=0`、exit 0。

## 三、改动（补，不是替换）

- **新增** `app/src/core/world/miss-world18.ts`（**47 行**；零 import／零写路径／零真实时钟／数据位零 ASCII 数字／零阈值零样本量）。
- **新增** `app/selfcheck/check-miss-world18.mjs`（**125 行**；10 项机检；零写操作、零子进程）。
- **加行** `app/src/core/world/index.ts`：末尾追加「未见 211 · 世界（第十八组）」导出块（文件现 **327 行**；追加 **9 行**，纯加行、未改既有行）。
- **新增** `_tmp/miss-world18/run-nc.mjs`（负控制驱动器，51 行）＋ `_tmp/miss-world18/sandbox-{NC0..NC3}/`（沙盒副本，驱动器自动重建）。
- **新增** `_tmp/miss-world18/find-candidates.mjs`／`used.mjs`（选条探针，只读）。

未触及写域外任何既有文件；本单**未新增任何写入口**（新增源件零写路径，由机检 D1 覆盖）；未放宽任何既有判据；资产 `世界系统.md` 一字未动（只读引用）。

## 四、负控制（1 基线 + 3 注入，注入项要求**真报错**）

驱动器把 `miss-world18.ts`／`index.ts` 复制进沙盒，注入一处改动后用 `MISS_WORLD18_SRC` 指过去跑同一机检：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC0 | 无（基线） | exit 0 | exit 0（无红项） |
| NC1 | A 常量「说话是一次写入」→「说话不算写入」 | exit 1 | exit 1（A1 红） |
| NC2 | B 守卫列表删「系统该出面」 | exit 1 | exit 1（B2 红） |
| NC3 | C 守卫列表删「每次都开口」 | exit 1 | exit 1（C2 红） |

机检内部另有 6 处 `mustThrow` 负断言（A2 ×2：说话不是写入／说话绕过次元壁；B2 ×2：系统该出面／让系统替她拒绝；
C2 ×2：平时也出声／每次都开口），三条正例各自要求原样返回。

## 五、跑过的命令与读数

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

| # | 命令 | 退出码 | 尾部读数 |
|---|---|---|---|
| 1 | `"$n" app/selfcheck/check-miss-world18.mjs` | 0 | `[check-miss-world18] total=10 failed=0`（D4：3 项／扫 358 件） |
| 2 | `"$n" _tmp/miss-world18/run-nc.mjs` | 0 | `[miss-world18-nc] total=4 failed=0`（NC0 绿、NC1–NC3 真红） |
| 3 | `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | 0 | 无输出；产出 `app/dist/core/world/miss-world18.js`（2709 字节） |
| 4 | `"$n" app/selfcheck/check-all.mjs --filter miss-world18` | 0 | `{"total":165,"passed":1,"failed":0,"skipped":164,"exit":0}`（本件未进 skipList ⇒ 未被总闸跳过） |

## 六、指纹

| 文件 | 行数 | sha256 前 16 位 |
|---|---|---|
| `app/src/core/world/miss-world18.ts` | 47 | `f64d6f1a2ea65f76` |
| `app/selfcheck/check-miss-world18.mjs` | 125 | `eed8a832e26717a3` |
| `_tmp/miss-world18/run-nc.mjs` | 51 | `830fbc40356bc5d7` |
| `_tmp/miss-world18/find-candidates.mjs` | 33 | `190b980114ca5cde` |
| `app/src/core/world/index.ts` | 327 | `12eb86798f048dea` |

## 七、未决／风险

1. **逐字引用随资产位移**：三条判据按行号 734／750／906 对齐；`世界系统.md` 若在**这些行之前**加行，机检 A1／B1／C1 会红（判据本身不失效，只是行号漂）。同批约束是「资产只许加行」，本条依此记录。
2. **三条不在主表 WS 行的枚举区间内**：主表 L74 该行只登记 §1.3–§2.6 的八段（`L63~L71`／`L106`／`L107·L118~L127`／`L141~L144`／`L177~L185`／`L191~L199`／`L230~L233`／`L241~L266`）；§9.3／§9.4／§9.7 属同一「次元壁＝唯一通道」章节链但无独立枚举区间。本报告三节各以主表行锚 L74 回落（与 `miss-world15/16/17` 同法）。若核验方要求「逐条必须落在主表枚举区间内」，本单需整体改选——请裁决。
3. **并行写入导致的读数漂移**：`usedLRef`／`srcFiles` 在并行单写 `app/src` 时会变（本单观测到 721/354、735/354 两个口径），机检 D4 的扫描件数读到 358；D4 依赖「这三句在本件之外零出现」，若有并行单引用同一句，D4 会红。
4. 本单**不宣称**任何「无影响／无损失」结论；上面读数是本单当场跑出来的观测值，跨单影响由核验方判定。
