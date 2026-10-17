# 统一重建 dist ＋ 跑总闸（rebuild-gate）

- 单号 `rebuild-gate`（run「大并行批…重建总闸…」）；写域 `app/dist/**`、`app/reports/rebuild-gate.md`、`_tmp/rebuild-gate/**`
- 口径：只做「重建 dist ＋ 跑总闸」；**红则只报不修**。未改任何他人文件，未新增写入口
- 环境：`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（`$n -v`⇒`v24.21.0`）；cwd＝工作区根

## 1. 重建前基线

| 项 | 读数 |
| --- | --- |
| 构建命令（仓库约定，`team/explore/tools-env-dev.md` L36-37） | `$n app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` |
| `app/src/**/*.ts`（不含 `*.d.ts`） | 147 |
| `app/dist` 产物 | `.js`=147／`.d.ts`=147／`.js.map`=147 |
| 重建前 `check-dist-sync` | exit **0**；`源 .ts=147;dist .js=147;.d.ts=147;.js.map=147` / `PASS —— 一一对应=true` |

## 2. 重建（未清 `outDir`，按既有约定直接 `tsc -p`）

`$n app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json`

- 退出码 **0**；stdout+stderr **0 行**（无错误、无告警）
- 重建后 `app/dist`：`.js`=147／`.d.ts`=147／`.js.map`=147（件数不变）
- 依赖单产物已落盘：`app/dist/core/authority/ascension-flow.js`（9463 B）、`app/dist/core/world/time-trace.js`（9451 B）
- 补充只读核对（本单自备 `_tmp/rebuild-gate/stale-check.mjs`，按 mtime 查「产物落后于源」）：
  `[stale-check] 源 .ts=147; 产物落后于源=0` ⇒ exit **0**。
  （`check-dist-sync` 只核**名字一一对应**、不查内容新旧；此条补齐「重建确实写完」的读数。）

## 3. `check-dist-sync`（重建后）

`$n app/selfcheck/check-dist-sync.mjs` ⇒ 退出码 **0**，原样两行：

```
[dist-sync] 源 .ts=147;dist .js=147;.d.ts=147;.js.map=147
[dist-sync] PASS —— 一一对应=true
```

## 4. `check-all` 总闸

`$n app/selfcheck/check-all.mjs` ⇒ 退出码 **0**；原样汇总行：

```
[check-all] {"total":49,"passed":36,"failed":0,"skipped":13,"exit":0,"failures":[]}
```

**failed 数 = 0**，`failures` 为空 ⇒ 无红灯、无需列失败件。全量原样输出（含 `skipList`）在 `_tmp/rebuild-gate/check-all.out`，未截断。

## 5. 待所有者审（**只报不修**）

1. **总闸跳过了本批新增的两条自检**，`skipList` 原样理由：
   - `check-ascension.mjs` ⇒「含 child_process／spawn（R-005 多进程）」
   - `check-debug-page.mjs` ⇒「含写操作（总闸不改盘）」
   ⇒ 这两条的结论**不在本次总闸读数内**（本单不代跑、不代判定）。属「总闸覆盖口径」，归所有者／`datum-rule` 裁定。
2. 构建**不清 `outDir`**，本次未产生孤儿，但「源被删⇒产物残留」仍只靠人工跑 `check-dist-sync` 兜（脚本 L6-8 自述同口径）。本单不改脚本。

## 6. 改动清单与指纹

- **覆盖重建**：`app/dist/**` 编译产物（`.js`/`.d.ts`/`.js.map` 各 147，可再生物，非交付物）。
- **新增**：`app/reports/rebuild-gate.md`（本报告）、`_tmp/rebuild-gate/**`（构建输出＋自备只读脚本）。
- 未改：`app/src/**`、`app/selfcheck/**`、`team/**`。
- 指纹：正文（**不含本行**）sha256_16=`6c5b776abaaa3deb`；整份字节数=3306
