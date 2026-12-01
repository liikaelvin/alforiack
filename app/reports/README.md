# app/reports/ —— 本轮及以后的新报告落地处

R105（2026）把**历史报告全量**移到了 `archive/reports/`（1873 个文件，原名不变）。

本目录**保留为空目录**，理由：`app/scripts/*.mjs` 里有若干**写报告**的活路径
（`check-deps.mjs`、`check-routes.mjs`、`audit-src.mjs`、`e2e-loop.mjs`、`h317-generality-check.mjs`、
`model-route-smoke.mjs` 等，`app/reports/...` 在 `app/src`＋`app/scripts` 共 237 处提及），
门禁与自跑脚本按这些路径**新建**报告。目录留着，写入即成功；把目录删掉只会让它们第一次写盘就报错。

- 要查历史报告 ⇒ `archive/reports/`。
- 新报告 ⇒ 这里。
- 历史报告正文里的旧路径**不改**（它们描述的是当时的事实）。
