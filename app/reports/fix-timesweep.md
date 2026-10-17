# fix-timesweep —— 修 `check-time-sweep` 第④条：三处引文重锚

任务：`fix-timesweep`（run-mvb2uflz-xm5i）。写域：`参数清单.md`、`app/selfcheck/check-time-sweep.mjs`、`app/reports/fix-timesweep.md`、`_tmp/fix-timesweep/**`。

## 一、判定：该重锚的是「标注里的引文行号」＋随之对齐的「检件 TARGETS」

检件第④条读数的口径（`check-time-sweep.mjs` L85-92）是：
剥离末尾标注块后的**正文**（`cut.head`）按 `\n` 切行，用标注里的 `L<n>` 去索引 —— 即
`L<n>` 必须等于**该行在现行正文里的行号**。

事实（`_tmp/fix-timesweep/where.mjs` 输出）：

| 引文 | 旧标注 `L<n>` | 现行正文实际行号 | 旧行号该处内容 |
|---|---|---|---|
| `> > **区别只在时标**:初始化一次性给,核心记忆逐年给。` | L316 | **L340** | 空行 |
| `> 若把客观时长切成等间隔 Δt 来采样,OU 的离散映射是` | L967 | **L991** | 空行 |
| `> **Δt 取多少是这次定值自己必须写明的第一步**(窗口 / tick…` | L971 | **L995** | 空行 |

下移原因：该件在**标注块之前**的正文里新增了变量类（`D`行／`I`行）标注表（对照底本快照 `_tmp/time-cleanup/snapshot/参数清单.md` 1081 行 → 现行正文 1105 行），三处均**净下移 24 行**；引文文字本身一字未动。

⇒ 结论：**引文行号是错的一方**（TARGETS 里的 `316/967/971` 是快照期的行号，检件第④条本来就用现行正文比对）。因此**两处都要改**：
`L<n>` 按事实改正；`TARGETS['参数清单.md']` 同步成同一组行号 —— 否则第②条「不缺不多」会因编号不一致而失败（这不是放宽判据，而是把编号与事实对齐；②仍是「这 129 行各恰有一行标注」）。

## 二、改了什么

1. **替换**（`参数清单.md`，仅标注块内 3 行，正文与正文哈希不受影响）：
   - `L316：「> > **区别只在时标**…」` → `L340：「> > **区别只在时标**…」`
   - `L967：「> 若把客观时长切成等间隔 Δt…」` → `L991：「> 若把客观时长切成等间隔 Δt…」`
   - `L971：「> **Δt 取多少是这次定值自己必须写明的第一步**…」` → `L995：「…」`
2. **替换**（`app/selfcheck/check-time-sweep.mjs`）：`TARGETS['参数清单.md']` 由 `[316, 967, 971]` → `[340, 991, 995]`。
3. **补**（同件头注释）：两行说明「该件 3 处行号按现行正文重锚，316→340／967→991／971→995」。

未动：判据本身（三条口径、阈值、负控制）、其它 25 个文件的 TARGETS／HASHES、写入口计数逻辑、`app/src/**`、`app/dist/**`。

指纹（`sha256sum`，改动后）：
- `app/selfcheck/check-time-sweep.mjs` = `210ffdd5c2b198b2033431dac87449e4043a2f2a668910d30ff26fee90e1c243`
- `参数清单.md` = `904567e34cc6f3da5096108d4be843461019a760c20960ee5337e7ee5a806aaa`

## 三、验证（每条都实跑，命令与退出码照录）

| # | 命令 | 退出码 | 尾部读数 |
|---|---|---|---|
| 1 | `"$n" app/selfcheck/check-time-sweep.mjs`（`$n`=`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`） | **0** | `PASS ④ 标注引文与**该行**原文对得上 — 异常=[]`；`判据=8/8 通过；冲突行=129；文件=26` |
| 2 | 同上（改动前基线） | 1 | `FAIL ④ … 异常=["参数清单.md L316","参数清单.md L967","参数清单.md L971"]`；`判据=7/8` |
| 3 | 负控制：把 `L340` 临时改回 `L316` 再单跑（`_tmp/fix-timesweep/backup-参数清单.md` 备份，跑完 `cp` 还原、`cmp` 一致） | 1 | `FAIL ② …["参数清单.md:缺[340]多[316]"]`、`FAIL ④ …["参数清单.md L316"]`；`判据=6/8` ⇒ ④不是空判据 |
| 4 | `"$n" app/selfcheck/check-all.mjs --filter time-sweep` | **0** | `{"total":116,"passed":1,"failed":0,"skipped":115,"exit":0}` |
| 5 | `"$n" app/selfcheck/check-all.mjs`（全闸，单进程） | 1 | `{"total":117,"passed":97,"failed":1,"skipped":19,"exit":1,"failures":[{"file":"check-dist-sync.mjs","code":1}]}` |
| 6 | `"$n" --check app/selfcheck/check-time-sweep.mjs` | 0 | `SYNTAX_OK` |

第 5 条唯一 failed 是 `check-dist-sync.mjs`，其自身读数为 `源 .ts=267;dist .js=266`、`缺失 .js(1):core/init/world-preset-products.js`（另有 `.d.ts`／`.map` 各缺 1）—— 缺的是 `core/init/world-preset-products` 的构建产物，属别单（新增源码未构建）的在飞状态，不在本单写域内；本单未改任何 `.ts`／`dist` 文件。

## 四、未决项

- 现行 `HASHES['参数清单.md']`（`8a4cfde6…`）＝ 含变量类新增行的**现行正文**哈希，与 `_tmp/time-cleanup/baseline.json` 里的快照哈希（`7c0ee1f2…`）已不同；第③条因此是在与"现行正文"比对。该常量由谁更新、是否应回写 baseline，**不属本单**，留给核验方。
- 本件与 `fix-varclass` 同写 `参数清单.md`（其改动已落盘在先）；若该件后续再往标注块之前插入正文行，本单三处行号会再次失效 —— 该机检化需求由本 run 其它任务承担。
