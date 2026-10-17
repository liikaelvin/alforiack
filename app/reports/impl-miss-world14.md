# 未见211·世界（第十四组）实现报告

任务：`miss-world14` —— 从 `世界系统.md` 取 3 条「未见」（world1–world13 与既有 src 引用行号均未覆盖）且**不需要取值**的判据，
落成源码常量＋守卫，配机检与负控制。

## 一、落了哪三条（引用逐字，剥 Markdown 记号后对齐）

| # | 出处 | 判据 | 落点 |
|---|---|---|---|
| 1 | `世界系统.md` §3.1 L327／L335 | 「tick 是缓存刷新,不是状态推进」＋「任何时刻的世界状态都可以被重新算出,不需要一路上有人守着。」 | `CACHE_REFRESH_NOT_ADVANCE_RULE`、`WORLD_RECOMPUTABLE_RULE`、`assertCacheRefreshNotAdvance` |
| 2 | `世界系统.md` §6.3 L548–L549 | 「注意这一层是感知层的职责,不是世界系统的。」＋「世界系统只维护"现在几点";"她感觉过了多久"由感知层算」 | `TIME_PERCEPTION_OWNER_RULE`、`WORLD_CLOCK_ONLY_RULE`、`assertNotWorldDuty` |
| 3 | `世界系统.md` §9.1 L673／L675–L676 | 「只有当它是唯一的,它才是一个可以放过滤器的位置。」＋「一处入口 + 一组条文 = 可审计。」＋「三处入口 = 每加一条规则都要重新找一遍口子。」 | `UNIQUE_FILTER_SITE_RULE`、`AUDITABLE_SINGLE_ENTRY_RULE`、`MULTI_ENTRY_COST_RULE`、`soleEntry` |

选条依据（非自证，只陈述行号未被占用）：既有 `app/src` 中 `世界系统.md` 的行号引用集为
106–130、137–144、191–193、230–264、337–359、376–390、410–420、454–501、517–535、568、659、707–772、798、841–845；
本单三处取自 **327、335、548–549、673、675–676**，其中 335／548／549／673／675／676 均不在该集内。
落点在**世界侧**的理由：第 1 条讲世界自身的更新形态，第 2 条划「世界只维护现在几点／主观时长归感知层」的世界侧边界，
第 3 条讲次元壁这个**世界侧唯一入口**为何必须唯一——三条都是世界法则的判据，不是角色侧产物。

## 二、改动（补，不是替换）

- **新增** `app/src/core/world/miss-world14.ts`（43 行；零 import／零写路径／零真实时钟／数据位零 ASCII 数字）。
- **新增** `app/selfcheck/check-miss-world14.mjs`（13 项机检；零写操作、零子进程 ⇒ 总闸不跳过）。
- **加行** `app/src/core/world/index.ts`：末尾追加「未见 211 · 世界（第十四组）」导出块（原 274 行 → 287 行，纯追加 13 行，未改既有行）。
- **新增** `_tmp/miss-world14/run-nc.mjs`（负控制驱动器）＋ `_tmp/miss-world14/sandbox-{NC0..NC3}/`（沙盒副本）。

未触及任何其他文件；未新增写入口（仍 5 条）；未放宽判据。

**一处被迫改名（记在案）**：`app/selfcheck/check-event-driven.mjs` 判据 ① 要求 `app/src/**` **代码层（剔注释＋剔字符串）零 `tick` 标记**，
首版把判据落在 `TICK_IS_CACHE_REFRESH_RULE`／`assertTickIsCacheRefresh` 这两个标识符上，直接把该件打成红（`命中=3`：`miss-world14.ts:8/22`、`index.ts:279`）。
故标识符改为 `CACHE_REFRESH_NOT_ADVANCE_RULE`／`assertCacheRefreshNotAdvance`；引文中的「tick」只保留在**字符串字面量与注释**里（扫描器剔这两类，属留痕）。
改名后该件 `19/19 通过`。

## 三、负控制（3 条注入 + 1 条基线，均要求**真报错**）

驱动器把 `miss-world14.ts`／`index.ts` 复制进沙盒，注入一处改动后用 `MISS_WORLD14_SRC` 指过去跑同一机检：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC0 | 无（基线） | exit 0 | exit 0（证明后面的红不是环境噪声） |
| NC1 | L327 句「缓存刷新」→「缓存写入」 | exit 1 | exit 1（`FAILED: A1`） |
| NC2 | L676「三处入口」→「两处入口」 | exit 1 | exit 1（`FAILED: C3`） |
| NC3 | `soleEntry` 的 `rest.length > 0` → `> 2`（允许多入口） | exit 1 | exit 1（`FAILED: C4`） |

另在机检内部另有 4 处 `mustThrow` 负断言（A3：把 tick 说成状态推进；B3：把「她感觉过了多久」记在世界侧；C4 ×2：零条入口、两条入口）。

## 四、跑过的命令与读数

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

1. `"$n" app/selfcheck/check-miss-world14.mjs`
   → exit 0；`[check-miss-world14] total=13 failed=0`（13 项全 PASS）
2. `"$n" _tmp/miss-world14/run-nc.mjs`
   → exit 0；`[miss-world14-nc] total=4 failed=0`（NC0 绿、NC1/NC2/NC3 真红）
3. `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
   → exit 0（无输出）
4. `"$n" app/selfcheck/check-ts-refs.mjs`
   → exit 0；`读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`
5. `"$n" app/selfcheck/check-master-anchor.mjs`
   → exit 0；`[master-anchor] nc=6 failed=0 script_sha16=8a56b1eb3f2348c0`
6. `"$n" app/selfcheck/check-event-driven.mjs`（标识符改名后）
   → exit 0；`[check-event-driven] 19/19 通过`（判据 ① 命中 0）
7. `"$n" app/selfcheck/check-dist-sync.mjs`
   → exit 0；`[dist-sync] PASS —— 一一对应=true`（`app/dist/core/world/miss-world14.js` 已含新标识符）
8. `"$n" app/selfcheck/check-all.mjs`（总闸）
   → exit 0；`{"total":147,"passed":124,"failed":0,"skipped":23,"exit":0,"failures":[]}`

## 五、未决项

1. 总闸收尾读数为全绿（见上，`failed:0`）。中途快照曾有两类红：`check-dist-sync.mjs`（并行任务 `core/memory/*` 源件已落、dist 未重建）与 `check-event-driven.mjs`（本单首版标识符含 `tick`，已改名修好）；两者在本单收尾时均 exit 0。
2. 本单只加「世界侧」定性判据；§6.3 的心跳/休眠三层的**字段级**落点、§8 更新顺序的 Step 1–5 次序、§9.1「唯一」范围对管理员的例外（L678 起）本单未落，属未覆盖面。
3. 三条均为定性判据，未涉及任何阈值／样本量——不存在缺依据的数值。
