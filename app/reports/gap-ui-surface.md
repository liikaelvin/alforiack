# gap-ui-surface —— UI 线差距盘点：spec-ui 要求 vs 代码落点（含与调试页重叠）

**件性质**：清单件（只盘不判好坏、**不改任何代码／资产**）。口径：行数一律 `ctx-probe`。
**来源**：`team/spec-ui.md` §1–§3（件 223 行，指纹 `f0bdf1b8651ba77f`，本单只读 L1–L106）＋`app/reports/design-code-master.md`（45 行，`ade77898c036f519`）。
**当场读数与逐条命令**：`_tmp/gap-ui/readings.md`。**解释权在所有者，本单只有检索权与建议权。**

## 0 · 前置事实（两条，影响读法）

1. **`design-code-master.md` 里没有 UI 行**：该总表 22 片全部是「资产件↔代码」片，**无一片覆盖 UI 侧** ⇒ UI 线此前**未被并入总表口径**（`app/reports/design-code-master.md` L7–L31 逐行核）。
2. **「已实现」＝接口／静态面落点存在**，**不等于**「产品界面已落地」：本线全部落点都在 `adapters/ui-api*.ts`（HTTP 路由）与 `cli/*.ts`（离线跑一遍并写 HTML 快照）；`spec-ui.md` 自己的现状标是 **B6「UI 未落地」**（L97／L98／L99／L100）。

## 1 · UI 侧要求清单（去重后 **19 条**；出处逐条带行号）

三态＝**已实现／部分／未见**（「未见」含性质为「文档未载·归所有者」者，另注）。

| # | 要求（≤1 句） | 出处（件＋行号） | 代码落点（文件＋行号＋原样句） | 三态 |
|---|---|---|---|---|
| U-01 | 产品壳＝本地 UI 界面，非网页服务、非纯命令行 | `team/spec-ui.md` L18 | `app/src/cli/ui-shell.ts` L3「**PC 端本地窗口壳（甲）**」＋`app/src/adapters/local-service.ts` L5「只监听本机／私网」；**无窗口进程／webview**（glob+webview 检索 0 命中） | **部分** |
| U-02 | 界面上的东西只有四类 | `team/spec-ui.md` L19 | `app/src/adapters/ui-api-all.ts` L13–17 五**路由组**（ui／write／self／pair／mobile）；**无「四类」收敛物**（`四类` 命中均属依恋四类／世界状态四类） | **部分** |
| U-03 | 初始化界面：写档案→编译→看雷达图→同意／重来 | `team/spec-ui.md` L20 | `ui-shell.ts` L277 四步标题＋L321–336 `initSteps`；`ui-api.ts` L199–215 `/init/radar` | **部分** |
| U-04 | 能「呈现」她，不能「操作」她 | `team/spec-ui.md` L21 | `app/src/core/shell/presentation.ts` L21「`ARCHIVE_WRITE_PATHS: readonly string[] = []`」；`ui-api.ts` L97 `WRITE_ACTIONS` 恰 5 | **已实现** |
| U-05 | 档案确认后冻结、不可逆 | `team/spec-ui.md` L22 | `ui-api.ts` L266「重来＝初始化环节内部动作；**确认后拒绝**（冻结件 C2）」 | **已实现** |
| U-06 | 退出／退潮是 UI 动作，不是角色机制 | `team/spec-ui.md` L23 | **全库 0 命中**：`app/src/**/*.ts`＋`app/dist/**/*.js` 搜 `退出` 无落点（`退出码` 是 CLI 用法文） | **未见** |
| U-07 | 插件配置层：能装能卸、装了什么看得见 | `team/spec-ui.md` L24 | `ui-api.ts` L171 `GET /plugins`；`host.ts` L180 `listMounted`（`enabled: true` **恒定**）；**装卸无路由**（`host.ts` L151 `unmount` 只在 core） | **部分** |
| U-08 | 产品形态＝独立应用（不挂宿主） | `team/spec-ui.md` L25 | `ui-shell.ts` L124–131 自起本机服务（未挂宿主）；**无应用打包／安装物** | **部分** |
| U-09 | 阶段 7（DSH 适配器）暂缓、保留可选 | `team/spec-ui.md` L26 | 无落点（属建议，非判据） | **未见** |
| U-10 | 本团队范围到逻辑闭环为止，**不实现 UI** | `team/spec-ui.md` L27 | **已越界**：`ui-api*.ts` 12 条 GET＋`ui-shell.ts`／`mobilePageHtml` 两页 | **部分** |
| U-11 | 无 UI 层代码；有 core/shell 呈现层 | `team/spec-ui.md` L28 | glob `app/src/**/*.{html,tsx,jsx,css,vue,svelte}` **0 命中**；`presentation.ts` L24 只导出读函数 | **已实现** |
| U-12 | 所有者 T-197 五条产品方向（3 条有出处／3 条未载） | `team/spec-ui.md` L29 | 无落点 | **未见（未载·归所有者）** |
| U-13 | 长度预算未载；界面硬规矩不计入上下文工程 | `team/spec-ui.md` L30 | 无落点 | **未见（未载·归所有者）** |
| B1 | 第一类＝**对话**（唯一日常交互面） | `team/spec-ui.md` L53 | `ui-api.ts` L272 `POST /turn`；客户端 `app/src/clients/mobile/client.ts` L56「**对话一轮**（只呈现她的回答）」 | **部分** |
| B2 | 第三类＝**她自己的东西**：日记（可读）·记忆（可读不可改）·关系阶段 | `team/spec-ui.md` L55 | `app/src/adapters/ui-api-self.ts` L45／L64／L91 三条 GET；L58／L85／L104 `writes: []` | **已实现** |
| B3 | 第四类＝**可选装的**（功能模块挂上来的面） | `team/spec-ui.md` L56 | 仅 `ui-api.ts` L171 清单；**功能模块挂载面无落点** | **部分** |
| B4 | 限定 L2：「读」与「改」必须分开 | `team/spec-ui.md` L63 | `ui-api-self.ts` L58／L85／L104 三处 `writes: []` | **已实现** |
| B5 | 限定 L5：装上去的只能扩充她「注意到」什么 | `team/spec-ui.md` L66 | **0 命中**（搜 `她注意到｜扩充她｜被怎样改变`） | **未见** |
| C7 | 初始化四步顺序齐＋确认前重来可反复＋确认后无删档重开 | `team/spec-ui.md` L101 | `ui-shell.ts` L321–336（`markers: ['data-dsh-step="1".."4"']`、`restart.afterConfirmVisible`）；L300 两个 button 是**静态 HTML 字符串** | **部分** |

**未计入 19 条者**（性质＝团队构造，非文档要求）：`G-1`／`G-2`／`G-3`（`team/spec-ui.md` L77–L79）。
**§3 判据 C1–C6**（L95–L100）分别与 U-04／U-05／四类／U-07／U-01／U-06 **同一条线**，故不重复计数；其中 **C1 的动作全集口径**（L95「以 `app/src/core/shell` 的呈现／动作导出面为准」）已由 `presentation.ts` L21 满足。

## 2 · 特别核：调试页新件是否覆盖「可视化窗口」要求

**结论：不覆盖。** 依据：`app/reports/task-debug-design.md` L1 自陈「**开发者调试页**」；`ui-api-debug.ts` L5「**不加任何路由**（`buildAllRoutes` 与 `WRITE_ACTIONS` 一字不动）」；`debug-page.ts` L146 `writes: []`。

**重叠 4 条**（逐条给出重叠度）：

| 要求 | 重叠度 | 依据 |
|---|---|---|
| U-04 只呈现不操作 | **完全重叠** | `debug-page.ts` L145–146「本页发的写请求＝0」——与 `presentation.ts` L21 同一条读数 |
| B2 她自己的东西 | **部分**：三件里只渲两件 | `debug-page.ts` L36 `READS` 含 `/self/memory`／`/self/relation`，**不含 `/self/diary`**（渲染见 `ui-api-debug.ts` L121–L135） |
| U-07 装了什么看得见 | **名义重叠·实际未呈现** | `READS` L36 **取了** `/plugins`，但 L125 `const [present, state, , , world, memory, relation] = bodies;` **把它丢弃**；`DebugPageInput` 无 `plugins` 字段 |
| U-01 本机壳＋鉴权 | **同地基** | `debug-page.ts` L88 `buildAllRoutes`＋L19 token；但产出是离线 HTML 文件，非窗口 |

**未被调试页覆盖的 UI 要求**：U-02／U-03／U-05／U-06／U-08～U-13／B1／B3／B4／B5／C7（初始化四步、对话面、冻结入口、退出语义等**均不在调试页**）。
**另一处差异**：调试页 `L131 radar: buckets()` 用的是**代码直读常量**（`PARAM_RANGE_*`），**不经** `/init/radar` 接口——与 `task-debug-design.md` L21 计划的「来源路由」口径不同（**登记，不判**）。

## 3 · 计数（本单复算）

- **UI 要求共 19 条**：**已实现 5**（U-04／U-05／U-11／B2／B4）／**部分 9**（U-01／U-02／U-03／U-07／U-08／U-10／B1／B3／C7）／**未见 5**（U-06／U-09／B5／U-12／U-13；后两条性质＝未载·归所有者）。
- **与调试页重叠 4 条**（完全 1／部分 1／名义 1／同地基 1）。
- 计数口径：按本文件 §1 表行数人工点数；去重规则＝§2／§3 与 §1 的同一线要求只计一次。

## 4 · 待所有者审（本单不自拟、不改件）

1. **U-02「界面只有四类」在代码侧是否算有落点**：现只有五**路由组**，无「四类」对象；判「部分」可否接受。
2. **U-10 的越界已成立**（团队范围写「不实现 UI」，实则已产出 `ui-api*.ts` 与两页）——是否需更新 `team/spec-ui.md` L27 的现状口径，**归所有者／Lead**。
3. **调试页 L36 取 `/plugins` 却 L125 丢弃**：是否属缺陷、还是设计如此（`task-debug-design.md` 未载该取舍）。
4. **U-06／B5 的「0 命中」**正样本核（R-035）已做：同模式在 `team/**` 内有命中——`退潮` 见 `team/spec-world-presets.md` L105；`她注意到` 见 `team/theory-ledger.md` L5049 与 `team/spec-ui.md` L66；**代码侧确为 0**。仍需所有者确认该 0 可否作为「未见」的终值。
