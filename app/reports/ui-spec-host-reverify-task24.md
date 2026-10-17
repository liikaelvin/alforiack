# task-24 报告：`host.ts` 变更后独立复核（补登指纹 ＋ C4 重跑 ＋ 两个负控制）

**分账声明**：本报告属 **task-24**。**本单 FAIL 计数**与**「C4 三态＝无法判定」**分别记、**不并入** task-7／task-17 的账。
**冻结指针注记（R-031，Lead 裁定 (a)）**：「§3 冻结实体**未变**；文件级哈希 `c6c70644…` 系冻结时刻的整文件状态，2026-10-12 因**冻结范围外**三行（§4.1／§6.3）订正变为 `2b1bc0b2…`；**核验 §3 完整性以 Lead 冻结账（T-236）口径为准**。」（已同时加进 task-7 与 task-17 两份报告）
**边界**：本单**未读任何资产**；未改 `app/src/**`、未改规格、未改判据（I-001）；单进程零 spawn（R-005）。

## 1 · 补登宿主模块指纹（R-021／R-015）——**本单第一个交件**

| 对象 | SHA-256（本单实测） | 备注 |
|---|---|---|
| `app/src/core/plugin/host.ts` | `dd5f447efc9e6f7cd9a4e6b15df72792d3d6ef29a6a06f593acafc3e9e7b212f` | 与 dev-core 通知的改后值**一致**（对照，非结论依据） |
| `app/dist/core/plugin/host.js` | `5ac10c3bb4ea20439f61b2adcbc10394e08b4a41587241af7dd91d01c8263115` | **本次复核所依据的构建产物** |
| `app/dist/core/plugin/index.js` | `ae44621859d07d9eb86694aef08efdbb3ac13579a05a51ba45b412be342894fa` | C4 步骤实际 `import` 的入口 |
| `app/verify/check-ui-spec.mjs`（**v3**，300 行） | `79431113ac68819eac878972042b9364bc032faa3acfcbe930db933b7cf8d9e3` | 本单扩展 C4 步骤 |

- **产物新鲜度自证**（避免重演「读数取自变更前 dist」）：`grep app/dist/core/plugin/host.js` ⇒ **L80** `pendingRestoreLayers: () => [...preMountSurfaces.keys()]`、**L148** `preMountSurfaces.delete(entry.layer); // task-16 修残留…`。源码对应 **L84／L103／L171**。
- **仪器 v2→v3（R-031 改前→改后）**：C4 步骤由「仅双侧对账」→「双侧对账 ＋ 只装不卸负控制 ＋ 卸后残留清理」，v2 `64599a84…`（272 行）→ v3 `79431113…`（300 行）。

## 2 · C4 重跑（声明侧 ↔ 宿主 mount 留档；双侧先断言条数>0）

命令：`node app/verify/check-ui-spec.mjs --mode=c4` ⇒ **exit=0**

| 步骤 | 读数（本单实测） | 判定 |
|---|---|---|
| `C4-declared-vs-mount` | **声明 1 项**＝`demo-expression-tagger(表达层)` ↔ **mount 留档 1 项**＝`demo-expression-tagger`；解析条数双侧均 >0 | **PASS**（一致） |
| `C4-residue-cleanup` | 卸载 `[demo-expression-tagger:ok]` ⇒ **卸后待还原层＝0**、`loadCount()=0`、残留表 `[]` | **PASS**（该层键不存在） |
| `C4-NC-mountonly-pending` | 只装不卸 ⇒ `pendingRestoreLayers()=`**`["表达层"]`** | **负控制报出＝有效** |

- **口径（R-008）**：声明侧＝`app/src/plugins/**`（`.ts`）内 manifest 常量（`id`／`declaredLayer`）的机械抽取；运行时侧＝`app/dist/core/plugin/index.js` 的 `createPluginHost()` **在内存中真实 mount／unmount** 所返回的 `MountRecord` 与 `pendingRestoreLayers()`；两侧各先断言条数>0，否则该步判**无效**。
- **独立复算（§任务 4）**：上述 SHA、两侧条数、残留表读数**均由本单自算**；dev-core 的留档数值**未**用作结论依据（仅在 §1 作哈希对照并已注明对照关系），其 `check-stage9-repeat` 的 `11/11` 等自检读数**未被采用**。

## 3 · 两个负控制（**预注册，事后不换**）

| # | 负控制（方向） | 结果 | 不报错的后果 |
|---|---|---|---|
| NC-1 | **只装不卸** ⇒ `pendingRestoreLayers()` **必须非空** | 实测 `["表达层"]`（非空）⇒ **报出** | 若为空 ⇒ 该检查无法报出残留 ⇒ **判无效**（仪器实现为 INVALID，exit=3） |
| NC-2 | **卸载后残留表内该层键不存在** | 实测 `[]`（该层键已删）⇒ **成立**；且 NC-1 已证该表**确实能**持有该层键（判据有区分力） | 若卸后仍含该层键 ⇒ **FAIL**（`preMountSurfaces.delete` 未生效） |

- **回归**：`NC-P1` 仍 **FAIL exit=2**、`NC-VAC` 空目录仍 **INVALID exit=3** ⇒ 本单改动未使既有负控制失效。

## 4 · 三态结论（与 FAIL 计数分开记）

- **C4 三态＝「无法判定」**（**保持不动**）：冻结版 C4 的「通过」要求**界面上能逐项列出当前装着的功能模块／插件**并与加载集合逐项一致；**界面侧无该清单落点**（UI 未落地，现状 B6）⇒ 界面侧不可清点 ⇒ 无法判定。
- **本单机检项**：`C4-declared-vs-mount` PASS、`C4-residue-cleanup` PASS、NC-1 有效、NC-2 成立 ⇒ **本单 FAIL 计数＝0**、INVALID＝0。
- **分账**：本单读数**不并入** task-7（其 C4 对账读数已按 R-020 作废、FAIL 计数仍 0）与 task-17；task-7 的「C2 整体仍无法判定」「FAIL 0」两句**未改**。
- **效力边界（R-020／R-015）**：本单结论**只对 §1 所列三个指纹成立**（`host.ts` `dd5f447e…` ＋ 两个 dist 产物）；其中 `app/dist/**` 依 L-9 属**可再生构建产物**，**dist 一变，本单读数即需重跑**。

## 5 · 交付与登记

- 本报告 `app/reports/ui-spec-host-reverify-task24.md`；仪器 v3 `app/verify/check-ui-spec.mjs`（`79431113…`）。
- R-031 注记已加：`app/reports/ui-spec-verification.md`（§7.1 ＋ 首行）／`app/reports/ui-spec-verification-task17.md`（首节）。
- R-007 登记见 `team/write-log.md`（本单行）。
