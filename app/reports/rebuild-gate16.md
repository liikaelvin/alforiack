# 重建＋总闸＋单跑七件（第十六道）

任务：`rebuild-gate16`｜执行：单进程直接跑｜cwd＝工作区根
取数时刻：2026-10-17T04:43Z（本地 12:43）

## 一、重建 dist

命令（逐字）：

```
& $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
```

- `$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
- **退出码 0**
- 产物：`app/dist/**/*.js` = 311 件、`*.d.ts` = 311 件（与 `app/src/**/*.ts` 的 311 件一一对应）
- 全 311 件 `.js` mtime 统一为本次构建时刻（12:43），即整树重出，非增量残留
- 未改 `app/src/**` 一字；本次写域仅 `app/dist/**`、`app/reports/rebuild-gate16.md`、`_tmp/rebuild-gate16/**`

## 二、总闸 check-all

命令：`$n app/selfcheck/check-all.mjs`（单进程，串行动态 import）

- **退出码 0**
- 读数（机器可读行原文）：

```
[check-all] {"total":143,"passed":120,"failed":0,"skipped":23,"exit":0,"failures":[],...}
```

- 即 **143 项／120 过／0 失败／23 跳过**
- 与前次记录（139／116／0）的差为 4 项／4 过，来源是本次 run 内其它单新增的 selfcheck 脚本，非本单改动
- 跳过 23 项的类别仍为三类：自身（1）、含 `child_process`／`spawn`（8）、含写操作（14）——总闸口径未改

## 三、单跑七件

命令：对每件 `$n app/selfcheck/check-<名>.mjs`，逐件独立进程。

| # | 件 | 退出码 | 关键读数 |
|---|---|---|---|
| 1 | check-code-health | **0** | 文件 311、函数 739、写入口 **5**（⑥ PASS）；7 条负控制全部有效 |
| 2 | check-ts-refs | **0** | 引用 9 条｜HIT 2｜**DRIFT 0**｜FAIL 0｜BARE 5｜AMBIG 2；`:68 → ui-api-mobile.ts:216「civBox」— 该行含符号` |
| 3 | check-time-sweep | **0** | 判据 8/8；冲突行 129；文件 26；写入口仍 5；3 条负控制有效 |
| 4 | check-reanchor | **0** | 检件 1、不一致检件 0、不一致资产 0；负控制 3 条 PASS |
| 5 | check-mobile-render | **0** | 判定 PASS |
| 6 | check-source-newer-than-dist | **0** | 源 .ts=311；stale=**0**；missing=**0** |
| 7 | check-master-anchor | **0** | nc=6、failed=0、script_sha16=8a56b1eb3f2348c0 |

**七件全绿，无红。**

## 四、结论

- 重建 exit 0；总闸 143／120／0；单跑七件全 exit 0。
- 本单**只构建与跑闸，未修改任何源码／判据／写入口**，无「红则只报不改」项需要上抛。
- 未裁定的数：无（本单不涉及取值）。

指纹：本文件自身 sha256 不内嵌（自我指涉不稳定），其 16 位指纹由交付回报给出。
