# 统一重建 dist ＋ 总闸（第四道）rebuild-gate4

本单只做构建与总闸：**统一重建 `app/dist`**，再跑 `check-dist-sync` 与 `check-all`。
本单**不改任何 `src/` 源文件、不改任何 selfcheck 脚本、不改数值、不新增写入口**；**红则只报不改**。

## 1. 口径与命令（逐字，cwd＝工作区根）

捆绑 Node（记作 `$n`）：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`

1. 构建：`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
2. dist 一一对应：`& $n app/selfcheck/check-dist-sync.mjs`
3. 总闸：`& $n app/selfcheck/check-all.mjs`

前置四单（miss-world4／miss-mem4／miss-safety4／miss-params3）新增源文件**不自建 dist**，本批 dist 只由本单一次生成。

## 2. 读数

| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | 0 | 无输出（stdout+stderr 0 行，零诊断） |
| check-dist-sync.mjs | 0 | 源 .ts=221；dist .js=221／.d.ts=221／.js.map=221；一一对应=true |
| check-all.mjs | 0 | total=93 passed=77 failed=0 skipped=16 exit=0 failures=[] |

开工前现状（前一道 rebuild-gate3 读数）：**89 项／73 过／0 失败／16 跳过**。本次 **93／77／0／16**——total 与 passed 各 +4，
failed 仍为 0；新增四条即本批四单各自的机检脚本（`check-miss-world4.mjs`／`check-miss-mem4.mjs`／
`check-miss-safety4.mjs`／`check-miss-params3.mjs`）。
**跳过数 16 未变**，skipList 原样由 `check-all.mjs` 输出（自身递归 1、含 `child_process`／`spawn` 5、含写操作 10）。

源 `.ts` 数：前一道 **211** → 本次 **221**（+10，即四单新增源文件 3+3+3+1）。

## 3. 产物确认（本单写域 `app/dist/**`）

`tsc` 后本批新增十件模块的三类产物均在 dist 内（**30/30**：`percept-outputs`／`state-classes`／`stateless-read`／
`sleep-consolidation`／`proactive-forgetting`／`injection-bridge`／`direct-write-prohibitions`／`user-write-channel`／
`write-path-coverage`／`param-variable-tables`，各 `.js`＋`.d.ts`＋`.js.map`）。
`check-dist-sync` 只核**名字一一对应**，不查内容新旧；本单未自备 mtime 新旧核对，故**不作「写全」断言**。

## 4. 未决项（只报不修）

- 构建**不清 `outDir`**：`tsconfig.build.json` 无 clean，旧产物不会被删；「源被删⇒产物残留」仍只靠 `check-dist-sync` 的孤儿口径兜，**不能替代构建前清目录**。属构建配置口径，本单无权自改。
- 总闸跳过 16 条（多进程／写盘脚本），**跳过不等于通过**，其结论不在本次读数内。
- 本单未做任何「无损失／不影响别处」断言——那属核验方。

## 5. 指纹

SEAL 口径（沿用 rebuild-gate2／gate3 约定）：**SEAL 行之外全文的 sha256**，可离线复算。

SEAL = 9902c27d20ab063fbcc15fec2a902ce4fc1e7edf96b7c35264b761d2372a30d3  （本行之外全文 sha256；该输入 2936 B）
