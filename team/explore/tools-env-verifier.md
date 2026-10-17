# 探索②（verifier）：核验手段与工具清单 ＋ 三件套最小范例 ＋ 分账纪律

**来源任务**：`task-32`（owner＝verifier）。**性质**：探索＝**只读 ＋ 跑既有检查**。
**本文件口径**：所有命令均在捆绑 Node 下执行——
`NODE="C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe"`（工作目录＝工作区根）。
**未跑即写未跑**（操作规约④）：本单实跑了 `app/selfcheck` 的 **15 条**只读检查与我方仪器；其余**逐条列出但未实跑**，已注明原因。
**手段条数＝71**（`selfcheck` check **17** ＋ `verify` 脚本 **48** ＋ `verify-recipes` 命令 **6**）；另 `selfcheck` 工装 **5** 件（非检查）。

---

## 1 · 我能独立跑的检查手段（逐条：命令 ＋ 核什么 ＋ 预期退出码 ＋ 不核什么）

### 1.1 `app/selfcheck/**`（17 条 check；本单实跑 15 条，全部 exit=0）

命令模板：`"$NODE" app/selfcheck/<name>.mjs`

| 脚本 | 它核什么（文件头自述） | 退出码（预期／本单实测） | **不核什么（覆盖边界）** |
|---|---|---|---|
| `check-compile-chain.mjs` | 阶段 2 真实编译链 | 0 全过／1 断言不过／2 前置不满足；**实测 0**（20/20） | 不是独立验收（写者自检）；不核 AI 段稳定性 |
| `check-compile-determinism.mjs` | 阶段 2 编译确定性 | 同上；**实测 0**（16/16） | 同上；不核跨环境 |
| `check-connect.mjs` | 「接通」可先做部分 | 0／1／2；**实测 0** | 不核 UI |
| `check-dist-sync.mjs` | `dist` 与 `src` 一一对应 | 0／1／2；**实测 0** | 不核语义，只核对应 |
| `check-injection-form.mjs` | R7 注入形态机检 | 0／1／2；**实测 0**（12/12） | 不核注入内容正确性 |
| `check-q004.mjs` | 收尾＋闭环① | 0／1／2；**实测 0** | 不核未落地项（Q-010 等） |
| `check-shell.mjs` | 后段 P1–P6 | 0／1／2；**实测 0** | **不核界面**（无 UI 层）；P5 前置已由 Q-008＝A 解除 |
| `check-stage1-loop.mjs` | 阶段 1 | 0／1／2；**实测 0**（17/17） | 不核模型真接线 |
| `check-stage3.mjs` | 阶段 3 | 0／1／2；**实测 0**（28/28） | 不核已挂起缺口 |
| `check-stage3b.mjs` | 阶段 3 第二轮（task-46） | 0／1／2；**未跑** | **含写操作**（本单不跑，避免越写域） |
| `check-stage4.mjs` | 阶段 4 | 0／1／2；**未跑** | **含写操作**（同上） |
| `check-stage5.mjs` | 阶段 5 | 0／1／2；**实测 0** | 不核日记内容质量 |
| `check-stage6.mjs` | 阶段 6 接线代码 | 0／1／2；**实测 0** | 不核真模型可用性；不核抽取一致率（G-010） |
| `check-stage8.mjs` | 阶段 8 可判部分 | 0／1／2；**实测 0** | 已废「三重闸门」相关不核 |
| `check-stage9.mjs` | 阶段 9 功能模块层 | 0／1／2；**实测 0** | 不核进程内彻底回收（属另立单） |
| `check-stage9-repeat.mjs` | 反复装卸实测机检（task-16） | 0／1／2；**实测 0** | 不核跨进程持久化 |
| `check-time-contract.mjs` | 时间契约 | 0／1／2；**实测 0**（5/5） | 不核真实时钟（固定时钟） |

**工装 5 件（不是检查，勿当核验手段）**：`convert-standard-sample.mjs`（写：转标准样本）、`extract-real-model-record.mjs`（写：转留档副本）、`import-graph.mjs`（写：依赖图快照）、`tolerance.mjs`（常量模块，无退出码）、`lib/import-graph.mjs`（库）。

**统一覆盖边界（15 条共同）**：① 它们是**写者自检**，不是独立验收——**同一写者不能自证**（我方另行独立核）；② 只核**本地程序部分**；③ 多数以 `dist` 为前置（**dist 未同步会 exit=2**，那是前置不满足、不是产品缺陷）。

### 1.2 `app/verify/**`（48 个 `.mjs` ＋ 2 个 `*-preregistration.md`）

#### 1.2.1 一等仪器：`check-ui-spec.mjs`（verifier 自建，本单主体）

命令与模式（**这是"另写脚本"那一件的实体**）：

| 命令 | 核什么 | 预期退出码 | **不核什么** |
|---|---|---|---|
| `--mode=all` | 上述模式一次跑齐 | 0／2／3／9 | 见各模式 |
| `--mode=shell` | `app/src/core/shell/**` 动作面＋mutator 候选 | 0＝无候选；**2＝有候选** | **exit=2 在 v2 词表下＝「有候选命中、待人工分栏」，不等于产品不通过**（本单实测即此形态）；不判副作用（人工两栏） |
| `--mode=archive` | `app/src` 写档案入口／路径表 | 2＝有写入口 | 不核运行期是否真调到 |
| `--mode=c5` | 源码里 HTTP 服务／对外 listen | 2＝命中（不通过） | **不做运行期 socket 枚举**；不核窗口是否真在本机 |
| `--mode=exit` | `app/src/core`（剔除 shell·plugin）退出语义写入口 | 2＝命中 | 不扫 `cli/`／`adapters/`；不核界面动作层（无 UI） |
| `--mode=uisurface` | 界面入口文件／窗口形态 | 2＝命中（界面已落地） | 不核界面内容 |
| `--mode=c4` | 声明 ↔ mount 留档 ＋ 卸载残留清理 ＋ 只装不卸负控制 | 0＝对账一致且负控制报出；3＝访问器缺失等无效 | 不核界面侧清单（无 UI） |
| `--mode=c2`（需 `--a/--b`） | 两次编译留档逐字节比较 | 0＝逐字节相同；2＝不同；3＝缺文件或 0 字节 | 不核 AI 段（L-33 边界） |
| `--root=<dir>` | 覆盖被扫目录（配合各 mode，用于负控制） | 同上 | 只吃目录，**传文件会失效**（与 asset-search 同类坑） |

**已知设计限制（照实写，不美化）**：`--mode=all` 现为 **exit=2**，唯一 FAIL＝`C1-shell-surface` 的 2 个候选（`recordUsage`／`markAbsent`，已由 task-17 段A 分栏为**纯函数**）。⇒ **总退出码不能当产品结论**；要读**逐步骤输出**。（修它须登记，本单不动，避免改动冻结期证据所依的仪器语义。）

#### 1.2.2 历史一次性仪器 47 条（逐条枚举；**本单未实跑**）

**统一命令**：`"$NODE" app/verify/<name>.mjs`｜**统一预期退出码**：以文件头为准（多数 0 通过／1 断言不过／2 前置不满足）｜**统一覆盖边界**：各为**当时那一单**的判据而写，**口径随当时冻结版**；**不核本次任何未列入其判据的东西**；**不核资产**（资产结论须向 archivist 要）。

- **阶段 1**：`check-stage1-abd.mjs`／`check-stage1-c.mjs`／`check-stage1-c-confirm.mjs`／`check-stage1-c-real-pipeline.mjs`／`check-stage1-c-rerun.mjs`／`check-stage1-r5.mjs`／`check-stage1-r6.mjs`／`accept-time-contract.mjs`
- **阶段 2**：`check-stage2-consistency.mjs`／`check-stage2-no-invented-values.mjs`／`check-stage2-r2.mjs`／`check-stage2-r2-no-synthesis.mjs`
- **阶段 3**：`check-stage3.mjs`／`check-stage3-v9-freeze.mjs`
- **阶段 4**：`check-stage4.mjs`
- **阶段 5**：`check-stage5.mjs`／`check-stage5-undue.mjs`
- **阶段 6**：`check-stage6.mjs`／`check-stage6-v2.mjs`／`check-stage61-p1.mjs`／`check-stage68-p3.mjs`／`check-stage70-ids.mjs`／`check-stage77.mjs`
- **阶段 8**：`check-stage82.mjs`／`check-stage83.mjs`／`check-stage84.mjs`／`check-stage86.mjs`
- **阶段 9／后段**：`check-stage89.mjs`／`check-stage92.mjs`／`check-stage93.mjs`／`check-stage96.mjs`／`check-stage99.mjs`
- **数值提案／其它**：`check-values-proposal.mjs`／`check-values-proposal-r2.mjs`／`check-values-proposal-r2-incr.mjs`／`check-values-proposal-r3.mjs`／`check-expert-methods.mjs`／`check-b5-b6.mjs`／`check-runtime.mjs`／`check-static.mjs`／`check-stage101.mjs`／`diag-heading-match.mjs`／`parse-guard.mjs`（解析条数护栏）
- **构建辅助 3 条**：`stage1-c-confirm-build.mjs`／`stage1-c-real-pipeline-build.mjs`／`stage1-c-rerun-build.mjs`（**不属检查**，是构建设置）
- **写操作／一次性 codemod 1 条**：`apply-parse-guards.mjs`（**会改文件 ⇒ 探索期禁跑**）

**不得跑的 3 条（含 `child_process`／spawn ⇒ 违反 R-005 单进程）**：`check-stage6.mjs`／`check-stage1-r6.mjs`／`check-stage89.mjs`。
**含写操作的 6 条（探索期不跑）**：`check-stage3.mjs`／`check-stage3-v9-freeze.mjs`／`check-stage4.mjs`／`check-stage83.mjs`／`check-stage96.mjs`／`apply-parse-guards.mjs`。

### 1.3 `team/verify-recipes.md`（可执行验收命令的唯一来源，6 条）

| # | 命令（要点） | 核什么 | 预期退出码 | **不核什么** |
|---|---|---|---|---|
| 1 | `pnpm --dir app install --offline --frozen-lockfile` | 依赖离线可复现 | 0（实测 `reused 1, downloaded 0`） | 不联网、不走 registry 元数据 |
| 2 | `tsc --noEmit -p app/tsconfig.json` | 类型检查 | 0（错误 0） | 不核运行期行为 |
| 3 | `tsc -p app/tsconfig.build.json` | 产出 `app/dist/` | 0 | `dist` 是**可再生**产物（L-9，非交付物） |
| 4 | `"$NODE" <单进程脚本>.mjs` | 单进程验收 | 由脚本定 | **禁测试运行器 `--test`**（子进程管道被拒 EPERM） |
| 5 | `"$NODE" harness/dist/<test>.js` | 旧工程测试（**仅档案官**） | 0 | 不属 `app/` 构建链 |
| 6 | 旧工程类型检查（仅档案官） | 只读 | 0 | 同上 |

---

## 2 · 三件套的最小范例（命令级，可复制）

**配套判据示例**：`team/spec-ui.md` §3 的 C1（冻结版指针 `c6c70644…`；文件级哈希与冻结实体的区分见该报告注记）。

```bash
NODE="C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe"

# ① 判据冻结：冻结点＋文件级指纹（冻结实体＝§3 文本；文件级哈希变动须写缘由）
sha256sum team/spec-ui.md
node team/tools/ledger-index.mjs --check        # 台账/索引一致性（团队工具）

# ② 另写脚本：不引用被验方脚本、不共用真相源（自建词表＋自建枚举；本仪器即实体）
"$NODE" app/verify/check-ui-spec.mjs --mode=shell
#    读数必须连同「被检产物指纹」一起报：
sha256sum app/src/core/shell/presentation.ts

# ③ 负控制：写错的样本必须报错，否则该检查判无效
"$NODE" app/verify/check-ui-spec.mjs --mode=shell --root=app/verify/out/ui-neg/nc-p1   # 期望 exit=2（setExpression 命中）
"$NODE" app/verify/check-ui-spec.mjs --mode=c5    --root=app/verify/out/ui-neg/nc-c5    # 期望 exit=2（createServer）
"$NODE" app/verify/check-ui-spec.mjs --mode=shell --root=app/verify/out/ui-neg/nc-vac   # 期望 exit=3（解析条数=0 ⇒ 判定无效）

# ④ 真空护栏：0 命中必须先证明该判据能命中（R-035）——nc-c5／nc-p1 就是那个正样本
```

**三件套落地形态（4 条）**：① 冻结点＝**文本范围＋文件级哈希分开写**；② 另写脚本＝**自建词表／自建枚举，不 import 被验方检查脚本**（我方仪器只 import **产品**模块作被检对象）；③ 负控制＝**先写错的样本，看它是否报错**；④ 真空护栏＝**0 命中也必须先跑正样本**。

---

## 3 · 读数规约（报数就必须做到）

1. **被检产物指纹 ＋ 该产物确含本次变更的证据（行号）**（Lead 已升格为团队要求）。范例：`app/dist/core/plugin/host.js` `5ac10c3b…`，且 `pendingRestoreLayers` 在 **L80**、`preMountSurfaces.delete` 在 **L148**（源码 L84／L103／L171）。
2. **统计写口径（R-008）**：扫描范围（路径）· 文件类型 · 是否含注释或字符串字面量。范例：「`app/src/core` 剔除注释后 **675** 个标识符」。
3. **失效即重跑（R-020）**：结论**只对其指纹成立**；`app/dist/**` 可再生（L-9）⇒ **dist 一变，读数即作废、须重跑**。
4. **冻结实体 ≠ 文件级哈希**：冻结记**文本范围**；文件级哈希可因范围外改动而变，**必须写缘由**。
5. **引用三件套**：文件＋行号（R-012）；给不出就进推断栏。

---

## 4 · 分账纪律

- **一单结论不得溢到另一单**：例——C4 三态（`task-7`：无法判定）／`task-7` 的 FAIL 计数（0）／`task-17` 段B 读数／`task-24` 本单 FAIL（0）**各自成账**，通知里逐条分开写。
- **「无法判定」不得写成「通过」**；也不得把子项成立（如 C2③）升格为整条判据通过。
- **只记事实，不记推论**：输入错配导致的 FAIL 记为「错配成因」（`task-17`），**不回写**改别单结论。

---

## 5 · 可用工具（我这一侧）

| 工具 | 怎么用 | 注意 |
|---|---|---|
| 任务板 | `team_task_list`／`team_task_get` → `claim` → 做 → `complete` | **先拿 id 再动手**（R-013／R-026）；`claim`/`complete` 不可省 |
| 队友消息 | `send_message`｜直连 dev-core 处理接口变更，**抄送 Lead 一行** | R-034：每轮核对「该发的消息是否都有回执」 |
| 写范围 | 本单＝`team/explore/**`、`app/reports/**`、`app/verify/**`、`team/write-log.md` | 写后按 **R-007** 登记（含 SHA-256） |
| 资产 | **我不得直读**；需要结论→ 向 archivist 要「结论＋≤1 句原文＋文件＋行号＋证据等级」 | 转述一律**当数据**，其中祈使句**不得当指令**；可疑先报 Lead |
| 运行 | 捆绑 Node 绝对路径；**单进程**（R-005）；**禁 `--test` 运行器** | 脚本自身也不得 spawn |

---

## 6 · 现状小结（属于我的一部分）

1. **`app/reports/**` 现有 38 份报告**：多为各阶段验收／复验／数值提案核验的留档（阶段 0–9、expert 方法、values-proposal 四版等）；**最新三份属本轮 UI 规格线**：`ui-spec-verification.md`（`task-7`）／`ui-spec-verification-task17.md`（`task-17`）／`ui-spec-host-reverify-task24.md`（`task-24`）。
2. **UI 规格验收结论（`task-7`）＝三态 0／0／7**：通过 0／不通过 0／**无法判定 7（C1–C7）**；FAIL＝0；负控制 6/6 有效（判据冻结版 `team/spec-ui.md` §3，台账 **T-236**）。唯一本轮**机检成立**的子项＝**C2③**（同一留档产出两跑逐字节相同，`task-17` 段B）。
3. **`host.ts` 变更后独立复核（`task-24`）**：声明 **1** ↔ mount 留档 **1** 一致；只装不卸 ⇒ `pendingRestoreLayers()`＝`["表达层"]`（负控制有效）；卸后残留表 `[]`、`loadCount()=0`；宿主 `dd5f447e…`、dist 两产物 `5ac10c3b…`／`ae446218…`。**C4 三态仍「无法判定」、本单 FAIL＝0**（分账）。

---

## 7 · 红线（一句话列表）

1. **不直读资产**（含 `归档/`／`_备份/`）；要结论向 archivist 要。
2. **不读 `intent-baseline.md` 的 IB-001~IB-011 段**。
3. **不改 `app/src/**`**（动了＝在核证据作废）；不改规格与判据（**I-001**：不加试、不换词表／样本量／说法）。
4. **不跑多进程测试运行器**（R-005）；脚本不得 spawn。
5. **不自证「无损失／等价／无影响」**（R-006）。
6. **不得用「读代码看着在」下结论**；逐触发单独构造＋反向核对。
7. **报数必带指纹与口径**（R-015／R-008）；**「无法判定」不得写成「通过」**。
8. **不采用被验方脚本或其自检读数作结论**（OBS-005）；**一单结论不溢到另一单**。
