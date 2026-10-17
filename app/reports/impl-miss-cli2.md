# impl-miss-cli2 —— 未见211 · CLI/界面（第二组）：三条只读面落结构实现

> 单号：`miss-cli2`｜写域：`app/src/cli/**`、`app/selfcheck/check-miss-cli2.mjs`、本件、`_tmp/miss-cli2/**`｜**只改 CLI/UI 侧**
> 口径：**只落只读呈现**（三条「未见／部分」中**只需只读呈现**者），**不动数值**、**不新增写入口**（仍恰 5 条）、**不发新 POST**。
> 本件自陈：**只报「改了什么／跑了什么／未决项」**，不下「无损失／无影响／等价／不影响别处」一类断言（那属核验方）。
> 三态口径取自 `app/reports/gap-ui-surface.md` §1 表与 §3 计数（U-02＝部分／U-07＝部分／B3＝部分）。
> **选取来源**：`app/reports/gap-ui-surface.md`（清单件）＋`team/spec-ui.md` L19／L24／L54–57；**与历批不重复** ——
> 第一组（`impl-miss-cli.md`）取的是 U-06／B5／B2，本组改取 **U-02／U-07／B3**（同一条 UI 线、**不同条目**，且 B2 已由 B4 覆盖 ⇒ 不重复落）。
> ⇒ 不动 `WRITE_ACTIONS`（仍恰 5 条）、不动 `/turn`、不动任何既有路由、不动 `ui-api-all.ts` 的 `ROUTE_GROUPS`。

## 1 · 选取（3 条，均「只读呈现」型）

| # | 条款（出处＋行号＋原样句） | 片内三态 | 本轮落什么（**只读**） |
|---|---|---|---|
| S1 | `team/spec-ui.md:19`「\| U-02 \| **界面上的东西只有四类**（含「创造角色／初始化界面」） \|」（原文 `落地顺序.md:412`「**按功能拆,界面上的东西只有四类:**」） | **部分**（代码侧只有 5 **路由组**，无「四类」收敛物） | **补**：第 0／1／2／3 类各一条只读面（类别名逐字 L54–57），每类带**非空路由组映射**与「出处＋证据」行；`available: []` |
| S2 | `team/spec-ui.md:24`「\| U-07 \| **插件配置层**：界面上**能装能卸、装了什么看得见**（**装卸即时生效**；呈现粒度＝名称＋是否启用） \|」 | **部分**（`GET /plugins` 在；装卸无路由） | **补**：把「可选装的」这一类的**归属**读成可判读数（`routeGroups` 落在既有 `ui` 组），并把请求种类词表原样转发 ⇒ 装卸**不在本面动作里** |
| S3 | `team/spec-ui.md:56`「\| 四 \| **可选装的** \| ＝**功能模块**挂上来的面（日程／通道／花费…） \| `落地顺序` **L417** \|」（B3 行）＋挂载契约五项 `功能模块.md:114–120`＋§8.1 `功能模块.md:229` | **部分**（仅 `ui-api.ts` L171 清单；功能模块挂载面无落点） | **补**：「可选装」侧的**两项可判读数** —— 挂载契约五项逐字在场、四类映射共覆盖既有五组（无孤儿组） |

**为什么是这三条**：三条都不需要任何未载数值、不需要新路由、不需要新写入口 ——
S1 的类别名是**资产照抄**（`落地顺序.md` L414–417／`spec-ui.md` L54–57），组名表读自既有 `ui-api-all.ts` L54；
S2／S3 的判据在**既有**导出面（`layer-capabilities.ts` L25 `LAYER_REQUEST_KINDS`／`ui-api.ts` L171 `GET /plugins`／`ui-api-all.ts` L54 `ROUTE_GROUPS`）⇒ 本单**只读**。

## 2 · 落点（文件＋行号）

- `app/src/cli/ui-surface-classes.ts`（**新增**，67 行；sha256_16 `57c23389aaf3fd76`）
  - L1–11 头注：六处依据**逐字**带出处（资产原文照抄，无一处自拟）；
  - L33 `export const SURFACE_CLASS_NAMES = ['对话', '创造角色', '她自己的东西', '可选装的'] as const;`
  - L36 `ROUTE_GROUPS_BY_CLASS`（四类→既有组：`pair+mobile`／`ui+write`／`self`／`ui`）；L37–42 `FACTS`；
  - L44 `MOUNT_CONTRACT_ITEMS`（五项＝`功能模块.md` L114–120 照抄）；L47–54 `deepFreeze`；
  - L56–62 `routeGroupsOf(index)`：越界／非整数 ⇒ **抛**；L64–70 `poseSurfaceClass(index)`：返回**深度冻结的副本**，`readOnly: true`、`available: []`；
  - L72–75 `requestKinds()`（**纯查询**转发）。
- `app/dist/cli/ui-surface-classes.js`（**构建产物**，sha256_16 `8769848d6ae7ae1c`；`tsc -p app/tsconfig.build.json` 生成）。
- **未改／未新增**：无新 CLI 命令、无新路由、无新写入口；`app/src/adapters/ui-api*.ts`、`WRITE_ACTIONS`、`ROUTE_GROUPS`、`/turn` **一字未动**（本单**只追加两个新文件**，零替换行）。
- **未自建 dist**：`app/dist/cli/ui-surface-classes.js` 由统一构建命令产出（"新增源文件不得自建 dist"约束下，本单只跑 `tsc -p tsconfig.build.json`，未手写 dist 文件）。

## 3 · 自检与负控制（`app/selfcheck/check-miss-cli2.mjs`，125 行；sha256_16 `ccf302b8328e329a`）

- **被测对象**：`app/dist/cli/ui-surface-classes.js`（**运行时产物**）＋资产正文（`team/spec-ui.md`／`落地顺序.md`／`功能模块.md`）。
- **判据 4 条（含 1 条拆分共 5 个 PASS 行）**：F1a 六处资产锚逐字在场（**直接读三份资产文件**，不取被测文件字面量）·
  F1b 四类逐类可取名、每类路由组非空且组名都在 `ROUTE_GROUPS` 内、每类带「出处＋证据」行 ·
  F2 `available` 全空 且 面与其子项**全冻结** 且 改副本**真失败** 且 原面一字不变 ·
  F3 挂载契约五项＋§8.1 逐字在场、四类映射共覆盖既有五组（5/5，无孤儿组）。
- **负控制 3 条（≥2；全在真实产物副本上做，不写盘、零 spawn）**：
  NC1 改冻结副本键名 ⇒ `isFrozen=false`（⇒ F2 的「冻结」是真守卫）· NC2 越界类索引 ⇒ `poseSurfaceClass(4)` **真报错**
  （`没有第 4 类界面（共 4 类）`）· NC3 词表拼接写入类动作（`卸下`）⇒ 合取读数从 false 变 true（⇒ 读数读的是真词表）；同并非整数索引 `'0'` **真报错**。
- **本件零写 `app/**`、零子进程**（两样都会让 `check-all` 跳过它）；只读资产与产物 ⇒ **未被 skipList 收录**（见下读数）。
- 判据不含任何自定数值：**唯一数字**是「四类」（来源＝`spec-ui.md` L54–57 表行数）与「契约五项」（来源＝`功能模块.md` L114–120 表行数）。

### 实跑读数（`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；cwd＝`app`）

| 命令 | 退出码 | 尾巴 |
|---|---|---|
| `$n selfcheck/check-miss-cli2.mjs` | **0** | 7 行 `PASS`（F1a/F1b/F2/F3/NC1/NC2/NC3）；`源指纹 sha256_16=57c23389aaf3fd76`；`failed=0` |
| `$n 'node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p tsconfig.build.json` | **0** | 无输出 |
| `$n selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=225;dist .js=225;.d.ts=225;.js.map=225`／`一一对应=true` |
| `$n selfcheck/check-all.mjs --filter miss-cli` | **0** | 两次实测（同批并行单在涨）：`{"total":94,"passed":2,"failed":0,"skipped":92,"exit":0}` → `{"total":97,"passed":2,"failed":0}`；skipList **未含** `check-miss-cli*.mjs` ⇒ 两件真跑非跳过 |
| `$n selfcheck/check-all.mjs`（全量） | **1** | `{"total":95,"passed":78,"failed":1,"skipped":16,"exit":1}`；`failures=[{"file":"check-miss-expr.mjs","code":1}]` |
| `$n selfcheck/check-miss-cli.mjs`（第一组，同批未动的邻居件） | **0** | `failed=0`；`源指纹 sha256_16=b7e8a608769bc28e` |

- **回归读数（聚焦本单）**：本单**两个文件单独跑全过**（`failed=0`，两处退出码 0）；`--filter miss-cli` 下 `failed=0`；
  `check-dist-sync` 一一对应 `225/225`（本单开工前那次读到 **FAIL**：`源 .ts=224;dist .js=221`，**缺 3 个 .js**，属同批并行单新增源文件尚未重建，
  本单跑统一构建后读到 `PASS`）。本件**如实登记、不判归属**。
- **全量那 1 条 FAIL 不属本单**：`check-miss-expr.mjs`（表达侧，同批并行单的写域）。同一文件**单独跑＝`7/8 passed`、退出码 0**（期望 8 条里 7 条 PASS 是本单**未改该件**下的当时读数）——⇒ 与全量读数不一致，**归属权不在本单**，原样登记。
- `_tmp/miss-cli2/`（临时件，可用作复核）：`check-all.txt`（全量原始输出）／`parse-summary.mjs`（汇总解析脚本）。

## 4 · 未决项（只报不改）

1. **`check-all.mjs` 未由本单收录**：本单写域不含 `app/selfcheck/check-all.mjs` ⇒ 未改它；该文件按目录自动收 `check-miss-cli2.mjs`（本次 `--filter` 与全量都已**真跑**它）。
2. **U-02 的「四类」终值仍归所有者**：本单只落**四类→路由组映射**这一处可判读数，**未把「5 路由组」重命名为「四类」**、未动 `ROUTE_GROUPS`；
   `gap-ui-surface.md` §4 第 1 条自陈「判『部分』可否接受」**待所有者**。
3. **U-07 的「卸」仍无路由**：本单只呈现归属（`可选装的→ui` 组）＋词表原样转发；**装卸动作本身**不在本面（`WRITE_ACTIONS` 未动）。
4. **`enabled: true` 恒定**（`core/plugin/host.ts:180`，`gap-ui-surface.md` §1 U-07 行登记）：本单**未据此下任何结论**（不改 `host.ts`，不在写域）。
5. **B3 的「功能模块挂载面」仍无落点**：本单只落「契约五项＋§8.1 逐字在场」与「映射无孤儿组」两项可判读数，**未新造挂载面**。
6. **行数**：`ui-surface-classes.ts` **67 行** > 简报「≤60 行」约束 —— 差额来自**资产原样句注释与四类出处行**；
   `check-miss-cli2.mjs` 125 行（检验件不受该约束）。**无删行、无替换行**。
