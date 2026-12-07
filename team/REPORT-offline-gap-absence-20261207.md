# 报告 · 离线空窗改成「当天没有对话、对方不在」，不做补演

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-OFFLINE-GAP-ABSENCE-20261207` |
| 日期 | 2026-12-07 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 裁决 | 所有者 2026-12-07 改主意：「去掉『补演』，软件下线再上线之间的这几天，记忆只记『当天没有对话内容，对方不在』。」 |
| 结论 | 补演引擎（`core/catchup/**`，9 件）删除；空窗改为**按天记一条缺席**；数值漂移保留（只动数值、不产事件）；`gate-fast` **35 步** PASS |

---

## H1 · 引用图（哪一段在演、哪一段只记账）

| 位置 | 旧角色 | 现在 |
|---|---|---|
| `core/catchup/run.ts`（`catchUp`） | **补演主入口**：枚举空窗时刻 → 闭式连续量 → 逐时刻补执行离散动作 → 内容闸 | **删** |
| `core/catchup/moments.ts` | 枚举「该发生的时刻」 | 删 |
| `core/catchup/actions.ts` | 离散动作补执行（发 `world.sleep`／`world.wake`） | 删 |
| `core/catchup/content.ts`（`catchupContentMinItems`） | 内容闸：内容不够 ⇒ noop | 删（数据键留着，无消费点） |
| `core/catchup/continuous.ts` | 连续量闭式一次算 | 删（数值漂移回到 `hibernate.wait` 那条路，由调用方注入 `driftStep`） |
| `core/catchup/blank.ts`（`settleBlank`／`coarsenBlank`） | 判 `≤5 天 ⇒ 补演`／`>5 天 ⇒ 冬眠粗化` | **改**：`core/absence/blank-settle.ts`，只判跨度、只给「该记哪几天」 |
| `core/catchup/schedule.ts`／`types.ts` | 作息区间／补演类型 | 删 |
| `core/modules/blank.ts` | 攒两条通知 → `settleBlank` → 补演 patch／`emits` | **改**：攒两条 → 逐天交写口，**不发 emits** |
| `adapters/blank-wire.ts` | 从盘上读 `CatchUpState`（t1 时刻） | **改**：只读参数件 ＋ 写口接线（249 行 → 47 行） |
| `core/hibernate.ts` `wait` 段 | 补演漂移（受 `catchUpMaxDays` 封顶，超出记 `gapDays`） | **保留漂移**（只动数值）；文案／注释改「空窗漂移」，超出仍记 `gapDays` |
| `world.wake`（「醒了。」） | 补演发出来的作息事件 | **不由空窗发**；真实世界事件仍走 `absence/action.ts:SCHEDULE_SIGNALS` |

## H2 · 按天记的文案与落点

- 文案（唯一来源 `core/absence/action.ts:ACTION_TRACES.absence`）：
  `当天没有对话内容，对方不在。`
- 落点：`app/runtime/memory.json` 的 `entries[]`，形状与「写了日记。」同一支动作留痕：
  `{ id: 'act-absence-<时刻>', kind: 'action', text: '当天没有对话内容，对方不在。', when: <时刻>, origin: 'world' }`
  ——**同一份存储、同一写口**（`adapters/absence-wire.ts:appendAbsenceAction` → `writeMemoryEntries`），**不新增写入口**。
- 天数口径（`core/absence/gap.ts:absenceDaysOf`）：`ceil((to − from) / daySeconds)`，
  每天 `at = from + i·daySeconds`（同一空窗重算 id 逐位相同 ⇒ 幂等）。
  例：3 天零 2 小时 ⇒ **4 条**（尾巴也算一天）。

## H3/H4 · 删了什么、漂移留没留、gap 怎么记

- **补演生活事件删掉**：不再枚举时刻、不再补执行动作、不再发 `world.sleep`／`world.wake`
  （旧补演里那两条信号是「补出来的作息」，现在只由真实世界事件发）。
- **漂移保留**（H4 默认口径）：`hibernate.wait` 段仍按 `catchUpMaxDays` 封顶把情绪／感情漂到基线
  ——**只动数值、不产事件**；超出天数只记 `gapDays`（不假装漂过）。未注入 `driftStep` ⇒ 该段 `undetermined` ＋ gap。
- 5 天阈值（`blankGapCoarsenDays`）**降为读数**：不再分流「补演／冬眠」，长短空窗一个处置。
- `catchupContentMinItems`／`catchUpMaxDays`／`gapDays`：前两条不再有补演消费点（数据键留着，`app/data` 0 diff），
  `gapDays` 仍是漂移上限之外的**只记不漂**天数。

## H5 · 拨钟离线再上线的读数（原始输出）

新仪器 `app/scripts/check-offline-absence.mjs`（产品副本，假模型；`/app/open` → init → `/turn` → `/app/close`，
拨钟 3 天零 2 小时后重开）：

```
ok  H5 第 1 次 /app/open 200        ok  H5 第 1 次 /app/close 200（记下 lastSeenAt）
ok  H5 第 2 次 /app/open 200（空白通知入队）
ok  H5 重开后 /turn 200 且有台词     ok  H5 没有「尚未写档案」
ok  H2 memory.json 里有「当天没有对话内容，对方不在。」
ok  H2 一天一条（3 天零 2 小时 ⇒ 4 条）｜[1796611200,1796697600,1796784000,1796870400]
ok  H2 id 形如 act-absence-<时刻>（同一支动作留痕）
ok  H3 没有补演出来的作息事件（去睡觉了／醒了）｜[]
ok  H3 聊天记录里没有「补演」字样
ok  H5 snapshot／chat-log／memory／dead-archive 都在；turns ≥ 2；无补演产物文件
H4：文案唯一／整 3 天⇒3 条／3 天零 2 小时⇒4 条／同一空窗 id 逐位相同／顺序对调逐位相同
RESULT: ALL OK｜checks=31
OFFLINE-ABSENCE PASS checks=31
```

## H6/H7 · 门禁与规格

| 项 | 结果 |
|---|---|
| `gate-fast` | **PASS（35 步；67.0s）** |
| `check-ui` | `RESULT: UI CHECK PASS` |
| `check-dataflow-fake` | PASS（s15／toolPath／memorySlice 不受影响） |
| `check-offline-absence` | `OFFLINE-ABSENCE PASS checks=31` |
| `app/data` 0 diff | ✅（`lifecycle-params.json` 一字未动） |
| 写入口／工具数 | 5／4（不变；缺席记录走既有动作留痕写口） |
| 成品 | `build-product.mjs` 已重建 |
| 规格 | `team/DECISIONS-xinyun.md` #60 追加「〔2026-12-07 改判〕」段；`hibernate.ts` 注释与文案改为「空窗／漂移」；`events.ts` 空白通知说明同步 |

## 退役登记

| 件 | 处置 |
|---|---|
| `core/catchup/{run,moments,actions,content,continuous,schedule,types,blank,index}.ts`（9 件，约 1600 行） | **删除**（补演引擎） |
| `adapters/blank-wire.ts` 的 `blankStateOf`（`CatchUpState` 从盘上读，约 150 行） | **删除**（不再需要补演材料） |
| `core/modules/blank.ts` 的 `stateOf` 注入与 `emits` | **删除**（改为 `recordDay` 写口） |
| `code-health` 登记表 | 删 4 条陈旧函数债（catchup run/continuous、blankStateOf、createBlankModule） |

旧日记／记忆里**已有**的补演内容不回改（风险 §6：只对**新**空窗生效）。

## `git show --stat`

见提交 `refactor(absence): 离线空窗不补演，按天记「当天没有对话/对方不在」`（+／− 见提交正文）。

## 残余风险

1. 空窗很长时（例如 100 天）会写 100 条缺席记录——按所有者口径「按天记」，未设上限；真要封顶另说。
2. `blankGapCoarsenDays` 仍必填（数据件校验），但只作读数；若以后删键，`blankGapOf` 会抛（当前留着，`app/data` 0 diff）。
3. `hibernate` 的 `CatchUpSegment`／`catchUp` 字段名沿用旧名（语义已是「空窗漂移」）；改名要动状态序列化与读者，未在本单做。
4. 旧补演遗留在旧库里的缺席记录不会重写（只对新空窗生效）。
