# F4 · `team/spec-ui-answers.md` 的 `.ts` 行号订正

**单**＝F4（`team/ui-closeout-for-code-group.md` §F4）｜**写域**＝`team/spec-ui-answers.md` ＋ `app/reports/f4-lineno.md` ＋ `_tmp/f4/**`
**做法**：逐条实读被引 `.ts` 件当前落点；**结论与口径一字不动**，只换引用锚。行号已漂或易漂者**改引符号名**，并在被订正件内声明「`.ts` 不引行号（防并行改单）」；未漂者（`param-ranges.ts`:52–158）保留原行号。
**旧行一字未删**：本件只在被订正件内替换引用锚，并在文末**追加**「F4 订正记录」一节记录改前原样（原行号全文保留对照）。

## 1 · 实读表（6 条）

| # | 条 | 改前引用 | 实读（2026-10-16） | 处置 |
|---|---|---|---|---|
| 1 | C1 | `ui-api.ts`:100 | `WRITE_ACTIONS` 在 **:112**（恰 5 条）；:100＝`'GET /init/irreversible-notice',` | 改引符号 |
| 2 | C2 | `ui-api.ts`:350 | `function groupOf` 已不在 `ui-api.ts`，移至 `radar-groups.ts`:81 | 改引 `radar-groups.ts` 的 `groupOf()` |
| 3 | C2 | 同件 `:356` 兜底「动力学」 | 兜底已取消（落不进范围当场抛；件内注「不设兜底组」） | 并入第 2 行，不再引行号 |
| 4 | C2 | `param-ranges.ts`:52–158 | **未漂**：:52＝`export const PARAM_RANGE_BANDS`、:158＝`];`，26 项 index 全落 1–19／22–28 | **保留行号** |
| 5 | C4／C6 | `world.ts`:140 | `validateWorld()` 的 `message` 在 **:141**，且已无 `**` | 改引符号名 |
| 6 | C4／C6 | `ui-api.ts`:299 ／ `ui-api-mobile.ts`:217 | :299 现为 `readWorldFromBody()` 内 `description:`（加前缀抛在 :304）；:217 现为 `worldSelection()` 取 DOM，页内自拟句已删、切段由 `serverRefusalParts()`（:224） | 改引符号名 |

## 2 · 订正动作

- `team/spec-ui-answers.md` 第 35／36／38／40 行：`.ts` 行号 → 符号名（`WRITE_ACTIONS`／`radar-groups.ts` 的 `groupOf()`／`validateWorld()` 的 `message`／`readWorldFromBody()`／`serverRefusalParts()`）；**裁定列（结论）与末列（阻塞页）一字未动**。
- 同件文末**追加**「F4 订正记录」一节：声明 `.ts` 不引行号 ＋ 8 行改前→实读对照表（原行号原样保留）。
- 未改任何 `.ts` 件、未改其他 `.md` 件、未新增写入口。

## 3 · 校验读数

```
$ "$n" _tmp/f4/verify.mjs
ok  ｜ui-api.ts · WRITE_ACTIONS 声明在位且恰 5 条｜ui-api.ts:112 条数=5
ok  ｜ui-api.ts · readWorldFromBody 内加前缀进 reason｜readWorldFromBody@:292 前缀行@:304
ok  ｜radar-groups.ts · groupOf 在位（兜底已取消）｜radar-groups.ts:81 兜底取消=true ui-api.ts 旧定义=false
ok  ｜world.ts · validateWorld 返回 message（明文）｜world.ts:141 含**=false
ok  ｜ui-api-mobile.ts · serverRefusalParts 在位、无页内自拟句｜ui-api-mobile.ts:224 自拟句残留=false
ok  ｜param-ranges.ts · 波段块行号未漂、index 全落 1–19／22–28｜PARAM_RANGE_BANDS 52–158 index=26 项 全落=true
RESULT pass (6/6)          exit=0
$ "$n" app/selfcheck/check-citations.mjs
CITATIONS total=1600 exact=1081 lineoff=196 textmismatch=0 undecided=323   exit=0
```

`check-citations.mjs` **只认 `.md`**（其 SRC 正则硬绑 `.md`）⇒ `.ts` 引用漂移机检抓不到，这正是 F4 的根因；本单以 `_tmp/f4/verify.mjs` 补位复读。
