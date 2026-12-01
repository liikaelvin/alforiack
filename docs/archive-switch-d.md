# 换档案不重启 · 设计单（D 方案 · `t-mx1p6yga-7rcpbx`）

> 所有者 2026-11-29：「那A就不要了，直接往D看齐。都到这个阶段了，没必要骗自己。」
> 参照：DSH 自己怎么切会话——**一个进程，会话是数据；切换＝换当前读的那份数据，不重启。**

## 一、现状（为什么要动）

- 当前档案的运行时在 `product/app/runtime/`；换档案＝**停后端 → 把内容搬进 `product/archives/<id>/` → 把目标档案内容摊回 runtime → 起后端**（`product/desktop/launch.mjs`）。
- 全仓 **65 处**把路径写死成 `'app/runtime/…'`（常量，例如 `CHAT_LOG_FILE`／`SNAPSHOT` 一类）。
- 因为路径写死，换档案只能靠"换目录 + 换进程"；这也是为什么必须有个启动器在外面搬文件、为什么页面要另起一个 8100 端口。

## 二、D 的落法：**不搬文件，换目录联接（junction）**

```
product/
  app/runtime                    ← **目录联接**，指向“当前档案”的真实目录
  archives/
    <档案id>/app/runtime/…       ← 每个档案自己的真实运行时（与原来的 runtime 同构）
  state/window-url.txt
```

- 引擎里的路径全是**相对**的（`app/runtime/…`，65 处常量）⇒ 链接一换，读写自然落在新档案；
  **65 处一个字不改、后端进程不重启、文件一个不搬**。
- 换档案（`launch.mjs` 的 `POST /__switch`，实现在 `product/desktop/archive-switch.mjs`）：
  1. 校验目标档案真有 `app/runtime`（没有 ⇒ 拒绝，不当场造空档案）；
  2. `app/runtime` 是链接吗？不是 ⇒ 拒绝并提示先跑迁移（不留两条并行路径）；
  3. 建新链接（临时名）→ 旧链接挪开 → 新链接就位 → 删旧链接（**非递归 rmdir，只删链接本身**）；
  4. 最后写 `archives/index.json` 的 `current`（顺序保证：链接先成、索引后写，不留半截态）。
- 为什么不放在后端：这件事只动文件系统，跟"谁在跑"无关；后端每轮现读文件，链接换了下一轮就生效。
  放启动器还能免给后端加写路由（`WRITE_ACTIONS` 仍恰 5 条）。

## 三、一次性迁移（启动器自动做，一次就好）

```
① 标记：读 product/state/archive-layout.json（不在 ⇒ 还没迁）
② 备份：product/app/runtime → product/app/runtime.bak-<时间>（不删）
③ 搬内容：runtime/*（除 ui-profile）→ archives/<当前id>/app/runtime/*
④ 换联接：清空旧 runtime（ui-profile 挪去 product/state/ui-profile）→ mklink /J
⑤ 对账：经联接读回 chat-log.json／snapshot.json 的 sha256，与备份逐位相同才写标记
```

实现：`product/desktop/archive-switch.mjs:migrateToArchiveRoots`；
入口：启动器开机时自动调用；也可手动 `product/desktop/migrate-archives.mjs --apply`。

⚠️ 踩过的坑：Windows 上 Node **认不出 junction**（`lstat().isSymbolicLink()` 为 false、`readlinkSync` 报 EINVAL、
`realpathSync` 只回它自己）⇒ 迁移状态改用显式标记 `product/state/archive-layout.json`，不猜链接类型。

## 四、切换后必须重载的东西（已核过：比想象中少）

| 种类 | 现状 | 处理 |
|---|---|---|
| 认知词典档位表 | `ui-api.ts:runTurnRound` **每轮**调 `installCognitionLexicon(...)` | 不用管（每轮现装） |
| 记忆库／断面／聊天记录 | 每轮/每次 `readStateFile`、`readMemoryEntriesForRetrieval`、`readChatLines` **现读** | 不用管 |
| 提示词材料缓存 | 每轮按本轮材料现组（`renderPrompt`） | 不用管 |
| 门铃落点 | `handoffDir`（**写死在插件配置**） | 见 §五 |

⇒ 结论：**D 在"缓存"这一项上没有硬骨头**；唯一的跨进程项是门铃（§五）。

## 五、门铃 handoffDir（D 之后它自动跟随，不用改）

D 之后 `product/app/runtime` 是指向当前档案的**目录联接**，而门铃配置里写死的就是
`product/app/runtime/handoff` ⇒ 换档案之后同一个路径自然解析到新档案的 `handoff/`。

- 所以 **不需要**把门铃改成读 `index.json`、也不需要产品中转；
- 判据：切档案后 `product/app/runtime/handoff` 里的新文件名出现在 `archives/<新id>/app/runtime/handoff/` 下。

## 六、验收（写完就跑）

1. `tsc 0`；`gate` S1–S7 **GATE PASS**；`build-product` EXIT=0；
2. **换档案真机**：档案 A 留一句只有 A 知道的话 → `POST /__switch` 到档案 B → `/chat/log` 里 A 的那句**不出现** → `/turn` 一轮 → 她的回话里**没有 A 的记忆** → 切回 A ⇒ 那句又回来了；
3. **不重启的证据**：切换前后 `serve.js` 的 **PID 不变**、端口不变；
4. **不搬文件的证据**：切换前后 `product/app/runtime/` 的文件列表与 mtime 不变；两份档案目录各自增长。

## 七、回滚

迁移脚本只移动、不删除；`runtime.bak-<时间>` 与 `archives/<id>/app/runtime` 同时存在 ⇒ 把 bak 拷回 `product/app/runtime`、删 `archives/<id>/app` 即可回到"搬目录 + 重启"的老路。
