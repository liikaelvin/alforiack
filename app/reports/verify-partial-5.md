判据（动手前冻结，原文）：核验 partial-5：真从“部分”变“完整”（改前/改后对比自跑）／断言真报错／**锚回主表（必须验）**／未新增写入口；三态。
结论：**部分通过**——四条判据全部核到且都成立；另发现**缺陷 3 处**（D1 陈旧声明／D2 证据行数错／D3 混合维状态语义不自洽），无一处推翻四条判据 ⇒ 不判不通过，也不判通过。
读法：PASS/FAIL 全是我另写的仪器实跑（`_tmp/verify-partial-5/i-{anchor,probe,revert,writes}.mjs`）；「推读」＝由哈希/结构推得，「实跑」＝当场执行。被验方脚本与总闸读数只作**对照、不采信**。
## 一、被测件指纹（我的读数；`sha16`＝sha256 前 16 位）
| 件 | 行 | sha16 |
|---|---|---|
| `app/src/core/numeric/inertia-layer.ts`（新） | 60 | `90c9e6c137baed5c` |
| `app/src/core/numeric/eight-steps.ts` | 371 | `ff76c8a6919b9e38` |
| `app/src/core/numeric/index.ts` | 309 | `7fece281ab1b0379` |
| `app/dist/core/numeric/inertia-layer.js`（我自跑 tsc 后重算） | 49 | `20e14bdd66472192` |
| `app/reports/design-code-pending-master.md` | **136** | `119d1e8a027bd169` |
| `派生量与动力学.md` | 752 | `75848f56f7c45837` |
| 仪器 anchor／probe／revert／writes（行 73／117／36／49） | — | `a9aed9a2b8a84627`／`371cddc66fa53fe9`／`88cc4be4dfd097f1`／`18b4eb04e69bbe3c` |
## 二、四条判据（实跑）
1. **锚回主表：成立（`i-anchor` 19/20）**。主表 L57 命中逐字 `L586~L594︱P｜g(d) 全层通用：情绪层也用｜/`；资产 L586「§7.2 位移刚度是系统级的,情绪层也用」／L591「所以:**`g(d)` 是全层通用的。**」／L595 情绪行「用」／L607「分层的是参数 β,不是机制」／L610 式／L617「情绪 | **小**」逐行命中；判据件源片同条含「部分（差：函数通用，情绪层的接线未见）」、L66「调用面无」。⇒ 选条与资产同条，非自定新条。
2. **真从「部分」变「完整」：成立（`i-probe` 20/20；`i-revert` 4/4）**。改前基线有独立锚：把现件删去第 2 步追加块（L259–275，17 行）＋合并 import 还原为单句 ⇒ **354 行／17024 B／`3e228a13e6287676`**，与前序独立单 `partial-4-fix`（13:38，早于本单 13:53）留的改前指纹**逐位相同**；`index.ts` 删 10 行 ⇒ **299 行／11059 B／`9ceae561d34a77a0`** 亦逐位相同 ⇒ 本单只「追加」、既有行一字未改（否则哈希对不上）。行为对比（同入参、同桩注入；改前件＝编译产物减去该 17 行块）：**改前**第 2 步 `undetermined`（「公式未逐式转述」）、`emo8` 不存在；**改后**第 2 步 `resolved`，逐维 0.3501851851851852，与我**另写公式** `s·k·(1/(1+β·d))−d·r` 逐位同值，且与既有 `affectionContinuousStep` 同值（机制一份）。空入参 ⇒ 仍 `undetermined`（**不填数**）。
3. **断言真报错：成立**。未知层 `hair` ⇒ 抛「未知层「hair」…」；仅感情层 ⇒ 抛「层「emotion」未见 g(d) 调用点」；机制 2 份 ⇒ 抛「机制必须只有一份，实得 2 份」；正样本（两层齐／机制 1）⇒ 不抛（负控制的负控有效）。缺 β ⇒ `undetermined` 且原因＝在册条目 `inertia.beta_emo`；缺 r ⇒ `emo.decay_rate`；缺 k ⇒ **不抛**并返回 `undetermined`（该 id 未登记，`undetermined` 必抛，本单确已绕开）。
4. **未新增写入口：成立（`i-writes`）**。自解析 `ui-api.ts` 的 `WRITE_ACTIONS` ⇒ **5 条**（五个 POST 全名打印）；新件 import 仅 `./dynamics.js`／`./undetermined.js`／`../../types/numeric.js`，零 fs 写、零 `WRITE_ACTIONS` 引用；`core/**` 284 件单向依赖违例 0；`ui-api.ts` mtime 仍 2026-10-16（未碰）。汇总面实跑：`dist/core/numeric/index.js` 导出 `layerContinuousStep`，`('emotion',{s:1,d:0.5,β:0.5,k:1,r:0})` ⇒ 0.8＝自算。
## 三、仪器负控制（必须真红，全红）与对照
`i-probe --neg=P1/N1/B1` ⇒ 各 exit 1 且只红那一条（19/20）；`i-anchor --neg=A1` ⇒ 红 A1；`i-writes --neg=E1`（期望改 6）⇒ FAIL exit 1；`i-revert --neg=R1` ⇒ R1 两条红 exit 1。⇒ 四件仪器均可被抓红，读数有效。
对照（**不采信**）：被验方 `check-partial-5.mjs` 实跑 `13/13 通过` exit 0；`check-code-health` 实跑 exit 0（`文件=369；函数=842；写入口=5`，⑥ 5/5），与我独立读数不矛盾。
## 四、缺陷（3 处）
- **D1（中·陈旧声明）**：`eight-steps.ts` L16–L17「第 2、3 步——由调用方注入实现,未注入 ⇒ undetermined」与 L57 `requirement`「惯性残留必须有位置(公式未逐式转述 ⇒ 由调用方注入)」，与新增默认第 2 步实现（L265–278）**互相矛盾**；新块自身注释（L260–263）正确，头部契约没跟改（本单以「行号不移」为由未同步）⇒ 只读头部者会以为第 2 步仍未实现。
- **D2（低·证据读数错）**：impl 报告 §五 记 `design-code-pending-master.md` 行＝**124**，实测 **136**（`sha16=119d1e8a027bd169` 与其自记一致 ⇒ 同一份文件，行数即为错；非空行 121、表格行 70 也非 124）。
- **D3（中·状态语义不自洽）**：第 2 步「一维缺 β、其余齐」实跑返回 `resolved`（`fear=undetermined`／`joy=resolved`，步状态 `resolved`）；第 5 步同构位置（L195–217）是「任一无定 ⇒ 步 undetermined」。未填数这点合格，但消费者按步状态看不到缺项。
- 备注（不计缺陷）：代码头 L5 引「L614–L617 表」，实际表体 L615–L618（L614 空行、感情行 L618）；主表锚 `L586~L594` 不含情绪行 L595（主表原有偏差，非本单）。
## 五、无法判定（不写成通过）
- 总闸 `total=171/passed=148/failed=0/skipped=23`、`check-miss-debug 4/4`、`check-emotion-partial 16/16`：**未跑**（总闸会重写他人产物且属全量）⇒ 这三条自陈读数**无法判定**；我只自核其点的 L167 仍逐字 `  5: (state) => {`（PASS）。
- 改前「`dynamics.ts` 外调用点 0／无层入口」：**推读**——改前件哈希已证唯一新增件为 `inertia-layer.ts`、`index.ts` 仅追加导出 ⇒ 外部调用点必为 0；无改前全 src 快照，不能像行数那样逐位复核。
- 邻接观察（不计数）：不注入桩全跑 `runEightSteps` 时第 4 步 `composeVad` 抛「未登记的未定输入 id:VAD 的 P/N 权重…」——旧债，属他单。
## 六、命令与退出码（末尾自跑）
| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n .../typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出；dist `inertia-layer.js` 仍 `20e14bdd66472192`（构建可复现） |
| 2 | `$n _tmp/verify-partial-5/i-anchor.mjs` | 1 | `19/20`；唯一红＝D2 行数（锚/逐字/行数账其余全绿） |
| 3 | `$n _tmp/verify-partial-5/i-probe.mjs` | 0 | `20/20 通过`（改前/改后＋5 类断言＋混合维读数） |
| 4 | `$n _tmp/verify-partial-5/i-revert.mjs` | 0 | `4/4 通过`（改前件哈希＝前序单记录） |
| 5 | `$n _tmp/verify-partial-5/i-writes.mjs` | 0 | `写入口=5`；新件写入口=false；core 违例 0 |
| 6 | 对照：`$n app/selfcheck/check-code-health.mjs` | 0 | `写入口=5`；①–⑥ 全 PASS（不采信） |
