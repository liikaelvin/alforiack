# impl-po21 · 落 PO-21：拒绝文案换成资产那句

- 任务：`impl-po21`（run-7a9fc1d5ce4004eb3010bb936972e7ee ／ att-42a6bdcd-c8c3-40ea-9894-0e0639be93de）
- 所有者已批（2026-10-16，逐条照抄）：「**PO-21**：拒绝文案**换成资产那句**（`REFUSAL_ONE_SENTENCE`）」。
- 写域：`app/src/core/protection/**`、`app/selfcheck/check-po21.mjs`、`app/reports/impl-po21.md`、`_tmp/impl-po21/**`。本单**只改拒绝文案侧**，未碰其它数值。

## §1 改前 → 改后（逐条，非等价）

| # | 位置 | 改前 | 改后 |
|---|---|---|---|
| 1 | `refusal-visibility.ts` `createRefusalNotice()` | `userText: REFUSAL_USER_TEXT`（＝`你越界了`） | `userText: REFUSAL_ONE_SENTENCE`（＝`用户的消息被世界拒绝了。`） |
| 2 | 同件 `REFUSAL_USER_TEXT` 上方注释 | 「用户可见提示（**逐字由本条规则定**）」 | **锚注**：旧文案保留、一字未改、当前**无调用方**、不得再当用户可见文案（并标 PO-21 出处） |
| 3 | 同件 `REFUSAL_ONE_SENTENCE` 上方注释 | 「**不改**既有角色提示文案 `REFUSAL_SIGNAL_TEXT`（口径差异见本批报告「未决」）」 | 改为：本句即**用户可见提示**；角色侧 `REFUSAL_SIGNAL_TEXT` **一字未改** |
| 4 | 同件 `RefusalNotice.userText` 字段注释 | 「① 对用户可见的提示」 | 「① 对用户可见的提示＝资产那句 `REFUSAL_ONE_SENTENCE`（PO-21）」 |

- **新增／替换的分别是**：常量面**未新增**（`REFUSAL_ONE_SENTENCE` 早已存在且本单未改其字面量，`P1b` 实测）——本单是**替换引用点**（§1 第 1 行）＋**加锚注**。
- **一字未改**：`REFUSAL_USER_TEXT`＝`你越界了`（`P2`）；`REFUSAL_SIGNAL_TEXT`＝`刚才有件事被拒绝了`（`P3`）；`REFUSAL_ONE_SENTENCE` 字面量；`REFUSAL_CARRIER`／`REFUSAL_LEAK_SAMPLES`／`refusalSignalFrom`／`knowsAboutRefusal` 未动。
- **行数**：源码净增 6 行（3 处注释改写，无逻辑增删）；`check-po21.mjs` 100 行（新脚本，非生产代码）。
- **写入口**：`WRITE_ACTIONS` 字面量＝**5**（`P5` 实测，本单不改写域、未新增入口）。

## §2 断言 ＋ 负控制（`app/selfcheck/check-po21.mjs`，只读）

| 判据 | 内容 | 读数 |
|---|---|---|
| P1 | 用户可见提示＝资产原句 | PASS `userText="用户的消息被世界拒绝了。"` |
| P1b | 资产原句常数逐字 | PASS |
| P2 | 旧常量保留（一字未改） | PASS `REFUSAL_USER_TEXT="你越界了"` |
| P2b | 旧常量不再被用户可见提示引用 | PASS（源码含 `userText: REFUSAL_USER_TEXT`＝false） |
| P3 | 角色信号一字未改 | PASS `signal="刚才有件事被拒绝了"` |
| P4 | 非拒绝（`不生效`／`通过`）⇒ 两条都空 | PASS `[[false,"",""],[false,"",""]]` |
| P5 | 写入口仍恰 5 条 | PASS 计数=5 |

负控制（**改坏版模块写在 `_tmp/impl-po21/` 副本里，不碰 dist/src**，3 条均**真报 FAIL**）：

| 负控制 | 改法 | 须报 | 实测 |
|---|---|---|---|
| NC-1 | `userText` 退回旧文案 `你越界了` | P1 | **报出 FAIL（有效）** |
| NC-2 | 角色信号被一起换成资产那句 | P3 | **报出 FAIL（有效）** |
| NC-3 | 源码侧用户可见提示改引用旧常量 | P2b | **报出 FAIL（有效）** |

## §3 回归读数（实测；命令逐字，退出码与尾行）

`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（工作目录＝工作区根）

1. `"$n" app/selfcheck/check-po21.mjs` ⇒ 退出码 **0**；尾行 `[check-po21] failed=0；被检模块=…\app\dist\core\protection\refusal-visibility.js`。
2. `"$n" app/selfcheck/check-refusal-visible.mjs` ⇒ 退出码 **0**；`[check-refusal-visible] 判据：8/8 通过`；负控制 A/B/C 均「报出 FAIL（有效）」。
3. **总闸** `"$n" app/selfcheck/check-all.mjs` ⇒ 退出码 **0**；`[check-all] {"total":103,"passed":85,"failed":0,"skipped":18,"exit":0,"failures":[]}`（**failed 数＝0**）。
   注：`check-po21.mjs` 被总闸跳过（`reason":"含写操作（总闸不改盘）"`——它只写 `_tmp/impl-po21/` 副本；判据读数以第 1 条单跑为准）。
4. **构建** `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` ⇒ 退出码 **0**。
5. **引用审计** `"$n" app/selfcheck/check-citations.mjs` ⇒ 退出码 **0**；`CITATIONS total=1105 exact=342 lineoff=472 textmismatch=0 undecided=291`（**引文改字＝0**）。

## §4 指纹（sha256[0:16]）

| 文件 | 指纹 |
|---|---|
| `app/src/core/protection/refusal-visibility.ts` | `ae5c6232f94b5857` |
| `app/dist/core/protection/refusal-visibility.js` | `fff94d5d2af0b586` |
| `app/selfcheck/check-po21.mjs` | `fd2ad69ece7c9ed3` |
| `app/reports/impl-po21.md` | 上一版 `b5b85ce3809773fc`；改后（本行写完前）`7d69192eee7ea239`（自指，每次改写复算） |

## §5 未决（如实登记，不写成已解决）

1. **本单不自证「无影响」**：`userText` 的取值变化对下游（感知层 `percept_denied` 产出、适配层）的可见效果**本单未验**——那些不在本写域。可报的事实只有：`createRefusalNotice` 在 `app/src/` 内**仅出现于本件与其再导出 `index.ts`**（无其它调用方）。
2. **`REFUSAL_USER_TEXT` 现无调用方**（源码侧 0 命中，除其定义与 `index.ts` 再导出）；是否后续删除**不属本单**（所有者明示「旧常量保留」）。
3. **`percept_denied` 的实际产出路径**仍不在 `core/protection/**`（既有未决，本单未碰）。
4. **`REFUSAL_SIGNAL_TEXT` 是否也要换**：本单**未动**（PO-21 只裁用户可见文案那句）。
