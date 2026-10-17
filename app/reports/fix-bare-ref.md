# fix-bare：修 BARE 引用（补符号名）

- 写域：`team/spec-ui-answers.md`（只改引用行）、本报告、`_tmp/fix-bare/`
- 判据未放宽：仍是 `app/selfcheck/check-ts-refs.mjs` 原样运行，未加 `--strict`、未改判据脚本。

## 一、改前 → 改后（逐字对照）

第 68 行（任务指定；C6）：

- 改前：`| C6 | `ui-api-mobile.ts`:217（页内自拟句） | :217 现为 `worldSelection()` 内取 DOM；… | 改引符号名 |`
- 改后：`| C6 | `ui-api-mobile.ts`:217 `civBox`（页内自拟句） | :217 现为 `worldSelection()` 内取 DOM；… | 改引符号名 |`
- 该行实际符号（实读）：`217: var civBox = document.getElementById('env_civ');` ⇒ 符号名 `civBox`。

第 62 行（同件唯一 FAIL 的来源；只改引用，未动结论）：

- 改前：`| C2 | `ui-api.ts`:350「function groupOf(index: number): string {」 | 已移至 `radar-groups.ts`:81 | 改引 … |`
- 改后：`| C2 | `app/src/adapters/radar-groups.ts`:81 `groupOf` | 已移至 `radar-groups.ts`:81 | 改引 … |`
- 原因：该「符号」是整段函数签名，函数已整体迁到 `radar-groups.ts`，判据找不到 ⇒ FAIL（全文无该符号）。
  按本表「处置」列（改引 `radar-groups.ts` 的 `groupOf()`）落地；行号沿革留在右列，表下加一行订正说明。

## 二、读数（命令＋exit code＋尾巴）

改前（基线）：

```
$ "$n" app/selfcheck/check-ts-refs.mjs
FAIL  team/spec-ui-answers.md:62 → app/src/adapters/ui-api.ts:350「function groupOf(index: number): string {」 — 全文无该符号
BARE  team/spec-ui-answers.md:68 → app/src/adapters/ui-api-mobile.ts:217 — 无符号名（只验行号存在）
读数：引用 9 条｜HIT 0｜DRIFT 0｜FAIL 1｜BARE 6｜AMBIG 2
exit=1
```

改后：

```
$ "$n" app/selfcheck/check-ts-refs.mjs
HIT   team/spec-ui-answers.md:62 → app/src/adapters/radar-groups.ts:81「groupOf」 — 该行含符号
HIT   team/spec-ui-answers.md:68 → app/src/adapters/ui-api-mobile.ts:217「civBox」 — 该行含符号
读数：引用 9 条｜HIT 2｜DRIFT 0｜FAIL 0｜BARE 5｜AMBIG 2
exit=0
```

自检（判据未被放宽的证据：负控制仍 4 红 1 正）：

```
$ "$n" app/selfcheck/check-ts-refs.mjs --selftest
[selftest] 期望 {"HIT":1,"DRIFT":1,"FAIL":3,"BARE":0,"AMBIG":0}｜实得 {…同…} ⇒ 正负分明，检查有效
exit=0
```

旁证：`$ "$n" app/selfcheck/check-citations.mjs` ⇒ `CITATIONS total=1650 exact=1124 lineoff=199 textmismatch=0 undecided=327`，exit 0。

## 三、未处置（非本单，留档）

同件仍有 BARE 5 ／ AMBIG 2（行 36、61、62 右列、64、66；65、67 为裸基名 `world.ts` 同名 4 处）。
均**不产生 FAIL**（判据上算过），且属各条自己的改引任务；本单只动上述两条引用，未代改。
