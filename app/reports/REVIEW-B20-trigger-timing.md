# REVIEW-B20 · 五类自动化任务的触发时机（设计原文 vs 现状）

执行者：builder（swarm b20）｜主产出 `docs/TRIGGER-TIMING.md`（205 行）｜证据 `_tmp/b20/evidence.md`（E1–E42）＋`_tmp/b20/raw/{run.sh,run2.sh,all.txt,all2.txt}`｜自验 `_tmp/b20/verify.md`
**本卡不改代码**：只新增 `docs/TRIGGER-TIMING.md`、`_tmp/b20/**`、本报告。

**一句话**：五类里**四类**找得到「说清了时机」的设计原文，但**这四类的设计时机没有一条与 `trigger-config.json` 现值一致**；**第五类（用户信息）设计未载**。

## 五类结论摘要

| 任务 | 设计原文（文件:行） | 现值 | 结论 |
|---|---|---|---|
| 心跳 | `docs/origin/世界系统.md:545`「**每次模型调用前(步)**」＋`:552`「触发在**步**上」（时标规矩 `刺激与接口.md:1029`） | 300s | **不一致**（设计无秒数；仓内另有 `proactive-config.json` 五档 120s…3s） |
| 自主开口 | `team/spec-triggers.md:193`「①tick ②回合末」＋`:18`「打开后 10 分钟内不主动」；`team/spec-proactive.md:28`「**不设统一"每天几次"**」 | 1800s | **不一致**（冷却语义与数值都不同；「回合末」触发点死） |
| 睡眠整理 | `记忆系统.md:384`「**长时间未互动后再次唤醒**」；`team/spec-memory-revision-01.md:41`「用睡眠代替日切…确认一次**长睡眠**后」 | 每日 04:00 | **不一致**（事件驱动 vs 固定钟点；4 点来自 `参数清单.md:375` #72 的**日记日切**） |
| 时段整理 | `team/spec-dispatch-architecture.md:73`「属日历档（按真实钟点），应挂 jobs.timer」＋`:46`「跨时段/空闲≥15min/轮数≥3」＋八段 `世界系统.md:524-533` | 3600s | **不一致**（3600s 设计未载；最像出处的 `记忆系统.md:139` 已被 `:743` 裁定「不得作依据」） |
| 用户信息 | **设计未载**（只有「是什么」`三部分架构.md:32`；「死档案 6 项不变量」`team/spec-memory.md:21`；初始化写入 `初始化清单.md:170`） | 86400s | **设计未载**（不拿现值冒充） |

## 对照表·谁改（完整版见主件 §二）

- **心跳**：不一致｜数据件二选一（`trigger-config` 300s vs `proactive-config` 档位）；「步」上的注入归感知侧
- **自主开口**：不一致｜数据件（改用 `proactiveCooldownMinutes:10`）＋ carrier 先解决 `intent` 未进 `SIGNAL_IDS`
- **睡眠整理**：不一致｜数据件＋先定「长睡」判据；处理器零调用点
- **时段整理**：不一致｜数据件（改八段边界）＋ 判定挂 `tick`；整理链本身已能跑
- **用户信息**：设计未载｜所有者先定要不要刷新

## 接线清单摘要（缺什么）

1. **五类共用**：`createTriggerRunner` 全仓**零调用方**（`grep | wc -l` ＝ 2，仅定义＋导出）⇒ 今天一拍都不敲；状态格仍是内存格（B-17 挂账 2）。
2. **心跳**：`s14.time` 处理器齐（`modules/heartbeat-beat.ts`＋`core/diary/trigger.ts:75`），只差 runner 装配＋持久状态格。
3. **自主开口**：判定件齐（`core/self-initiate.ts`＋`main.ts:1945`），缺 `s7.affection` 生产者（`events.ts:117-118`「本批：空桩」）＋ carrier 语义（`turn.open` 会伪造用户回合）。
4. **两类整理**：睡眠侧 `simulateSleepConsolidation`（`sleep-consolidation.ts:85`）**零引用**且自陈「不判时机」，`s13.diary` 的既有处理器要 `payload.modelOutput`（`handlers/diary.ts:32`）⇒ 要改处理器／新增；时段侧整链已在产品路径（`ui-api.ts:1184`→`daypart-tidy-wire.ts:122`→`topic-store-file.ts:433`），缺「静置时没人判时段结束」⇒ 只接线。
5. **用户信息**：**处理器不存在**（`grep` 只命中触发器自己的注释）⇒ 要新增；建议等所有者定时机。

## 与 B-16 交叉核对

`s13.diary`／`s16.ascension`／`s8.memory-write`「现盘没有任何生产者」**与 B-16 一致**（`docs/MAINLINE-xinyun.md:24`、`:88-90`）；`s14.time` 已是 main 处理器**一致**（`:133`）。唯一补充：B-16 主张用 `s13.diary` 承载时段整理（`:89`），本件实测该信号的既有处理器是**日记判定件**（要 `modelOutput`），搬之前要新建处理器或换 id——**B-16 未覆盖的一格，不是矛盾**。

## 自验（命令＋结果，全部当场实跑）

```
$ bash _tmp/b20/raw/run.sh  > _tmp/b20/raw/all.txt  2>&1 ; echo EXIT=$?   # EXIT=0
$ bash _tmp/b20/raw/run2.sh > _tmp/b20/raw/all2.txt 2>&1 ; echo EXIT=$?   # EXIT=0
$ node _tmp/b20/check-anchors.mjs                        # 30/30 命中，末行 ANCHORS PASS，EXIT=0
$ node _tmp/b20/check-anchors.mjs --neg A01              # 29/30，A01 真报红，末行 ANCHORS FAIL，EXIT=1
$ wc -l docs/TRIGGER-TIMING.md _tmp/b20/evidence.md       # 205 / 466
```
逐条输出落 `_tmp/b20/verify.md`（含 `verify-pos.txt`／`verify-neg.txt` 原文）。
## 待所有者裁（六条）

1 心跳数值留哪套；2 自主开口冷却语义（打开后 10 分钟 vs 距上次 30 分钟）与「回合末」触发点；3 睡眠整理＝长睡结束还是 04:00（长睡判据？）；4 时段整理确认八段边界、3600s 作废；5 用户信息要不要周期刷新；6 runner 装到哪个入口＋状态格持久化。
