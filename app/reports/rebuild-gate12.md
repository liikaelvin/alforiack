# 重建 dist＋总闸＋单跑易红件（第十二道）

任务：`rebuild-gate12`｜状态：构建与总闸已跑完，**code-health 一件为红，按约定只报不改**

## 一、构建（重建 dist）

命令（捆绑 Node `v24.21.0`）：

```
node app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
```

exit=0。产物读数（`check-dist-sync.mjs`，exit=0）：源 `.ts`=281／`dist .js`=281／`.d.ts`=281／`.js.map`=281，一一对应=true。
据 hidden-checks 交接，构建前 `dist` 为源 278／dist 269（缺 9 组），本轮为新源件补齐。

## 二、单跑五件（逐件独立进程，`node app/selfcheck/check-<件>.mjs .`）

| 件 | exit | 读数（末行） |
|---|---|---|
| check-code-health | **1** | ① FAIL；②③④⑤⑥ PASS；文件=281／函数=687／写入口=5 |
| check-turn-model | 0 | 判据 9/9 通过（默认＝stub 真跑；api 未接线可见失败 exit=4） |
| check-time-sweep | 0 | 判据 8/8；冲突行=129；文件=26 |
| check-reanchor | 0 | 检件=1；不一致检件=0；负控制 3/3 报错 |
| check-hidden-preset | 0 | VERDICT PASS；M1/M2/M3 三条齐＋三条负控制都红 |

## 三、红件明细（只报不改）

`check-code-health` ①「单文件 ≤ 400 行」FAIL：

- 越线：`adapters/ui-api-mobile.ts`（425 行）、`core/protection/registry.ts`（407 行）。
- 例外表可读=true，但表内仅 `core/compile/chain.ts` 一条，不含上述两件。
- 两件最近修改时间 2026-10-16 23:07／22:28，均早于本次重建；两件不在本单写域（`app/dist/**` 等），未作任何修改。
- 另：`check-all.mjs` 因 `check-code-health.mjs` 含写操作（`--json` 默认写 `app/data/code-health.json`）而**跳过**它，
  故该红件不入总闸汇总，须单跑才可见。

## 四、总闸

命令：`node app/selfcheck/check-all.mjs`（exit=0）

```
[check-all] total=126 passed=107 failed=0 skipped=19 exit=0
```

- `failed=0`；`passed+skipped=126`。
- 交接中提到的 `check-dist-sync` 红（源 278／dist 269，缺 9 组）本轮随重建消失：该件在总闸内计通过，单跑亦 exit=0。

## 五、未决

1. `check-code-health` ① 两件越线如何处置（补例外表／拆文件）属他单口径，本单未动。
2. 本单仅做构建＋跑检，未改任何 `app/src/**`。
