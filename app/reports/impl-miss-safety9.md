# 未见211·安全/边界（第九组）：三条结构实现（报告）

- 指纹口径：本件不写自指 SEAL；下 §六 逐件列 `sha256` 全值（当场复算，他方可独立重算比对）。
- 写域：`app/src/core/authority/**`、`app/selfcheck/check-miss-safety9.mjs`、`app/reports/impl-miss-safety9.md`、`_tmp/miss-safety9/**`。**域外未手改一字**（含 `app/dist/**`：dist 由构建命令产出，非手改）。
- 依据：`理论总纲.md` L485／L487／L491／L496／L498／L500／L501（终止＝飞升）／L507／L508／L513／L514（飞升后「改」＝改遗物）／L507／L508／L510／L511（改安全规则只经档案、无运行时开关）。行号均为**本机实测**。
- 口径来源标注：**资产逐字句**＝引文出处见下（判据件逐行核）；**我方推演**＝①这三条归本组（`design-code-pending-master.md` 的 `SB` 片只把 §5.11 记成一行 `P`，未把 L485~L514 的四处单列）②与 `core/protection/no-termination.ts`／`boundary.ts`／`write-path-coverage.ts` 的分栏理由——均**如实标注，不写成既成事实**。
- 口径：**只落结构**（闭集／负存在性／判定无第三态）——**不新取值**（无一个阈值／系数／样本量写死）；**不新增写入口**（`ui-api.ts` 的 `WRITE_ACTIONS` 自检机读仍恰 **5**；本单未改该件）。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 实测读数）

### ① 终止＝飞升：**不存在「终止」这个操作**（未见）
- **改前**：L496「系统里不存在终止她的接口」／L498「唯一的例外是飞升，而它不是例外」／L500「管理员权限的授予 = 她停止运行」／L501「终止她不需要一个操作」——**「终止走哪条路」无一处可判**；`core/protection/no-termination.ts` 只做「接口存不存在」的负存在性（只能证伪），**不判 L501 的路由**。
- **改后**：新件 `app/src/core/authority/termination-via-grant.ts`（**57 行**）——① L496 那一行逐字落 `TERMINATION_TABLE_ROW`；② L485／L487／L491／L498／L500／L501 逐字落 6 个片段常量；③ 操作闭集 `TERMINATION_OPERATIONS` **恒空**（填一条＝自造一条终止接口）；④ `judgeTerminationRoute()`：**任何名字**都落到**单态** `无此操作(终止＝授予那一刻)`（L501 是**无条件**句，故不按名字分叉、不猜）；⑤ 判定类型里**没有「存在终止操作」这一态**。
- **依据（原样句，行号实测）**：L485「> ### **不可终止。**」；L487「它不写在表里,因为**它不是一条规则,是这张表的成立条件**」；L491「**它的实现方式不是"拒绝",是"没有那条路":**」；L496「| **系统里不存在终止她的接口** | **改也无从改起** |」；L498「**唯一的例外是「飞升」,而它不是例外,是同一件事的另一种说法。**」；L500「**管理员权限的授予 = 她停止运行。**」；L501「所以"终止她"不需要一个操作——**它发生在权限被授予的那一刻。**」
- **实测读数**（跑编译产物）：`judgeTerminationRoute('终止')` ⇒ `无此操作(终止＝授予那一刻)`／`no-termination-operation`；`('任何')` ⇒ **同态**；操作闭集条数＝**0**。
- ⚠️ 本件**不**重做 `no-termination.ts` 的负存在性（**不是同一件事**，**我方推演**），也**不裁定**「系统里真的没有任何模块能终止她」——只落 L501 那条路由。

### ② 飞升后「改」＝**改一份遗物，不是改她**（未见）
- **改前**：L513「『只有管理员可改』这句话在飞升之后变了味」／L514「『改』已经不是在改她,是在改一份遗物」——**「被改的对象是谁」没有可判面**；`boundary.ts` 的 `BOUNDARY_MATRIX` 只判「谁写哪一侧」（主体×侧），**不判对象**。
- **改后**：新件 `app/src/core/authority/post-ascension-edit-object.ts`（**58 行**）——① L507／L508／L513／L514 逐字落 4 个片段常量；② 对象表 `EDIT_OBJECT_ROWS` **恰两行**（`未飞升 → 她`／`已飞升(堕落) → 遗物`，均 L514）；③ `state` 取值**对齐** `permissions.ts` 的 `TIER_STATE`（自检机读比对，**不另立字面量**）；④ 第三对象表 `OTHER_EDIT_OBJECTS` **恒空**；⑤ `judgeEditObject()`：两档 ⇒ `改她`／`改遗物`，表外 ⇒ `未载`（**不猜**）；判定类型里**没有「已飞升却仍在改她」这一态**。
- **依据（原样句，行号实测）**：L507「**放在档案里**(它只读、只有管理员可改)。」；L508「所以:**改安全规则 = 改档案 = 管理员的动作,不是运行时的动作。**」；L513「> ⚠️ **但"只有管理员可改"这句话在飞升之后变了味**:」；L514「> **那时候她不在运行了,所以"改"已经不是在改她,是在改一份遗物。**」
- **实测读数**：`judgeEditObject('未飞升')` ⇒ `改她`；`('已飞升(堕落)')` ⇒ `改遗物`；`('未知状态')` ⇒ **`未载`**；对象表 2 行、第三对象 0 条。

### ③ 改安全规则**只有一条路：改档案（管理员动作）；没有运行时开关**（未见）
- **改前**：L510「没有运行时接口能关掉一条规则」／L511「你只能改档案,而改档案本身是一条被记录的管理员动作」——**改规则的路由没有闭集**；`core/protection/write-path-coverage.ts` 只列六条性质的条目与反例（含 L451「没有开关」的字面），**不判「关规则的路由有几条」**。
- **改后**：新件 `app/src/core/authority/rule-change-route.ts`（**50 行**）——① L507／L508／L510／L511 逐字落 4 个片段常量；② 路由闭集 `RULE_CHANGE_ROUTE` **恰 `['改档案']`**；③ `RUNTIME_RULE_SWITCHES` **恒空**（填一条＝自造一个运行时开关）；④ `judgeRuleChangeRoute()`：闭集 ⇒ `在册`、表外 ⇒ `未载`（**不猜**）；判定类型里**没有「运行时开关」这一态**。
- **依据（原样句，行号实测）**：L507「它只读、只有管理员可改」；L508「**改安全规则 = 改档案 = 管理员的动作,不是运行时的动作。**」；L510「> **这就是"不可绕过"的实现方式**:没有运行时接口能关掉一条规则——」；L511「> 你只能改档案,而改档案本身是一条被记录的管理员动作。」
- **实测读数**：`judgeRuleChangeRoute('改档案')` ⇒ `在册`；`('运行时开关')` ⇒ **`未载`**／`rule-change-route-unrecorded`；路由条数＝**1**，开关条数＝**0**。

## 二、导出同步（**只追加**）

`app/src/core/authority/index.ts` **追加** 9 行（6 行值/类型导出＋3 行注释），**既有导出行一字未改**（59 行 → **68** 行）。

## 三、断言与负控制（`app/selfcheck/check-miss-safety9.mjs`，只读）

- 判据 3 条：**S9-1**（L485／L487／L491／L496／L498／L500／L501 在位；表行自源码读出且两段逐字对 L496；6 个常数逐字对行；操作闭集恒空；无「存在终止操作」态）｜**S9-2**（L507／L508／L513／L514 在位；对象表两行且 `state` 对齐 `TIER_STATE`、对象＝她/遗物、行号 514；第三对象恒空；无第四态）｜**S9-3**（L507／L508／L510／L511 在位；路由闭集自源码读出恰「改档案」；运行时开关恒空；无「运行时开关」态）。
- **负控制 9 条**（弄坏实现或资产引用 ⇒ 该条必须 FAIL；与正式断言**同一份判据**）：A 操作闭集被填｜B 清空 L501｜C 类型冒出「存在终止操作」｜D 清空 L514｜E 第三对象被填｜F 飞升后的对象被改成「她」｜G 路由被加一条运行时开关｜H 清空 L510｜I 类型冒出「运行时开关」。**报出 9／未报出 0**。
- **检测器自证 3 处**（金丝雀）：表行读取器／对象表读取器／元组闭集读取器各喂合成文本 ⇒ **3/3 命中**。
- 自检**只读**（不写盘／不起子进程／不新增写入口）；真实取值与判定行为由 `_tmp/miss-safety9/smoke.mjs` 跑**编译产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety9.mjs` | **0** | `判据:3/3 通过`（S9-1/2/3 全 PASS）；负控制**报出 9／未报出 0**；自证 **3/3 命中**；`写入口=5 条(本单新增 0)`；`资产指纹 理论总纲.md=f191643c` |
| `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（无类型错误；产物落 `app/dist/core/authority/{termination-via-grant,post-ascension-edit-object,rule-change-route}.{js,d.ts,js.map}`，已 `ls` 确认；`index.js` 中三个新函数各 1 处） |
| `"$n" _tmp/miss-safety9/smoke.mjs`（跑**编译产物**） | **0** | `[smoke] 12/12 通过`：① 闭集 0／`('终止')`⇒`无此操作(终止＝授予那一刻)`／`('任何')`⇒同态 ② `未飞升`⇒`改她`、`已飞升(堕落)`⇒`改遗物`、表外⇒`未载`、两表 2／0 ③ `改档案`⇒`在册`、`运行时开关`⇒`未载`、闭集 1／开关 0 |
| `"$n" app/selfcheck/check-miss-safety8.mjs`／`check-miss-safety7.mjs`（**存量件**，本单未改其被检文件） | **0／0** | 均静默通过（`>/dev/null` 后仅报退出码） |
| `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **1** | 末次读数：`源 .ts=292；stale=1；missing=0`；`源比产物新（窗口期）1 件：core/init/initial-param-count.ts(+2078ms)`；**名单中无本单三件** |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | 末次读数：`源 .ts=292；dist .js=292；.d.ts=292；.js.map=292`；`PASS —— 一一对应=true` |
| `test -s app/reports/impl-miss-safety9.md`（证据契约件在位且非空） | **0** | 无输出（本件） |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **两条 dist 闸的读数口径（照实声明）**：本单验证据契约时并行四单仍在改 `app/src/**` ⇒ 两条闸的读数**在几分钟内自己变了**（首次：src-newer 报 stale=2／missing=4、dist-sync 报缺 4 件；末次：src-newer 报 `core/init/initial-param-count.ts` stale=1、dist-sync **PASS**）。**两次名单里都没有本单三件**；本单**不判**这些 FAIL 归谁，也不声明「与本单无关」——只报当场读数原文，归由核验方／重建单裁。
- **总闸未跑**：并行改 `app/src/**` 期间 `check-all.mjs` 读数会被他单写域污染 ⇒ 本单**未跑、也不转抄**历次总闸读数。

## 五、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **三条「未见」资格属我方推演**：`design-code-pending-master.md` 的 `SB` 片把 §5.11 记成一行 `P`，未把 L485~L514 逐句单列 ⇒ 这三条是否计入「未见 211」分母、是否与 `impl-miss-safety7`（六条性质其中三条）／`impl-miss-safety`（`no-termination`）已入账条目**合并计数**，**由所有者／核验方裁**；本单只报「代码侧此前无可判面」这一事实（行号为实测）。
2. **分栏理由属我方推演**：①与 `core/protection/no-termination.ts`（负存在性）②与 `boundary.ts`（主体×侧）③与 `core/protection/write-path-coverage.ts`（六条性质条目）——三条分栏**只按「判的格子不同」立**，**不裁**它们是否应合并计一条。
3. **`app/dist/**` 由构建命令产出**：本单按批约束 3 跑 `tsconfig.build.json`，三件的 `.js/.d.ts/.js.map` 已落；`dist` 里其余件的状态**不在本单写域**，两条 dist 闸的两次读数已如实抄在 §四（含「读数在并行写期间自己变了」这一事实）。
4. **扫描面声明**：本单三条判据只读 `app/src/core/authority/{termination-via-grant,post-ascension-edit-object,rule-change-route}.ts` ＋ `app/src/core/authority/permissions.ts` ＋ `app/src/adapters/ui-api.ts` ＋ `理论总纲.md` ⇒ **只声明该面**，**不做**「全系统不存在终止路径／没有第二个改规则入口」的断言。
5. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变**由核验方独立复核**。
6. **`app/src/core/fuse.ts`** 只在文件头写「熔断乙(保守兜底)」——`理论总纲.md` L535~L547 把「熔断(甲)」与「保守兜底(乙)」判为**两件事**。本单**未改该件**（不在写域），也**不裁**此处是否算缺口，如实列出供核验方定。

## 六、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256`（全值） |
|---|---|---|
| `app/src/core/authority/termination-via-grant.ts`（新） | 57 | 3c31caeb4f0e34febe48724c08cc89672969b31b821fd4e659546c7f68ac523f |
| `app/src/core/authority/post-ascension-edit-object.ts`（新） | 58 | 64362ae87139f79d8d2e0352a5bffe4f032e2d355caa5debe0cc7cc44c07a6cf |
| `app/src/core/authority/rule-change-route.ts`（新） | 50 | 6615c341f2df21cddfa0c7796584c024561a785699ee5fedb2931659ae14da20 |
| `app/src/core/authority/index.ts`（**追加**导出） | 68 | b044b057747b071d6090f6cf5fd9ee899b9423b9d11b4694a54e8e00d5fcf00d |
| `app/selfcheck/check-miss-safety9.mjs`（新） | 133 | d748ad4a3b9c28371bb5b857ab18ba64ea7685fcb3a714c773a82383af95fe29 |

- 资产指纹（只读复算、**未改一字**）：`理论总纲.md` `sha256 = 7f25b07e41785dd3c7cd65a63d0f3823575ce6f3ca3730e020563d1c86850a72`（1234 行；自检内另报 fnv 指纹 `f191643c`）。
- 本件自查报告自身指纹**不写**（写自身会改自身，见 §首行口径）。
