# 统一重建 dist ＋ 总闸 ＋ 单跑易红件（第八道）rebuild-gate8

本单只做构建与总闸：统一重建 `app/dist`，跑总闸，并**单跑两个易红件**（`check-code-health`／`check-turn-model`）。
本单不改 `src/`、不改 selfcheck 脚本、不改数值、不新增写入口；**红则只报不改**（本次全绿）。

## 1. 口径与命令（逐字，cwd＝工作区根）
捆绑 Node（记作 `$n`）：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
1. 构建：`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
2. dist 一一对应：`& $n app/selfcheck/check-dist-sync.mjs`
3. 总闸：`& $n app/selfcheck/check-all.mjs`
4. 易红件单跑：`& $n app/selfcheck/check-code-health.mjs --json _tmp/rebuild-gate8/code-health.json` ／ `& $n app/selfcheck/check-turn-model.mjs`
前置四单（miss-world7／miss-mem7／miss-safety6／miss-init6）自身不写 dist；本批 dist 由本单一次重建覆盖。
日志留档：`_tmp/rebuild-gate8/{tsc,dist-sync,code-health,turn-model,check-all}.log`、`data-before/after.txt`。

## 2. 读数（本单实跑，2026-10-16 21:23:25–21:24）
| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | **0** | 零诊断（stdout+stderr **0 行**，21:23:25→21:23:28，约 3s） |
| check-dist-sync.mjs | **0** | 源 .ts=257；dist .js=257／.d.ts=257／.js.map=257；一一对应=true |
| check-code-health.mjs（单跑） | **0** | 六条红线 **6/6 PASS**；负控制 **7/7 有效**（含「陈旧例外假条目 ⇒ FAIL」） |
| check-turn-model.mjs（单跑） | **0** | 判据 **9/9 通过**（5 判据＋4 负控制）；①/② 各真跑一轮并新增 1 件 stub 留档；③ exit=4／④ exit=4（stderr 含 `missing-credential`）；⑤ exit=2＋控制臂 exit=2 |
| check-all.mjs | **0** | total=111 passed=93 failed=0 skipped=18 exit=0 failures=[] |

- 体检逐条：①`文件=257;越线=[]`｜②`函数=646;债额=3;新超线=[];陈旧例外=[]`｜③`命中=[]`｜④`命中=[]`｜⑤`core 文件=174;违例=[]`｜⑥`条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`——**写入口仍恰 5 条**。
- 总闸汇总行（逐字，`skipList` 截断）：
```
[check-all] {"total":111,"passed":93,"failed":0,"skipped":18,"exit":0,"failures":[],"skipList":[{"file":"check-all.mjs",...
```
- **两个易红件都在 `skipList` 里**（`check-code-health.mjs`＝含写操作；`check-turn-model.mjs`＝含 spawn）⇒ 总闸的 111/93 **不含**它们，本单单跑读数与之互补。

## 3. 产物确认（本单写域 `app/dist/**`）
`tsc` 退出 0 后，`app/dist` 下 **257 个 `.js`／257 个 `.d.ts`／257 个 `.js.map` 的 mtime 全部落在 21:23**，即本次构建**全量重发**。
本批四单新增 **12 件源**（`core/world/{daypart-modulation,nature-visuals,season-hints}.ts`、`core/memory/{consolidation-level,activation-clarity,field-contract}.ts`、`core/protection/{safety-vars-no-consumer,key-isolation,diary-destroy-authority}.ts`、`core/init/{evidence-to-values,baseline-snapshot,memory-libraries-initial}.ts`）的三类产物**逐件在场非空（36/36，`-s` 判定）**。
窗口内 `app/src/**` 无文件被改动（`find app/src -newermt '2026-10-16 21:20'` 命中 0 行）。

## 4. 与上一道对比（只报数字）
简报载 **107／89／0**；`rebuild-gate6` 载 **100／84／0／16**；本次 **111／93／0／18** —— 对持简报读数 total＋4／passed＋4，failed 仍 0。
`app/selfcheck/*.mjs` 计数 **111**，与 `check-all` 的 `total` 同数；`93＋18＝111` 全账闭合。本批四件新检件（`check-miss-{world7,mem7,safety6,init6}.mjs`）**均不在 `skipList`**。

## 5. 未决项（只报不修）
- **跳过 18 条 ≠ 通过**：「多进程／写盘脚本」整类不在总闸读数内；两个易红件正是此类，故须单跑（本单已跑）。
- **单跑 `check-turn-model` 按设计往 `app/data` 落 2 件留档**（出本单写域）：`turn-local-stub-2026-10-16T13-23-55-653Z.json`、`turn-local-stub-2026-10-16T13-23-57-166Z.json`（`data-before/after.txt` 差集显示**只此 2 件新增，其余无变更**）。本单**未删未改**，只报；该件无「改输出目录」的开关。
- `check-code-health` 默认写 `app/data/code-health.json`（出本单写域），本单以**其自带 `--json` 选项**重定向到 `_tmp/rebuild-gate8/code-health.json`，故 `app/data/code-health.json` 本窗口**未被改写**；其负控制临时目录 `app/data/health-nc` 由脚本自建自删。
- 构建**不清 `outDir`**：`tsconfig.build.json` 无 clean，源被删则产物残留，仍只靠 `check-dist-sync` 的孤儿口径兜（属构建配置口径，本单无权自改）。
- `check-dist-sync` 只核**名字一一对应**，**不查内容新旧**；本单**未做**产物内容＝当前源的语义核对，也**未核**产物与本批 12 件源的逐字节对应。
- 本单未做任何「无损失／不影响别处」断言——那属核验方。

## 6. 指纹
SEAL 口径（沿用 rebuild-gate2..gate6 约定，已用 `rebuild-gate6.md` 反推复现按其值验证）：**SEAL 整行删除后全文的 sha256**，可离线复算。
SEAL = 94644001c2ba2df55e6edf4ff2f5f4d60bdc9a1043541c8600bdd809ef0cf776  （本行之外全文 sha256；该输入 5343 B）
