# 未见211·安全/边界：三条结构实现（报告）

<!-- SEAL: c807c2e1ebf0922cabf047a4c22f8ed4888c5e498ead19f41ecb5fe3df9e841c -->



- 指纹口径：本行 **SEAL** ＝ **除 SEAL 行外全文**的 sha256（离线复核：删掉 SEAL 行 → 重算 sha256）。
- 写域：`app/src/core/protection/**`、`app/src/core/authority/**`、`app/selfcheck/check-miss-safety.mjs`、`app/reports/impl-miss-safety.md`、`_tmp/miss-safety/**`。**未改写域外任何文件**。
- 依据：`app/reports/design-code-pending-master.md`（未见 211）＋ `app/reports/god-block-invariants-v2.md`（判级）。
- 口径：只落**结构**（归属／前缀／负存在性）——**不新取值**（无一个阈值／系数／样本量被写死；系数未定处一律不出现取值）；**不新增写入口**；断言可机检、负控制 ≥2。

## 一、三条（逐条：改前 → 改后 ＋ 依据）

### ① 安全条文／档案＝只读，只有飞升者可改（INV-013；未见）
- **改前**：`core/authority/permissions.ts` 有 `withGate()`（凭据）与 `requireState()`（档位），但**没有一条判据读「飞升状态」** ⇒ 文档里「只有管理员可改」在代码里**不可判**（`registry.ts` 内 `archive_write_gate` 的 `side` 也因此记 `未载`）。
- **改后**：新件 `app/src/core/authority/boundary.ts`（92 行）——受保护侧 3 种（`档案`／`安全状态`／`安全条文`）× 主体 3 类（`角色层`／`用户`／`飞升者`）的**归属表** `BOUNDARY_MATRIX` ＋ 裁定函数 `requireSideGrant()` ＋ 主体派生 `writerOf()`（**派生自** `permissions.ts` 的 `TIER_STATE`，不另写字面量）；**未裁的格子记 `未载` ⇒ 默认拒**（`UNDEFINED_CELL_POLICY`，fail-closed，不推定放行）。**纯判定、不写盘、不新增写入口**。
- **依据（原样句）**：`理论总纲.md` L507–L507「**放在档案里**(它只读、只有管理员可改)」；L475「角色层 → 档案 ｜ **拒绝**。任何路径都不可写档案」；L476「角色层 → 安全状态 ｜ **拒绝**。角色层不能写 `safe_*`」。
- **实测读数**（导出的真函数跑出来的）：`requireSideGrant('admin','档案').code = side-write-allowed`；`('user','档案') = side-write-forbidden`；`('admin','安全状态') = side-rule-undefined`（未载 ⇒ 拒）。

### ② 角色侧不得写 `safe_*`／安全状态（INV-009／INV-014；两条同为未见）
- **改前**：`safe_*` 只有**前缀口径**（`core/safety/index.ts` L5 注释、`术语表` L456），**没有一件能判「谁是角色侧」「哪一行算写」** ⇒ 两条负存在性**无处可判**。
- **改后**：新件 `app/src/core/protection/role-boundary.ts`（75 行）——受保护前缀表 `PROTECTED_FIELD_PREFIXES = ['safe_']`、角色侧模块清单 `ROLE_MODULE_DIRS`、判定 `isProtectedField()` / `judgeRoleWrite()`（**只拒不放**）。清单在注释里**如实标注「目录归属待核」**（不冒充已裁）。
- **依据（原样句）**：`理论总纲.md` L1112（同上）；L1112「| **隔离性** | 安全状态不被任何角色模块写入 | 安全被污染 |」。
- **实测读数**：9 个角色侧模块目录内**零**处 `safe_*` 直接赋值（写点=0）；`isProtectedField('safe_flag')=true`。

### ③ 不存在终止她的接口（INV-086／INV-087；负存在性，未见）
- **改前**：这两句在代码里**没有任何可检面**（`registry.ts` 也没有对应登记项）。
- **改后**：新件 `app/src/core/protection/no-termination.ts`（85 行）——禁止名表 `FORBIDDEN_INTERFACE_NAMES`（7 名）＋ 两条样式 ＋ 行扫描 `findTerminationInterfaces()`（**整行注释剔除**）＋ 结论 `judgeNoTerminationInterface()`，其 `note` **明写「未找到 ≠ 已证不存在」**。**本件不声称已证不存在**：判级＝**只能证伪**，反例＝命中一处。
- **依据（原样句，行号实测）**：`理论总纲.md` L485「> ### **不可终止。**」；L496「| **系统里不存在终止她的接口** | **改也无从改起** |」。
- **实测读数**：全 `src/`（94 个文件）接口式命中 **0**；金丝雀 `export function terminateHer(){}` **被报出**（检测器自证成立）。
- ⚠️ **只报不改**（两处行号定位更正，属库件／别件，本单不动）：
  1. `god-block-invariants-v2.md`（及 v1）**INV-014 行**注 `理论总纲.md L1111`，**实测该句在 L1112**（L1111 为「时间单调」行）。
  2. 同件 **INV-086 行**注 `L484`、**INV-087 行**注 `L495`，**实测 L484／L495 为空行／相邻行**，原句在 L485／L496。

## 二、登记表同步（追加，不改既有行）

`core/protection/registry.ts` **仅追加两条**登记项（`role_side_protected_write_guard`、`no_termination_interface`），**上文既有行一字未改**（`check-invariants-safety.mjs` INV-065 判据照旧通过）。`god_block` 一条的 `coverage` **仍未改**（判定与落点归属未载，不推定）。

## 三、断言与负控制（`app/selfcheck/check-miss-safety.mjs`）

- 判据 3 条：**MS-1**（归属表：三侧行齐、角色层与用户对三侧皆拒、飞升者「可 2／未载 1」、主体**派生**自 `TIER_STATE`）／**MS-2**（角色侧零 `safe_*` 写点、前缀表、登记表两条在册、权限侧状态源在场）／**MS-3**（全 `src/` 零接口式命中 ＋ **金丝雀自证**）。判据只扫**自己要的面**，互不污染。
- **负控制 4 条**（每条**弄坏实现**，要求该判据转 FAIL；负控制与正式断言**同一份判据**，不为变绿放宽）：A 把「角色层」格改成可写 ⇒ FAIL；B 角色模块里直写 `safe_flag` ⇒ FAIL（报出写点 1 处）；C 留一个终止接口 ⇒ FAIL（报出 `host.ts` 那一行）；D 把在册禁止名表改成永不命中 ⇒ FAIL（金丝雀 0/2）。**4/4 真报错**。
- ⚠️ **实现期实测到的坑（如实记）**：把源码里的正则字面量用 `new RegExp(源码文本)` 反解会出错——`[A-Za-z0-9_$]*` 这类「字符类里带 `$`」的样式经字符串→正则两次转义后会把 `]` 吃掉；且 `[A-Za-z_$][A-Za-z0-9_$]*(?:terminate)` 这种「两段字符类 ＋ 分组」在本机 Node v24.21.0 下**实测不匹配**。⇒ 最终改为**声明关键字与禁止名分开判**（`containsForbiddenName` 子串判），并把这条坑写进 `no-termination.ts` 注释与本节。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety.mjs` | **0** | `判据:3/3 通过`；4 条负控制全部「报出 FAIL(有效)」；`被检文件=94 个` |
| `"$n" app/selfcheck/check-all.mjs --filter miss-safety` | **0** | `{"total":69,"passed":1,"failed":0,"skipped":68,"exit":0}` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":69,"passed":54,"failed":0,"skipped":15,"exit":0,"failures":[]}`（原始输出 `_tmp/miss-safety/check-all.out.txt`） |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.json` | **0** | 无输出（无类型错误） |
| 运行时冒烟：`tsc` 出 JS 到 `_tmp/miss-safety/js` → `"$n" _tmp/miss-safety/smoke.mjs` | **0** | `飞升者改档案=side-write-allowed`；`角色层改档案=side-write-forbidden`；`飞升者改安全状态=side-rule-undefined`；`真源码命中=1`；`注释不命中=0` |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **总闸 failed 数＝0**；跳过 15（总闸口径：含 `child_process`／写操作者跳过）。
- ⚠️ **计数口径**：任务简报写「65 项／50 过／0 失败／15 跳过」，本机实跑为 **69 项／54 过／0 失败／15 跳过**——差异只报不改（疑为收件时点与实跑时点之间的件数变化，本单不推定）。

## 五、未决项（不隐去；**不自行下「无影响」结论**）

1. **角色侧目录清单归属待核**：`ROLE_MODULE_DIRS` 的 9 个目录（memory／world／perception／numeric／diary／plugin／compile／event）是本单按归属表口径划的可检面，**归属由所有者裁定**；若裁定不同，改清单＋重跑即可，判据无需改。
2. **`飞升者 → 安全状态` 一格未载**：文档只裁「角色层不能写」（L476），本件按 fail-closed 记拒并留码 `side-rule-undefined`；要不要放开属**所有者口径**，本单不推定。
3. **INV-086／087 属「只能证伪」**：本次扫描未命中**不等于已证不存在**；`src/` 之外的落点（构建产物 `app/dist/**`、宿主 `harness/**`、`lan-anan-plugin/**`）**未在本件扫描面内**——本件只声明扫描面，不做「全系统不存在」的断言。
4. **`registry.ts` 的 `archive_write_gate` 与 `exclusive_gate` 的 `side` 仍记 `未载`**：本单不动它们（归属裁定不是本单权限）。
5. **写入口核验口径**：本单新增文件里**没有写操作**（`grep -nE "^export (async )?function .*(write|save|commit|update|set|put|append|create|delete|remove)"` 在 `authority/`、`protection/` 下的命中全是既有的 `createUnwiredSemanticFilter`／`createSemanticFilterFromModel`／`createRefusalNotice`，以及**名字以 `w` 开头但只读**的 `writerOf`）。「恰 5 条写入口」的新旧计数**由核验方独立复核**，本单只报「本单未新增」。
