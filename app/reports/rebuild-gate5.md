# 统一重建 dist ＋ 总闸（第五道）rebuild-gate5

本单只做构建与总闸：**统一重建 `app/dist`**，再跑 `check-dist-sync` 与 `check-all`。
本单**不改任何 `src/` 源文件、不改任何 selfcheck 脚本、不改数值、不新增写入口**；**红则只报不改**。

## 1. 口径与命令（逐字，cwd＝工作区根）

捆绑 Node（记作 `$n`）：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`

1. 构建：`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
2. dist 一一对应：`& $n app/selfcheck/check-dist-sync.mjs`
3. 总闸：`& $n app/selfcheck/check-all.mjs`

前置四单（miss-emo4／miss-expr3／miss-diary3／miss-cli2）**自身不写 dist**；本批 dist 由本单一次重建覆盖。

## 2. 读数（本单实跑，2026-10-16 17:23–17:24）

| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | **0** | 无输出（stdout+stderr 0 行，零诊断） |
| check-dist-sync.mjs | **0** | 源 .ts=225；dist .js=225／.d.ts=225／.js.map=225；一一对应=true |
| check-all.mjs | **0** | total=97 passed=81 failed=0 skipped=16 exit=0 failures=[] |

`check-all` 尾部逐字（截取汇总行）：

```
[check-all] {"total":97,"passed":81,"failed":0,"skipped":16,"exit":0,"failures":[],"skipList":[...16 条...]}
```

开工前现状（前一道 rebuild-gate4 读数）：**93 项／77 过／0 失败／16 跳过**，源 `.ts`＝221。
本次 **97／81／0／16**——total 与 passed 各 +4，failed 仍为 0；新增四条即本批四单各自的机检脚本
（`check-miss-emo4.mjs`／`check-miss-expr3.mjs`／`check-miss-diary3.mjs`／`check-miss-cli2.mjs`）。
**跳过数 16 未变**，skipList 原样由 `check-all.mjs` 输出（自身递归 1、含 `child_process`／`spawn` 5、含写操作 10）。
源 `.ts`（不含 `*.d.ts`）：前一道 **221** → 本次 **225**（+4：`core/numeric/attachment-rise-rules.ts`、
`core/numeric/favorability-ban.ts`、`core/numeric/input-routing.ts`、`cli/ui-surface-classes.ts`；
`core/expression.ts`／`types/expression.ts`／`core/diary/library.ts` 为改行不增件）。

**如实记两点**（只报，不推断原因）：
- 本单 `tsc` 之前先跑过一次 `check-dist-sync`，读数已是 **225／225／225／225 PASS**（即开工时 dist 已与 src 同步）；
  本单的构建仍是全量重发（见 §3 的 mtime 证据），非增量。
- 该「开工即同步」的成因不在本单写域内，本单未查、也不作断言。

## 3. 产物确认（本单写域 `app/dist/**`）

`tsc` 退出 0 后，`app/dist/**` 下 **225 个 `.js` 与 225 个 `.js.map` 的 mtime 全部落在 17:23:57**
（`find app/dist -name '*.js' -newermt '-30 minutes' | wc -l` → 225；`.map` 同 → 225；例：`core/numeric/activation-seconds.js 2026-10-16 17:23:57`），
即本次构建**全量重发**了三类产物。

本批四单新增／改动模块的三类产物逐件在场（**18/18**）：
`core/numeric/attachment-rise-rules.*`、`core/numeric/favorability-ban.*`、`core/numeric/input-routing.*`、
`cli/ui-surface-classes.*`、`core/expression.*`、`types/expression.*`（各 `.js`＋`.d.ts`＋`.js.map`）。
`check-dist-sync` 只核**名字一一对应**，不查内容新旧；本单未自备「产物内容＝当前源」的语义核对，故**不作「写全」断言**。

## 4. 未决项（只报不修）

- 构建**不清 `outDir`**：`tsconfig.build.json` 无 clean，旧产物不会被删；「源被删⇒产物残留」仍只靠 `check-dist-sync` 的孤儿口径兜，**不能替代构建前清目录**。属构建配置口径，本单无权自改。
- 总闸跳过 16 条（多进程／写盘脚本），**跳过不等于通过**，其结论不在本次读数内。
- 本单未做任何「无损失／不影响别处」断言——那属核验方。

## 5. 指纹

SEAL 口径（沿用 rebuild-gate2／gate3／gate4 约定）：**SEAL 行之外全文的 sha256**，可离线复算。

SEAL = 716d06b5c1b183f8ec6395adc19a717e1d312651c1b00ec5b44fd5ec03e766ed  （本行之外全文 sha256；该输入 4064 B）
