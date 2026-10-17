# 统一重建 dist ＋ 总闸（第三道）rebuild-gate3

本单只做构建与总闸：**统一重建 `app/dist`**，再跑 `check-dist-sync` 与 `check-all`。
本单**不改任何 `src/` 源文件、不改任何 selfcheck 脚本、不改数值、不新增写入口**；**红则只报不改**。

## 1. 口径与命令（逐字，cwd＝工作区根）

捆绑 Node（记作 `$n`）：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（`-v`⇒`v24.21.0`）

1. 构建：`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
2. dist 一一对应：`& $n app/selfcheck/check-dist-sync.mjs`
3. 总闸：`& $n app/selfcheck/check-all.mjs`

新增源文件的三单（miss-emo3／miss-init3 等）**不自建 dist**，dist 只由本单一次生成，避免并发写同一 `outDir`。

## 2. 读数

| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | 0 | 无输出（stdout+stderr 0 行，零诊断） |
| check-dist-sync.mjs | 0 | 源 .ts=211；dist .js=211／.d.ts=211／.js.map=211；一一对应=true |
| check-all.mjs | 0 | total=89 passed=73 failed=0 skipped=16 exit=0 failures=[] |

开工前现状：**87 项／71 过／0 失败／16 跳过**；本次 **89／73／0／16**——total 与 passed 各 +2，
failed 仍为 0；新增两条即 miss-emo3／miss-init3 各自的机检脚本（`check-miss-emo3.mjs`／`check-miss-init3.mjs`）。
**跳过数 16 未变**，skipList 原样由 `check-all.mjs` 输出（自身递归 1、含 `child_process`／`spawn` 5、含写操作 10）。

## 3. 产物确认（本单写域 `app/dist/**`）

`tsc` 后 miss-emo3／miss-init3 的新增模块产物均在 dist 内（211 件一一对应，见上表）。
`check-dist-sync` 只核**名字一一对应**，不查内容新旧；本单未自备 mtime 新旧核对，故**不作"写全"断言**。

## 4. 未决项（只报不修）

- 构建**不清 `outDir`**：`tsconfig.build.json` 无 clean，旧产物不会被删；「源被删⇒产物残留」仍只靠 `check-dist-sync` 的孤儿口径兜，**不能替代构建前清目录**。属构建配置口径，本单无权自改。
- 总闸跳过 16 条（多进程／写盘脚本），**跳过不等于通过**，其结论不在本次读数内。
- 本单未做任何「无损失／不影响别处」断言——那属核验方。

## 5. 指纹

SEAL 口径（沿用 rebuild-gate2 约定）：**SEAL 行之外全文的 sha256**，可离线复算。

SEAL = bb5df0779b244ef4c5677481a04bc49845384a6e0a4daec54fc48930e244253a  （本行之外全文 sha256；该输入 2524 B）
