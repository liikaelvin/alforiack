判据原文（动手前冻结，逐字照抄任务简报）：「核验 partial-11：先播其判据清单 → 评完整性；内容锚双向可证伪；未新增写入口；三态。回答只三行：① 报告路径＋指纹 ② 判据逐条 ③ 三态。」

# verify-partial-11 —— 对 `impl-partial-11`（§6.3 三级巩固表「检索优先级」列）的独立核验

- 核验者：verifier（另建对照：自写仪器 `_tmp/verify-partial-11/verify.mjs`（50 行）＋ `_tmp/verify-partial-11/mut-test.mjs`（18 行），**不 import 被验方 `check-partial-11.mjs`**）。
- 被验方交付：`app/reports/impl-partial-11.md`（10640 B、`sha256_16=25bdd50463b30715`，与交接口径一致）；判据清单 `_tmp/partial-11/criteria-frozen.md`（2217 B、`sha256_16=8de16d4529cddc3b`，与交接口径一致）。
- 被检产物指纹（核验时实测）：`app/src/core/memory/consolidation-priority.ts` 60 行／3852 B／`c38d0334a34ca874`；`app/dist/core/memory/consolidation-priority.js` 59 行（58 个换行）／3566 B／`37e710fea26230da`；被验方脚本 `app/selfcheck/check-partial-11.mjs` 108 行／6998 B／`8d65c3cb0dc2d292`。**四项与报告 §五 自报逐字一致。**
- 基准件指纹（核验时）：`记忆系统.md` `dffd493bc5bf0247`；`app/reports/design-code-pending-master.md` `19d84a424029c5b3`；`app/src/core/memory/index.ts` `94842379c2e3437c`（未改）；`app/src/adapters/ui-api.ts` `a6e4c0cedd793729`。
- 我的仪器指纹：`verify.mjs` `215e60d2619c3a3c`；`mut-test.mjs` `675121f418ae2d60`。命令均用捆绑 Node（`$n`）。

## 一、播清单 → 完整性评估（先播后被验，不做替换）

`_tmp/partial-11/criteria-frozen.md` 共 8 条（J1–J8），**每条都带验证命令**；mtime 14:50:07 早于源码 14:51:21、脚本 14:50:38 ⇒ 「先判据、后写码」的顺序有时间戳支持（无 VCS，不能更强）。

| 维度 | 读数 | 结论 |
|---|---|---|
| 条目数／命令覆盖 | 8／8 条带命令 | 完整 |
| 判据文字可检性 | J1–J8 均为可执行断言，无「看着对」类描述 | 可检 |
| 清单与实际执行是否一致 | **3 处指针失准＋1 处归口错**（见 §四 D1–D3） | **部分符合** |

## 二、逐条核验（我自己的仪器＋我自己的命令；读数带指纹）

| # | 判据（原文摘要） | 我的读数（`verify.mjs` 标签） | 结论 |
|---|---|---|---|
| J1 | 恰 3 行、级别逐字同序、与 `consolidation-level.ts` 三值同集 | `A2 恰 3 行`／`A2 级别逐字同序`＝`普通/重要/核心`；该文件 `CONSOLIDATION_LEVELS=['普通','重要','核心']` | **通过** |
| J2 | 每行 priority ∈ 低/中/高 且与级别同向；note 非空且为资产说明列子串 | `A2 优先级常量同序`／`A2 行优先级同序`＝`低/中/高`；`A2 说明列子串 普通/重要/核心` 三绿。另把资产三行按 `|` 切列实测：普通→低→`可被遗忘`；重要→中→`遗忘度上限降低`；核心→高→`**几乎不可遗忘,定义"她是谁"的时刻**`（模块 note `几乎不可遗忘` 是子串） | **通过**（指针失准见 D1） |
| J3 | 内容锚：资产唯一子串 `检索优先级` 恰 1 行、表头原句＝该整行；主表 `三级巩固门槛` 可检索 | `A1 资产内容锚恰 1 行`（1）；`A1 模块表头＝该整行`＝`\| 级别 \| 遗忘度上限 \| 检索优先级 \| 说明 \|`；`A1 主表内容锚可检索`（1 行，原文 `三级巩固门槛：普通 100／重要 60／核心 20｜/`）。P3 断言只用子串、不带行号（读脚本确认） | **通过** |
| J4 | `priorityOfLevel` 三级别各命中；表外级别／空串抛错 | `A3 三级别可查`、`A3 表外级别抛错`（`非常重要`）、`A3 空串抛错` 三绿 | **通过** |
| J5 | 真表 0 违例、`assert` 不抛；坏形状各自具名抛错 | `A4 真表 0 违例`、`A4 assert 不抛`；我的 5 类变异 `NC 缺行／NC 级别重复／NC 第 4 优先级／NC 次序错／NC 说明列空` 全部转红 | **通过**（清单写 4 类、实跑 5 类，见 D2） |
| J6 | 反空跑：合法克隆 0 违例；空表报「恰 3 行」 | `A4 真表 0 违例`（克隆同值）；`NC 空表` 转红，被验方 NC9 文本实测 `优先级表必须恰 3 行(普通/重要/核心),收到 0 行` | **通过**（指针见 D2） |
| J7 | 写入口仍恰 5 条；新件写盘符号 0 | 我独立正则数 `ui-api.ts` 里 `WRITE_ACTIONS` 的引号对＝10/2＝**5**（`A8`）；新件 `writeFileSync\|appendFileSync\|createWriteStream\|mkdirSync\|rmSync\|unlinkSync` 命中 **0**（`A7`） | **通过**（归口见 D3） |
| J8 | 构建 exit 0；dist 与源一一对应 | 构建 exit **0**、日志 0 字节；`check-dist-sync` 源 377／dist 377／`.d.ts` 377／`.js.map` 377、`一一对应=true` | **通过** |

## 三、内容锚双向可证伪（我执行的、落到盘上的正负控）

- **正向**：`A1 模块表头＝该整行`——资产原文整行与模块常量逐字全等（`dffd493bc5bf0247`／`c38d0334a34ca874` 下的读数）。
- **负向①（改资产侧，真落盘）**：把 `记忆系统.md` 复制到 `_tmp/verify-partial-11/asset-tampered.md` 并把该行 `检索优先级`→`检索优先权`，重读盘上副本 ⇒ `检索优先级` 命中 **0**，`A1` 必红（`负控 改资产行⇒盘上 0 命中（红）` 绿＝负控有效）。
- **负向②（改产物侧，真落盘副本）**：把 `app/dist/.../consolidation-priority.js` 复制成 `_tmp/verify-partial-11/mut-{pos,order,header}.js`（仅把相对 import 改绝对 file URL），分别篡改 `普通→高` 与表头格式：
  - `mut-pos`（未篡改副本）⇒ 0 违例、表头全等（**正控绿**，证明复制机制不会假红）；
  - `mut-order` ⇒ `priorityViolations` 非空、行优先级读数 `高/中/低`（**真报红**）；
  - `mut-header` ⇒ 表头不再全等（**真报红**）。
  - 命令：`$n _tmp/verify-partial-11/mut-test.mjs` ⇒ exit **0**、`MUT-PASS（产物层负控制真报红，正控绿）`。
- 未触碰 `app/src/**`、`app/dist/**`（副本只在 `_tmp/verify-partial-11/`）。

## 四、缺陷（不掩盖；均不影响 J1–J8 的实质读数）

- **D1**：冻结清单 J2 的命令指针写「`P2`／`P2b`」，而被验方脚本**没有 `P2b` 标签**（对应断言实为 `P2 行对应资产某行 <level>`，脚本 L65）。
- **D2**：冻结清单 J5 称「4 类坏形状（缺行／重级别／第 4 优先级／次序错）」并指 `NC3`–`NC6`、J6 指 `NC7`／`NC8`；实跑脚本是 **5 类**（多「说明列空」＝`NC7`）、反空跑在 **`NC8`／`NC9`** ⇒ 清单未随执行更新，J6 若照清单只跑 `NC7`／`NC8` 会**测不到「空表报恰 3 行」**。
- **D3**：冻结清单 J7 与报告 §一 都把「新件写盘符号 0」归给 `check-code-health`；实测该符号检查在被验方自己的 `check-partial-11.mjs`（`P6 新件写盘符号 0`），`check-code-health` ⑥ 只数 `WRITE_ACTIONS`。两条读数我都独立复现为绿，属**归口写错**而非读数错。
- 另记（不作扣分）：`app/src/core/world/{index.ts,weather-modulation.ts}` 在 14:45–14:56 窗口内有改动，属同批 `partial-12` 的模块，不在本条写域内 ⇒ 与本条“不同模块”互斥要求相容；本条在 `app/src` 内仅新增 `core/memory/consolidation-priority.ts`，`index.ts`（`94842379c2e3437c`，mtime 13:39）未改。

## 五、命令与退出码（全部在最终改动之后由我跑的；`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（日志 0 字节）；`consolidation-priority.js` 3566 B／`37e710fea26230da` |
| 2 | `"$n" app/selfcheck/check-partial-11.mjs`（被验方脚本，仅复核其自报） | **0** | `负控制报错文本种类=7/7`；`断言 25/25 通过` |
| 3 | `"$n" app/selfcheck/check-code-health.mjs` | **0** | ①–⑥ 全 PASS；`文件=377；函数=867；写入口=5`；⑥ `条数=5;期望=5` |
| 4 | `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=377;dist .js=377;.d.ts=377;.js.map=377`；`一一对应=true` |
| 5 | `"$n" _tmp/verify-partial-11/verify.mjs`（**我自己的仪器**） | **0** | `VERIFY-PASS（全部绿）`（26 项断言＋6 类变异负控＋正负控各 1） |
| 6 | `"$n" _tmp/verify-partial-11/mut-test.mjs`（产物层变异） | **0** | `MUT-PASS（产物层负控制真报红，正控绿）` |

如实记：`mut-test.mjs` 第一版因我漏写 `await`（`pos` 拿到 Promise）报 `TypeError: pos.LEVEL_PRIORITY_ROWS is not iterable`、exit 1；修后重跑绿。**该失败属我的仪器缺陷，非被检产物问题**，不影响结论。

## 六、三态结论

**部分通过。**

- 全部 8 条判据的**实质读数**我都独立复现为绿（我自己的仪器、我自己的命令，6/6 命令 exit 0），内容锚**双向**可证伪已由盘上副本实验证明（两侧均能转红、正控不假红），未新增写入口（5 条／新件 0 写盘符号）成立。
- 扣分点只在**判据清单保真度**：冻结清单与实际执行的 P/NC 标签与归口不一致（D1–D3，共 4 处），其中 D2 会让「照清单执行」跑不到 J6 的空表反空跑。
- 未核项：无（本条无「核不到」项）；`git` 拓扑相关声明不在本条证据范围（仓库无 `.git`），我未据此下判。
