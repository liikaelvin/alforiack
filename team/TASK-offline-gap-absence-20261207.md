# 任务派发单 · 离线空窗改成「当天没有对话、对方不在」，不做补演

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-OFFLINE-GAP-ABSENCE-20261207` |
| 日期 | 2026-12-07 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 裁决 | 所有者 2026-12-07：**改主意**——去掉“补演”，软件下线再上线之间的这几天，记忆只记「当天没有对话内容，对方不在」 |
| 性质 | 行为简化：删补演、改记忆/日记口径；不新增写入口 |

---

## 一 · 现状：补演在哪

- `core/hibernate.ts`：离线判定（`lastSeenAt`／`offlineHibernateDays`）＋**补演分两段**：
  - `wait`（等他）：情绪／感情**漂移**到基线；
  - 第二段（她自己的生活）：按 `catchUpMaxDays` 封顶，超出记 `gapDays`，不假装演过；
  - `revive`／`world.wake` 的「醒了。」；
- `core/modules/blank.ts`：空白跨度（`blankGapCoarsenDays`）；`world.sleep`／`world.wake` 过闸；
- `core/absence/action.ts`：`SCHEDULE_SIGNALS`（`world.sleep`／`world.wake`）；
- `app/data/lifecycle-params.json`：`offlineHibernateDays`／`catchUpMaxDays`／`blankGapCoarsenDays`／`catchupContentMinItems`；
- 补演产物落到日记／记忆（`diary-write`／`consolidate`／`erosion` 这条 settle 链）。

## 二 · 新口径

**不做补演。** 离线期间按天记：

- 日记／记忆：当天**没有对话内容**，**对方不在**；
- 不生成她的“补演生活”事件，不漂移出一段假经历；
- `wait` 的漂移要不要保留、`world.wake`（「醒了。」）要不要留，见验收 H2/H3——默认：**漂移保留（数值连续性），补演生活事件删掉**，只留“对方不在”的记录。

---

## 三 · 验收

### H. 删补演、记缺席

| # | 判据 |
|---|---|
| H1 | 引用图：`hibernate` 的 `wait`／第二段、`blank`、`absence`、`lifecycle-params` 的阈值、settle 链里的 `diary-write`／`consolidate`／`erosion`，逐条列出“哪一段在演” |
| H2 | 离线**按天**写记录：每天一条「当天没有对话内容，对方不在」（日记／记忆按现有落点；不新增写入口）；文案可核 |
| H3 | **补演生活事件删掉**：不再生成她的“这几天做了什么”；`catchUpMaxDays`／`gapDays`／`catchupContentMinItems` 的补演路径退役或降为「只记 gap」；`world.wake` 只保留一句“醒了”还是删，按 H1 的依赖图定 |
| H4 | 数值连续：情绪／感情基线漂移是否保留由 H1 定；若保留，记 `wait` 漂移、不记事件；若不保留，如实写 `gap`（不假装漂移过） |
| H5 | 离线再上线测试：用 `_tmp/checklist/restart-check.mjs` 的同一副本，把时钟拨过 N 天再 `/turn`；断言：**没有补演事件**、**每天一条“没有对话/对方不在”**、`snapshot`／`diary`／`memory`／`turns`／`chat-log` 都在、无“尚未写档案” |
| H6 | 门禁：`gate-fast` 35 步；`app/data` 0 diff（**新增的“缺席”记录不算 data 改动**，落 runtime）；成品冒烟；写入口/工具数不变 |
| H7 | 规格同步：`DECISIONS #60`／`team/spec-refresh.md`／`hibernate` 注释里“补演”改成“空窗只记缺席”；所有者已决（本单裁决） |

---

## 四 · 边界

1. **不补演**是所有者裁决；旧 `catchUpMaxDays` 的封顶逻辑不要留着“偷偷演”。
2. “对方不在”是**记忆/日记的事实记录**，不是新状态机、不是新表。
3. 漂移（数值连续）和补演（生活事件）分开：H4 只决定漂移留不留，不许把事件一起留下。
4. 不改时间/世界/写入口；不手改 `product/**`。
5. 旧测试若断言“补演过”，改成断言“没补演、只记缺席”。

---

## 五 · 回报

1. 署名＝实际执行者；
2. H1：引用图（哪一段在演、哪一段只记账）；
3. H2：一天一条的文案与落点（日记/记忆）原文；
4. H3/H4：删了什么、漂移留没留、gap 怎么记；
5. H5：拨钟离线再上线的读数；“没有补演事件”的证据；
6. H6/H7：gate 35、data 0、规格 diff；
7. `git show --stat`。

---

## 六 · 风险

- 删补演可能让“她这几天干了什么”变空：所有者要的就是空，不要用“默认生活”偷偷补。
- `wait` 漂移如果也删，情绪会停在下线前；如果保留，要明确“只漂数值、不写事件”。
- 旧日记/记忆里已有补演内容不回改；只对**新**空窗生效（若要回改另说）。
- `blankGapCoarsenDays` 的粗化结算若和补演共用，先拆再删，别把世界粗化一起带走。
