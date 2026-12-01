# REVIEW-B31 · 请求按发起时刻排队（串行、不丢、不合并）

> **本报告由 Lead 依 `_tmp/b31/` 与我自己复跑的结果补写**：B-31 的运行在收尾阶段被标 failed（未落报告），
> 但实现与读数已在盘上，`_tmp/b31/check-b31.mjs` 我重跑一次 ⇒ **B31 CHECK PASS**。

## 一 · 队列（`core/request-queue.ts` ＋ `core/request-queue-config.ts` ＋ `core/main.ts:118`）

```
入队       submitRequest(request) —— 不立刻跑
排序       按 roundAt 升序；同刻按到达先后（稳定）
串行       一次只跑一个（pumpRequest），跑完再取下一个
迟到       roundAt < 已处理最大 ⇒ 记 late-request（仍补跑，报警）
批量       一次可入队 N 个，逐个跑完；不丢、不合并
容量       16，来源写明「DECISIONS #69 ＋ 验收④批量 5 条的 3 倍余量」
满           ⇒ RequestQueueFullError（red），点名容量/在队条数/哪一条；**不丢、不合并、不顶掉队里的**
```

## 二 · 我复跑得到的读数

| 项 | 读数 |
|---|---|
| 串行 | A end＝1795503082129 ＜ B start＝1795503082185；两条请求 drained 区间不重叠 |
| 同刻稳定 | 同 roundAt 两次运行顺序一致（`queue.md` ③） |
| 批量 | 一次入队 5 个 ⇒ 按序跑完 5 个，`dropped=0`（`batch.md` ④） |
| 不用 signal.at | 构造 signal.at 很旧、roundAt 很新 ⇒ 排序只看 roundAt（`neg.md` ⑤） |
| 满队列 | 第 17 条 ⇒ `RequestQueueFullError`，`pending=16 after=16 dropped=0 full=1`（⑥d/e） |
| 零定时器 | `setTimeout/setInterval/setImmediate` 三件各 0 处（⑧a） |
| 不读钟 | `main.ts` 与队列两件 `Date.now`／`clock.now` 各 0（⑧b） |

**满队列的报错原文**（值得留档）：
```
[request-queue] 队列满（red）：容量 16……现在队里已有 16 条没跑 ⇒ 拒收第 17 条请求（roundAt=999）；
不丢、不合并、不顶掉队里的（要想继续请先把队抽干）
```

## 三 · 门禁（我自己跑）

```
tsc exit=0 ／ LAYERS PASS ／ ROUTES PASS 38/38
```

## 一句话

**时序现在由"请求入队的先后 + roundAt 升序"保证；队列满了会红，不会悄悄吃掉她的一段经历。**
