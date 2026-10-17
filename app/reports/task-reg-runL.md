# task-reg-runL · 入账本轮＋刷新债务表

单：`reg-runL`（run `run-mvbvkgha-ifph`；attempt `att-ad98011e-6b02-4b3d-84d2-24b49cf4b452`）｜角色：档案官｜**只入账、只追加、只登记指针**｜未放宽判据、未新增写入口（仍恰 5 条）。
时钟：本会话 `date` 实测 `Sat Oct 17 12:11:38 2026`。三步：读盘 → 写入 → 回读复算。

## 一、被登记件（只读复算 `stat -c%s`／`wc -l`／`sha256sum`，一字未改）

| 件 | B | 行 | sha256 前16 |
|---|---|---|---|
| `app/reports/fix-mobile-stars.md` | 4429 | 65 | `3b62c2d4ab39addc` |
| `app/reports/mobile-render-check.md` | 4414 | 54 | `ebfe2b1a7243b394` |
| `app/reports/rule-build-after-source.md` | 5196 | 61 | `0de119bd01921f76` |
| `app/reports/f3-recheck.md` | 4661 | 42 | `a6fb751d63b8e296`（全 `a6fb751d…d3d508506`，与交件申报逐字一致） |
| `app/selfcheck/check-mobile-render.mjs` | 4008 | 53 | `c3e3ae92b183c954` |
| `app/selfcheck/check-source-newer-than-dist.mjs` | 5225 | 92 | `cb2d5841d4f65e9d` |
| `team/spec-datum-discipline.md` | 11619 | 108 | `66d61688f6de26d0` |
| `_tmp/f3-recheck/mobile.html`（渲染留档） | 18187 | 322 | `bd1f3151c1a509d4` |

结论（登记，不代裁）：① **F3 真根因**＝旧机检**只扫字符串字面量**，19 处 `**` 全在页面内嵌 `<script>` 的 `/* … */` 注释里（含 JSDoc `/**` 自身 1 处）⇒ 整类被绕过，且属内部注释外泄客户端。② **dist 窗口期**＝`stale=1`（`ui-api-mobile.ts` 比产物新 5553 ms）→ 真构建后 `stale=0`，机制缺陷成立。③ **规矩七「改源即构建」**落 `spec-datum-discipline.md` §9（第 99–108 行，只加 10 行）。④ 复核三态＝**部分通过**（① PASS／② **FAIL**（`task-`7·`团队构造`3·`spec-`1，含 1 处可见正文）／③ PASS）。

## 二、本单自跑读数（非转抄，均在最终改动之后）

- `"$n" app/selfcheck/check-source-newer-than-dist.mjs` ⇒ `[src-newer] 源 .ts=283；stale=0；missing=0`／`[src-newer] PASS —— 源比 dist 新件数=0`／**exit 0**。
- `"$n" team/tools/ledger-index.mjs` 三步（`--check` → 写盘 → 再 `--check`）⇒ **三 `exit` 全 0**；`STAT ledgerHeadings=587 rows=587`（T 组 **417**）；末次 `CHECK only（未写盘）；写盘后段内容不变（已幂等）`；`WROTE team/INDEX.md bytes=195263`。
- 自写 `_tmp/reg-runL/check-index.mjs` ⇒ `BEGIN=1 END=1 pre_intact=true (96488B) suf_intact=true (4072B) seg_changed=true`／exit 0。
- 写入口只读复算：`app/src/adapters/ui-api.ts`:112 行 `WRITE_ACTIONS` 内 `'POST …'` 实读 **5** 条 ⇒ **仍恰 5、无新增**。
- 前缀不破：`cmp -n 1358590` 台账 ⇒ `PREFIX-INTACT=YES`；`cmp -n 1044613` write-log ⇒ `WRITELOG-PREFIX-INTACT=YES`。
- **未跑总闸**：`check-all.mjs` 会带动官方 `check-citations.mjs` 重写 `app/reports/citation-audit.md`（非本单写域）⇒ 总闸读数**转登** `reg-runK`（`129／108／0／21 exit 0`），证据等级＝未载我方复跑。**跳过 ≠ 通过**。

## 三、改动清单

`team/theory-ledger.md`（末尾追加整条 **`T-420`**，纯追加；1358590 → 1366130 B／7739 → 7756 行／`4c6e77f8d256e395`）／`team/write-log.md`（本行 **`B-454`**；1044613 → 1050144 B／779 → 780 行）／`team/INDEX.md`（§2 机器段只替换标记间整段；194812 → 195263 B／834 → 835 行）／`app/reports/debt-ledger.md`（§0 加 1 行＋末尾追加 **§7**；9048 → 13614 B／101 → 141 行）／`app/reports/owner-return-brief.md`（只替换档案官自有块：页首刷新行＋§一 第 74–77 件＋§二 一段＋§三 重写；51867 → 55869 B／134 → 145 行）／**新增** 本件＋`_tmp/reg-runL/**`（五件改前备份＋`check-index.mjs`）。

## 四、边界与残留（照登，不代裁）

- 边界：未改被登记件一字；未改 `app/src/**`／`app/dist/**`／`app/data/**`；**未自建 `dist`**；未新增写入口；未碰他单写域；**未命中凭据类内容**；**本单未改 `app/src/**` ⇒ 无构建义务**。
- 残留：① 内部记号仍外泄（11 命中含 1 处可见正文），F3 后半截未达成；② 注释整段移出页面属页面口径变更，待所有者裁；③ 只核 `/mobile` 一条页，PC 壳页与 APK 侧未核；④ 新器只比 `mtime`、`PASS` 不证明 dist 内容正确；⑤ 两件新器在总闸 `skipList` 内；⑥ 三态一律转登；⑦ 待所有者条目仍全部未拍；⑧ 账本一改行号即漂，引用前复算指纹与行号。
