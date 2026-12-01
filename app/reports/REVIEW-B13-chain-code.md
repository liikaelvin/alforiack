# REVIEW-B13 · 九环链接线核查（翻代码）

> 只读。正文 `docs/CHAIN-CODE.md`；底账 `_tmp/b13/evidence.md`（每条命令＋输出）。未跑测试、未起服务、未改代码与数据件。
> 口径：① 有人调它（调用方 `文件:行`）② 它写的东西有人读 ③ 在能被驱动的路径上（产品路由／装配，不是脚本）。

## 一 · 九环结论

| # | 环节 | 判定 | 一句证据 |
|---|---|---|---|
| ① | 建档 t0 | **半通** | `init-snapshot-complete.ts:197` 写 `snapshot.at`，`snapshot-view.ts:194` 读；但补演轴的起点是 `lifecycle.ts:97 lastSeenAt:null`，两者不连通 |
| ② | 触发器 | **断** | `trigger/wire.ts:66` 定义，`app/src` 零调用方；唯一调用 `_tmp/b17/selfdrive.mjs:77`（检件） |
| ③ | 空闲判定 | **断** | `idle/gate.ts:40`／`idle/cycle.ts:156` 零调用方；`adapters/idle-wire.ts` 产品侧零 import |
| ④ | 空白通知发送方 | **断** | `events.ts:84-85` 只有登记，`app/src` 零 `emits`／零 `enqueue`；B-23 写的「世界发」在代码里没有发送点 |
| ⑤ | 补演 `catchUp` | **断** | `catchup/run.ts:186` 只被 `blank.ts:219` 调，`settleBlank` 零调用方，`core/catchup/**` 产品源码零 import |
| ⑥ | 内容闸 | **半通** | 分叉点唯一（`content.ts:209`←`run.ts:106`），但只在零调用方的 `catchup/run.ts` 里；活补演 `hibernate.ts` 不过闸 |
| ⑦ | 动作留痕 | **半通** | 日记支活（`due-settlement.ts:887`→`diary-write.ts:386` 写 `kind:'action'`）；`world.sleep/wake` 的 `recordScheduleAction`（`absence-wire.ts:98`）零调用方 |
| ⑧ | `/absence/traces` | **半通** | 路由注册 `ui-api-all.ts:270`；调它的是**手机页**（`ui-api-mobile-absence.ts:98`），`product/ui/chat.html` 零命中 |
| ⑨ | 三类记忆 | **半通** | 对话真通（`turn-assembly.ts:90`）；动作半通；结论 `thinking-memory.ts:182 storeThinkingConclusion` **零调用方** |

## 二 · 断的环（4）

1. **② 触发器** `core/trigger/wire.ts:66` —— 加一处 `createTriggerRunner({…, sink: main})` 到装配（`ui-api-wired.ts:1142` 之后）。
2. **③ 空闲** `core/idle/gate.ts:40` —— 加一个挂 `turn.close`／`s14.time` 的模块，`due` 时才 `runIdleCycle`。
3. **④ 空白通知** `core/events.ts:84-85` —— 在 `main.ts:2621` 读 `prevLastSeenAt` 的同一处翻成两条 `world.blank.*` 入队。
4. **⑤ 补演** `core/catchup/run.ts:186` —— 把 `settleBlank` 注册成 `world.blank.*` 的监听模块（接住④）。

## 三 · 半通的环（5，最小修法各一句）

1. **① t0** —— `/init/confirm` 落完断面后把 `at` 顺手写进 `cache:lifecycle.lastSeenAt`。
2. **⑥ 内容闸** —— ⑤接线后自动生效；短期让 `hibernate.ts:488` 前先问 `gateOfMoment`。
3. **⑦ 动作留痕** —— 睡／醒的发送点后接 `recordScheduleAction`；`SETTLEMENT_INJECTION_KEYS` 补 `diaryModel`（现缺，有材料日会抛）。
4. **⑧ 面板** —— `chat.html` 加 `GET /absence/traces` 可折叠块；`origin:'idle'` 的写入依赖③。
5. **⑨ 结论类** —— 在 `consolidate`／`sleep-settle` 之后调一次 `storeThinkingConclusion`。

## 四 · 交叉核对

- 与 **B-17／B-20／B-21** 一致：`createTriggerRunner` 仍零调用方（复核 `app/src` 命中 2 条＝定义＋再导出）。
- 与 **B-23** 一致：`catchUp`／`settleBlank` 零调用方、`main.ts` 未注册 `world.blank.*`。
- 与 **B-23 不一致**：报告写「世界发两条通知」，代码里**无发送方**（`events.ts:169/173` 的 `emitter` 是应然说明）——该报告 §二-④ 需订正为「发送方＝无（待接线）」。
- 与 **B-24** 一致：端点只读、挂 mobile 页。**不一致**：`ui-api-all.ts:53` 注释称「写侧＝`appendAbsenceAction`」，实际日记支绕开它直写（`diary-write.ts:395`）。
- 与 **B-25** 一致：闸在处理器之前；补充「该闸所在链零调用方，真链上无执行点」。
- 与 **B-27／B-28** 一致（并从「只差材料」加重为「连触发判定都零调用方」）；与 **B-16** 一致（`s8.memory-write` 三格仍缺，`ui-api-wired.ts:151-163`）。

## 五 · 一句话

**按代码，她现在不会过日子**：时间不会自己走（②零调用方）、空闲不会自己判（③零调用方）、空白不会自己报（④零发送方），
所以⑤⑥⑦⑨全挂在这条断掉的上游；唯一活着的 `hibernate` 模块（`main.ts:2513`）走的是 `app.open`——那条路由在本仓内也**零调用方**。
一通到底的只有「你说一句→一轮→落盘→读回」这条被人推着走的链。
