# 整个软件代码图（生成物）

由 `node app/scripts/build-code-map.mjs` 生成；不要手改本目录。

## 打开

双击 `index.html`（离线，无 CDN/网络请求）。

## 图怎么读

- **层总图**：core / adapters / cli / scripts / desktop / ui / data / prompts；跨层边是 import 聚合。
- **点层**：看该层文件（最多 160 个，其余用搜索）；点文件看函数、import、exports。
- **点函数**：看预生成的 statement-level CFG（关键函数：runTurnRound、postTurnWork、charter-runtime.start、judgeContinuationSegment、runBeliefRound、mergePreviousPeriods、packIntoChain）。
- **橙色**：真实一轮日志里走过的文件（当前使用 _tmp/rm-cut-serve.log）。
- **搜索**：文件、函数、路由。

## 覆盖

app/src、app/scripts、product/desktop、product/ui、app/data、prompts；构建产物与第三方只画边界。

## 盲区（如实）

- 动态装配/字符串调用/插件加载：静态图只画能唯一解析的调用；未解析的不画假边。
- CFG 是 statement-level 基本块，不是编译器级优化 CFG；只对关键函数预生成。
- 运行高亮只按日志模式映射到文件，不到具体分支。
