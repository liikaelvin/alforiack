# 豁免审计：总闸 skipList 逐件单跑

- 生成：`node app/selfcheck/check-exempt-audit.mjs --timeout 300000`；检件自身 fingerprint sha256_16=`b75827445750daf5`
- 清单来源：`app/selfcheck/check-all.mjs` sha256_16=`7ce80e1fa09d9501`；总闸口径 total=129 passed=108 failed=0 skipped=21
- 读数：**跳过 21 件**，单跑 20 件（自身除外 1：`check-exempt-audit.mjs`＝单跑即递归），**其中红 2 件**；理由缺失 0 件

## 逐件单跑

| # | 件 | 清单给的跳过理由 | 单跑退出码 | 判定 |
|---|---|---|---|---|
| 1 | `check-all.mjs` | 自身（避免递归） | 0 | 绿 |
| 2 | `check-apk-build.mjs` | 含 child_process／spawn（R-005 多进程） | 0 | 绿 |
| 3 | `check-ascension.mjs` | 含 child_process／spawn（R-005 多进程） | 0 | 绿 |
| 4 | `check-citations.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 5 | `check-code-health.mjs` | 含写操作（总闸不改盘） | 1 | **红** |
| 6 | `check-datum-consistency.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 7 | `check-debug-page.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 8 | `check-diary-ui-partial.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 9 | `check-init-world.mjs` | 含 child_process／spawn（R-005 多进程） | 0 | 绿 |
| 10 | `check-miss-diary.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 11 | `check-miss-world8.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 12 | `check-stage3b.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 13 | `check-stage4.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 14 | `check-tomb.mjs` | 含 child_process／spawn（R-005 多进程） | 0 | 绿 |
| 15 | `check-ts-refs.mjs` | 含写操作（总闸不改盘） | 1 | **红** |
| 16 | `check-turn-model.mjs` | 含 child_process／spawn（R-005 多进程） | 0 | 绿 |
| 17 | `check-ui-line.mjs` | 含 child_process／spawn（R-005 多进程） | 0 | 绿 |
| 18 | `convert-standard-sample.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 19 | `extract-real-model-record.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |
| 20 | `import-graph.mjs` | 含写操作（总闸不改盘） | 0 | 绿 |

## 被跳过且有红的件（2）

- `check-code-health.mjs`（豁免理由：含写操作（总闸不改盘））exit=1｜末行：[check-code-health] 负控制：500 行假文件 ⇒ FAIL（有效）；100 行假函数（空债表）⇒ FAIL（有效）；**陈旧例外（假条目）** ⇒ FAIL（有效）；:any ⇒ 命中（有效）；TODO ⇒ 命中（有效）；core 里 import cli ⇒ FAIL（有效）；写入口 6 条 ⇒ FAIL（有效）
- `check-ts-refs.mjs`（豁免理由：含写操作（总闸不改盘））exit=1｜末行：读数：引用 9 条｜HIT 0｜DRIFT 0｜FAIL 1｜BARE 6｜AMBIG 2

## 控制（判定通路自证）

- 正·绿样本⇒过：响（有效）
- 负·红样本⇒红：响（有效）
- 负·挂死样本⇒TIMEOUT 红：响（有效）
- 负·空理由⇒清单坏：响（有效）

## 单跑窗口内 app/ 的盘面变动（含并发其他会话改动，不全部归因于本检）

- 新增 2 件 / 改动 4 件 / 消失 0 件
- `app\data\turn-local-stub-2026-10-17T03-56-40-324Z.json`
- `app\data\turn-local-stub-2026-10-17T03-56-41-980Z.json`
- `app\reports\citation-audit.md（改）`
- `app\reports\datum-consistency-scan.md（改）`
- `app\reports\verify-catchup-b.md（改）`
- `app\reports\verify-catchup-c.md（改）`

## 结论：FAIL

本检有效；豁免件红 2 件＝「总闸不查」的件里有真红，不能靠豁免藏

