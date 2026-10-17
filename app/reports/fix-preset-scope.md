# preset-fix：旧口径「两条轴」标为我方误记（只改报告）

只动报告，不动数据件。数据件 `app/data/preset-library.json` 未触碰（sha256[0:16]=`dfba8c16b65a0069`，与 onepage 页首登记的指纹一致）。

## 锚注（逐字，2 处）

2026-10-16 所有者重申：**建角色＝滑块＋散文框**；**预设＝类别基准＋滑块偏移**；‘只有两条轴’系**我方误记**，不得作依据。

| # | 文件 | 位点 | 行号 | 形 |
|---|---|---|---|---|
| 1 | `app/reports/preset-lib-design.md` | 第 3 行「状态：…本件只报不改。」句尾 | 3 | 行尾追加，不新起行 |
| 2 | `app/reports/preset-lib-onepage.md` | 第 3 行「…本页只转述、不改数。」句尾 | 3 | 行尾追加，不新起行 |

行尾锚注统一以 `锚注（2026-10-16）：` 起头，便于机检定位。

## 旧行是否未改：未改

- 两件删除锚注子串后与 `_tmp/preset-fix/*.bak`（改动前副本）逐行全等；行数不增不减（design 85→85、onepage 78→78）。
- 两件内「两条轴／误记／建角色／类别基准」改动前 grep 命中 0（`grep-exit=1`）——即**旧口径在这两件里以文字形式并不存在**，只登记在题材名上；故本单只做锚注，未删改任何旧行。

## 指纹（改动后）

| 文件 | sha256 | 改动前 sha256 |
|---|---|---|
| `app/reports/preset-lib-design.md` | `97c9bc931cacd39c8cbb3cbfa4c517bbb0d69c44e9f5c036b5b2893b38e81fa4` | `43b07d785dd9e640abe53f46f18473df0225229f434c5cb8f0a103ad4b02f202` |
| `app/reports/preset-lib-onepage.md` | `dcf9c593e22d51c5fb6facd9362eabe3dbab6030a48ee07daaddaf2344b810c1` | `0b510721034160b38d993746a26417dfd30750666b5a8611528ef63d31d614fb` |

## 跑了什么（自验）

- `node _tmp/preset-fix/verify.mjs` → exit 0，输出 `VERIFY_OK`（锚注各恰 1 处且在第 3 行；旧行全等）。
- `node app/selfcheck/check-citations.mjs` → exit 0，`CITATIONS total=1247 exact=473 lineoff=479 textmismatch=0 undecided=295`（与改动前同读数）。

## 未决

- 本单**未**处理这两件里可能仍与 2026-10-16 口径相冲的**内容性**条款（如 design §二#2／#3 世界两维与种子的 `mustConfirm`、"直落档"两选一；onepage §五 P3）。是否改写归他人写域／待所有者拍板。
