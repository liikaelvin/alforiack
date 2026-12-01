# B-01 · serve 无断面启动（解除「建档要服务、服务要断面」死锁）

## 一 · 改法（甲案：无断面照样起服务）

改前：`app/src/cli/serve.ts:113 archiveFromSnapshot()` 在**起服务前**硬抛「断面不在」，`catch` ⇒ `exit(4)`；
而建档要 `POST /init/*`，得先有服务 ⇒ 全新目录（`app/runtime/` 空）**成品从零起不来**。

改后（只动 `app/src/cli/serve.ts`，一行路由语义没改、路由条数仍 39）：
- `archiveFromSnapshot()` 缺断面／缺 `character.archive` ⇒ **返回 `null`**（不抛、**不造假断面、不拿样例档案顶**）；
- 会话 `archive:null` ＝「还没建档」，服务照起；启动日志明写状态：`[serve] 断面：无（可建档）…`／`[serve] 断面：有（…）`；
- 两道路闸（只包 `handler`，路径／条数不变）：
  - `POST /turn` ⇒ 未建档时回 **HTTP 200 ＋ `result.code='not-initialized'`**（不是 500、不是空回复、无 `response` 字段），
    原文含「还没建档」并指到 `product/ui/create.html`；
  - `POST /v1/chat/completions`（内部同一个 `turnHandler`）⇒ 未建档回 OpenAI 形状 `{error:{code,message}}`（200，raw 支）；
- **断面每轮现读**：`guardTurnRoute` 每次进 `/turn` 先读盘上 `character.archive`，会话里没有就**就地刷新**
  ⇒ 同一进程 `/init/confirm` 成功后直接可 `/turn`（不缓存成 null、不要求重启）；
- 有断面 ⇒ 一切照旧（`/init/*`、`/turn`、`/v1/*` 与改前逐字相同）。

## 二 · 四份读数（真跑）

| 读数 | 落点 | 结论 |
|---|---|---|
| 启动日志两态 | `_tmp/b01/boot.md` | 空 runtime ⇒ `断面：无（可建档）`、进程存活、`/v1/models=200`、`/app/open=200`；重启 ⇒ `断面：有`；另含**真 `product/`（runtime 空）实测**：起得来、`/turn=200`、`runtime` 前后都是 `[]` |
| `/turn` 三段原文 | `_tmp/b01/turn.md` | ② 未建档=`200`＋`not-initialized`（含「还没建档」）；③ 建档四步 `200/200/200/200`（`initSnapshot.completed=true`）；④ **同一进程**`/turn=200`（response 非空）；⑤ 重启后 `/turn=200` |
| 门禁 | `_tmp/b01/gate.log` | `tsc`(S2)＋`check-layers`(S6) 均 PASS；`gate.mjs --all` 七步全绿，末行 `GATE PASS` |
| 脚本／原始体 | `_tmp/b01/accept.mjs`、`_tmp/b01/product-probe.mjs`、`_tmp/b01/raw/*.json` | 验收可重跑：`node _tmp/b01/accept.mjs` ⇒ `B01 ACCEPT PASS`（跑完杀进程） |

## 三 · 顺带查出的既有缺陷（**不是本单改法引入，未修**）

`POST /init/profile` 在**精简 deploy 布局**（只有 `app/data`＋`app/dist`，即 `product/app`）里 **500**：
`init-profile.ts:functionLineOf` 读 `app/src/core/init/preset-gen.ts` 取「来源行号」，而 deploy 副本没有 `app/src`
⇒ `{"code":"ENOENT","reason":"… open '…/app/src/core/init/preset-gen.ts'"}`（原文 `_tmp/b01/raw/profile-stripped-layout.json`）。
补上 `app/src`（完整仓库布局）后同一请求 `200`，故门禁与验收③ 用的是完整布局。**修它属 `adapters/init-profile.ts` 写域，本单不动**。

## 四 · 一句话

无断面时服务照起、`/init/*` 可用、`/turn` 明确回「还没建档」而非 500；建档完成后同一进程直接可 `/turn`，不造假断面、不写 `~/.dsh`。
