# CHECK —— 每条结论怎么复现

> 所有命令在仓库根执行；Node 用成品自带的那只：`./product/desktop/runtime/node.exe`。
> 全程只读：不启服务、不调模型、不写 `app/runtime/**`。
> 复核日期：2026-12-03。

## 0. 前置

```bash
cd "C:/Users/lenovo/Documents/deepseek-harness/default-workspace"   # 或 MSYS 下 /c/...
./product/desktop/runtime/node.exe -v      # v24.21.0
git status --short                          # 审计前：只有既有的 ?? docs/flow-canvas2/
```

## 1. 运行目录读数（REPORT §0、§A–§C）

```bash
./product/desktop/runtime/node.exe docs/prompt-audit/tools/census.mjs _tmp/rm-cut/app/runtime
```

实测要点（2026-12-03）：

- `files`：7 个数据件全 `ok`；
- `snapshot`：emotion 10、affection 5、derived 3、expression 5、archive 6；
- `topic-store`：v8、7 块（时段×2/天×2/周/月/年），每块键＝`id,level,seg,entries,prevHash,hash,mergedFrom`（**没有 `types`**）；
- `beliefs`：total 0 / current 0；
- `cognition`：self 5 / user 0 / world 0；
- `expectation-chains`：2 条，均 `open`；
- `chat-log`：4 行。

## 2. 预览（REPORT §B/§C/§F）

```bash
./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs _tmp/rm-cut/app/runtime
```

实测：`chars 1198`、`stableChars 393`、`stableHash de2ef84e509c7fc1…`、`blocks 7`；
折叠区列出 5 个不同 level 的块头（时段/天/周/月/年），未整理原文取自 chat-log。

## 3. 产品路径的日志块（REPORT §C、隐藏问题 #1/#2）

```bash
./product/desktop/runtime/node.exe docs/prompt-audit/tools/probe-log-block.mjs _tmp/rm-cut/app/runtime 1796309874
```

实测输出：

```text
对话开始于[2026-12-02 22:57:43]

12月2日 ｜ 想不起来了。

12月3日·睡前
你：昨天我说过什么？
她：你说有点累，说想我。
```

⇒ 库里有 7 块、`2026-12-02#睡前` 有 3 条 entries，产品却判成「想不起来了」。
根因：`app/src/adapters/ui-api.ts:1176-1187` 只从 blocks 取 `types`；样本块没有 `types`；`:1188-1210` 退回旧池摘要，
旧池 `pegs[0].entries[0].summary` 是空串 ⇒ `log-block.ts:151-160` 判为断裂行。

同样的命令跑 fixture：

```bash
./product/desktop/runtime/node.exe docs/prompt-audit/tools/probe-log-block.mjs docs/prompt-audit/fixtures/normal 1796309874
# ⇒ null（整块不出现）：最小 v8 库没有旧池 pegs/unpegged/tooGenericPool，读口 catch 后整块消失）
./product/desktop/runtime/node.exe docs/prompt-audit/tools/probe-log-block.mjs docs/prompt-audit/fixtures/bad 1796309874
# ⇒ null
```

## 4. 四份 fixture（REPORT §F、fixtures/README.md）

```bash
for d in normal empty missing bad; do
  echo "===== $d";
  ./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs docs/prompt-audit/fixtures/$d 2>&1 | tail -8;
done
```

实测读数：

| fixture | chars | stableChars | blocks | 备注 |
|---|---|---|---|---|
| normal | 1172 | 382 | 8 | 折叠区同时出现「2026-12-02#睡前｜时段｜2 条」与「2026-12-02｜天｜2 条」——同一段内容的跨级重复 |
| empty | 279 | 279 | 2 | 只剩稳定层（规则＋工具说明），空层静默 |
| missing | 387 | 293 | 4 | 缺 5 个文件，静默当空；无 gap 字段 |
| bad | — | — | — | `exit=1`，`preview-prompt-layers.mjs:64` 抛 `TypeError: ... .map is not a function` |

### 4.1 单独观察某一项坏文件

```bash
T=$(mktemp -d); cp docs/prompt-audit/fixtures/normal/*.json "$T"/
cp docs/prompt-audit/fixtures/bad/beliefs.json "$T/beliefs.json"
./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs "$T" | grep stableChars
# ⇒ 366（正常 382 ⇒ 信念块被静默丢掉，没有报错）

T2=$(mktemp -d); cp docs/prompt-audit/fixtures/normal/*.json "$T2"/
cp docs/prompt-audit/fixtures/bad/topic-store.json "$T2/topic-store.json"
./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs "$T2" | grep -E "时间记录|blocks"
# ⇒ 没有「时间记录」行；blocks 7（正常 8）——v7 旧结构被静默当空

T3=$(mktemp -d); cp docs/prompt-audit/fixtures/normal/*.json "$T3"/
cp docs/prompt-audit/fixtures/bad/expectation-chains.json "$T3/expectation-chains.json"
./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs "$T3" | sed -n '/来自期待涌现/,$p' | head -4
# ⇒ 「期待：没有 points 的链」下面没有事件行（链缺 points 仍渲染标题）
```

## 5. 分层器自检与门禁（REPORT §F、隐藏问题 #12）

```bash
./product/desktop/runtime/node.exe app/scripts/check-prompt-layers.mjs
# ⇒ check-prompt-layers: PASS（依赖 app/dist 已构建）

grep -n "check-prompt-layers" app/scripts/gate-fast.mjs || echo "NOT IN GATE-FAST"
# ⇒ NOT IN GATE-FAST
```

`app/scripts/gate-fast.mjs` 里有 `check-layers`（另一件事：分层架构自检），**没有** `check-prompt-layers`。

## 6. 关键代码见证（REPORT 各表引用的行）

| 结论 | 看哪 |
|---|---|
| speech 只四块，persona/affection/derived/expression/world 不渲染 | `app/src/core/prompt/render.ts:393-420` |
| 规则 6 行 + constraint | `app/src/core/prompt/render.ts:363-370,406-408` |
| 说话路径每轮重建 system，轮内 `fixedPrompt` 不变 | `app/src/core/reply.ts:749-777`；`retrieval-loop.ts:169-171,546` |
| 降级重出用 fixedPrompt | `app/src/core/reply.ts:999-1005` |
| 涌现/认知被密封、取文本口无调用点 | `app/src/core/reply.ts:682-705,1133-1138,1146` |
| 三工具声明（死代码） | `app/src/core/retrieval-round.ts:197-209`；`app/src/core/prompt/tools-section.ts:23-25` |
| 真实检索协议 `{need,queries,times}` | `app/src/core/retrieval-loop.ts:146-160`；`retrieval-round.ts:255-278` |
| 日志块读旧池、只取 blocks.types | `app/src/adapters/ui-api.ts:1142-1224`（重点 1151-1155、1176-1210） |
| 断裂行判据 | `app/src/core/prompt/log-block.ts:151-160,171` |
| 缺/坏文件语义 | `app/src/adapters/topic-store-file.ts:108-120`；`chat-log-wire.ts:74-88`；`belief-wire.ts:87-96`；`expectation-chain-wire.ts:65-76`；`adapters/init-render.ts:255-260` |
| `stableHash` 未接产品 | `grep -rn stableHash app/src --include=*.ts` ⇒ 只有 `core/prompt/layers.ts` |
| 无缓存读数 | `grep -rn "cache_read_input_tokens\|cached_tokens" app/src --include=*.ts` ⇒ 0 命中 |

## 7. 边界复核

```bash
git status --short
# 期望：?? docs/prompt-audit/   （以及审计前就存在的 ?? docs/flow-canvas2/）
git diff --stat
# 期望：空（没有修改任何已跟踪文件）
```
