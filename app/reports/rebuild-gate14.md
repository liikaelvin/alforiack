# rebuild-gate14 — 重建＋总闸＋单跑六件（第十四道）

状态：完成（全部退出码 0；本单只构建与总闸，未改 `app/src/**`）

Node（$n）＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`

## 1. 重建 dist

- 命令：`$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**（无输出）

## 2. 单跑六件

| 件 | 脚本 | 退出码 | 尾读数 |
| --- | --- | --- | --- |
| code-health | `app/selfcheck/check-code-health.mjs` | **0** | 文件=293；函数=703；写入口=5（期望 5）；core=208 违例=[] |
| ts-refs | `app/selfcheck/check-ts-refs.mjs` | **0** | 引用 9｜HIT 1｜DRIFT 1｜FAIL 0｜BARE 5｜AMBIG 2 |
| time-sweep | `app/selfcheck/check-time-sweep.mjs` | **0** | 判据 8/8；冲突行=129；文件=26；写入口=5 |
| reanchor | `app/selfcheck/check-reanchor.mjs` | **0** | 检件=1；不一致检件=0；不一致资产=0 |
| mobile-render | `app/selfcheck/check-mobile-render.mjs` | **0** | `[判定] PASS` |
| source-newer-than-dist | `app/selfcheck/check-source-newer-than-dist.mjs` | **0** | 源 .ts=293；stale=0；missing=0；PASS |

六件均以单进程直接执行，非并行。

## 3. 总闸 check-all

- 命令：`$n app/selfcheck/check-all.mjs`
- 退出码：**0**
- 读数：`{"total":135,"passed":112,"failed":0,"skipped":23,"exit":0,"failures":[]}`
- 与简报基线（131 项／108 过／0 失败）的差额来自依赖单新增的自检件（catchup-a-rest 等已并入）；**failed 仍为 0**，未出现红。
- 跳过 23 件均为总闸自身规则跳过（含 child_process／spawn 或含写操作），非失败。

## 4. 未决项

- `check-ts-refs` 有 1 条 DRIFT（`team/spec-ui-answers.md:68 → app/src/adapters/ui-api-mobile.ts:217`「civBox」，该行无符号，全文首现 L216）与 2 条 AMBIG（裸基名同名 4 处）。该件按自身口径判 exit 0，本单**不改**任何文件（红则只报不改；此处非红，仅留档）。
- 本单未改 `app/src/**`，未新增写入口（仍 5 条），未动资产与账本。

## 5. 自指指纹

- 本文件：`app/reports/rebuild-gate14.md`。本件为自指件：字节数／行数／`sha256_16` 随本行内容变动，故不在此内嵌读数，**终值以核对方复算为准**（写定后读数见任务回执）。
