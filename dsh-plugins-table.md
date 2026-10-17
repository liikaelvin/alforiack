# DSH 插件速查表

- **环境**：DSH `0.2.0-rc.2`（profile `desktop`，由 `@deepseek-ai/dsh-base` + `@deepseek-ai/dsh-web-app` 组成）
- **当前已装第三方插件**：无（`~/.dsh/profiles/desktop/package.json` 的 `dependencies` 为空）
- **社区数据来源**：npm registry 搜索（`keywords:dsh-plugin`、`keywords:deepseek-harness` 等，共 7300+ 个包），取排名靠前且近期仍在更新的条目
- **下载量为 npm 周下载数（约数）**：可被刷量，**只作热度参考**；判断是否值得装请优先看「最近更新」和功能描述

---

## 一、怎么装

| 方式 | 操作 | 适用 |
|---|---|---|
| 图形界面 | 左侧栏 **Plugins** 页 → 浏览/安装/启停/删除 | 所有插件，桌面端推荐 |
| 设置页 | **设置 → Plugins** 查看只读的内置插件清单 | 排查内置行 |
| 命令行 | `dsh plugin --profile web add <包名>` | Web/TUI 等自建 profile |
| 让模型装 | `plugin_manager` 工具（Creator 预设下启用） | 会话内直接装 |

> `desktop` 这个 profile 由 Electron 应用独占管理，命令行不能直接改；请在 GUI 的 Plugins 页操作。

---

## 二、官方内置（已经装着，不用另外装）

desktop profile 里挂载了约 90 个客户端/宿主插件行，常用的能力行如下（都能在 Plugins 页启停，或按 id 在 `cordis.patch.yml` 里改）：

| 插件 id | 能力 |
|---|---|
| `ui-chat` / `ui-conversation` | 主对话界面、输入框、队列、视图切换 |
| `ui-tool` / `ui-deliverables` | 工具调用树、改动文件卡片、交付卡片 |
| `ui-jobs` | 后台任务列表与流式输出面板 |
| `ui-plan` / `plan-mode` | 计划模式与计划卡片 |
| `ui-goal` / `goal` | 会话目标条与 `/goal` |
| `ui-cordis` / `tool-cordis` | 动态插件（Cordis 定义卡、运行/停止） |
| `ui-plugin-manager` | Plugins 页：装卸 bundle、启停插件行 |
| `ui-sidebar-*` | 文档预览、文件树、终端、浏览器标签页 |
| `ui-settings-*` | 通用/模型/账户/会话日志/插件等设置页 |
| `skill` / `tool-skill` / `skill-filesystem` | 技能目录与加载（office-docx 等 skill 走这条） |
| `mcp-resources` | MCP 客户端基础能力 |
| `subagent*` / `workflow-ptc` | 子智能体、fork、workflow 编排 |
| `web` / `tool-web` | 内置 web_search / web_fetch |
| `ui-message-feedback` / `session-telemetry-otel` | 点赞点踩与反馈遥测（仅反馈时上报） |

---

## 三、社区插件精选

### 1）插件市场 / 发现

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| **dshmarket** | 界面内可视化插件市场，逛+一键装 | ~95k | 10-08 |
| **dsh-m** | 可自定义收录源的市场，附 `dshm` CLI 与 agent 工具 | ~7.7k | 10-09 |
| **dsh-find-plugin** | 让 agent 直接搜 GitHub `dsh-plugin` 话题并按 star 排序 | ~7.7k | 09-25 |
| dsh-plugin-marketplace | 设置页浏览 GitHub topic，看安装方式 | ~3.6k | 10-04 |
| dshbase-catalog / dsh-plugin-catalog | 纯目录数据（1700+/4460 条） | ~2-3k | 10-09 |

### 2）界面 / 主题 / 外观

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| **dsh-whale-widget** | 右下角余额小鲸鱼挂件：余额/今日已用/峰谷、气泡自定义 | ~57k | 10-02 |
| **@dfy-plugins/dsh-appearance** | 聊天字号、回复/过程行距，扩展本地文件打开方式 | ~20k | 09-23 |
| **dsh-plugin-wallpaper-engine** | 把本地 Wallpaper Engine 壁纸放聊天背景（Scene/Web/视频） | ~13k | 10-06 |
| **dsh-dream-skin** | 8 套清透主题 + 弥散光壁纸 + 主题包分享 | ~6.4k | 10-09 |
| dsh-composer-ux | 输入体验：键位、右键菜单、面板尺寸记忆、快捷指令、提示词优化 | ~3.7k | 10-06 |
| @nonamelego/dsh-catppuccin | Catppuccin 四主题 + 可切换玻璃拟态 | ~3.6k | 10-07 |
| dsh-status-rotator | 把状态行变成梗句/弹幕/彩虹渐变，14 套主题 | ~4.2k | 10-04 |
| dsh-ui-tweaks | 设置页实时调代码字号、时间线、GitBar 胶囊等 | ~1.8k | 10-08 |
| dsh-better-workspace | 侧边栏工作区树按磁盘目录嵌套（官方语义） | ~1.4k | 10-05 |
| dsh-web-mobile | 竖屏/移动端适配 | ~2.1k | 10-08 |
| dsh-pet / dsh-whale-girl-pet / dsh-pet-live2d | 桌宠（娱乐向，纯 UI） | 13k / 2.4k / 1.1k | 10 月 |

### 3）用量 / 费用 / 余额

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| **dsh-cost-meter** | 本会话/当日费用、170+ 模型价格目录、11 家订阅额度查询 | ~23k | 10-09 |
| **dsh-bottom-info-bar** | 输入框下方常驻显示模型、余额、花费 | ~3.2k | 10-07 |
| @dougen/dsh-deepseek-usage | 侧边栏余额 + 当前模型单价 + 峰谷时段 | ~6.0k | 09-29 |
| @kenz1117/dsh-ui-usage-billing | 费用仪表盘弹窗，按 session log 聚合真实用量 | ~4.4k | 10-08 |
| @ychris12138/dsh-usage-stats | token 用量、账户、预算与导出 | ~2.5k | 10-01 |
| @goodandready/dsh-key-limits | 每个 key/订阅的配额上限悬浮条 | ~0.7k | 10-07 |

### 4）上下文 / 记忆 / 知识库

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| **dsh-context** | 上下文构成与演化仪表盘 + `/context` 命令 | ~27k | 10-09 |
| **dsh-mnemon** | 可组合的分层记忆，source/strategy 均可插拔 | ~9.9k | 10-08 |
| **dsh-prime-memory** | L0–L3 分层蒸馏记忆，模型步骤前自动召回注入 | ~6.5k | 10-09 |
| memory-eternal | 对话结束自动沉淀知识卡到本地 Markdown Vault，可 git 管理 | ~1.8k | 10-09 |
| meow-memory | 七层 SQLite 跨会话项目记忆 + 反思 | ~2.2k | 10-08 |
| @kenz1117/dsh-engram | 双域 SQLite 记忆图、混合检索、溯源审计 | ~1.6k | 10-03 |
| @yolk_vat-y/dsh-project-memory | 把 PDF/Markdown/代码符号索引进工作区可搜索库，带引用召回 | ~1.2k | 10-06 |
| dsh-tiddlywiki | 把 TiddlyWiki 变成人机共用的纯文本文档中心（16 个工具） | ~1.1k | 10-09 |
| dsh-zotero | 让 agent 检索、阅读、引用本地 Zotero 文献库 | ~2.2k | 10-01 |

### 5）联网搜索 / 浏览器 / 视觉 / 生图

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| **dsh-free-search** | 24 个搜索引擎（Bing/DDG/SearXNG/Exa/Tavily 等多数免 key） | ~11k | 10-09 |
| **@liustack/modsearch** | 免费 web 搜索 + X 搜索 + 页面抓取 | ~8.0k | 10-04 |
| dsh-web-search-pro | 多引擎路由、SQLite+LRU 缓存、站点特化抽取 | ~1.4k | 10-07 |
| **dsh-builtin-browser** | 可见的原生浏览器，agent 走 CDP 操作，人可随时接管 | ~5.5k | 10-08 |
| @anweat/dsh-browser | 自带 Playwright/Chromium 的浏览器运行时插件 | ~2.3k | 10-05 |
| **dsh-vision-router** | 给纯文本模型加"眼睛"，内置免费视觉链 + 像素级工具 | ~7.5k | 10-07 |
| @goodandready/dsh-vision-bridge | 约 40 个多模态工具：PDF 拖拽、公式、表格、二维码 | ~1.2k | 10-08 |
| dsh-image-gen | 生图：Gemini/OpenAI/Seedream/DashScope/本地 ComfyUI | ~5.7k | 10-08 |
| @dfy-plugins/dsh-image-generation | 独立的图像生成与编辑 Skill + 工具 + 设置页 | ~52k | 09-23 |

### 6）会话 / 配置 / 稳定性

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| **@michengai/dsh-archive-manager** | 归档/恢复/收藏/彻底删除会话，并诊断损坏的会话日志 | ~9.2k | 10-08 |
| dsh-session-manager | 会话批量管理：标签、优先级、跨工作区迁移、搜索过滤 | ~2.9k | 10-09 |
| **dsh-config-manager** | 设置/插件/MCP/技能/预设/工作区一键备份与迁移 | ~4.8k | 10-07 |
| **dsh-rewind-plugin** | 同窗口对话回退，同时还原工作区文件 | ~8.5k | 10-08 |
| @anionex/dsh-turn-rewind | 轮级回退，基于持久 Change Ledger | ~1.5k | 10-01 |
| dsh-update-checker | 检查 DSH 与第三方插件更新，一键升级 + 备份回滚 | ~2.1k | 10-06 |
| @hyzyn/dsh-safe | 启动保险丝：社区插件把 DSH 搞崩时自动禁用并重试 | ~0.5k | 09-30 |
| dsh-fix / dsh-win32 | 独立的 DSH 故障诊断修复工具（含 Windows 专版） | 1.6k / 1.2k | 08-15 / 09-24 |
| dsh-chat-import | 从 25+ 其他 coding agent 导入聊天记录，保留工具调用 | ~5.1k | 10-07 |

### 7）通知 / 远程 / IM 接入

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| **@xmanrui/dsh-im** | 微信/飞书/企微/钉钉/QQ/TG/Slack/Discord/Matrix 接入 | ~12.6k | 10-08 |
| **dsh-notify-me** | 桌面通知+提示音+标题闪烁，审批可直接在通知里同意/拒绝 | ~2.0k | 10-04 |
| dsh-notifier | 28 条出站渠道 + 6 条入站控制通道 | ~0.85k | 09-26 |
| @wenbin_wb/dsh-bridge | 手机扫码远程 + 微信/QQ/飞书/TG Bot，卡片审批 | ~2.8k | 10-09 |
| dsh-pocket / @mrrisega/dsh-remote | 手机远程访问电脑上的 DSH | 3.8k / 0.9k | 09-10 / 09-28 |
| dsh-mail-notify / dsh-serverchan-notify | 邮件 / Server 酱推送回合结果 | 0.4k / 0.3k | 10-01 / 09-16 |

### 8）模型接入 / Provider

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| @goodandready/dsh-subscriptions | 把 Codex/Claude/Grok/Copilot/Kimi/GLM 等订阅当 provider（OAuth） | ~5.4k | 10-07 |
| dsh-codex-subscription | ChatGPT/Codex 订阅接入，含额度、Fast 模式、搜索、生图 | ~4.0k | 10-09 |
| @eddyskywalker/dsh-chatgpt-subscription | 通过 ChatGPT 订阅走 Codex 的 provider 插件 | ~5.8k | 10-09 |
| dsh-kimi-subscription / dsh-grok-subscription | Kimi Code / SuperGrok 订阅路由 | 1.3k / 0.4k | 10-09 |
| dsh-llm-fallbacks | 请求持续失败时自动切换 provider/model 链 | ~2.2k | 09-29 |
| @goodandready/dsh-key-rotation | 每个 provider 一个 key 池，限流/超额自动换下一个 | ~4.5k | 10-06 |
| dsh-model-visibility / dsh-model-extension | 模型选择器可见性开关 / Models+ 扩展字段页 | 0.75k / 0.69k | 10-02 |

### 9）办公 / 文档 / 技能

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| dsh-office-tools | 会话内创建/读/改 docx、xlsx、pptx（走官方文件服务） | ~2.4k | 10-01 |
| dsh-ppt | 生成 HTML、可编辑 PPTX 与工程文件 | ~3.8k | 10-05 |
| dsh-univer-office | 表格内联预览 + 浮动 Worktree 窗口 | ~8.8k | 10-08 |
| @lolkda/dsh-skills-manager | 设置页管理技能：启停、编辑 SKILL.md、导入导出 | ~12k | 09-24 |
| @michengai/dsh-skills-manager | 统一加载与管理本机 Agent Skills | ~7.9k | 10-07 |
| @weibaohui/skills-management | 技能市场 + 注入开销（token/字符）统计与排序 | ~3.5k | 10-07 |

### 10）开发 / 多智能体编排

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| @nanmicoder/dsh-agent-teams | 自然语言组队，队长/成员/依赖任务/消息 + 树形监视器 | ~8.3k | 09-29 |
| dsh-agent-board / dsh-taskboard | 任务卡片看板 + Worker/Verifier 派发 + 依赖调度 | 2.3k / 2.0k | 10-09 / 10-01 |
| dsh-swarm-orchestrator | 角色化 swarm、并行任务 DAG、实时仪表盘 | ~0.8k | 10-08 |
| dsh-vscode-mode | 类 VSCode：Monaco 编辑、命令栏、差异审阅 | ~0.76k | 10-09 |
| dsh-ide-git | 右侧栏 Git 工具窗：分支树、提交图、JetBrains 式操作 | ~1.6k | 10-09 |
| dsh-lsp-actions | 把 LSP 诊断/格式化/补全/重命名做成模型工具 | ~1.2k | 10-07 |
| dsh-mcp-connector | MCP 服务器接入（OAuth PKCE/API key/Streamable HTTP） | ~7.6k | 10-08 |
| dsh-mcp-panel | MCP 管理台：健康诊断、试调、设置页 CRUD | ~2.3k | 10-05 |

### 11）安全 / 权限

| 插件 | 做什么 | 周下载 | 更新 |
|---|---|---|---|
| dsh-perm-gate | 确定性 fail-closed 权限门（硬拒 → 会话授权 → 静态规则） | ~1.9k | 10-04 |
| dsh-permission-rules | Claude Code 风格 allow/deny/ask 有序规则 + 网络策略 | ~1.2k | 10-05 |
| dsh-auto-review | 第二个模型只读审查审批请求，fail-closed 兜底 | ~1.5k | 10-05 |
| dsh-approval-gate | 用 Flash 预判操作是否可回补，安全自动批、危险转人工 | ~1.1k | 08-18 |
| dsh-auth-gate | 给 web 实例加登录门（密码/共享 token/TOTP） | ~1.4k | 10-06 |
| dsh-diff-approval | 待定编辑的整文件 diff 审阅，Keep/Revert | ~1.4k | 10-08 |

---

## 四、风险与避坑

1. **第三方插件是本机进程内代码**，运行在 workspace 沙箱之外，能读凭证、发网络请求、改你的 profile。装之前想清楚作者是否可信。
2. **优先看「最近更新」而不是下载量**：本表里下载量最高的几个（如 5 万/周量级）存在刷量嫌疑，且部分包更新停在 8–9 月。
3. **崩了怎么救**：`dsh-fix`、`dsh-win32`、`@hyzyn/dsh-safe`、`@noob-stupid/dsh-plugin-console` 都是干这个的；也可以手工编辑 `~/.dsh/profiles/desktop/cordis.patch.yml` 把对应行 `disabled: true`。
4. **同类插件别叠装**：多个"记忆""看板""余额"插件会抢同一个 UI 槽位或注册同名服务，容易冲突。
5. **先小步验证**：装完开一个新会话试，确认能正常启动再继续装下一个。
