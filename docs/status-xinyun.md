# 方寸心云现状报告

日期：2026-12-04  
范围：`product/` 成品、`app/src` 代码、`app/runtime` 数据、`docs/` 设计与交接文档。

## 0. 2026-12-04 当日更新（覆盖下面第 4／5 节的旧结论）

新 UI 壳**已经接进产品**，下面第 4、5 节写的「仍是独立壳／刷新即重置／模拟」已作废：

- **一个进程发页面**：`serve.js` 自己发 `product/ui/index.html`（`app/src/adapters/local-service.ts` 的 `staticUi`），窗口地址就是后端端口；不再有夹在中间的 8100 静态页，页面也不再靠 `?api=` 找后端。token 由服务端注入 HTML。
- **启动器只留档案控制口**：`product/desktop/launch.mjs` 保留 `/__archives`／`/__new`／`/__switch`／`__delete`／`__rename`／`__sessions`／`__handoff`，地址经 `XINYUN_CONTROL` 注入页面。
- **壳的流程走真接口**：六步建档＝`/init/profile` → `/init/archive` → `/init/compile` → `/init/confirm`；对话＝`/turn`；历史＝`/chat/log`；档案列表／切换／新建／删除／DSH 会话绑定＝上面的控制口。旧 `app.html`／`create.html`／`chat.html` 已删除（构建白名单同步收窄）。
- **模型配置落盘**：`/ui/prefs` 写 `product/state/preferences.json`（`legal`／`coachSeen`／`model`）；`/ui/models` 拿用户填的 key 真问 `{baseUrl}/models`；`/ui/world-now` 真做一次 IP 定位＋天气。模型口（`app/src/cli/product-model.ts`）优先用这份配置，文件一变自动重建，不要求重启。
- **提示词补了一格**：`app/src/adapters/prompt-layers-wire.ts` 新增状态层 `state-user`（对方名字／性别／生日月份）——此前对方信息从未进提示词。
- **模型整机统一**：全局一个模型，不按角色分（页面上的模型徽章只读显示当前模型）。
- **现实同步走完整保底链**：`/ui/world-now` 调的是既有读数口 `createWeatherRealityReadout`（TTL → 定位 → 天气 → 断网按马尔可夫／种子推算，定位失败沿用上次城市），读数里 `source`＝`现实`／`推算` 原样回给页面，不冒充已联网。
- **档案名字只有库一个来源**（所有者 2026-12-04）：「名字直接从数据库中名字的那一栏镜像过来」。`launch.mjs:namesOf` 依次读 `draft.json → dead-archive.json → snapshot.json`，`archives/index.json` 里的 `name` **不参与显示**；页面侧栏只列建过档的档案，名字为空显示「未命名」占位、不写盘。
- **验收脚本入库**：`node app/scripts/ui-drive.mjs --url http://127.0.0.1:8099/` 会**用成品自带内核**（`XinyunKernel` 的 electron.exe + `main.cjs`，靠内核已有的 `XINYUN_DEBUG_PORT` 接口）把声明→模型→六步建档→对话点一遍并截图（`_tmp/ui-shots/`）——验的就是用户看到的那个窗口，不是另找浏览器模拟。内核缺文件或加 `--no-kernel` 才退回系统浏览器无头模式。
- **对话框顶部显示**：城市·天气（读数口给的，联网或「推算」）＋ 时段（断面 `world.daypart`，与提示词同源）。
- **DSH 会话按 DECISIONS #81 ⑥ 处理**：只做「给这个档案指定那条会话」，**不做跳转/展开**——那一边产品不显示，用户想看自己去 DSH 打开。
- **启动脚本编码纪律**：`product/desktop/start.ps1` 必须 **UTF-8 带 BOM**。本机只有 PowerShell 5.1（无 `pwsh`），5.1 对无 BOM 的 .ps1 按系统 ANSI（GBK）读，中文注释的字节会吞掉换行，解析器行号整体错位、报「括号不匹配」——用户双击就是「直接打不开」。`build-product.mjs` 打包时自动补 BOM（幂等），编辑工具丢不掉。

## 1. 一句话

产品已经能跑通“建档 → 对话 → 记忆/提示词分层”的后端闭环；但**新 UI 仍是独立壳，尚未替换产品窗口**。当前产品窗口还是旧 UI，当前档案目录为空。

## 2. 产品形态

- 桌面端：Electron 窗口 + 本地 Node 后端。
- 启动器：`product/desktop/launch.mjs`。
- 后端：`product/app/dist/cli/serve.js`，默认端口 `8099`。
- 前端：`product/ui/app.html`、`create.html`、`chat.html`。
- 默认记忆运行时：`MEMORY_RUNTIME=charter`。
- 默认提示词分层：`PRODUCT_LAYERS_V1=1`（启动器已默认开启）。

## 3. 已经跑通的部分

### 3.1 对话与模型

- 产品模型默认走云端 DeepSeek；可用 `PRODUCT_MODEL_TARGET=local` 切本地端点。
- 模型名、端点、key 从 DSH 配置/凭据取，不写死在代码里。
- 真实 cloud `/turn` 已验证通过：
  - `promptLayers.applied=true`
  - `stableHash` 有值
  - `systemChars/contextChars` 可核对
  - `inputTokens/outputTokens/cacheReadInputTokens` 有回填
- 一次干净测试读数为：
  - input 1383
  - output 96
  - cacheRead 1152
- 说明：这是临时测试运行目录的读数，不是当前产品档案。

### 3.2 提示词分层

- 四层结构已落代码：
  - 稳定层 → system
  - 状态层、动作记忆、涌现层 → 首条上下文
  - 返回区 → messages
- 稳定层带 `stableHash`，跨轮不变时可核对。
- 空段静默：没有内容的层不渲染。
- 动作记忆折叠区只留一句提示，不逐块摆块头。
- 稳定身份只放不可变生理事实：性别、种族、外貌、创生日期、创生年龄。
- 名字/自称不进稳定身份；空名字显示「未命名」，从认知层投影。
- 信念：稳定层只放当前结论；沿革只在查询高度重合时进涌现。
- 涌现三源：记忆按块原文、认知信念沿革、期待 open 链。
- 真实服务读数落盘：`app/runtime/prompt-layers.json`。

### 3.3 记忆与运行时

- `charter` 模式已接：
  - 三条链：挂桩、期待、信念；
  - 维护章程；
  - turn.post 后台整理；
  - 行式剧本、聊天记录、记忆库。
- 记忆链自检、提示词读法、行式剧本、期待续跑等都有门禁检查。
- 旧档案没有 `identity.json` 时，稳定身份为空并记 gap，不拿名字冒充。

### 3.4 建档与字段

原 `product/ui/create.html` 的字段已经整理：

- 角色：名字、生理性别、种族（体系/自填）、创生日期、创生年龄、社会身份/职业、你怎么称呼TA
- 你：名字、生理性别、生日、TA怎么称呼你
- 世界：自然、人文、时段
- 13 根轴：S1–S6 关系位置、S7–S8 底色、P1–P5 性格
- 自由描述
- 记忆：她记得的 / 她想记下的

原 UI 的种族体系、种族列表、13 轴问句与两端文案，已在新 UI 壳里逐字对齐。

### 3.5 测试

最近验证：

- 全量 `gate.mjs`：27/27 PASS
- gate-fast：16 步 PASS
- 提示词分层 e2e：开 11/11、关 3/3
- 真实 cloud 单进程 `/turn`：通过
- UI 壳：完整建档、聊天发送、模型弹窗、设置弹窗、蒙版引导、取消返回，已手动/CDP 走通

## 4. 新 UI 壳：做到哪一步

位置：`team/ui/`（成品镜像到 `product/ui/`；参照壳 `docs/ui-redesign-app/` 已删除）

已实现：

- 开屏 + 进度条
- 安全与声明：用户须知/隐私声明留空、同意勾选
- 首次模型设置：只支持 DeepSeek；填 Key 后获取模型列表；模型与思考等级；测试保存
- 欢迎页（仅第一次建档）
- 六步建档
- 三步蒙版引导（只出现一次）
- 步骤圆点可点击、条件满足变绿、只有确认页阻断
- 新建档案直接进建档第一页；已有档案可取消返回
- 对话页：档案侧栏、模型徽章、设置、发送
- 设置：DSH 桥接 / 会话绑定、删除档案
- 删除确认：输入档案名
- 世界同步：默认关，IP 提示，开启后自然/人文置灰，确认开始后锁定
- 动画：开屏、页面切换、圆点变绿、蒙版呼吸、弹窗、消息、输入中

## 5. 还没接进产品的部分

新 UI 壳是**独立的静态前端**，还没替换 `product/ui`：

- 产品窗口现在仍是旧 UI；
- 旧 UI 新建档案仍直接进旧表单，不走新六步流程；
- 新壳的模型获取/保存、记忆渲染、聊天回复、DSH 绑定都是模拟；
- 新壳刷新后状态重置；
- `coachSeen`、声明同意、模型配置、档案都只在内存里。

## 6. 当前数据状态

- `product/archives/index.json` 里现有 3 个档案：
  - 她 2（两个）
  - 她 3（当前）
- `product/app/runtime` 指向 `product/archives/a-mx7o7k76o997/app/runtime`。
- 该当前档案目录目前是空的，没有 runtime 文件。
- 因此现在打开产品，不能把“已有档案”当作完整可对话状态；需要重新建档或恢复档案数据。
- 当前没有 `prompt-layers.json` 读数（因为当前档案没有跑过 turn）。

## 7. 已知问题与风险

1. **产品窗口与新 UI 壳分裂**：最重要的风险。现在看到的和新做的是两套。
2. **新 UI 壳不落盘**：刷新即重置，不能当正式产品用。
3. **模型设置未接真实接口**：模型列表与保存是模拟；API Key 存储方案未实现。
4. **聊天/记忆渲染是模拟**：只证明界面，不证明真实对话。
5. **旧档案身份缺失**：没有 `identity.json` 的档案，稳定身份为空。
6. **信念沿革阈值未实测**：0.35 目前是首版默认。
7. **当前档案为空**：`她 3` 没有 runtime 数据，不能直接继续对话。
8. **工作区有未提交改动**：`app/src/adapters/prompt-layers-wire.ts` 有当前身份读取改动，尚未提交/未进最新成品构建。
9. **UI 自动化测试未入库**：目前是手工/CDP 验证，没有脚本化回归。

## 8. 建议下一步

1. **先把新 UI 壳接进 `product/ui`**，用旧后端接口跑通一次真实建档。
2. 接 `/init/archive`，让六步建档真的落盘。
3. 接真实模型列表与保存，替换模拟。
4. 接 `/turn`，替换模拟聊天。
5. 接档案列表、删除、DSH 会话绑定。
6. 接持久化：声明同意、模型配置、蒙版已看、世界锁定。
7. 旧档案身份补填；信念阈值用真实数据校准。
8. 给 UI 壳补自动化回归。

## 9. 文件地图

- 产品：`product/`
- 后端代码：`app/src/`
- 数据：`app/data/`
- 运行时：`app/runtime/`、`product/app/runtime`
- 新 UI 壳：`team/ui/`（`index.html`／`app.js`／`api.js`／`styles.css`）
- UI 流程：`docs/ui-redesign.md`
- 字段对照：`docs/ui-field-audit.md`
- UI 源码：`team/ui/`（交接文档 `docs/handoff-ui-shell.md` 已随参照壳一起删除）
- 提示词交接：`docs/handoff-prompt-layers.md`
- 记忆交接：`docs/handoff-memory-v2.md`
