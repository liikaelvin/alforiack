# 断面（Snapshot）规格 · 唯一事实源

> 所有者 2026-10-16 原话：「**利用一个格式固定的文件当作中转站，更新的是他，被读的也是他，之后的墓碑里有一部分也是他（尸体），将来的开发者版本调试过程中显示的也是这个。**」
> 这就是所有者多次提到的「**角色断面＋世界断面**」。

## 一、位置与格式

- 文件：`app/runtime/snapshot.json`（单一文件；一期不做多会话，多会话再加目录）
- 格式：**JSON，字段固定、顺序固定**；`schema` 字段用于版本。
- 写入：**每回合结束时整体覆写**（原子写：先写 `.tmp` 再 rename）。
- 读取：**每回合开始时读**；缺文件 ⇒ 视为「初始断面」（不得静默造值，缺什么记 `missing`）。

## 二、字段（v1）

```json
{
  "schema": "snapshot/1",
  "at": 1792245513,
  "turn": 12,
  "character": {
    "archive": { "persona": "…" },
    "emotion": { "emo_joy": 0.62, "emo_sadness": 0.11 },
    "affection": { "aff_closeness": 0.71, "aff_trust": 0.44 },
    "derived": { "valence": 0.12, "ambivalence": 0.44, "arousal": 0.77 },
    "expression": { "sentenceLength": "短句", "actionDensity": 0.8 },
    "appraisal": { "appr_importance": 0.6 },
    "memory": { "count": 18, "recent": ["…", "…"] },
    "state_flags": { "circuit_breaker": false }
  },
  "world": {
    "nature": "山地", "civ": "孤居", "seed": "…",
    "weather": "晴", "daypart": "夜晚", "section": "（注入用文本）"
  },
  "gates": {
    "wall": { "verdict": "不拦", "filter": "无", "reason_code": "CHAT" }
  },
  "gaps": ["s6 缺依据：情绪初值"]
}
```

**规则**：
1. **数值只在此文件**：情绪/感情/派生量/表达六维/评价——其它任何地方**不得各自存一份**。
2. **缺项进 `gaps`**，不许用 0 或默认值填。
3. `at` 一律来自时钟端口（真实钟；测试用 TestClock）。
4. 断面**不含**：她不知道的事（驱动表、判据库细节）、用户隐私原文（记忆里只留摘要）。

## 三、四个消费者（都只读它）

| 消费者 | 读哪些字段 | 用途 |
|---|---|---|
| 回合开始（入口） | 全部 | 作为本轮 pipeline 的输入（**取代“调用方传 JSON”**） |
| 注入组话（reply） | archive／emotion／affection／derived／expression／world／memory | 组推理提示词的材料 |
| 墓碑（tomb） | character（含表情/感情/六维）＋world | **尸体那部分＝断面副本**（只读） |
| 开发者版调试页 | 全部（可展开） | 显示“她现在是什么样” |

## 四、墓碑怎么用它

- 飞升时：把当时断面**复制一份**为 `tomb/<id>.json`，**只读**；墓碑面只读这份。
- **不复制**：任何可写句柄、任何能让她“继续运行”的东西（飞升后不再运行）。

## 五、与 pipeline 的关系

- `runPipeline` 的输入快照**就是断面**（字段名对齐）；它的 `readings` 在回合结束时**写回断面**。
- 这样“喂满 16 段”不再依赖调用方：**上一轮的断面就是本轮的原料**（第一轮用初始断面）。

## 六、验收（可机检）

1. 跑两回合：第二回合开始时读到的断面 `turn` == 1，且 `at` 递增。
2. 改一次情绪值 ⇒ 下一回合注入里的情绪段随之变（同一文件驱动）。
3. 墓碑读到的断面与飞升时一致（逐字节比对副本）。
4. 调试页显示的字段与文件逐字段一致。
