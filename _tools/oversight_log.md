# 监理日志

> 每次核查一行:时间 + 四类各自的状态 + 两条产物面。**这是我的记录,不是规格。**
> **② 的格式由 Lead 改定**(第 1 次核查之后):报「自上次核查以来,从 `in_progress` 变成 `completed` 的单号」—— 那在板上,可自证;不报"报告有没有转达"(那在对话里,我判不了)。
> **⑤ 由 Lead 在第 4 轮加定**:产物面两条,**慢线**,每轮一次,不建工具、不跑长命令。
> ③ 的四项 = `check_docs` / `check_theory` / `check_code` / `check_dupes`。
> `ip` = 板上 in_progress 数;`pend` = pending 数;`ck` = contract-keeper;`sb` = saboteur。

> ⚠️ **自纠(第 4 轮记)**:第 2 行的「21:35」是我**没测就写下**的值 —— 而当时钟实测在 `21:32:00` 与 `21:33:36` 之间,那是一个未来的时间。已改成区间。**我这份记录也会漂;这一条留给 Lead 当判据。**

| 时间 | ① 停摆的单 | ② 新完成的单 | ③ 校验器(cd/ct/cc/cdup) | ④ Lead 状态 | ⑤ 停住的产物 | ⑤ 产物变化 |
|---|---|---|---|---|---|---|
| 21:32:00(实测) | 无(task-33 in_progress,sb=running) | —(旧格式「无法判定」)· Lead 补答:已转达 3 件 | 0/0/0/(未跑) —— 任务书写的基线 check_code=1 是错的 | running · ip 1 · pend 0 | (未测) | (未测) |
| 21:33±(未实测;介于 21:32:00 与 21:33:36) | 无(task-36 ck · task-37 sb,两者 running) | task-33 | 0/0/0/(未跑) · check_docs 115 提示 | running · ip 2 · pend 0 | (未测) | (未测) |
| 21:33:36(实测) | 无(task-36 ck · task-37 sb · task-38 sb,三者 running) | 无 | **1**/0/0/0 —— check_docs 已硬崩;而同一分钟前它是 0、内部却已崩(VERBOSE) | running · ip 3 · pend 0 | (未测) | 项目现状.md @21:33:31 · 43820 B · F9AC529E62CC |
| 21:34:00(实测) | 无(task-36 ck · task-37 sb · task-38 sb,三者 running) | 无 | **1**/0/0/0 —— 崩在 L1002(`NameError: name 'check_slots' is not defined`)· mid-edit(63936→70915 B @21:33:57) | running · ip 3 · pend 1(task-39,blocked_by task-38,未 claim) | 无 | 项目现状.md @21:33:46 · 43819 B · E9F8EF4F87C8 —— **动得对**:判决 L503 · 旧字面留 L518–521;**而当时 L471 粗体标记可疑** |
| 21:36:22(实测) | 无(task-37 sb · task-38 sb,两者 running) | task-36 | **0(而 1 条判据静默死掉)**/0/0/0 —— 默认模式下 `表行` 判据整条不跑(`NameError: VERBOSE`),退出码仍 0;**`--verbose` 下它跑出 113 提示 / 45 张表** | running · ip 2 · pend 1(task-39,未 claim) | 无 | 项目现状.md @21:36:03 · 44565 B · 582DE4EADF88 —— **动得对**:接缝残留复原成独立小节(L277–282)· §8.3 那处粗体标记已消(现 L469–474 是干净的表 + 独立标题) |

## 待办(我下一轮要看的)

- **★ 「退出码 0 掩盖崩溃」已定位到根(第 5 轮)** —— `VERBOSE` 只在传 `--verbose` 时于 `main()` 里被赋值(L1327 `global VERBOSE` / L1329 `VERBOSE = True`),而 L958 / L982 / L1071 **无条件读它** ⇒ **默认模式必然 `NameError`**。两条命令可复现:
  - `python _tools/check_docs.py --only 表行` → exit 0 · 1 警告(崩)· **0 条数据**
  - `python _tools/check_docs.py --only 表行 --verbose` → exit 0 · 113 提示 · **45 张表**
  **修法一行:`VERBOSE = False` 提到模块级。** 我不动手(边界:那是 sb 的文件)。
- **L471 那处粗体标记** —— **已修**(第 5 轮核过,现 L469–474 干净)。**这一条结清。**
- **task-39** 若被 claim,owner 应是 ck,而它 `blocked_by task-38` —— claim 前要先看 `task-38` 是否 completed。
