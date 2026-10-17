# 阶段 4 独立验收（verifier）· 世界系统 + 感知层

**口径声明（裁定 1）**：零 token 静态范围＝`app/src/core/world/** ＋ app/src/core/perception/**`，**不含全 `app/src` 字面全集**（阶段 1 既有的 2 处 `ports/llm` 不计入）。
**环境（R-020）**：Node v24.21.0；`tsc` 在；`app/node_modules` mtime 09:28:05（未触碰）。
**四条验收**（全部**自跑**；`app/verify/check-stage4.mjs` 为我方独立脚本）
1. **零 token — 通过**。静态：`node app/selfcheck/import-graph.mjs` → exit 0（60 文件：world 4／perception 2／role 34／host 10；世界→角色 0、角色→世界 0、世界/感知→模型 0、世界/感知→角色或宿主 0、共用形状疑似角色侧 0）；**我方独立扫描**（6 文件、导入图口径）模型 0 处、角色/宿主 0 处 → `S4_OWN_EXIT=0`。运行时：`node app/dist/cli/world.js --anchor app/data/world-anchor.minimal.json --fixture app/selfcheck/fixtures/world-window.json --record app/verify/out/rec-w1.json` → exit 0，留档内 **`modelCallCount=0` 可见** ＋ `zeroTokenScope` 字段在场。
   ▸ **口径乙（行级、含注释/字符串，R-008 报口径）另有 1 处命中**：`src/core/world/world.ts:31` —— 位于 `ZERO_TOKEN_SCOPE` **字符串字面量自身**（口径文本自指），**不是引用**。
2. **天气真的在变 — 通过**。同一留档：`windowTicks=72`、天气集合 **{晴,雨,阴}＝3 个取值（≥2）**；窗口声明在场（`测试输入 · 非产品数值`）；可重放见第 3 条。
3. **离线可精确重放 — 通过**。**两个独立进程**各写留档 ⇒ SHA-256 **同为 `B924FE30391E76244CF5C641CEE0A79D7C7BCF380A2D28BF6403D777E4893907`**（各 11254 字节，零容差）；与 dev-core 报的 `b924fe30…` 一致。
4. **双向无边 — 通过**。出：导入图 `worldToRole=0`；运行推进 72 tick **前后** `app/data/role-state.snapshot.json` SHA 均为 `091D87FB…2C9D` ✓，且**角色侧源码树＋替身共 61 个文件前后差异 0 条**（反向核对）。入：`roleToWorld=0`；`worldSharedRoleSuspects=0` ⇒ **无 `role-*` 例外需单列**。
**三项负控制（实测）**：① 合成「世界→角色」边（临时树 `core/world/w.ts → ../role/r.js`）⇒ 分类器**报出 1 条** ✓；② 换种子（`anchor.seed` 加后缀）⇒ 天气序列**改变**（前 10：`晴雨晴晴晴晴雨晴晴阴` → `晴阴阴雨雨雨雨雨晴阴`）✓；③ 权重为空 ⇒ CLI **exit 4**，报 `weatherWeights 必须是非空数组(R9:权重为空即停)` ✓。
**两项必核**：桩标注 ✓ —— 留档 `shapeStatus` 三项均 `桩 · 形状未转述` ＋ `registeredAs='阶段 4 收尾前必补转述'`（代码侧 `SHAPE_STUB`／感知层 `PERCEPTION_SHAPE_STATUS`）。替身标注 ✓ —— `role-state.snapshot.json`：`kind='测试输入 · 角色侧状态替身'`、`notProductData=true`、`trigger='阶段 3 真实状态落盘后…重做该项验证'`。
**回归**：11 个既有自检全 `EXIT=0`（阶段 0／1／注入机检／阶段 2 比较层／阶段 2 链／阶段 3／阶段 3b／convert／我的 check-static／check-stage2-r2／v9-freeze）。**R7／R8／R9** 由其中 check-stage3（R8 22 项标注 ＋ 不推项留空 ＋ 0 条即抛错）与 check-stage2-r2 覆盖，均 0。
**R-015**：我的实测哈希（见 `team/write-log.md` L303 批次行）与 dev-core 清单**逐项相符**（交叉核对 5 项：`role-state` `091d87fb…`、`import-graph.snapshot` `29dca576…`、`world-window.json` `00f5c133…`、`world-anchor.minimal.json` `c59c881c…`、两进程留档 `b924fe30…`）；我方脚本与产物哈希见 `app/verify/out/` 与报告附录。
**无法判定／张力**：① 行级含注释口径的 1 处命中（上文）**属口径自指**，不是引用 ⇒ 不影响判定；② 世界预设库数值仍**挂起**（触发＝接入真实锚点），本轮以测试输入驱动 ⇒ 其数值合理性**不属本次范围**、未评价；③ dev-core 自述「`role-state.snapshot.json` 曾短暂写坏、已同轮修复」——我按**当前哈希**核，无异常，**无需上报**。
