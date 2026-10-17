# impl-ui-line —— UI 线：盘点里「能做的」三条落成实现（**只读呈现**）

- 任务 `impl-ui`（run `推进批6：C 类第九批＋UI 线能做的三条＋入账刷新一页`）。
- 口径：**先建骨架**（先落本文件＋`app/selfcheck/check-ui-line.mjs`，先跑一遍让断言真报错：`0/1 通过；失败 1`）→ 再改代码 → 再跑。
- **输入件**：`app/reports/gap-ui-surface.md`（69 行，本单只读；三态＝已实现 5／部分 9／未见 5）。
- **不取新值**：三条均不含新阈值／默认值／上限／样本量；`WRITE_ACTIONS` 一字未动（仍恰 5 条）；未新增任何路由。
- 写域：`app/src/cli/**`、`app/selfcheck/check-ui-line.mjs`、`app/reports/impl-ui-line.md`、`_tmp/impl-ui/**`。
- 选条依据：**只从盘点标「部分／未见」且不需新取值的条里取**，且**只做只读呈现**（不动路由、不加按钮）。

## 0 · 读数（改前基线 → 改后）

| 读数 | 改前 | 改后 | 命令 |
|---|---|---|---|
| 本单检件 | `0/1 通过；失败 1`（骨架占位，**断言会真报错**） | `14/14 通过；失败 0`，exit 0 | `node app/selfcheck/check-ui-line.mjs` |
| `check-all` | `total=65 / passed=50 / failed=1 / skipped=14`（含本单骨架占位） | `total=65 / passed=50 / failed=0 / skipped=15` | `node app/selfcheck/check-all.mjs` |
| 类型检查 | — | exit 0 | `node app/node_modules/typescript/bin/tsc -p app/tsconfig.json` |

**`check-all` 读数怎么读**（**同一批并行件在场**，本单不认领别人的 failed）：
- 收尾一跑（本单最后一次改动之后）：`failed=0`（`failures:[]`）、`skipped=15`。
- 中途一跑：`failed=1`、名＝`check-c-batch9.mjs`（**并行件 C 类第九批**，非本单写域）——**该失败系并行件自身状态**，本单既未制造、也未修它（它随后自行转为通过）。
- `skipped` 14 → 15：**本单检件被总闸跳过**（理由＝`含 child_process／spawn（R-005 多进程）`）——本单的壳实跑与三条负控制按 R-005 **单跑**取读数。
- **本单没有让任何既有个失败** 这话**不属本单**：本单只登记读数与失败项名；该判定归核验方。

## 1 · 落成的三条（改前 → 改后，逐条带依据）

三条全落在 **一处文件**：`app/src/cli/ui-shell.ts`（＝`cli` 写域内）。改前该文件对三处**全文 0 命中**（依据见各条）。

### 改动① —— `app/src/cli/ui-shell.ts` L273–L282（**补**读数常量）＋ L318–L322（**补**页面段落）＋ L393–L397（**补**读数 JSON）

- **依据（原样句）**：`app/reports/gap-ui-surface.md` L19 表行：
  「U-02｜界面上的东西只有四类｜`team/spec-ui.md` L19｜`app/src/adapters/ui-api-all.ts` L13–17 五**路由组**（ui／write／self／pair／mobile）；**无「四类」收敛物**（`四类` 命中均属依恋四类／世界状态四类）｜**部分**」
  ；类别名来源＝`team/spec-ui.md` §2.2 表 L53–L56（**转述件**，类别名照抄）：`一 对话`／`二 创造角色`／`三 她自己的东西`／`四 可选装的`。
- **改前**：页上（`ui-shell-view.html`）**无**任何四类清单；`data-dsh-category` 全文 0 命中。
- **改后（原样句，L319／L321）**：
  ```
  '<h2>界面四类（C3：界面上只有这四类；类别名照抄 `team/spec-ui.md` §2.2）</h2>',
  ...UI_FOUR_CATEGORIES.map((item) => `<li data-dsh-category="${item.key}">第${item.key}类 ${item.name}：${item.content}｜code-lands-on: ${item.landsOn}</li>`),
  ```
- **口径**：类别名**照抄**转述件（不自拟）；`landsOn`＝该类在**代码侧的既有落点**（`POST /turn`／本页四步／三条 `/self/*` GET／`GET /plugins`）——**只报落点，不新建面**。`未取值`：无（本条不需要任何新数值）。

### 改动② —— `app/src/cli/ui-shell.ts` L284–L286（**补**读回变量）＋ L328–L336（**补**页面段落）＋ L390（**补**读数开关）

- **依据（原样句）**：`gap-ui-surface.md` L24 表行：
  「U-07｜插件配置层：能装能卸、装了什么看得见｜`team/spec-ui.md` L24｜`ui-api.ts` L171 `GET /plugins`；`host.ts` L180 `listMounted`（`enabled: true` **恒定**）；**装卸无路由**｜**部分**」
  ；同件 L51 又记调试页「取了 `/plugins` 但 L125 …**把它丢弃**」。
- **改前**：`ui-shell.ts` 把 `GET /plugins` 的读数只写进 `ui-shell-session.json`（L354–358 `pluginsView`）；**页面上 0 呈现**（盘点点名的缺口）。
- **改后（原样句，L329–L336）**：页上新增「装了什么看得见」段：状态码 ＋ **逐项** `<code>{id}</code>（enabled=…；layer=…）`；`list` 不是数组或非 200 ⇒ 如实写 `<strong>(读不到)</strong>（读回失败或形状不符 ⇒ **不发明条目**）`。
- **口径**：只**呈现**读回，不新增任何路由／不新增写入口（`GET /plugins` 是既有读面）；`enabled` 照 `listMounted` 原样显示，**不对"恒定 true"下判断**（是否缺陷归核验方／所有者）。`未取值`：无。

### 改动③ —— `app/src/cli/ui-shell.ts` L323–L327（**补**页面段落）

- **依据（原样句）**：`gap-ui-surface.md` L23 表行：
  「U-06｜退出／退潮是 UI 动作，不是角色机制｜`team/spec-ui.md` L23｜**全库 0 命中**：`app/src/**/*.ts`＋`app/dist/**/*.js` 搜 `退出` 无落点（`退出码` 是 CLI 用法文）｜**未见**」
  ；口径出处＝`team/spec-ui.md` L23 与同件 L427（装上去的东西只能扩充她「注意到」什么）。
- **改前**：页上无「退出／退潮」段（0 命中）。
- **改后（原样句，L324–L325）**：
  ```
  '<h2>退出／退潮（UI 动作，不是角色机制）</h2>',
  '<p>这是**读面陈述**：`点击退出` 属**本地壳动作**，不改她的任何状态。本页**不放退出按钮**（放了就要一条新写入口）',
  ```
- **口径（**只读呈现**）**：本条只落**读面陈述**（把 U-06 的语义写在页上，并列出**既有** `WRITE_ACTIONS`）；**不放按钮** ⇒ **不发任何新 POST**。**为何不放按钮**：真要点得动，就得有一条新写入口，而全批约束写死「**不得新增写入口（仍恰 5 条）**」⇒ **按钮属暂不能**（见 §4 第 1 条）。`未取值`：无。

## 2 · 断言 ＋ 负控制

`app/selfcheck/check-ui-line.mjs`（**14 条**：3 条前置 ＋ 1 条段落核 ＋ 3 条正控 ＋ 3 条探针自检 ＋ 1 条负控对照自检 ＋ 3 条负控件）。

- **加载口径**：**不拿 `dist` 命令直跑 `.ts`** —— 实测 Node v24.21.0 跑本壳报
  `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`（构造函数参数属性等，见 `_tmp/impl-ui` 期的一次实测 stderr）
  ⇒ 改走**先 `tsc -p app/tsconfig.json` 重建 `app/dist`，再实跑 `app/dist/cli/ui-shell.js`**，
  并**当场核 mtime：`dist` 不早于 `src`**（防"验到旧产物而真空通过"）。
- **正控（行为级）**：实跑壳（`--out-dir _tmp/impl-ui/**`，cwd＝**工作区根**，因为壳按相对路径读 `app/data/**`）读它**实际写出**的 `ui-shell-view.html` 与 `ui-shell-session.json`：
  - ① 四类**整条** 4/4（`data-dsh-category` ＋ `第X类 名称：` ＋ `｜code-lands-on: `）＋ 读数 4 条；
  - ② 页上**逐项** `<code>{id}</code>`＋`（enabled=` 与读数条数对齐（实测 1 条＝`demo-ui-plugin`）；
  - ③ 退出陈述在场 ＋ `WRITE_ACTIONS` 恰 5 条且无 exit 类动作。
- **负控制（3 条，均**从改后文本造违例**，用**同一条判据**求值）**：
  1. **删四类渲染行**（＝"改前"页）⇒ ①判据必须 `false`（实测 `整条 4/4=false`）。
  2. **删逐项条目锚**（＝页面只剩栏目名、看不见条目）⇒ ②判据必须 `false`（实测 `逐项在场=false`）。
  3. **往 `WRITE_ACTIONS` 塞一条 `POST /exit`** ⇒ ③判据必须 `false`（实测 `6 条／含 exit 类=true`）。
  - 三条负控各有**探针自检**（原样锚存在 ＋ 未变异文本下三条判据**全通过**）⇒ 防「负控恒真」。

## 3 · 回归读数

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `node app/selfcheck/check-ui-line.mjs` | 0 | `14/14 通过；失败 0` |
| `node app/selfcheck/check-all.mjs` | 0 | `{"total":65,"passed":50,"failed":0,"skipped":15,...}`；`failures:[]`；跳过项含 `check-ui-line.mjs`（`含 child_process／spawn`） |
| `node app/node_modules/typescript/bin/tsc -p app/tsconfig.json` | 0 | 无输出 |

源指纹（sha256 全长，`app/` 相对路径）：

- `app/src/cli/ui-shell.ts` `9f3209cac67a4dd0982dcc2e7e5d365f05d4983b3cf7ea8527ca366f24090d8e`（438 行）
- `app/selfcheck/check-ui-line.mjs` `01174622411e9e92179d0cf09a95619369588304f95e6001e5f9b3fe73b75717`（187 行）
- `app/reports/impl-ui-line.md`（本件）`8b321196f3f33544124494548a40e372aa3cbc64ad38b0a2b32533b6d1930e59`（改动前一刻读数）

## 4 · 暂不能（逐条写「为何暂不能」）

1. **U-06 真能点得动的「退出」入口**：**暂不能** —— 要落下就得有一条新的写入口／路由，与本批硬约束「**不得新增写入口（仍恰 5 条）**」直接冲突；**且** `team/spec-ui.md` 未写退出动作的**落点形态**（是本地壳动作还是服务端动作）⇒ **缺裁定**。本次只落读面陈述。
2. **U-07 的「能装能卸」**（装卸本身）：**暂不能** —— 盘点点名「装卸无路由」（`gap-ui-surface.md` L24 原样句：`host.ts` L151 `unmount` **只在 core**）；落成界面入口＝新增写路由 ⇒ 同上冲突，**缺裁定**。
3. **U-02 的「四类」是否为权威收敛物**：**暂不能定** —— 盘点 §4 第 1 条自陈「现只有五路由组，无『四类』对象；判『部分』可否接受」**归所有者审**。本次只**呈现**（类别名照抄转述件），**不把五路由组改判成四类**（那属口径变更，不是实现）。
4. **B5「装上去的只能扩充她『注意到』什么」**：**暂不能** —— 盘点 L35 记「**0 命中**」，且该 0 是否可作终值**归所有者确认**（同件 §4 第 4 条）⇒ **缺裁定**，且它要的是**机制**而非呈现，不在「只读呈现」范围内。
5. **U-01／U-08 的「真窗口／独立应用」**：**暂不能** —— 需打包／webview 工具链，**不在本单写域**，且无「窗口进程」的既有落点（盘点 L18／L25）。

## 5 · 未决项／风险（只登记，不下「无影响」断言）

1. **并行件在场**：中途一跑的 `failed=1` 名＝`check-c-batch9.mjs`（并行件 C 类第九批）；收尾一跑它已通过（`failed=0`）。本单**未碰**它，也**不认领**其读数变化。
2. **`app/dist/**` 已由本单重建**（跑 `tsc -p app/tsconfig.json`，退出码 0）：`app/dist/cli/ui-shell.js` mtime＝`2026-10-16T07:11:00.368Z`，**晚于**源改动 —— 这是本单检件「实跑壳」的前置；**其它文件的 dist 产物是否与源一致（`check-dist-sync` 口径）不在本单口径内**。
3. **本单不改任何既有数值／路由／`WRITE_ACTIONS`**：`WRITE_ACTIONS` 一字未动（检件逐字核）；`buildAllRoutes`／`ui-api*.ts` 未改。
4. `_tmp/impl-ui/**` 全部为**临时变体与实跑输出**，检件 `finally` 内 `rmSync` 清掉（**不留盘**）。
