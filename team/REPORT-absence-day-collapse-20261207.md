# 报告 · 缺勤改「零事件日」判、连续多日并一条

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-ABSENCE-DAY-COLLAPSE-20261207` |
| 日期 | 2026-12-07 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 裁决 | 所有者 2026-12-07：「一整天没有任何事件（即便软件开着）才判定；连续的几天缩成同一个；这会动记忆区块链，小心些」 |
| 结论 | 判定改为**整日历日零事件**；连续缺勤合并成**一条**；落点仍是既有动作留痕（`memory.json:entries[]`），**`topic-store` 哈希链一字未动**；`gate-fast` **36 步** PASS |

---

## D1 · 事件定义与日边界（钉死）

| 项 | 口径 |
|---|---|
| 日边界 | `app/data/refresh-config.json:dayCut`（offsetHours 8／splitHour 4）→ 复用 `core/refresh.ts:dayKeyAt/dayStartOf`，不另发明 |
| 算事件 | ① `/turn`（`turns/<n>.json:input.atEpochSeconds`）；② 聊天记录每行 `at`；③ 记忆写 `entries[].when`（日记条目算；工具写动作算） |
| 不算事件 | 心跳、定时器、后台整理、**缺勤记录本身**、日记链的「空白日」占位条（`state:'空白日'`／`what` 以「（空白日」开头——那是缺勤标记，不是活动） |
| 判哪几天 | 从**最早事件日的次日**到**昨天**（首日不判：角色/软件可能尚未开始；今天不判：还没过完） |
| 软件开关 | **不看**：开着但整日零事件 ⇒ 缺勤；关着但当天有历史事件 ⇒ 按事件判 |

## D2/D3 · 样本读数（`check-offline-absence` 原文）

```
ok  D1 日切点由数据件给（offset 8／split 4）
ok  D1 恰在切点 ⇒ 归新的一天
ok  D1 切点前一秒 ⇒ 归前一天
ok  D2 第 1 天（零事件）判为缺勤、第 2 天不算   ｜{"judged":2,"absent":1}
ok  D3 恰在切点的事件 ⇒ 归第 1 天（第 1 天不判缺勤；第 2 天补上）
```

## C1–C4 · 合并与幂等

```
ok  C1 单天 ⇒ 1 条、id 沿用旧形（act-absence-<切点>）
ok  C1 连续 3 天 ⇒ 恰 1 条（不是 3 条）｜[3]
ok  C2 合并记录带起止＋天数（from/to/dayAt）
ok  C2 主文仍是「当天没有对话内容，对方不在。」
ok  C1 不连续（1、2、跳过第 3 天、第 4 天）⇒ 2 条｜[2,1]
ok  C3 同一段重算 ⇒ 逐位相同（id 幂等）
ok  C3 重扫不重复追加（已覆盖 ⇒ 不再写）
```

- **id**：单日 `act-absence-<首日切点>`（与上一单逐天记录同 id ⇒ 不会重复追加）；多日 `act-absence-<首日切点>-<N>d`。
- **记录形状**：`{id, kind:'action', text:'当天没有对话内容，对方不在。', when:<首日切点>, origin:'world', span:{from:'YYYY-MM-DD', to, days}}`
  ——主文不变（C2），起止/天数走 `span`，不编她做了什么。
- **C4 旧记录共存**：扫描前先读既有缺勤记录的覆盖区间（按 `when`＋`span.days`，旧逐天形按 1 天），
  已覆盖的日**跳过**；旧记录不删、不改、不重写。

## B1–B4 · 区块链（选型与证据）

| # | 结论 |
|---|---|
| B2 选型 | 缺勤记录**不进 topic-store 的 v8 块链**，走既有动作留痕写口 `writeMemoryEntries` → `memory.json:entries[]`（与「写了日记。」同一支合并写、原子写、写后回读）。理由：它是"当天没有任何事件"的**事实记账**，不是可检索的记忆正文；既有动作留痕本来就在这；不新增写入口、不新建表。 |
| B1 | 扫描前后 `topic-store.json` 的 sha256 **相同**（`check-offline-absence`：`B1 缺勤扫描没有改哈希链（open 前后 topic-store 不变）`）；`check-memory-chain` 仍绿（在 `gate-fast` 里）。 |
| B3 | 旧逐天记录与新合并记录**语义重叠但共存**：旧记录留着（只读、参与覆盖计算），新记录只追加；读数里 `spans[].landed` 分 `added`／`exists`，看得出哪条是新写的。 |
| B4 | 崩溃/重开：写口是"按 id 查重 → 原子写 → 写后回读"（`writeMemoryEntries`）；重开重扫时已写区间被覆盖逻辑跳过 ⇒ **不重复**；写到一半崩（进程被杀）⇒ 文件要么是旧态要么是新态（原子写），下次扫描按实际盘面补齐。模拟：`C3 重扫不重复追加` ＋ 产品副本"关→开"两轮扫描（第二次 `spans=[]`）。 |

## G1–G3 · 门禁与规格

| 项 | 结果 |
|---|---|
| `gate-fast` | **PASS（36 步；81.2s）**——`check-offline-absence` 已接进门禁（35→36） |
| `check-offline-absence` | `OFFLINE-ABSENCE PASS checks=33` |
| `check-dataflow-fake` | PASS |
| `check-ui` | `RESULT: UI CHECK PASS` |
| `app/data` 0 diff | ✅ |
| 写入口 5／工具 4 | 不变 |
| 成品 | `build-product.mjs` 已重建 |
| G3 规格 | `DECISIONS #60` 追加「2026-12-07 再改」段；`core/absence/gap.ts` 注释改为「只转出文案，旧离线窗口按天作废」；`check-offline-absence` 判据同步 |

## 改动清单

| 文件 | 为什么 |
|---|---|
| `core/absence/day.ts`（新） | 缺勤日合并（连续 N 天 ⇒ 1 条；id 规则） |
| `core/absence/gap.ts` | 删「离线窗口逐天切」的 `absenceDaysOf`；只留文案转出 |
| `core/absence/blank-settle.ts` | 结算不再产逐天清单（只给空窗跨度） |
| `adapters/absence-day-wire.ts`（新） | 读事件／读已覆盖区间／扫描＋追加合并记录（走既有写口） |
| `adapters/blank-wire.ts`、`core/modules/blank.ts` | 结算后调扫描器（不再逐天写） |
| `app/scripts/check-offline-absence.mjs` | 判据改「零事件日＋连续合并」，33 项 |
| `app/scripts/gate-fast.mjs` | 接入该检查（35→36） |
| `team/DECISIONS-xinyun.md` | #60 追加改判段 |

## `git show --stat`

见提交 `refactor(absence): 缺勤改零事件日判定，连续多日合并成一条`。

## 残余风险

1. **首日不判**：建档当日即使全天无对话也不会记缺勤（角色/软件可能尚未开始）——口径写在这里，若要判首日需另定「开始时刻」。
2. **日记链的「空白日」条目**也会记"这天没材料"（系统既有行为）；与本记录并存（两种粒度），未合并——报告 B3 已登记。
3. 极长空窗（如两年）合成 1 条记录，但扫描仍需逐日循环（720 天 ≈ 秒级）；未做上限，属可接受开销。
4. 事件来源依赖 `turns/` 保留策略（`TURN_RETENTION` 会删旧轮档）；若轮档被删且聊天记录也截断（`CHAT_LOG_MAX_LINES` 500），更早的日子可能被误判为缺勤——当前扫描从"最早事件日"起算，删档会让起点后移，不会误判**更早**的日子。
