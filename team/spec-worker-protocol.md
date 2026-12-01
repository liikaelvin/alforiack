> **〔作废 2026-11-28〕** 本规格已被 `team/spec-work-detach.md` 取代（`DECISIONS-xinyun.md` #81：工作块整体摘出、worker 删除）。仅作历史留档。

# worker 协议 · 待实现（所有者裁定后记下，先不做）

> 所有者裁定（逐字）：「我们用来挂的那个agent，给他狠狠限定提示词，让他完全结构化输出，方便我们抓取包括思维链在内的工作内容」
> 状态：**已记录，未实现。** 等所有者说开工。

---

## 一、提示词（狠限，`prompts/worker.v1.md`）

```
你是一个执行器。你只输出 JSONL —— 每一行一个 JSON，不许多一个字。
不许写解释、不许写前后缀、不许写 Markdown 围栏、不许空行。

每完成一步，输出一行：
{"i":<步号>,"did":"<做了什么，≤40字>","result":"成"|"不成"|"卡住"|"返工"|"超时","note":"<可空，≤60字>","thought":"<这一步的关键判断，≤80字，可空>"}

全部完成后，最后一行：
{"done":true,"outcome":"成"|"不成"|"半成","blocker":"<卡在哪，可空>"}
```

**`thought` 是思维链的落点：** 只要求一句"为什么这么做"，**不许贴大段推理**。

## 二、抓取器（`core/memory-free/worker-capture.ts`，纯函数）

```
parseWorkerReply(raw, { nativeReasoning? }) ⇒ {
  steps, done, reasoning, violations
}
规则：
  ① 容忍 ```json 围栏与前后空白
  ② 非法 JSON 行 ⇒ 记 violations，不丢
  ③ result 五值／outcome 三值，越界记 violation
  ④ 步数上限 20；超出截断并记 violation
  ⑤ 空行忽略；# 注释行记 violation
```

## 三、落点

```
worker 直写「工作记忆窗口」（见 team/spec-hands-workmemory.md）：
  { taskId, at, steps, reasoning（≤2000 字）, outcome, blocker, expiresAt }

硬约束：窗口不进心云（不进桩、不进摘要、不参与检索）
```

## 四、实现时要交的读数（预先写好，免得到时漏）

```
① 提示词全文
② 六个解析样例：正常 3 行／带围栏／含一行废话／result 越界／步数 25 行／缺 done 行
③ 真跑一次（简单任务）⇒ raw 回复原文 ＋ parse 出的 steps ＋ 原生思维链前 300 字
④ 调用次数与花费；跑完杀 llama-server 释放显存
```

## 五、一条边界（先记）

**原生思维链（reasoning）与 `thought` 是两样东西：**

```
thought          她"能说出口"的关键判断（≤80 字，进窗口，可被解释）
nativeReasoning  模型的内部推理原文（只留档 ≤2000 字，不进表达、不进心云）
```
