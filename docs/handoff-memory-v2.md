# Handoff：心云记忆 v2（换人接手用 · 2026-12-01 收尾版）

> **2026-12-01 覆盖**：设计以 `docs/memory-v2.md` 的**覆盖版（元器件级）**为准；旧版在提交 `247df49`。
> 旧数据不迁移、直接作废；提示词里记忆段布局归卡片 `t-mwzy6h11-ya3thm`（认知层/提示词工程）。

> 这一份**取代旧版**（旧版里的「第一步／实现顺序」已全部做完）。
> 现在读它就够：**现状 → 怎么验 → 还剩什么 → 下一步建议 → 历史坑**。
> 规格：`docs/memory-v2.md`｜逐行清单与执行纪录：`docs/memory-v2-change-surface.md`｜
> 给所有者的一页：`docs/memory-v2-delivery-status.md`｜归档：`docs/archive/memory-v2/`。

## 一、一句话

**记忆 v2 的代码面全部落地**：行式剧本、哈希块链、7 天窗口读法、按块回忆、词元评分与「被想起加分」、
提示词 v22（摘要退场）、投票机退役、插队一句话（steer）。
门禁从 9 步扩到 **23 步**（`tsc 0` ＋ `GATE PASS` ＋ 负控 NC-1…NC-22 全 ok）。**真机行为未变**（没跑 `build-product`）。

## 二、系统现在长什么样

```
一轮对话
  ├─ 剧本：app/runtime/records/<YYYY-MM-DD>.md
  │    用户：… / 角色[分析]：… / 角色[回忆]：… / 角色[工作：memory.tidy] / 角色：…
  ├─ 整理（时段收尾）：单跑直采 → 落桩 → 写块
  │    core/memory/tidy-run.ts（singleRunOf，接受空摘要）
  │    adapters/topic-store-file.ts（按时段落块、块里条目带 ref/peg/score/tokens）
  ├─ 块链：app/runtime/topic-store.json（v7，blocks[]，hash 链，读盘验链、断链即抛）
  ├─ 提示词记忆段：块头行 ＋ 7 天滚动窗（core/prompt/log-block.ts:windowedLogOf）
  ├─ 回忆：检索循环 → 按块开窗（core/memory/recall-window.ts）→ 该段原句
  │    命中记一次：app/runtime/recall-hits.json（有效分＝base＋min(cap, perHit×次数)）
  └─ 插队：POST /turn/steer → 原话作为一条 user 消息进下一次模型调用（DSH 语义）
```

数据件（都可调，值都在文件里、代码零默认）：
`app/data/memory-score.json`（权重 6:1:3 ＋ 两个精度口径）／`recall-bonus.json`（被想起加分）／
`tidy-params.json`（整理模型参数）／`forget-ttl.json`（三档遗忘 TTL）／`forget-ddl.json`（四档定档表）。

## 三、怎么验（照抄；node 不在 PATH，用产品自带 runtime）

```bash
# 1. 类型检查（必须 0）
./product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json

# 2. 全量门禁（末行必须 GATE PASS；23 步）
./product/desktop/runtime/node.exe app/scripts/gate.mjs

# 3. 负控（证明门禁能红；NC-1…NC-22 必须全 ok）
./product/desktop/runtime/node.exe app/scripts/gate.mjs --neg-control

# 4. 真库预览（只读：提示词改前/改后 ＋ 按块回忆演示）
./product/desktop/runtime/node.exe app/scripts/preview-memory-prompt.mjs
```

门禁 23 步：S1 依赖 → S2 构建 → S3 路由 → S3b 断面 → S4 全链冒烟（含检索读数断言）→ S5 模型路由 → S6 分层 →
S7 UI → S8 换档案 → **S9 哈希链 / S10 剧本 / S11 提示词读法 / S12 思维链 / S13 按块开窗＋被想起加分 /
S14 词元评分 / S15 检索往返接线 / S16 剧本真 E2E / S17 检索切片 / S18 话题库持久化＋块落盘 /
S19 插队一句话 / S20 单跑直采 / S21 v22 空摘要端到端 / S22 真库 v6→v7 升级**。

## 四、还剩什么（都不阻塞）

| # | 事 | 规模 | 说明 |
|---|---|---|---|
| 1 | **真机验一轮** | 你在电脑前聊几轮 | 三处只有真机才能验：`topic-store.json` 新条目 `summary` 是否空串（v22）、`recall-hits.json` 是否出现计数（被想起加分）、她说话时发一句是否被插进下一次调用（steer） |
| 2 | **h105 自检重写**（卡 `t-mx47n303-dsqotd`） | 半天 | 4 条红；已定性「夹具测错对象」：`options.prompts` 走的装配路与它断言的老路不是同一条。**红线：不许为变绿放宽断言** |
| 3 | ④ 块头印真工具名（可选） | 半天 | **别改剧本格式**：`tryRecordToolLine` 本来就带 `atEpochSeconds`，记一份 side log（`app/runtime/tool-events.jsonl`），落块时按时段聚合 `types` 即可 |
| 4 | deprecated 残留清理 | 1 小时 | `summaryLineOf`／`LOG_SUMMARY_WINDOW` 等；旧调用点没了就能删 |
| 5 | **期待链判据修复** | 一个小 PR | 见 `docs/expectation-chain-audit.md` 与卡 `t-mx46j6ps-krujrb`：兑现判据只拿「当前一句」，看不见历史 ⇒ 高估落空（真库 32/44 判落空） |

## 五、下一步建议（按我的判断排序）

1. **先真机验一轮（第 1 项）**——代码面全绿了，只有真机能回答「模型照不照做」。三处读数一看就知道，不用改代码。
2. **再修期待链判据（第 5 项）**——它是唯一「数据已经错了」的问题：真库 44 条期待里 32 条判落空、兑现率 27%，
   而窗口内满足比例只有 8.3%。修法是把 `acts` 从「本轮一句」扩成「自该期待创建以来他说过的话」，
   **判据本身一个字不用改**；修完再谈 1:5 的赏罚比（那是参数，归所有者）。
3. **然后**做 ④ 的 side log（第 3 项）——让块头行从「其它」变成真工具名，是提示词读法的最后一块拼图，且不改格式。
4. h105（第 2 项）可与上面并行，但**别为了变绿放宽断言**；「它测错对象」这件事本身比那 4 条红更值得修。
5. deprecated 残留（第 4 项）随手清。

## 六、坑清单（都踩过，别再踩）

1. **版本白名单漏一处 = 静默数据丢失**：升 v7 时 `RAW_RECORDS_VERSIONS` 漏了 v7 ⇒ v7 库读回来原始记录被补成空数组。
   ⇒ 任何形状升版，**所有 `*_VERSIONS` 白名单与 `toDiskShape`/`fromDiskShape` 必须同批改**，并跑 S22（真库升级）。
2. **两边都做完、中间没接**：块的 `score` 落库了、开窗也支持按分排序，但开窗读的是「条目身上的分」⇒ 那条路从未被点亮。
   ⇒ 判断「某特性有没有生效」要看**数据从哪来到哪去**，不能只看两边各自有没有代码。
3. **数据形状不匹配 = 哑巴数据**：真库 128 条记忆里 82 条没有 `text`（正文在 `event`）、8 条 `tokens: []`
   ⇒ 检索永远打不中。⇒ 新读口先拿**真库**量一遍覆盖数。
4. **门禁红一次、重跑就绿 = flake**：S4c 曾偶发（压缩到期与心跳相位有关）。处置是**判据不变＋有界重试＋读数记重试次数**。
5. **写盘口要分清「记一行」与「发页面块」**：`tryRecordToolLine` 只落剧本、不发块；`emitToolBlockAndRecord` 才发。
6. **`app/runtime` 是 Junction**（→ `product/archives/<id>/app/runtime`）⇒ 剧本／计数器天然随档案隔离，别在 `app/` 下另建目录。
7. **多段流式不要重拼提示词**：`R97` 起一轮一条流，第二段只接第一段的请求与回执。
8. **别跑 `build-product`**，除非打算上线：`product/` 现在是旧产物，真机行为没变。
9. **归档时别把「还在用的」一起搬走**：这次搬 H277 旧链时把 `buildTidyQueue` 一并搬走，`tsc` 立刻红 6 条。
   ⇒ 移走前 `grep` 一遍引用点。

## 七、验收判据（v2 完成时的样子）

- `tsc 0` ＋ `gate.mjs` 末行 `GATE PASS` ＋ `--neg-control` 全 ok；
- 真机上：她回忆得起过去的原话（按块）；命中会被记住（`recall-hits.json`）；她说的时候你能插一句；
- 整理不再产摘要（`summary` 空串），块里有分、链能验；
- 提示词记忆段是「块头行 ＋ 7 天窗内高权词元」，窗外只剩占位。

## 八、看板状态

- 主卡 `t-mx2tu5jw-m0pn3q`：**in_review**（v47；执行报告与全部增量都在评论里）。**状态只能由所有者改到 done**。
- 期待链卡 `t-mx46j6ps-krujrb`（todo）；h105 卡 `t-mx47n303-dsqotd`（todo）。
- 认领纪律：先 `taskboard_get` 读评论 → `todo→in_progress`（带 ifVersion）→ 干活 → 评论＋报告 → `in_review`。

## 九、与所有者的沟通口径

- 他看**读数与体验**，不看过程。给结论时带命令与输出，别只给"我改好了"。
- **参数与开关归他**：权重、检索开关、steer 时机、成本相关的一律问一句；给过的裁定逐字记在数据件里（`ownerRuling`）。
- **不许为了变绿放宽断言**；不许编数据（缺就如实写缺口）。这条比"绿"重要。
