# 发布面 / 暂不发布 / 遗留 · 清点（2026-12-07）

> 所有者口径（2026-12-07 晚）：**当前只发布聊天**；手机端**不打算做**；补演、日记、自主开口、
> DSH 桥接**暂时都不算发布功能**。
> 本件只**清点**，不删任何东西。

## 一、怎么判（三条，按顺序问）

1. **成品里有客户端在调吗？** —— `product/ui/app.js` 真的调用（不是 `api.js` 里定义了就算），
   或者启动器控制口 `__*` 被页面调用。⇒ **发布面**。
2. **有开关 / 有所有者说法 / 有设计单，只是现在关着？** ⇒ **暂不发布·代码保留**。
3. **没有客户端、没有开关、也没有后续单？** ⇒ **遗留**。

开发工具（`/dev/*`、`cli/*`、`app/scripts/*`）单列，**不算产品面**。
判不准的进第五节，**不猜**。

> 一句话记法：**指不出「哪个文件哪一行在调」，就不算在用**；除非能指出开关或单子说「以后要做」。

## 二、发布面（只做聊天也必须有）

| 面 | 入口 | 客户端证据 |
|---|---|---|
| 对话一轮 | `POST /turn` | `product/ui/app.js` → `api.turn(` |
| 聊天回放 | `GET /chat/log` | `api.chatLog(` |
| 建档八步 | `GET /init/state`、`GET /init/world`、`POST /init/profile`、`POST /init/render`、`POST /init/render/confirm`、`POST /init/archive`、`POST /init/compile`、`POST /init/confirm` | `api.initState/initWorld/profile/render/renderConfirm/writeArchive/compile/confirm` |
| 档案管理（控制口） | `__state`／`__archives`／`__new`／`__switch`／`__delete`／`__rename`／`__sessions` | `api.state/archives/newArchive/switchArchive/deleteArchive`＋`api.control('/__rename'…)` |
| 设置 | `GET/POST /ui/prefs`、`GET /ui/models`、`GET /ui/model-status`、`GET /ui/world-now` | `api.prefs/savePrefs/providerModels/modelStatus/worldNow` |
| 启动界面状态 | `GET /boot/state` | `api.bootState(` |
| 记忆注入（无路由） | `core/memory/**`、`adapters/memory-store.ts` | 由 `/turn` 内部使用 |

## 三、暂不发布·代码保留

| 面 | 代码/入口 | 现在的开关或说法 |
|---|---|---|
| 自主开口 | `core/autonomous.ts`、`adapters/proactive-open.ts`、`ui-api-heartbeat.ts`、`GET /proactive`、`GET /tick` | `AUTONOMOUS_SPEECH_ENABLED = false`；恢复前必须先把 `RULES_TEXT`／分层接进 idle 与 proactive |
| 日记 | `GET /self/diary`、`core/memory/diary-write.ts`、`core/persist/diary-write-fs.ts` | 所有者：日记内容不进面板；当前不算发布 |
| DSH 桥接/三方交接 | `__handoff`、`product/desktop/dsh-sessions.mjs`、`adapters/handoff-pending.ts`、`POST /request` 协议、`/v1/*` OpenAI 兼容 | 所有者：暂不算发布；`/v1/*` 是给 DSH 当模型用的口 |
| 补演／离线空窗／缺勤 | `core/absence/**`、`adapters/absence-day-wire.ts`、`GET /app/open`、`GET /app/close` | 补演已删（`8c26e64`）；缺勤记录属"你不在的时候"配套，随补演一并冻结 |
| 世界天气抓取 | `adapters/wx-refresh.ts`、`world-line-of-turn.ts` | 聊天提示词只用断面里的世界字段；外网抓取可不跑（待定，见第五节） |

## 四、遗留（没有客户端、也没有后续单）

| 面 | 入口 | 现状 |
|---|---|---|
| 手机页＋配对 | `GET /mobile`、`GET /pair/qr`、`app/src/clients/mobile/**`、`adapters/ui-api-mobile*.ts` | 成品里没有客户端；所有者已明确不打算做 |
| 历史导入/导出/标题 | `GET /history/export`、`POST /history/import`、`POST /history/title` | 页面无调用；`api.js` 里连方法都没有 |
| 进度流/插队 | `GET /turn/events`、`GET /turn/state`、`POST /turn/steer` | 页面无调用（`app.js` 里没有 `EventSource`，也没有 `/turn/` 字面） |
| 只读呈现杂项 | `GET /present/self`、`GET /state/self`、`GET /self/memory`、`GET /self/relation`、`GET /plugins` | 页面均无调用（`api.selfMemory` 定义了但 `app.js` 不用） |
| 初始化只读杂项 | `GET /init/compose`、`GET /init/preview`、`GET /init/type`、`GET /init/radar`、`GET /init/conversion`、`GET /init/irreversible-notice` | 页面只调 8 条建档路由（见第二节），这 6 条无客户端 |
| 反馈 | `POST /feedback` | `api.feedback` 定义了，`app.js` 不调（体验计划那条链整段没人用） |

## 五、开发工具（不算产品面）

`GET /dev/state`、`GET /dev/turns`、`GET|POST /dev/clock`、`product/ui/dev.html`（`PRODUCT_DEV=1` 才挂）、
`app/src/cli/**`（serve 之外的入口）、`app/scripts/**`（检查脚本）。

## 六、判不准的（等你一句话，我不猜）

1. **`/v1/*`（DSH 当模型用）**：你说"DSH 桥接暂不发布"——那是"以后要做"（留 B 档），还是"不要了"（进 C 档）？
2. **`/app/open`、`/app/close`**：文件头写着"页面靠它开局、结算/空窗都挂在上面"，但成品页面**没有任何调用**。
   要么已经被 `/boot/state` 取代（那这两条进 C 档），要么是"开机那一拍"现在根本没跑（那是另一个问题）。
3. **日记**：是"以后要做"（B 档）还是"不要了"（C 档）？
4. **`/feedback`**：`api.js` 有方法、页面不调。留还是删？

## 七、怎么复核（都是只读）

```bash
node _tmp/client-scan.mjs                     # 成品客户端里谁提到哪个路由
grep -o "api\.[a-zA-Z]*(" product/ui/app.js  # 页面真实调用的 API 方法
node _tmp/routes.mjs                          # 源码里的路由字面（38 条静态 + ui-api-all 内联的 boot/chat 等）
```
