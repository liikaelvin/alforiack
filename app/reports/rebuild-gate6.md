# 统一重建 dist ＋ 总闸（第六道）rebuild-gate6

本单只做构建与总闸：**统一重建 `app/dist`**，再跑 `check-dist-sync` 与 `check-all`。
本单**不改任何 `src/` 源文件、不改任何 selfcheck 脚本、不改数值、不新增写入口**；**红则只报不改**（本次全绿）。

## 1. 口径与命令（逐字，cwd＝工作区根）
捆绑 Node（记作 `$n`）：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
1. 构建：`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
2. dist 一一对应：`& $n app/selfcheck/check-dist-sync.mjs`
3. 总闸：`& $n app/selfcheck/check-all.mjs`
前置三单（miss-world5／miss-mem5／miss-init4）**自身不写 dist**；本批 dist 由本单一次重建覆盖。

## 2. 读数（本单实跑，2026-10-16 17:43:39–17:43:55）
| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | **0** | 零诊断（stdout+stderr 0 行，约 2s） |
| check-dist-sync.mjs | **0** | 源 .ts=234；dist .js=234／.d.ts=234／.js.map=234；一一对应=true |
| check-all.mjs | **0** | total=100 passed=84 failed=0 skipped=16 exit=0 failures=[] |

`check-all` 汇总行逐字（截断 skipList）：
```
[check-all] {"total":100,"passed":84,"failed":0,"skipped":16,"exit":0,"failures":[],"skipList":[{"file":"check-all.mjs",...
```
前三道本批脚本逐条单跑（均**非跳过**项，skipList 16 条中不含它们）：
`check-miss-world5` exit=0（total=23 failed=0）｜`check-miss-mem5` exit=0（负控制 8/8 过·断言 13 条·FAIL 0）｜`check-miss-init4` exit=0（failed=0，断言 15 条负控制真报错）。

## 3. 产物确认（本单写域 `app/dist/**`）
`tsc` 退出 0 后，`app/dist/**` 下 **234 个 `.js`／234 个 `.js.map`／234 个 `.d.ts` 的 mtime 全部落在 17:43:41**，即本次构建**全量重发**。
本批三单新增 **9 件源**（`core/world/interaction-updates.ts`／`living-space.ts`／`outdoors.ts`、`core/memory/consolidation-triggers.ts`／`core-memory-table.ts`／`growth-value.ts`、`core/init/list-self-status.ts`、`core/persona/flexible-attribution.ts`／`take-type-stability.ts`）
的**三类产物逐件在场（27/27，`-s` 非空判定）**。

## 4. 与上一道对比（只报数字）
`rebuild-gate5` 读数 **97／81／0／16**；本次 **100／84／0／16** —— total 与 passed **各 +3**，failed 仍 0；新增三条即
`check-miss-world5.mjs`／`check-miss-mem5.mjs`／`check-miss-init4.mjs`（`app/selfcheck/*.mjs` 计数 97→100）。
源 `.ts`（不含 `*.d.ts`）前一道 **225** → 本次 **234**（**+9**，即上述 9 件新增源；本批无源被删）。

## 5. 未决项（只报不修）
- 构建**不清 `outDir`**：`tsconfig.build.json` 无 clean，旧产物不会被删；「源被删⇒产物残留」仍只靠 `check-dist-sync` 的孤儿口径兜。属构建配置口径，本单无权自改。
- 总闸**跳过 16 条**（多进程／写盘脚本），**跳过不等于通过**，其结论不在本次读数内。
- 开工前先跑过一次 `check-dist-sync`，读数已是 **234／234／234／234 PASS**（即开工时 dist 已与 src 同名同数）；该「开工即同步」的成因不在本单写域内，本单未查。
- `check-dist-sync` 只核**名字一一对应**，不查内容新旧；本单只核了「源 mtime 最新一枚（`core/memory/growth-value.ts` 17:41:26）早于构建时刻 17:43:41」，**未做产物内容＝当前源的语义核对**。
- 本单未做任何「无损失／不影响别处」断言——那属核验方。

## 6. 指纹
SEAL 口径（沿用 rebuild-gate2／gate3／gate4／gate5 约定）：**SEAL 行之外全文的 sha256**，可离线复算。
SEAL = d3bb804a22884cb3019debd6d92f7db8629966ab1fa7ec9955cd935ab2642c9e  （本行之外全文 sha256；该输入 3793 B）
