# 删 tick 副作用清查：检查件旧假定 ＋ 代码残留轮询

- 单号：`tick-sym`（run `run-mv9mv9ol-5075`）｜本单**只查＋只加标注**：**未改任何产品代码、未改任何检查件**。
- 口径：行号一律 `ctx-probe` 口径（＝`sed -n` 实读行）；剔注释口径复用 `app/verify/check-static.mjs` L29–65 的状态机
  （注释→空格、换行保留；**字符串内容保留**，故模板串里的客户端代码会被读到）。
- 自扫器（本单自带、只读）：`_tmp/tick-sym/scan-timers.mjs`；原文输出：`_tmp/tick-sym/scan-timers.out.txt`；
  机器读数基线：`_tmp/tick-sym/check-static.out.txt`。

## 0 · 读数（可复算）

| 项 | 值 | 出处 |
| --- | --- | --- |
| `check-*.mjs` 总数（`app/selfcheck` 41 ＋ `app/verify` 59 ＋ `app/data` 1） | 101 | `ls app/{selfcheck,verify,data}/check-*.mjs \| wc -l` |
| 仍提到 `tick` 的检查件 | 7 文件（selfcheck 5 ＋ verify 2） | `rg -c tick app/selfcheck app/verify --glob '*.mjs'` |
| 检查件里**仍会执行**的「tick 每小时推进/定时器/轮询」断言 | **0 处** | 见 §1 |
| 检查件里**注释留痕**（不影响判定、但名字留着） | 6 处／5 文件 | 见 §1「留痕」 |
| 检查件里**与静默不符**的断言 | **1 处**（`check-static.mjs` C2，今日实跑 FAIL） | 见 §2-① |
| `app/src/**` 剔注释后自走定时/真实钟命中 | **9 处** | §3 |
| 其中属「自走定时/轮询」实现 | **2 处**（`turn-local.ts:172`、`:217`） | §3 |
| 其中属「真实钟直调」 | 5 处（`Date.now`） | §3 |
| 其中属类型声明／客户端字符串 | 2 处 | §3 |
| **不符合「空闲静默、触发才更新」** | **0 处**（1 处待所有者审） | §4-5 |

## 1 · 检查件旧假定（逐条给原句）

**已改写、现为注释留痕（执行层已无该假定）**

1. `app/selfcheck/check-stage4.mjs:108` — `//     原 \`record.tickSeconds === 3600 && record.windowDeclaration.includes(String(record.windowTicks))\``
   ⇒ 同文件 `:107` 明写「**旧断言已失效**」；`:112` 断言名已换成「事件条数＋总 Δt」。**符合静默口径**（=事件驱动）。
2. `app/selfcheck/check-stage3.mjs:145` — `// 速率取两端(0.01 / 0.5)与长序列(200 步)——原写「200 tick」,2026-10-15 裁定删 tick ⇒ 只改刻度名。`
3. `app/selfcheck/check-stage3b.mjs:145` — `` `最大相对偏差 …(步范围 0–${fixture.curve.steps};原写「tick 范围」,2026-10-15 裁定删 tick)` ``（断言名里带留痕，读数用「步」）。
4. `app/selfcheck/check-stage4.mjs:10` — ` *    （原写「同 tick 序列」;**原为 tick、现为事件驱动（2026-10-15 所有者裁定）** ⇒ tick 刻度已删。）`
5. `app/selfcheck/check-stage6.mjs:257` — `// 局部计数器（原变量名叫 \`tick\`；2026-10-15 所有者裁定删 tick ⇒ 改名，语义未动）。`
6. `app/selfcheck/tolerance.mjs:7` — ` *       （原写「覆盖的 tick 范围」；**原为 tick、现为事件驱动（2026-10-15 所有者裁定）** ⇒ 只删刻度名，容差 1e-9 一字未动。）`
7. 另两处**只是刻度名出现在禁止表/正则里**（不是在假定 tick 推进，**保留有理由**）：
   - `app/verify/check-b5-b6.mjs:82–84` — `['stepCount * const', /(steps?|rounds?|ticks?)\s*\w*\s*\*\s*\d/gi]` ⇒ 防「步/轮/tick 数 × 常数 ⇒ 秒」的**第二换算入口**回归；删掉反而失去守卫。
   - `app/verify/check-static.mjs:196`、`200–201` — `['tickCount', /\btickCount\b/gi]`、`['turn/round/tick++', …]` ⇒ 同上，属**禁用词表**。
   - ⚠️ 注意：这几条**会命中自身源码**（正则字面量就在被扫范围内），见 §2-③。

**结论**：检查件里已**没有**「仍假定 tick 每小时推进」的活断言；6 处留痕是所有者裁定的**留痕**（`check-event-driven.mjs:9` 明写「注释里的留痕**不算违规**」），建议**保留**。

## 2 · 与「空闲静默」不符的检查件断言

① **`app/verify/check-static.mjs:231`（唯一真 FAIL）** — `report('C2', strippedTotal === 0, \`零真实定时器、零轮次计数：剔除注释后命中 ${strippedTotal} 处…\`)`
- 实测：`node app/verify/check-static.mjs` ⇒ **exit=1**，`C2` 报 **14 处**（原文含注释 31 处），原文见 `_tmp/tick-sym/check-static.out.txt`
  L10–20（含 `turn-local.ts:172,217 模式=setTimeout`、`node-builtins.d.ts:66`、`ui-api-mobile.ts:140`、`stage9-repeat.ts:227 模式=roundCount`）。
- 判定：这是**本单发现的第二处「旧假定」**——该件写于「核心＋宿主全链路零定时器」时期，`tick` 删后事件驱动落地在
  **CLI/UI 触发边界**（真实钟只在入口读一次），于是 C2 的「全 `app/src` 零定时器」口径**已与现架构不符**。
- **建议（待所有者审，本单不改）**：三选一，**不自行选**——(a) 把 C2 范围收成 `app/src/core/**`（与 `check-event-driven.mjs:11` ② 同口径）；
  (b) 收窄为「零**周期性**定时器（`setInterval`／`requestAnimationFrame`／`node:timers`）」＋保留 `setTimeout` 白名单说明；
  (c) 维持全量、把 `src/cli|src/adapters` 的 6 个位点登记为**已知例外**（§3）。
② `app/selfcheck/check-event-driven.mjs:167`（`const timerHits = scan(coreFiles, /setTimeout|setInterval|…/)`）本身被 C2 判为命中
  （`check-static.out.txt` L17–19）：**自指**，非实现残留。建议同 (a) 处理时知情。
③ `app/selfcheck/check-stage9-repeat.mjs:34` — `check('① 同进程内 ≥2 轮装→卸', rounds.length >= 2 && record.roundCount === rounds.length, …)`
  ⇒ 该 `roundCount` 是**夹具轮数**（`app/src/cli/stage9-repeat.ts:227 roundCount: typedRounds.length`），**不是节拍**；
  但名字落在 C2 的禁用词表里（`check-static.out.txt` L14、L20）。**建议保留＋加一行注释**（不必改语义）。

## 3 · `app/src/**` 残留自走定时／轮询／真实钟（剔注释后 9 处，自扫器实跑）

| # | 文件:行 | 原样句 | 类别 | 判定 |
| --- | --- | --- | --- | --- |
| 1 | `app/src/cli/turn-local.ts:172` | `await new Promise((resolve) => setTimeout(resolve, 500));` | **轮询** 240×500ms＝120s 等 llama-server 健康（`:167` `for (let attempt = 0; attempt < 240; attempt += 1)`） | 待所有者审（§5-1） |
| 2 | `app/src/cli/turn-local.ts:217` | `await new Promise((resolve) => setTimeout(resolve, 1500));` | **固定等待** 1.5s（杀进程后核残留） | 待所有者审（§5-2） |
| 3 | `app/src/cli/turn-local.ts:146` | `openEvent({ now: () => ({ … epochSeconds: Math.floor(Date.now() / 1000) }) }, null)` | 真实钟（**事件入口，恰一次**） | **符合**静默（`check-event-driven.mjs:15` ⑤b 明写） |
| 4 | `app/src/cli/turn-local.ts:181` | `… nowMilliseconds: () => Date.now() }) : createStubModel()` | 真实钟（只做**截止时刻**比对：`:187 deadline { … nowSeconds + 120 }`） | **符合**（触发后才读，非自走） |
| 5 | `app/src/cli/extract-real.ts:130` | `const nowMs = Date.now();` | 真实钟（CLI 触发时取一次，落档时间戳） | **符合** |
| 6 | `app/src/cli/extract-real.ts:136` | `nowMilliseconds: () => Date.now(),` | 同上（截止时刻） | **符合** |
| 7 | `app/src/cli/probe-local.ts:73` | `const hostWallClock = { nowMilliseconds: () => Date.now() };`（`:72` 注 `唯一一处真实墙钟读取(供产品测量;core 内不读时钟)`） | 真实钟（探测入口） | **符合** |
| 8 | `app/src/adapters/node-builtins.d.ts:66` | `declare function setTimeout(handler: (value?: unknown) => void, ms: number): unknown;` | **类型声明**（无运行时） | 非残留：**建议保留** |
| 9 | `app/src/adapters/ui-api-mobile.ts:140` | `<button onclick="step('/init/confirm',{atEpochSeconds:Math.floor(Date.now()/1000)})" class="primary">同意（确认后不可改）</button>` | **网页字符串**里的客户端 `Date.now()`（用户**点击**才跑，在浏览器侧） | **符合**（触发才更新）；建议加注释说明「字符串内＝客户端代码」 |

- 反向核对（`core/**` 真静默）：`app/src/core/**` 剔注释后 `setTimeout|setInterval|Date.now|performance.now|requestAnimationFrame`
  **命中 0**，与 `check-event-driven.mjs:167–172` ② 同结论；`world.ts:19`／`time.ts:8`／`event/anchor.ts:10`／`event/entry.ts:9` 的
  零定时器声明**均在注释里**（不进判定）。
- 未发现 `setInterval`／`requestAnimationFrame`／`node:timers`／`hrtime` 的**运行时**调用（`app/src` 全量 145 个 `.ts`）。
- 旧留档 `app/dist/cli/turn-local.js:161,195`（编译产物）与源**同值**，非新增残留。

## 4 · 机器检查基线（本单实跑，供后续比对）

| 命令 | 退出码 | 尾部读数 |
| --- | --- | --- |
| `node app/verify/check-static.mjs` | **1** | `FAIL C2 — …剔除注释后命中 14 处（原文含注释 31 处）`；A1/A2/A3 全 PASS |
| `node _tmp/tick-sym/scan-timers.mjs` | 0 | `范围=app/src（145 个 .ts）｜剔注释后命中 9 处` |

## 5 · 待所有者审（本单**未改**，只登记）

1. **`turn-local.ts:172` 健康轮询**：判为「**触发边界内**的等待，不是空闲期自走」⇒ 依 `check-event-driven.mjs:13`「不自走」的字面口径**不算违规**；
   但它是**唯一一处 500ms 步进轮询**，且 240 次上限 120s 与 `:187 deadline nowSeconds+120` **同值耦合**。建议：(a) 保留＋把语义写进头注（「触发后才起、120s 上限、失败可见」）；或 (b) 改事件/回调式等待（改实现）。**请裁定**。
2. **`turn-local.ts:217` 1.5s 固定等待**：杀进程后**无条件 sleep**，与「触发才更新」无冲突，但与**确定性/耗时**有冲突（每次跑多 1.5s）。建议：保留＋注（或改成轮询进程数下降）。
3. **`check-static.mjs` C2 口径**（§2-①）：**必须由所有者选 (a)/(b)/(c)**——本单不改检查件，故该件在现树恒 FAIL。
4. **`check-stage9-repeat.mjs:34` `roundCount` 命名**：与 `check-static.mjs:196` 禁用词表同名，建议保留＋注，别无谓改名（改名会牵动留档字段）。
5. 本报告**只做标注**：未改 `app/src/**`、未改任何 `check-*.mjs`；改断言／改实现均待批。
