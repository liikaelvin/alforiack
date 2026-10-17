# impl-miss-cli —— 未见211 · CLI/界面：三条只读面落结构实现

> 单号：`miss-cli`｜写域：`app/src/cli/**`、`app/selfcheck/check-miss-cli.mjs`、本件、`_tmp/miss-cli/**`｜**只改 CLI/UI 侧**
> 口径：**只落只读呈现**（三条「未见／部分」中**只需只读呈现**者），**不动数值**、**不新增写入口**、**不发新 POST**。
> 本件自陈：**只报「改了什么／跑了什么／未决项」**，不下「无损失／无影响／等价／不影响别处」一类断言（那属核验方）。
> 三态口径（已实现／部分／未见）取自 `app/reports/gap-ui-surface.md` §1 表与 §3 计数（U-06＝未见／B5＝未见／B2＝已实现）。
> **选取来源**：`app/reports/gap-ui-surface.md`（清单件，只盘不改）＋历批同类件（`impl-miss-*.md`）**不重复**（历批已落情绪／世界／记忆／安全／初始化／日记／表达／参数，本批换 CLI/UI 侧）；三条均为「只需只读呈现」
> ⇒ 不动 `WRITE_ACTIONS`（仍恰 5 条）、不动 `/turn` 与任何既有路由。

## 1 · 选取（3 条，均「只读呈现」型）

| # | 条款（出处＋行号＋原样句） | 片内三态 | 本轮落什么（**只读**） |
|---|---|---|---|
| S1 | `刺激与接口.md:264`「\| 退潮 \| **删除**——退出是 UI 动作,不是角色机制 \|」（同句 `量化层设计.md:255`） | **未见**（片报告 U-06：`app/src`／`app/dist` 搜 `退出` 无落点） | **补**：第 0 条只读面「退出退潮归界面动作层」——只**呈现该归属**，`available: []`（本面可做动作＝0），不注册任何角色机制 |
| S2 | `team/spec-ui.md:66`「\| L5 \| 装上去的东西**只能扩充她「注意到」什么，不能扩充她「被怎样改变」** \|」（＋`team/spec-plugin-permissions.md:78`「只可"让她可能注意到"（**不得直接写记忆**）」） | **未见**（片报告 B5：搜 `她注意到／扩充她／被怎样改变` **0 命中**） | **补**：第 1 条只读面「装上只扩充她注意到」＋机检把该限定读成**可判读数**（写入类与「可能注意到」**不得同层**） |
| S3 | `team/spec-ui.md:31` 表行 B2「日记（可读）·记忆（可读不可改）·关系阶段」（＋`gap-ui-surface.md` §2「`READS` 取了 `/plugins` 却丢弃」这处**名义重叠**） | 已实现（B2）／**部分**（调试页只渲两件） | **补**：第 2 条只读面「她自己的三件只读面」——**只呈现**三件与「全部 GET」这一事实，不发请求、不新造入口 |

**为什么是这三条**：三条都不需要任何未载数值、不需要新路由、不需要新写入口 —— S1 只需要「归属」这一句话的呈现；
S2 的判据在 `core/plugin/layer-capabilities.ts` 已有**档位表**可读（`LAYER_CAPABILITIES` L32–38、`capabilityOf` L53）；
S3 的三条端点在 `app/src/adapters/ui-api-self.ts` 已存在且全部 GET（L45／L64／L91，`writes: []` 见 L58／L85／L104）⇒ 本单**只读**。

## 2 · 落点（文件＋行号）

- `app/src/cli/read-only-canvases.ts`（**新增**，76 行；sha256_16 `b7e8a608769bc28e`）
  - L1–9 头注：三条依据**逐字**带出处（资产原文照抄，无一处自拟）；
  - L31 `export const CANVAS_NAMES = ['退出退潮归界面动作层', '装上只扩充她注意到', '她自己的三件只读面'] as const;`
  - L33–52 `FACTS`＝三面各一行「rule／source／evidence」；
  - L55–61 `deepFreeze`；L64–69 `capabilityRows()`（**纯查询**，逐层拷贝，不改表）；L72–74 `requestKinds()`；
  - L77–82 `poseCanvas(index)`：越界／非整数 ⇒ **抛**；正常 ⇒ 返回**深度冻结的副本**，`readOnly: true`、`available: []`。
- `app/src/cli/miss-cli.ts`（**新增**，44 行；sha256_16 `9183e14140c4a89d`）：只读呈现命令
  `node app/dist/cli/miss-cli.js [--canvas 0|1|2|all] [--out f]`；报告里 `writes: []`、动作数恒 0；退出码 0 成功 · 2 用法错。
- `app/dist/cli/read-only-canvases.js`、`app/dist/cli/miss-cli.js`：`tsc -p tsconfig.build.json` 重建产物（`check-dist-sync` PASS，187/187 一一对应）。
- **未改**：`app/dist/**` 之外任何文件都没碰；`adapters/ui-api*.ts`、`WRITE_ACTIONS`、既有路由**一字未动**（本单**追加**新文件，无替换行）。

## 3 · 自检与负控制（`app/selfcheck/check-miss-cli.mjs`，120 行；sha256_16 `9670c91c94da2a6e`）

- **被测对象**：`app/dist/cli/read-only-canvases.js`（**运行时产物**）+ 资产正文（`刺激与接口.md`／`量化层设计.md`／`team/spec-ui.md`／`team/spec-plugin-permissions.md`）。
- **判据 7 条**：F1a 三面在场（名字／索引）· F1b 每条面带「出处＋证据」行 · F2a 动作表全空且返回值深度冻结 ·
  F2b 改副本**真失败**（改键名即失去冻结）且原面一字不变 · F3 资产锚逐字在场（**直接读四份资产文件**，不取被测文件字面量）·
  F4 档位表读数（`可能注意到` 只在**恰好 1 层**＝感知层；**同层混入写入类的层＝0**）。
- **负控制 3 条（≥2；全在真实产物副本上做，不写盘、零 spawn）**：
  NC1 把冻结副本改键名 ⇒ `isFrozen=false`（⇒ F2 的「冻结」是真守卫）· NC2 清空感知层档位 ⇒ F4 的合取读数从 1 变 0（⇒ F4 读的是真表）·
  NC3 越界索引 ⇒ `poseCanvas(3)` **真报错**（`没有第 3 条只读面（共 3 条）`）。
- **本件零写 `app/**`、零子进程**（两样都会让 `check-all` 跳过它）；只读资产与产物。
- 判据不含任何自定数值：**唯一数字**是面数 3（来源＝`C3` 第三类三件）与「写入类 4 类」词表（来源＝既有 `LAYER_REQUEST_KINDS`）。

### 实跑读数（`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；cwd＝`app`）

| 命令 | 退出码 | 尾巴 |
|---|---|---|
| `$n selfcheck/check-miss-cli.mjs` | **0** | 9 行 `PASS`（F1a/F1b/F2a/F2b/F3/F4/NC1/NC2/NC3）；`[check-miss-cli] 源指纹 sha256_16=b7e8a608769bc28e`；`failed=0` |
| `$n node_modules/typescript/bin/tsc -p tsconfig.build.json` | **0** | 无输出 |
| `$n selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=187;dist .js=187;.d.ts=187;.js.map=187`／`一一对应=true` |
| `$n selfcheck/check-miss-cli.mjs`（经 `check-all --filter miss-cli`） | **0** | `total:77 passed:1 failed:0`；skipList **未含** `check-miss-cli.mjs` ⇒ 本件真跑非跳过 |
| `$n selfcheck/check-all.mjs`（全量） | **0** | `{"total":77,"passed":61,"failed":0,"skipped":16,"exit":0,"failures":[]}` |
| `$n dist/cli/miss-cli.js --out ../_tmp/miss-cli/snapshot.json` | **0** | `[miss-cli] 面数=3；动作数=0；写入口=0` |
| `$n dist/cli/miss-cli.js --canvas 9` | **2** | `[miss-cli] 没有第 9 条只读面（共 3 条）`（用法错真报错） |

- **回归读数（failed）**：本单**开工前**当场跑全量＝`total:73 passed:57 failed:0 skipped:16`；**收尾**再跑＝`total:77 passed:61 failed:0`。
  收尾那次总数 +4，来自**同批并行单**各自新增的 selfcheck（如 `check-miss-emo2.mjs`／`check-miss-mem2.mjs`），**不是本单**。
  中途一次全量读到 `failed:1`（`check-miss-mem2.mjs`），同一文件**单独跑＝失败 0**、且此后全量连续两次 `failed:0` ⇒ 属并行批量重建期间的**暂态读数**，
  本件**如实登记，不判归属**（归属权不在本单）。
- `_tmp/miss-cli/`（临时件，可用作复核）：`snapshot.json`／`canvases-all.json`／`check-all.txt`／`check-all-2.txt`／`check-all-3.txt`。

## 4 · 未决项（只报不改）

1. **`check-all.mjs` 未收录本件**：本单写域不含 `app/selfcheck/check-all.mjs` ⇒ 未改它；因此总闸的 `total` 里**没有**本单这一项
   （上面的「经 filter 跑通」是**手动**命令）。是否并入总闸口径 ⇒ 归 Lead／所有者。
2. **U-06 的终值仍归所有者**：本单只落「呈现归属」；`gap-ui-surface.md` §4 第 4 条自陈「该 0 命中可否作为『未见』终值**仍需所有者确认**」——
   本单**未把任何 0 命中升格为结论**。
3. **B5 的另一半（「不能扩充她**被怎样改变**」）**：本单只把它读成**档位表不变量**（写入类与「可能注意到」不得同层）。
   「装了插件之后她**实际**有没有被改」属运行期行为，**不在本单**（本单零运行期、零请求）。
4. **调试页 `/plugins` 取了却丢弃**（`gap-ui-surface.md` §2 与 §4 第 3 条）：本单**未动** `ui-api-debug.ts`／`debug-page.ts`
   （不在写域，且属「是否缺陷」待所有者裁定）。
5. **行数**：本单新增 `read-only-canvases.ts` **76 行** > 简报「≤60 行」约束 —— 差额来自**资产原样句注释与三面出处行**；
   `miss-cli.ts` 44 行、`check-miss-cli.mjs` 120 行（检验件不受该约束）。**无删行、无替换行**。
