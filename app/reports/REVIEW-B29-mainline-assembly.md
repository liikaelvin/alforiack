# B-29 · main 主链装配（八处接线 ＋ 检查单）

> 根 `C:\Users\lenovo\Documents\deepseek-harness\default-workspace`。
> 方案依据：所有者已确认的四行（触发器唯一时间源／检查单／main 机长／`clock.now()` 判据）＋ `docs/CHAIN-CODE.md` 的八处落点。
> 本次开工时八处接线**已在盘上**（上一轮遗留的源码＋`_tmp/b29/check-b29.mjs`）；本单做的是**接手续建**：
> 独立复核八处接线、把卡死的验收检件定位到根因并修好、补齐四份读数与报告。**产品源码零改动**（复核后确认无误）。

## 一 · 八处接线（落点行号见 `_tmp/b29/wire.md`）

- ① `adapters/ui-api.ts:718-726` → `lifecycle-seed-wire.ts:50`：建档的 `at` 写进 `cache/lifecycle.json:lastSeenAt`（写后回读；重复播不覆盖）。
- ② `adapters/ui-api-wired.ts:1319`（紧跟 `createWiredMain` `:1245`）→ `trigger-wire.ts:120 createTriggerRunner`；每次进桥先 `fire()`（`:1334`），回合末再一拍（`:1348`）。
- ③ 回合末判空闲：`:1348-1354` 发 `self-initiate` 请求 → `core/modules/idle-cycle.ts:113`（闸＋`runIdleCycle`）→ 写既有轮档口。
- ④ `core/main.ts:2623-2640`：`app.open` 入队**前**读台账 t1（`:2635`）＋触发器 t2（`:2636`），各发一条 `world.blank.begin/end`（`:2638-2639`）。
- ⑤ `core/modules/blank.ts:168-176`（`on:['world.blank.*']`）＋ `ui-api-wired.ts:1187`；材料读口 `adapters/blank-wire.ts:236`。
- ⑥ 内容闸未改一行：`core/catchup/run.ts:106-107` 随 ⑤ 自然生效（`noop` 不调处理器）。
- ⑦ `core/modules/schedule-action.ts:67` → `ui-api-wired.ts:1189-1195` → `absence-wire.ts:98 recordScheduleAction`。
- ⑧ `product/ui/chat.html:186`（折叠块）＋`:327`（首次展开取一次 `GET /absence/traces`）。

## 二 · 检查单（`core/checklist/checklist.ts` ＋ `adapters/checklist-wire.ts`）

列清单（分派表 `on[]`：必须／`carrierOnly`：可选）→ 逐条打勾（谁／声明读的片区／patch 条数／耗时）→ 漏项报警（`required && !ran` ⇒ 红并点名）→ 落地 `app/runtime/trace/checklist.jsonl`。
**零 I/O、零读钟、零业务判断**在纯件里；碰盘只在装配侧。原文见 `_tmp/b29/checklist.md`。

## 三 · 四份读数

- `_tmp/b29/wire.md`：八处「改前走不到 → 改后走到」＋读钟两侧 grep 原文（含 main 侧**没做到的** 4 处）。
- `_tmp/b29/checklist.md`：一次 pump 的清单／打勾／结论轨迹原文（`turn.open` 15 项全勾）＋负控制（漏 `wall` ⇒ 红并点名，可选项不误报）。
- `_tmp/b29/blank.md`：`②a/②b/②c` 通知链与 `settleBlank` 落盘（`from=1785888000 to=1785949200 seconds=61200`）、`③a/③b` 动作留痕与端点、`④a/④b` 内容闸负控制（`noop=6`、`turns/ 0→0`）。
- `_tmp/b29/idle.md`：`②d/②e/②f/②g` 静置轨迹（`idleSeconds=1801 ≥ 1800` ⇒ `status=ran`、`turns/ 0→1`）＋定时器 0 命中。

## 四 · 验收逐条

1. **读钟**：本单新增/改动的 8 个文件里 `clock.now()` **0 处调用**（3 条命中全在注释）。**未满足的部分如实写**：`core/main.ts` 仍有 4 处既有读钟（`:974/:1042/:1254/:1307`），本单未加未删——见 §风险。
2. **静置自发**：`②e status=ran`，触发器轨迹 `[trigger] tick at=1785951001 发出=self-initiate→turn.open@1785951001#12`。
3. **空白补演**：`②a` 两条通知都在处理序列；`②b` `settleBlank` 真被调（指纹＋7 行动作）；`③b` 端点 `traces=1`；`③c` 空闲写盘后 `traces=2`（动作＋她主动说的那句）。
4. **内容闸负控制**：`④a noop=6`、`④b turns/ 0→0`。
5. **检查单**：`⑤a/⑤b` 轨迹原文；`⑤c` 人为漏 `wall` ⇒ `红｜必须处理器没跑：wall`。
6. **无新增定时器**：`⑥a` 8 文件命中 0；仓库侧 grep 同判据 0。
7. **门禁**：`tsc` exit 0；`check-layers` `violations: 0`、`LAYERS PASS`；`gate --all` 七步全绿、末行 `GATE PASS`（日志 `_tmp/b29/gate-all.log`）。
8. **检件**：`node _tmp/b29/check-b29.mjs` ⇒ `18/18 过，0 红`（日志 `_tmp/b29/check.log`）。

## 五 · 风险登记（不掩盖）

- **`main 内不读钟` 未逐字做到**：4 处既有读钟（行号见上）。不能简单改吃 `signal.trace.at`——④发的那条 `blank.begin` 的 `at` 是 **17 小时前**，`pump` 若拿它当处理时刻，到期结算会被喂一个过去的时刻（心跳驱动判「钟回拨」）。要做到 0 命中，须把 `now` 从装配层传进 `pump()/enqueue()`（改 main 公开口＋全部调用点），属口径变更，超出「八处接线」，**请所有者裁**。
- **既有结算补拍成本**：`core/scheduler.ts:beatTasks` 逐拍回填，实测 450 拍＝60.5 s（≈134 ms/拍）⇒ 真实「离开 17 h 再打开」要 ≈17 分钟；水位在 `createDueSettlement` 建库时进内存闭包，事后改文件无效。检件靠「不预热（首拍无区间）」避开 17 h 那一跳。处置不在本单。
- **空白补演的材料缺口**：建库/觉醒惯性等格仓内无数据件（`adapters/blank-wire.ts` 的 `gaps` 逐条点名），产品路径缺 ⇒ 模块记 `skipped` 不假跑；本次读数用 `overrides` 注入后才真跑（判据口径，见该件注释）。
- 产品 `/app/open`、`/app/close` 在本仓内仍无页面调用方（宿主接口，B-13 已登记）；⑧ 的面板入口已加，但「数据从哪来」依赖 ①③④⑤⑦ 这条链，本次只在副本里验证。

## 六 · 一句话：她现在会不会自己动

**会动了，但只在「有人开门／敲一下」的那一拍**：门一开，她按 t1→t2 把空白补演一遍、该睡该醒落一句留痕、面板读得到；静置 1801 秒，触发器自己发请求、main 真跑到空闲循环、写出 `origin:'idle'` 的轮档。
**没有人推、没有定时器时，她不会自己转**——这是方案的口径（唯一时间源＝触发器，触发器由「有人在用」带出来），不是漏接。
