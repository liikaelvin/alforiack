# fixtures —— 四份最小运行目录（只读样本）

每份是一个「微型 app/runtime 目录」，用来复现一类真实边界。全部为手写最小数据，不含真实用户内容；
`normal` 的数值取自 `_tmp/rm-cut/app/runtime` 的真实样本（见 REPORT §C/§B 的读数）。

| 目录 | 对应数据源 | 边界 | 预期分层行为 | 实测（2026-12-03） |
|---|---|---|---|---|
| `normal/` | snapshot / topic-store / beliefs / cognition / expectation-chains / chat-log | 正常有内容；同一段原文同时落在「时段」和「天」两块；chat-log 比话题库新 | 稳定层含身份/自我认同/生效信念；动作记忆给块头；未整理部分给原文；涌现给 open 期待 | 预览输出齐全；但「时段」「天」两行块头是同一段内容的重复（去重只按 level，不跨级）。**产品读口**（`probe-log-block.mjs`）返回 `null`：最小 v8 库没有旧池 `pegs/unpegged/tooGenericPool`，读口 catch 后整块消失 |
| `empty/` | 同上 | 空库：beliefs=[]、cognition 三空槽、blocks=[]、chains=[]、chat-log=[] | 空层/空块整段不出现，不写「（本轮无）」 | 只剩稳定层（行为规则＋工具说明 279 字）；无状态/动作/涌现/身份块 |
| `missing/` | 缺 topic-store / beliefs / cognition / expectation-chains / chat-log，只留 snapshot | 缺文件 | 缺文件按空处理，但应记录缺口（不静默、不当坏文件） | 预览静默当空；读数里没有任何 gap／缺口字段，无法区分「缺文件」和「空库」 |
| `bad/` | beliefs 坏 JSON；topic-store v7 旧结构；cognition.slots.self 不是数组；expectation-chains 链缺 points；chat-log 行缺 at | 坏/旧结构 | 坏文件应抛并点名；旧结构应识别并给迁移/降级口径 | 预览在 `preview-prompt-layers.mjs:64` 抛 `TypeError: ... .map is not a function`；单独换坏 beliefs / 坏 topic-store 时则**静默丢**（见 CHECK.md §3） |

## 复现

```bash
# 预览（与产品路径不同：预览直接读 blocks[]）
./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs docs/prompt-audit/fixtures/normal

# 产品路径（读 pools + blocks[].types）
./product/desktop/runtime/node.exe docs/prompt-audit/tools/probe-log-block.mjs docs/prompt-audit/fixtures/normal 1796309874
```

## 重要限制

- 这些 fixture 只用于审计，**不是**产品测试夹具；产品读取口（`adapters/*wire*.ts`）对坏文件的处理见 REPORT §F 表。
- `bad/` 整目录会让预览在第一个形状漂移处崩；要单独观察某一项坏文件的影响，按 CHECK.md §3 用临时目录替换单个文件。
