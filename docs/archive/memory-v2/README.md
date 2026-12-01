# 归档：memory-v2 被替换掉的部分（2026-12-01）

> 这一页只做一件事：**把 memory-v2 落地过程中被替换掉的旧东西收在一处**，主树不再背它们。
> 归档件都是**逐字原文**，要恢复就照每件的说明贴回去。

## 一、归档件清单

| 归档件 | 原位置 | 被谁替换 | 为什么可以移走 |
|---|---|---|---|
| `h277-legacy-tidy-chain.ts.txt` | `app/src/core/memory/daypart-close-tidy.ts` 的 `buildTidyPrompt`／`parseTidyReply`／`ParsedTidyReply`／`tidyDaypartNow` | 现行整理链：**单跑直采**（`tidy-run.ts`）→ 落桩 → 落块 | 这条旧链**零产品调用点**，只有 h277 自检在验它；提示词也换成了 v22 |
| `h277-daypart-close-check.mjs.txt` | `app/scripts/h277-daypart-close-check.mjs` | 无（它的被测对象已归档） | 自检验的是上面那条旧链；旧链走了，它一并退休 |
| `../../prompts/archive/topic-merge.v19.md` | `prompts/topic-merge.v19.md` | `prompts/topic-merge.v22.md`（摘要退场：`summary` 一律空串） | 代码里的 `TIDY_PREVIOUS_PROMPT_PATH` 已指向归档路径，回退＝改一行 |
| （已删除，未归档文件）`core/memory/tidy-vote.ts` 682 行 | 同左 | `core/memory/tidy-run.ts`（单跑直采） | R4 收官：投票机退役；模型参数迁 `app/data/tidy-params.json`（值没变） |
| （已删除）`app/data/tidy-vote.json` | 同左 | `app/data/tidy-params.json` ＋ `app/data/forget-ttl.json` | TTL 与模型参数分别立件，删投票机不再牵连遗忘逻辑 |
| （已删除）`app/scripts/h308-tidy-vote-check.mjs` | 同左 | 无 | 它验的是投票语义；投票机已不在 |

> 注：`tidy-vote` 那三件是**直接删除**而不是留归档件——它们的语义（按句群投票取多数）已被
> 「单跑直采」整体取代，逐字留档没有恢复价值；要恢复就从 git 历史取。

## 二、主树里**刻意保留**的旧东西（别误删）

| 保留项 | 为什么留 |
|---|---|
| `buildTidyQueue`／`TidyQueue`／`TidyQueueItem`（仍在 `daypart-close-tidy.ts`） | **v19 现行路径还在用**（`tidyDaypartSegments`、`daypart-close-topic-line`）——归档那段时一并移走过一次，`tsc` 立刻红，已取回并加了说明 |
| `app/data/daypart-close.json` ＋ `shouldTidyAtDaypartEnd` | 现行判定（跨时段 ＋ 该段有内容）；h277 退休后它的读数是现行链的一部分 |
| `summaryLineOf`／`LOG_SUMMARY_WINDOW`（`core/prompt/log-block.ts`，标 deprecated） | 旧调用点还在；清理由下一轮做（不在本轮归档范围） |
| `tests`／`app/data/motifs.json` | 桩表是现行链的输入 |

## 三、怎么验证归档没弄坏东西

```bash
./product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json   # 必须 0
./product/desktop/runtime/node.exe app/scripts/gate.mjs                                                # 末行必须 GATE PASS（二十三步）
```

读数记录：归档后 `tsc 0`、gate **二十三步全 PASS**（见 `_tmp/gate-v2-archive*.log`）、`词元评分自检 41/41`（含 v19 归档路径断言）。
