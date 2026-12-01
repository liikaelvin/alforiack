# REVIEW-B19 · 读钟收口 第 2 波（adapters ＋ 挂账那处 ＋ 装配根因）

**卡片** `t-mwstxlkj-buk0yj`｜**写域** adapters（core 只动挂账那 1 处）｜**结论** 门禁绿，读数四份齐

## 1. 改了哪些（5 个模块，`git diff` 可核）

| 文件 | 改了什么 |
|---|---|
| `app/src/adapters/expectation-wire.ts:208` | 临时文件名里的 `Date.now()` → 调用方注入的业务时刻 `now`（＝`config.clock` 那一档；该参数**必填**，缺了编译期红）。名字只需去重，不新增装配要求 |
| `app/src/adapters/memory-store.ts:526` | `?? Math.floor(Date.now()/1000)` → `?? requireClockSource('memory-store：…迁移时刻').now().epochSeconds`（缺钟抛并点名） |
| `app/src/adapters/snapshot-entry.ts:719/759` | 压缩端口两处 `() => Date.now()` → `clockMilliseconds`（`requireClockSource(…).now().epochSeconds * 1000`，与 `ui-api-wired.ts:783` 逐字同一算法） |
| `app/src/adapters/ui-api-all.ts:134` | **装配根因**：`buildAllRoutes` 进函数即 `installClockSource(config.clock, 'buildAllRoutes')`（与 `createMain` 登记同一实例 ⇒ 幂等、`replaces` 不涨） |
| `app/src/core/init/archive-form.ts:37` | 挂账那处：「今天」`new Date()` → `new Date(requireClockSource('archive-form：…「今天」').now().epochSeconds * 1000)` |

`app/scripts/check-routes.mjs` **一字未改**（`git diff` 空）。第一次只改它时实测 **S3 过、S3b／S4 仍红**，
说明根因比一个脚本宽（main 是懒建的）；登记点前移到唯一权威组合 `buildAllRoutes` 后 S3／S3b／S4 一起绿。

**判类纠正（不粉饰）**：卡片说「7 处 PORT·待2波」，实际**本进程读钟只有 4 处**；另 3 处
（`ui-api-mobile-boot.ts:53/100`、`ui-api-mobile.ts:148`）在**服务端拼出的页面 JS／onclick 里**，由浏览器执行、
读客户端墙钟（`ui-api-mobile-boot.ts:51-52` 的 2026-10-16 裁定就要求「截止时刻由本机墙钟给」）⇒ 不动，
单列 `PAGE`，**没有**塞进 KEEP 白名单。KEEP 6 条逐条给理由（`_tmp/b19/adapters.md`）。

## 2. 四份读数

- **`_tmp/b19/list.md`** 7 处逐条：4 改（4 行对照表）／3 判类纠正（每条给「它为什么在浏览器里跑」的行证）。
- **`_tmp/b19/adapters.md`** 改后 `grep -rn "Date.now()\|new Date()" app/src/adapters` **15 行原样贴出** =
  注释 5 ＋ 代码 10；代码逐条 `KEEP 6 ／ PAGE 4`，每条带可核理由（含「哪个门禁读它／不读它」）。
- **`_tmp/b19/fingerprint.md`** 指纹同：改前树由 `_tmp/b19/mk-before.mjs` 逆向复原（10 处 + 1 段，三条自检不中即 exit 1），
  `diff -rq dist-before app/dist` 只有本波那 5 个 `.js` 不同；`fingerprint.mjs` ⇒
  `| b19-probe.json | 同 | 同 |` `| trace-turn.json | 同 | 同 |` **FILES=2 DIFFERENT=0 exit 0**。
  唯一不同的是 adapters 探针（改前 1795412431 真实墙钟／改后 1700000000 那一只钟）——这正是本波要改的事。
- **`_tmp/b19/same-time.md`** 同一时刻（T=1700000000）：轮档 `1700000000`／窗口 `2023-11-15 起于 1699992000`／
  期待 `now=1700000000 waited=600`／触发器 `1700000000×5`／**adapters 那一路 `memory-store=1700000000`、
  `archive-form「今天」=2023-11-15`**，五处同刻 `true`；另拨 T=1690001234 五处一起走。
  负控制：摘掉钟 ⇒ `memory-store` **抛并点名**（改前是「未抛，读到墙钟」）。

## 3. 门禁（`_tmp/b19/gate-after.log`，最终树）

```
S1 PASS 0.2s｜S2 PASS 10.x s｜S3 PASS 18.x s（ROUTES 37/37，/init/confirm 200）｜
S3b PASS 1.3s（SNAPSHOT 2/2）｜S4 PASS 186.7s（SMOKE PASS，S4/S4b/S4c/S4d 全过）｜S5 PASS｜S6 PASS
GATE PASS exit 0 ; tsc -p app/tsconfig.build.json ⇒ exit 0 ; check-layers --root . ⇒ violations 0 LAYERS PASS
```

`/init/confirm` 在「只给 `config.clock`、不建 main」的夹具下也过：`check-routes` `ok 200 POST /init/confirm 47ms`。

## 4. 一句话

“两套时间”在 adapters 侧消掉了：4 处真读钟改走注入钟／本进程那只钟（缺钟抛），挂账的 `archive-form` 也真改了，
根因修在唯一权威组合 `buildAllRoutes` 的登记上；7 处清单里 3 处经查是页面钟，如实判 `PAGE` 并给证据——不拿 KEEP 冒充。
