# 重建 dist＋总闸＋单跑四件（第十三道）

任务：`rebuild-gate13`｜结论：构建 exit=0；**四件全 exit=0**；总闸 failed=0。
**有一处口径风险须报**：`check-ts-refs` 的 `:68` 现判 **DRIFT**（见 §三），本单不修（不在写域）。

## 一、构建（重建 dist）

命令（捆绑 Node `v24.21.0`）：

```
node app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
```

exit=0。产物读数（`check-dist-sync.mjs`，exit=0）：源 `.ts`=283／`dist .js`=283／`.d.ts`=283／`.js.map`=283，一一对应=true。
据 `fix-lines2` 交接，本轮前 src 增两件（`ui-api-mobile-boot.ts`、`registry-notes.ts`），dist 随之补齐。

## 二、单跑四件（逐件独立进程）

| 件 | exit | 读数（末行） |
|---|---|---|
| check-code-health | **0** | ①②③④⑤⑥ 全 PASS；文件=283／函数=687／写入口=5；债额=3；负控制 7/7 有效 |
| check-ts-refs | **0** | 引用 9 条｜HIT 1｜DRIFT 1｜FAIL 0｜BARE 5｜AMBIG 2；`--selftest` exit=0（期望＝实得） |
| check-time-sweep | **0** | 判据=8/8；冲突行=129；文件=26 |
| check-reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制 3/3 报错 |

`check-code-health` ①「单文件 ≤ 400 行」由红转绿：越线=[]，例外表可读=true，债表仍 3 条（`chain.ts`／`stage5.ts`／`main.ts` 单函数债，未增）。两件历史越线已由 `fix-lines2` 拆除，本单未动 `app/src/**`。

## 三、绿中带红（只报不改）

`check-ts-refs` 唯一一条可查的非 HIT 项：

```
DRIFT  team/spec-ui-answers.md:68 → app/src/adapters/ui-api-mobile.ts:217「civBox」 — 该行无符号；全文首现 L216
```
`fix-bare` 交接称 `:68` 已改判 HIT、全件 DRIFT 0；实得 DRIFT 1：符号 `civBox` 在 **L216**，引用写的是 **217**。退出码仍 0（DRIFT 不加 `--strict` 不算红），但行号与源不符。`team/spec-ui-answers.md` 不在本单写域，未改。

## 四、总闸

命令：`node app/selfcheck/check-all.mjs`（exit=0）

```
[check-all] total=129 passed=108 failed=0 skipped=21 exit=0 failures=[]
```
`failed=0`；`passed+skipped=129`。`check-code-health`／`check-ts-refs` 因脚本含写操作被总闸跳过（`skipList` 可见），须单跑才可见读数；本轮二者单跑均 exit=0。

## 五、副作用与未决

1. `check-code-health` 每次运行必写 `app/data/code-health.json`；本轮改用 `--json _tmp/rebuild-gate13/code-health.json`，但**先前一次默认口径运行已改写该文件**（与源同源生成；本单未改 `app/src/**`）。负控制夹具 `app/data/health-nc` 由 `finally` 删除，无残留。
2. `check-ts-refs --selftest` 在 `_tmp/ts-refs/` 落夹具（脚本自身行为）。
3. §三 DRIFT 处置（217→216 或换锚）属资产单口径，留给后续单。
