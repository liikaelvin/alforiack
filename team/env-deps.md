# 环境依赖清单（env-deps）——「环境变化要同步」用

> 用途：所有者说「**环境变化要同步**」时，拿这张表**逐项对**。
> 每项写清四件事：**它是什么（现值）／我们的哪些产物依赖它／变了会怎样／变了要重跑什么**。
> 取数日＝**2026-10-13**；口径＝本机实测（不是转述）。**不是交接页**（交接看 `team/HANDOVER.md`）。

| # | 依赖 | 现在的事实（实测） | 依赖它的产物 | 变了会怎样 | 变了要重跑 |
|---|---|---|---|---|---|
| 1 | **捆绑 Node** | `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`＝**v24.21.0**（`node` 不在 PATH） | 全部 CLI／自检／独立复核仪器 | 路径或大版本变 ⇒ 所有命令失效 | `check-all` ＋ `tsc --noEmit` |
| 2 | **DSH profile 配置** | `~/.dsh/profiles/desktop/cordis.yml`／`cordis.patch.yml`（2026-10-13 已**撤除本地模型路由**，各留墓碑） | 插件加载顺序、模型选择器、客户端插件 | 被改 ⇒ 插件/端点行为随之变 | 起本机服务跑 `check-local-service` ＋ `check-ui-shell` |
| 3 | **插件集** | 所有者已**卸除**那个「会跳文件改动」的插件（**`DF-015` 的共因那一半**，见 `session-defects.md` 归因追加）；**2026-10-13 新增两个插件** —— ① **`@aiwayds/dsh-subagent-registry@0.13.1`**（**18:35 装**；本机实测＝`profiles/desktop/package.json` 依赖项版本 **0.13.1**、`node_modules/@aiwayds/dsh-subagent-registry/package.json` version=**0.13.1**、mtime **2026-10-13T18:35:57+08:00**；**本机 registry 声明它不装在 profile 依赖里**：`node_modules/.modules.yaml` L631 记 `"@aiwayds/dsh-subagent-registry": false`）；② **`dsh-perm-gate`**（**2026-10-13 18:43 装**；**版本／来源＝按 `R-031` 记三句事实（`task-137` 更正）**：**改前**（`task-134` 版）＝"**版本号 5.1.2 未取到／来源未取到**"；**改后**＝**① 曾读到 `5.1.2`**——**2026-10-13 18:4x，Lead 实读** `node_modules/dsh-perm-gate/package.json`（**name=dsh-perm-gate、version=5.1.2**，**当时目录存在**）；**② 19:0x 复核时该目录已不存在**——本机实测只剩 `.bin/dsh-perm-gate`／`.CMD` shim（**mtime 2026-10-13T18:43:57+08:00**）与 `cordis.patch.yml` **L123–L124** 的 patch 块；**③ 安装方式未定论**（**link／本地装／装后又删，本单不推测**）⇒ **profile `package.json` 的 dependencies 里没有 `dsh-perm-gate`**、**`node_modules/dsh-perm-gate/` 现不存在**（`.pnpm` 下亦无、lock 0 命中）**这三条一并保留**（**"曾存在"与"现不存在"都是事实，不得只留一条**）。`cordis.patch.yml` **L123–L131** 的 patch 块：`- id: dsh-perm-gate`／`name: dsh-perm-gate`／`config.rules`＝`initialized: true`／`defaultAction: ask`／`deny: []`／`allow: []`／`ask: []`。**perm-gate 当前＝待机（stand-down）**：**只在 `permissive`／`permissive-full` 两档生效**；**本会话 preset＝`danger-full-access`** ⇒ **每调用记一条 stand-down**；**证据＝`~/.dsh/perm-gate/events.jsonl` 第 1、2 条原文**（**#1**：`id:1`／`ts:2026-10-13T10:44:36.081Z`／`tool:"edit"`／`kind:"stand-down"`／理由＝**perm-gate is INACTIVE: the session permission preset is danger-full-access and the gate scope is permissive, permissive-full**；**#2**：`id:2`／`ts:2026-10-13T10:46:47.261Z`／`tool:"plugin_manager"`／`kind:"stand-down"`，理由同 #1）；**该账实测共 3 条**（#3＝`id:3`／`ts:2026-10-13T10:48:03.580Z`／`tool:"ops_bash"`／`kind:"stand-down"`） | 客户端插件；**文件写入护栏（`DF-015`）**；**子代理名册（见第 11 项）** | 增减 ⇒ 文件写入报错形态可能变；**perm-gate 若换到 `permissive*` 档 ⇒ 会真的按规则拦（`defaultAction: ask`）** | 观察 `DF-015` 是否复发；`check-all`；**换档后须重测一次被拦行为** |
| 4 | **工作区** | `C:\Users\lenovo\Documents\deepseek-harness\default-workspace`（**`team/**`＝权威账本**） | 全部 | 路径变 ⇒ 所有引用失效 | `INDEX.md` 命令 A（须 `MANIFEST_DIFFS=0`）＋ 命令 C 重建索引 |
| 5 | **本机服务** | `127.0.0.1` ＋ **必须鉴权**；端口可配（实测用过 58847／63002／63003）；`/pair/qr` **未鉴权但只回白名单四键** | PC 端壳、手机端客户端、`check-local-service` | 端口策略/鉴权口径变 ⇒ 客户端连不上 | `check-local-service` ＋ fetch 端到端八步 |
| 6 | **局域网可达性** | **未实测**（手机端还没真机试过） | 手机 App 的**第一步**（往哪连） | 不通 ⇒ 手机方案要改（或走 PC 中转） | 手机可达性预验证（**待做**） |
| 7 | **本地模型** | `E:\local-ai`（`llama-server.exe` ＋ GGUF 5,444,831,936 B）；**已决定不接入 DSH** | 仅「本地小模型＝可委派工作者」路线 | 路径/权重变 ⇒ 该路线失效 | 一次性真跑（起 → 调用 → 停 → 核残留 0） |
| 8 | **移动工具链** | **不存在**（java／adb／flutter／gradle／Android SDK 全无，实测） | 手机端打包（**待所有者定甲/乙/丙/丁**） | 装了 ⇒ 可构建安装包 | 构建＋真机验证（新单） |
| 9 | **会话存储** | `~/.dsh/sessions/**`＝149 会话／压缩 118.6 MB | 崩溃复盘、上下文预算纪律 | 清理/搬迁 ⇒ 复盘读数作废 | 无需重跑（历史读数**带取数日**保留） |
| 10 | **规约与缺陷账** | 操作规约 **1–18 条**（**§17 `write-log` 追加＝临界区**；**§18 复杂命令先落文件**）；`DF-001～DF-017`；`eng-standards` §1.1 债表＝**3 条** | 全部流程 | 变更 ⇒ 一律按 `R-031` 留「改前→改后」 | 无需重跑 |
| 11 | **子代理名册** | **6 个 agent**（`~/.dsh/agents/*.md`，**2026-10-13 改名后**实测 frontmatter）：**`reviewer`（审阅官·原名 `oldfox`，thinking: high）**／**`builder`（实现者·原名 `workhorse`，high）**／**`vision`（识图·原名 `rubber-duck`，max；⚠️ **需视觉模型，当前 provider 未配**）**／**`runner`（跑腿，low）**／**`auditor`（复核官，high，`background: true`）**／**`scribe`（书记，medium，`background: true`）**。**改名映射（`R-031`）**＝`oldfox→reviewer`／`workhorse→builder`／`rubber-duck→vision`；**`runner`／`auditor`／`scribe` 名未变**。**6 个现全为 `model: deepseek-official/deepseek-flash`**；**thinking 依次＝high／high／max／low／high／medium**（与 Lead 裁定一致）。**两处备份**（本机实测）：**`~/.dsh/agents/.backup-rename-20261013/`＝改名前的 6 个 `*.md`**（`auditor.md`／`oldfox.md`／`rubber-duck.md`／`runner.md`／`scribe.md`／`workhorse.md`）；**`~/.dsh/agents/.backup-20261013/`＝更早那次"改 provider"的 3 个 `*.md.bak`**（`oldfox.md.bak` 原 `model: volc-ark-plan/glm-5.3`／`rubber-duck.md.bak` 原 `model: digitalvolvo/kimi-k2.7-code`／`workhorse.md.bak` 原 `model: volc-ark-plan/deepseek-v4-flash`）；**⇒ 原名下那些 provider 本机未配置（跑不起来），2026-10-13 Lead 改为 `deepseek-official/deepseek-flash`**。**⚠️ 未核项**：① **那三个原 provider 名与本机可用 provider 的一致性**；② **`vision` 到底要哪个视觉 provider**（"未配"是现状，**该配哪一个＝未载**）——**本单只核到"原值/现值/现状"** | 任何走 `use_agent`／`ask_agent` 的委派；名册由 **`dsh-subagent-registry`** 提供（见第 3 项）；**旧名（`oldfox`／`workhorse`／`rubber-duck`）已不可用** | 改名／改 model ⇒ 委派目标变化（**同名不同模型＝静默换脑子**；**旧名派工＝直接失败**） | **派一次最便宜的活（如 `runner`）验通**；改档或换模型后**重跑一次**；**引用名册一律用新名** |

## 同步协议（建议做法）

你说一句「**变的是第 N 项 ＋ 新值**」，我就：
1. **改这张表**（按 `R-031` 写「改前→改后」）；
2. **重跑该项「要重跑」的检查**（读数带口径与取数日）；
3. 把**结果与影响**登进账（`write-log` 按操作规约第 17 条临界区）。

## 停机时仍挂着的一件事（如实登记）

`task-131`（`/pair/qr` 做成真正未鉴权端点 ＋ 最小豁免清单）已**实现＋自检 6/6＋负控制 4/4**，但**`R-020` 独立复核按停机令暂缓**——**理由**：复核读数依赖环境，**等环境同步后再补跑**更省事（否则可能白跑一次）。**本条在补跑前不得写成"已通过复核"**。

### 追加（`task-134`，2026-10-13）：环境已同步两处，但**上面这条仍未解除**

- **本次同步的是**：**第 3 项（插件集＝新增两个插件＋perm-gate 待机）** 与 **新增第 11 项（子代理名册）**；**第 10 项**的规约区间更新为 **1–18 条**。
- **`task-131` 的复核状态＝未变**：**仍未做**（本单只记账、不跑复核；**不得读成已完成**）。**触发条件照旧**：**环境同步后再补跑**。
