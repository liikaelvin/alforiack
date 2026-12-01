# REVIEW-B44 · 用户界面只说人话（错误码 ＋ 日志窗口）

> **本报告由 Lead 补写**（B-44 的运行随 DSH 崩溃中断，报告未落；读数在 `_tmp/b44/`，Lead 已复核关键判据）。
> 依据：`team/DECISIONS-xinyun.md` #78（所有者逐字）。

## 一 · 改了什么

| 面 | 改动 |
| --- | --- |
| `team/ui/create.html` | 去掉 `placeholder="蓝安安"`（改中性提示）；清掉 R 编号／本件／口径／断面／读数／片区／协议细节等元话术 |
| `team/ui/chat.html` | 同类清理 |
| `app/data/ui-error-codes.json` | **新建**：33 条错误码 → 一句人话（我们自己的表） |
| `team/ui/debug.html` | **新建**（8.8 KB）：日志窗口，显示完整 `reason`／原始响应体／读数 |

## 二 · 我复核的读数

**① 用户面 grep（改前 → 改后）**

```
team/ui/create.html   R[0-9]{2,}|本件|口径|断面|读数|蓝安安   22 行 → **0 行**
team/ui/chat.html                                             7 行 → **0 行**
```

**② 真报错的两处对照（服务原文 → 用户面 → 日志窗口）**

```
服务：500 {"code":"handler-failed","reason":"body.sentence 必填"}
用户面：可以再试一句 ｜ handler-failed：这一步没成，稍后再试一次。
日志：{"where":"说一句","status":500,"code":"handler-failed","reason":"body.sentence 必填", …}
```

**③ 码表覆盖率**：`app/data/ui-error-codes.json` 共 **33 条**（含 `profile-bad-request`／`not-initialized`／`handler-failed`／`ENOENT` 与 HTTP 兜底）。

## 三 · 一句话

**用户现在只看到「错误码 ＋ 一句人话」；想知道为什么，点右下角那个小按钮，reason 全在日志窗口里。**
