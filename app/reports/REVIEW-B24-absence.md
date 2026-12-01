# REVIEW-B24「你不在的时候」痕迹（动作留痕 ＋ 主动对话）

## 一、三类记忆（本单只落前两类）

`DECISIONS #66`：① 对话（用户／她说的；她主动说的带 `origin:'idle'`）、② 动作（一句话留痕，只记做了什么）、
③ 结论（另案，不进本单）。工作记忆仍走认知层 work 窗口，不进心云。
本单落盘**只多两格**：`kind:'action'` 与 `origin`；其余沿用既有记忆记录的 `id`／`when`。

## 二、动作留痕（文件：`core/absence/action.ts`、`adapters/absence-wire.ts`、`core/memory/diary-write.ts`）

- 三句且只有三句：`写了日记。`／`去睡觉了。`／`醒了。`（`ACTION_TRACES` 是唯一来源）。
- 写日记 ⇒ 日记写口 `writeDiary` 在**同一次落盘**里追加日记条目 ＋ 动作留痕（不会半截）；时刻取日记的 `when`。
- 睡／醒 ⇒ 世界侧 `world.sleep`／`world.wake` ⇒ `recordScheduleAction`；别的信号返回 `written:false`，不当错误。
- 写后回读＋按 `id` 幂等（补演重跑不重记）。真盘读数：`_tmp/b24/action.md`。

## 三、端点（`adapters/ui-api-absence.ts`，接在 `ui-api-all.ts`，登记在 `check-routes.mjs`）

`GET /absence/traces?from=&to=` ⇒ `{kind, traces:[{at,kind,text}]}`；动作用 `readMemoryLibrary`、对话用
`listTurnFiles`（**与真实对话同一批文件、同一次读**），只取 `origin==='idle'` 的轮；冬眠阈值只读
`lifecycle-params.json:blankGapCoarsenDays`（代码内无 5）。参数错 ⇒ 400＋`{code,reason}`。读数：`_tmp/b24/api.md`。

## 四、面板（`adapters/ui-api-mobile-absence.ts`，挂 `mobilePageHtml()` 顶部）

非空 ⇒ 可折叠「你不在的时候（N 条）」逐条 `本机时刻｜那句话`；`hibernate` ⇒「（很久没见）」＋一句、不铺开；
空 ⇒ `hidden`、不渲染。挂载点＝配对成功／`/turn` 成功／页面聚焦（无定时器、不轮询）。读数：`_tmp/b24/page.md`。

## 五、四份读数（都在 `_tmp/b24/`）

| 文件 | 内容 | 自验 |
|---|---|---|
| `action.md` | 三句话、落盘五格、`memory.json` 原文、写后回读 | `check-b24.mjs` 1a–1e |
| `api.md` | 端点契约、真 HTTP 读数、400、阈值 | 1f／4a／4b |
| `page.md` | 区块 HTML、三态、零色值 | 5a–5c／6a |
| `neg.md` | 空态读数＋四条负控制 | 2a／2b／6b |

## 六、验收读数（全真跑）

- ① 15h 空白＋补演：**5 条**（动作 3：`去睡觉了。`／`醒了。`／`写了日记。`；对话 2：主动两句），真实对话不进痕迹，
  日记原文 0 命中（`_tmp/b24/out.txt` 1a–1e）。
- ② 空态：`traces:[]`、面板不渲染、`turns/` 0→0、`entries[]` 1→1（`neg.md`）。
- ③ 同一读取器一次读出：3 轮＝真实 1＋主动 2（靠 `origin` 区分）。
- ④ 8 天 ⇒ `hibernate`、摘要「很久没见」、`li` 0 条；5 天（＝阈值）仍 `normal`。
- ⑤ 端点与面板 grep 日记内容／`emo_`／`aff_`／`win_` ⇒ **0**（4 呈现面＋5 源码件）。
- ⑥ 页面零写死色值；`tsc` 绿、`check-layers` 绿、`gate.mjs` 全七步 `GATE PASS`（`_tmp/b24/gate.log`）。
- 负控制 4/4：日记正文真在盘上也不漏、抹掉 `origin` 即掉出、面板变异体必红、伪造正文必被扫到。

一句话：**她不在的这段时间，面板上看得见的是「她做了什么、她说了什么」，看得见「写了日记」四个字，看不见日记写了什么。**
