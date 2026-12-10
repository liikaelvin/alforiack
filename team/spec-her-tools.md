# 她的工具集 · 规格 v2（四件＋交接）

> 所有者裁定（2026-12-06）：「现有工具是最小闭环的**固定成员，不设计卸载/启停**；漏掉的
> `cognition.read`／`diary.read` 顺手补；`memory.recall` 从旁路迁成工具；标准＝DSH 能力（能力，不逐字）。」
> 原六件里的 `hand.dispatch`／`hand.status` 已随 `DECISIONS #81` 删除；`note.write` 已并入 `edit_cognition`；
> 「找人」是**交接能力，不是工具**，不进注册表。

---

## 总则

```
固定四件：edit_cognition ／ memory.recall ／ cognition.read ／ diary.read
注册即固定：没有 enabled、没有 unload（要加工具＝加一条注册表条目＋执行器）
她的工具说明要短（每条三行：读／写／意思）
所有工具失败都回给模型（不关这一轮）；查不到就如实空，不许编
```

---

## 一、查心云（memory.recall）

```json
入参 { keyword: "关键词（可多词，空格分隔）" }
返回 { keyword, hits: [ { id, text, meta } ], empty, emptyReason, code }
```

```
可以  检索她经历过的事（原始记录／摘要／桩）
不许  写入（心云只由循环写）
失败  返回空 + 一句「没有相关内容（查过：…；原因：…）」（不补位、不编）
回执  单次 3000 字预算；超了明说「还有几条没展开」，不静默截断
多跳  一次工具调用只查一次；要连着查＝多次 tool_calls（步限内，默认 3）
```

## 二、查认知层（cognition.read）

```json
入参 { part?: "self" | "about-him" | "notes" | ["self","notes"] }   // 省略＝全部
返回 { self: "她怎么看自己", aboutHim: "她当前对他的评价",
       notes: [ { id, at, text, pinned } ], worldNudge?: "世界的一句提醒" }
```

```
可以  读三样：自我认知、对他的评价、便签
不许  写；没有 work（〔DECISIONS #81〕工作窗口已删，返回里不留空字段）
世界提醒另列，不混进她自己的话
读不到  如实空（self:null／notes:[]），不编一句
```

## 三、查日记（diary.read）

```json
入参 { from?: "YYYY-MM-DD", to?: "YYYY-MM-DD", keyword?: "关键词" }
返回 { entries: [ { date, text } ], hits, empty, emptyReason, code }
```

```
可以  读她自己写过的日记（按日期区间／关键词）
不许  改写过去的日记（只读；写日记走 edit_cognition type=diary）
无命中  空数组 ＋ 一句「没找到」，不编
```

## 四、改自己的认知（edit_cognition）

```json
入参 { type: "note|diary|self|user|relation|self_preference|self_habit|user_preference|user_habit|appearance",
       action: "list|write|edit|delete|pin", id?: "…", text?: "…", about?: "…", pinned?: false }
返回 { type, action, … }  // 成功；失败 { ok:false, reason }
```

```
可以  便签（贴／列／改／删／置顶）、日记（只写）、自我认知／对他的看法／关系／喜好习惯／可改外貌
不许  改记忆（工具表里没有这一格，不是运行时判断）
先读后写  edit／delete／pin 必须先在当前 port 里读到目标条目；读不到 ⇒ 拒并点名
```

> `note.write` 不再是单独工具：便签就是 `edit_cognition` 的 `type=note`；
> `diary` 的写入也是 `type=diary`。function calling 与 `[[tool]]` 文本块共用同一个执行器。

---

## 五、找人（交接，不是工具）

```
她要办的事：在台词里**单独一行**写〔找人〕＋要办的事（文件／图片给绝对路径）
平台：把这一行送出去（门铃 `handoff-doorbell` 已接），不念给用户听
回话：对方办完，他的话作为一条消息进她的对话
```

- 这一格**不进注册表**：它是台词协议＋门铃，不是 `tool_calls`；
- `hand.dispatch`／`hand.status` 已删除，不实现；
- 交接不是工具 ⇒ 不给它 schema、不给它 `permission`/`failure` 条目。

---

## 六、世界

```
世界不是规则，是那个会说话的环境
可以  提醒（便签多了／夜深了／外面在下雨）
不可  替她决定、自动删、自动做任何事
```

## 七、与提示词的关系

```
唯一来源  app/src/core/tools/product-registry.ts:PRODUCT_TOOL_REGISTRY.promptLines()
L0        「== 你能用的东西 ==」＝注册表四件＋「找人」（交接文本，不是工具）
稳定层    「可用工具」块也从同一份 promptLines 生成
禁止      在提示词里手写第二份工具清单；加工具只改注册表条目与执行器
```
