# dsh-memory-brain（qq-bridge）项目定位与架构

## 1. 一句话定位与三方角色

**一句话**：`qq-bridge` 是「SnowLuma(OneBot v11/QQ) ↔ DeepSeek Harness」的桥接中间件，在上游 qq-bridge 之上加了一层**长期记忆 + 人格情绪 + 主动行为**，让 DSH 里的 agent 变成住在 QQ 里的长期陪伴角色（自己起了个中文名「BigFatFish / 大肥鱼」，角色卡是「小鲸鱼」）。

| 关系 | 角色 |
| --- | --- |
| QQ / OneBot | **上游信源**。SnowLuma 注入 QQ 客户端，暴露 OneBot HTTP API（:3000，发送）与 WebSocket 服务端（:3001，接收）。桥接**不注入、不挂钩、不修改 SnowLuma 本体**，只当 OneBot 客户端（`src/snowluma-conn.js`）。 |
| DSH | **大脑**。桥接通过 DSH Web API 把 QQ 消息变成 agent prompt、把 agent 回合输出取回（`src/dsh-client.js` / `dsh-discovery.js` / `dsh-endpoint.js`）。依赖 `@deepseek-ai/dsh-host-apiproxy`，走 Cookie-auth / slash-RPC / remote.mux 协议；同时在 DSH 里装 preset + MCP server。 |
| SnowLuma | **传输层**，第三方独立项目；桥接只消费它的 OneBot 接口与令牌，版本兼容性由其 SDK（`@snowluma/sdk`、`@snowluma/mcp`，`scripts/patch-snowluma-sdk.mjs` 做 postinstall 修补）承担。 |

许可证 PolyForm Noncommercial 1.0.0（沿用上游 v0.2.1-r1 之后），Node >= 22.13，版本 0.5.2。

## 2. 三大卖点的实现落点

| 卖点 | 代码落点 | 数据落点 |
| --- | --- | --- |
| **多层记忆** | L0 原文：`src/long-memory.js`（按天追加 jsonl，`qq_history_search` / `qq_ltm_*` 工具）；账本：同文件的「人物账本」（喜好/约定/经历，按 QQ 号）；L1/L2 派生：`sidecars/memory-rag`（Python）——`memory_rag/segmenter.py` 切块、`indexer.py` 增量索引、`store.py`（Chroma 向量）、`fts.py`（SQLite FTS5 + jieba/BM25）、`l2.py` + `distill.py`（摘要/实体/关系）、`search.py`（向量+BM25+摘要+图谱 多路 RRF）、`recall.py`（`/recall`）、`archive.py`；桥接侧客户端 `src/memory-rag-client.js`、开关与状态 `src/rag-control.js` + `src/rag-constants.js` | `state/long-memory/archive/<group_X\|private_X>/<YYYY-MM>.jsonl`、`state/long-memory/rag/`（rag.sqlite3、chroma/、watermarks.json）、`state/long-memory/forget-requests/`、`state/memory-decay.json` |
| **会遗忘 / 记忆代谢** | `src/memory-decay.js`（FSRS-5 的 S/D/R 牢固度，低于 `decay.freezeBelow` 冻结，工具仍可查，查到即解冻） | `state/memory-decay.json`（只存数字） |
| **人格 / 情绪** | `src/persona.js`（判读编排）、`persona-appraisal.js`（判读「发生了什么」）、`persona-state.js`（大五/后天性格/好恶/关系）、`persona-growth.js`（成长）、`persona-store.js`（存储）；注入侧：`dsh/agent-presets/qq-chat-v2/agent.cordis.yml` + `plugins/qq-agent-presets/qq-persona-context.mjs`；关系与人格状态由代码算增量，模型只判事件 | `state/persona/`（判读状态与密钥 `persona/config.json`） |
| **记忆星图（实时脑图）** | 页面 `public/brain.html`（路由 `/brain`，缺省开，开关 `brain.enabled`）；后端 `src/brain-feed.js`（把每次记忆使用打成事件、点亮脑区/光点）、`src/brain-replay.js`（7 天回放 1×/10×/60×）；演示服务器 `scripts/brain-demo-server.mjs`（`npm run brain:demo`，:18731） | `state/brain/trace/`（只存编号与数字，不存原文，保留 7 天） |

其它卖点的落点：主动/生活回路 `src/life-loop.js` + `src/own-life.js`；账本建议 `src/ledger-suggest.js`；每日报表 `src/daily-report.js`；黑话学习 `src/slang-learner.js`；远程 TTS `src/tts-api.js`；联网搜索 `src/web-search.js` + `src/mcp-web-search-safe.js`；密钥统一填写 `src/api-hub.js` + `src/dsh-credentials.js`。

## 3. 系统拓扑（进程 / 端口 / 数据目录）

```
QQ 客户端(小号) → SnowLuma(注入) → OneBot :3000 HTTP / :3001 WS
        ↓ 桥接 src/bridge.js (:3100 控制台)  ⇄  memory-rag :8093 (可选)
        ↓                                      └ embedding llama-server :8091 (可选)
   DeepSeek Harness :3080 (web) / 桌面版随机端口 → DeepSeek API
```

| 进程 | 入口 | 端口 |
| --- | --- | --- |
| DSH | `dsh web --no-open`（或桌面版） | 3080 / 桌面版随机（`dsh.autoDiscoverPort`） |
| QQ 客户端 | 手工登录 | — |
| SnowLuma | `node ./index.mjs` / `launcher.bat` | WebUI 5099、OneBot 3000+3001 |
| 桥接 | `npm start` = `node src/bridge.js` | 控制台 3100（`consolePort`），MCP server 走 stdio |
| memory-rag | `.venv/bin/python -m memory_rag.app` | 8093（只回环） |
| embedding | `llama-server` | 8091 |
| brain 演示（仅演示） | `scripts/brain-demo-server.mjs` | 18731 |

**谁拉起谁**：`start-all.sh` / `start-all.bat` → `scripts/start-all.mjs` → `src/runtime/orchestrator.mjs`（+ `node-select.mjs`/`node-bin.mjs`/`ports.mjs`/`paths.mjs`/`process.mjs`）：按 **DSH → QQ → SnowLuma → 桥接** 顺序启动，已在跑的跳过；`--rag` 追加 memory-rag（必要时带 embedding）。停止用 `scripts/stop-all.mjs`（卸载 systemd 时退回 nohup）。装成 systemd 用户服务用 `scripts/systemd/install.sh`（`qq-bridge.service` / `qq-memory-rag.service` / `qq-embedding.service`）。

**数据目录**：`state/`（会话、模式 `mode.json`、控制台令牌 `console-token`、`qq-activity.log`、`role-inject.json`、`current-role.json`、`long-memory/`、`persona/`、`brain/trace/`、`tts-api/`、`rag/`、报表快照）、`audio/`（语音库，`socialV2.voice.dir`）、`config.json`（真实配置）、Windows 运行日志 `%USERPROFILE%\.ai-companion-run\`（`start-all.log`、`memory-rag.log`；`orchestrator.runDir` / `QQB_RUN_DIR` 可改）。`state/`、`audio/`、`config.json` 全在 `.gitignore`。

## 4. 目录职责表

| 目录/文件 | 一句话 |
| --- | --- |
| `src/` | 全部 JS 源码：`bridge.js`（约 88 万字节 / 1.3 万行主程序）、DSH 客户端、MCP server（`mcp-host-server.js`、`mcp-snowluma-safe.js`、`mcp-web-search-safe.js`）、记忆/人格/生活回路等模块，`src/core/session-router.mjs` 管会话路由，`src/runtime/` 管跨平台编排与升级。 |
| `scripts/` | 离线回归 `test-*.mjs`、审计 `test-audit-*.mjs`、安装 `setup-*.mjs`、探针 `probe-*.mjs`、运维 `start-all/stop-all/update/rollback.mjs`、systemd 模板、隐私扫描。 |
| `sidecars/` | 唯一的 Python 旁挂服务 `memory-rag`（FastAPI 服务 + Chroma + SQLite FTS5 + 提炼层 + pytest 套件）。 |
| `plugins/` | 装进 DSH 的 bundle：`qq-agent-presets`（preset patch + `qq-persona-context` / `qq-self-key` / `qq-tool-restrict` 守卫）与 `qq-mode-console`（模式控制台，只有 host 半）。 |
| `dsh/agent-presets/` | `qq-chat` / `qq-chat-v2` 的**权威 preset 源**（`agent.cordis.yml` 里 `persona.prefix` 即「仿真提示词」），改后需 `node scripts/build-agent-preset-patches.mjs` 生成 bundle patch。 |
| `public/` | 桥接自带前端：`console.html`（约 460 KB 控制台）、`brain.html`（约 123 KB 实时脑图）。 |
| `roles/` | 人格卡 `小鲸鱼.md`、`傲娇助手.md` 与写作规范 `README.md`（只写人设，不写工具协议）。 |
| `docs/` | 公开文档：`README.md` 索引、`FOLDER_MAP.md`、`FORK_FEATURES.md`、`guides/`；本地私有目录 `audits/ design/ legacy/ research/` 与 `PROJECT_GUIDE.md`、`VOICE.md` 已被 .gitignore 排除。 |

## 5. 配置结构（`config.example.json`）

分区与关键键：

- `dsh`：`baseUrl`(http://127.0.0.1:3080)、`target`、`provider`、`model`(deepseek-flash)、`reasoningEffort`、`authToken`、`authHeader`、`authPrefix`、`allowRemote`、`autoDiscoverPort`
- `role`：`maxInjectChars`(8000)、`injectEveryNWakes`(4)、`injectDedupeWindowMs`
- `snowluma`：`wsUrl`(:3001)、`httpUrl`(:3000)、`accessToken`、`followDiscoveredEndpoint`、`silenceWarnMs`、`launcherPath`、`homeDir`
- 顶层：`ownerQQ`、`sessionCwd`、`agentPreset`(qq-chat)、`workspaceTitle`、`allowAllWhenEmpty`、`ackMessage`、`sendDelayMs`、`questionTimeoutMs`、`consolePort`(3100)、`consoleToken`
- `orchestrator`：`dshDir`/`snowDir`/`qqBin`/`gsvDir`/`embedBin`/`embedModel`/`runDir`/`nodeBin`/`pnpmBin`/`dshCommand`
- `allow` / `deny`：`private[]`、`groups[]`；`ignore.sendQQ[]`（白名单空 = 谁都不理）
- `pricing.models.<model>`：`label`、`off.cacheHit/cacheMiss/output`
- `security.interceptNotify`
- `memoryRag`：`enabled`(缺省 false)、`url`、`timeoutMs`、`recall.mode(off/shadow/on)`+`timeoutMs`、`suggest.mode/perWake/maxShows/ttlHours/timeoutMs`
- `decay`：`freezeBelow`(0.5)、`reviewCooldownMs`
- `lifeLoop`：`enabled`、`recallPerDay`、`cooldownDays`、`promiseWake.enabled/at/maxPerDay`、`quiet[3,8]`、`associate.enabled/cooldownDays/minAgeDays/timeoutMs`
- `slang`：`enabled`、`extractMinMessages`、`extractCooldownMs`、`inferenceThresholds`、`injectMax`、`learnerPreset`、`workspaceTitle`、`autoResearch`
- `social`（一代）：`maxReplyChars`、`mustReplyKeywords`、`triggerProbability`、`idleWindowMs`、`proactive*`、`burst*`、`skipProbability` …
- `socialV2`（二代）：`autoReplyCheckMs`、`agentPreset`(qq-chat-v2)、`privacy.exposeUserId`、`tools.*`（27 个 QQ 工具开关）、`wake.*`（`defaultMode: diving`、`sleepMin/MaxMs`、`maxWakePerMinute/Hour`、`recommended*`）、`send.*`（`maxSendPerMinute/Hour`、`maxMessageChars`）、`wait.*`、`sticker.*`、`voice.*`（`dir: audio`、`maxSeconds/Bytes`、`maxPerMinute/Hour`）、`proactive.*`、`feedback.*`、`context.*`、`media.*`
- `webSearch`：`provider`、`apiKey`、`apiKeyEnv`(DEEPSEEK_API_KEY)、`baseURL`、`model`、`maxUses`、`maxTokens`、`maxResults`、`timeoutMs`

**敏感项来源（都不入仓库）**：SnowLuma 令牌写 `config.json` 的 `snowluma.accessToken`（也可由 start-all 自动发现后回写）；控制台令牌 `state/console-token`（或 `consoleToken`）；DSH API Key 由 DSH 自己持有，桥接只通过 `src/dsh-credentials.js` 改 DSH 的 `refs.DEEPSEEK_API_KEY` 一行；人格判读/话题提炼密钥 `state/persona/config.json` 的 `apiKey`；RAG 向量密钥 `state/long-memory/rag/embedding-api.json`（`{"apiKey":...}`，600，memory-rag 只读它、不读环境变量）；搜索密钥可用环境变量 `DEEPSEEK_API_KEY`。编排路径类环境变量：`DSH_DIR`、`SNOW_DIR`、`QQ_BIN`、`GSV_DIR`、`EMBED_BIN`、`EMBED_MODEL`、`QQB_RUN_DIR`、`NODE_BIN`、`PNPM_BIN`；无值守 `QQB_ASSUME_YES=1`、`QQB_NO_PAUSE=1`；SnowLuma 自动注入 `SNOWLUMA_HOOK_AUTOLOAD=1`。

## 6. 术语表（名词 → 代码位置）

| 术语 | 含义 | 位置 |
| --- | --- | --- |
| LTM | Long-Term Memory，人物账本 + 永久聊天存档 | `src/long-memory.js`，工具前缀 `qq_ltm_*`（`qq_ltm_remember`、`qq_history_search`） |
| ledger（人物账本） | 每位联系人一本长期事实账（喜好/约定/经历/核心条目/到期状态） | `src/long-memory.js`，`state/long-memory/` |
| L1 / L2 | L1 = 话题块 + 块向量 + 水位；L2 = 摘要 / 实体 / 关系 | `sidecars/memory-rag/memory_rag/l2.py`、`distill.py`、`indexer.py` |
| star map / 实时脑图（星图） | 记忆使用可视化 + 7 天回放 + 五路检索演示 + FSRS 推演 | `public/brain.html`、`src/brain-feed.js`、`src/brain-replay.js`、`state/brain/trace/` |
| life loop（生活回路） | 每分钟查到点约定、闲时想起旧事、安静时段不投递 | `src/life-loop.js`，配置 `lifeLoop.*` |
| own life | 「自己的时间」静默唤醒：补日记 + 一条忽然想起 | `src/own-life.js`，被 `life-loop.js` 调用 |
| 记忆代谢 / 遗忘曲线 | FSRS-5 牢固度、冻结与解冻 | `src/memory-decay.js`，配置 `decay.*` |
| preset / preset overlay | DSH 预设与用户覆盖层：用户改的卡片写 `state/` 覆盖层，出厂文件不动 | `src/preset-overlay.js`、`src/preset-sync.js`、`src/role-store.js`、`plugins/qq-agent-presets/presets/*.patch.yml` |
| qq-mode | 四种运行模式命名空间：`chat` / `closed-agent` / `reserved`（一代仿真）/ `reserved2`（二代仿真，缺省） | `plugins/qq-mode-console/lib/index.js`，DSH 设置 `qq-mode`，本地 `state/mode.json` |
| 影子模式（shadow） | 只判读/只记录、不注入 | `memoryRag.recall.mode`、人格「影子模式」 |
| SELF_KEY / qqb- 会话 | 执行期会话绑定，防跨会话调用 QQ 工具 | `plugins/qq-agent-presets/qq-self-key.mjs`、`qq-tool-restrict.mjs`、`src/core/session-router.mjs` |

## 7. 文档与代码不一致 / 不确定处

1. **`brain` 配置段不在 `config.example.json` 里**：CHANGELOG v0.4.0 说开关是 `config.json` 的 `brain.enabled`（缺省开），但示例配置没有 `brain` 段；同理 CHANGELOG 提到 `update.check`，示例里也没有 `update` 段。属「文档提到、模板未收录」。
2. **`memoryRag` 之外还有 `persona` 配置**：`sidecars/memory-rag/README.md` 依赖 `state/persona/config.json` 的 `apiKey` 与 `settings.appraisal`，但顶层 `config.example.json` 无 `persona` 段，仅存在于运行时 state 里。
3. **「记忆星图」不是仓库里的字面名词**：README 称「实时脑图」，路由 `/brain`，代码前缀是 `brain-*`；`docs/FORK_FEATURES.md` 完全没提这个功能（它只写到 v0.4.0 之前）。任务里的「记忆星图」应指该 `/brain` 页面，但术语无出处。
4. **文档自我矛盾（权威性）**：`docs/README.md` 把 `guides/PROJECT_GUIDE.md` 标为「唯一权威版本」，同一文件后文又说它是「历史说明书，不是当前实现的唯一权威来源」；且该文件被 `.gitignore` 排除，公开仓库里并不存在（`docs/guides/` 树中确实没有它）。
5. **MCP server 数量说法不一**：`docs/README.md` 说「三个 MCP server」挂到 DSH，树里除 `src/mcp-{host,snowluma-safe,web-search-safe}-server.js` 外还有 `scripts/run-diary-mcp.mjs`、`run-qzone-mcp.mjs`、`run-voice-mcp.mjs`（注释说是外部 ai-companion-kit 的 MCP 包装），未通读 DSH_SETUP 无法确认出厂到底注册几个。
6. **`docs/FOLDER_MAP.md` 表格疑似被截断**：本地读取的 `state/` 行之后紧跟 `docs`、`node_modules` 等，但缺少完整的 `audio/`–`assets/` 排序说明；表格本身内容可读，只是排版不整齐（可能是源文件里的换行问题）。
7. 未读：`docs/guides/FULL_GUIDE.md`（34 KB，按要求只取关键小节）、`README.en.md`、`README.windows.md`、`NOTICE.md`、`docs/guides/*` 各篇；以上结论主要来自 `README.md`、`docs/FOLDER_MAP.md`、`docs/README.md`、`config.example.json`、`docs/FORK_FEATURES.md`、`CHANGELOG.md`、`RULES.md`、`sidecars/memory-rag/README.md`、`package.json` 与完整文件树。
8. **取数方式说明**：`api.github.com` 的 base64 需人工搬运易出错，本次改用 jsDelivr 镜像 `https://cdn.jsdelivr.net/gh/y083245/dsh-memory-brain@main/<path>` 直接取原文（HTTP 200），并用 `api.github.com` 的 `git/trees/main?recursive=1` 取全量路径清单核对；文件内容与 API 返回的 size 一致。
