# 计划：记忆 V2 覆盖版落地（2026-12-01）

> 设计唯一权威：`docs/memory-v2.md`（覆盖版，元器件级）。本文只排工，不重新设计。
> 目标：把设计落到代码；每批 `tsc 0`；集成批 `gate PASS`；旧数据不迁移、直接作废。
> 真机核验由我本人做，**不允许 swarm 碰产品/浏览器/真实档案**。

## 零、复用纪律（最高优先）

- **已有内容直接用，不从头写。**
- 能改现有文件就改现有文件；新文件只做**薄适配**（调已有函数／把纯逻辑抽出来），**不复制已有实现**。
- 明确复用：`blockchain`（块链）、`record`／`memory-record-file`（输入行）、`daypart-close-tidy`／`tidy-run`（整理钩子）、`recall-window`（开窗）、`recall-hits`（次数）、`expectation-wire`／`creed-*`（期待/信念）、`memory-score`（权重）、`ui-api`（接线）、`steer`（插队）。
- **禁止**：另起一套存储／链／回忆／提示词；复制旧实现改个名；为了“看起来新”而新建整条链。
- 新增文件必须在报告里写清「为什么不能改现有」；reviewer 抽查重复实现。

## 一、范围

**做**：`app/src/core/memory/**`（pack/forget/merge/belief/expectation/recall）、对应 `adapters`、
`app/data` 新数据件、`app/scripts/check-memory-*`、`gate.mjs` 步骤与既有断言的形状更新、`ui-api` 接线。

**不做**：提示词展示层（卡片 `t-mwzy6h11-ya3thm`）、UI、多档案、找人、旧数据迁移、
`build-product`、真机/浏览器、产品数据。

## 二、数据政策

- 旧 `product/archives/**`、`app/runtime/**`、v6/v7 库：**不读、不迁移、不转换**，保留在盘上不删。
- 新格式从空开始；测试只用 `_tmp` 夹具。
- 真机核验用**新档案**（必要时 `--fresh` 只对测试目录），旧档案不动。
- `docs/memory-v2.md` §4 的默认值先按此实现，所有者后续可改数据件。

## 三、批次与依赖

```
T1 输入行+打包+区块v8+索引
   ├─▶ T2 阶段遗忘 + 周期合并
   ├─▶ T3 信念 + 期待链
   │      └─▶ T4 回忆（涌现/再记忆/链）
   └──────────────┴─▶ T5 集成（ui-api/tidy/serve/gate）
                         ├─▶ T6 独立复核
                         └─▶ T7 debugger（只在红/卡住时动手）
```

- T1 先做；T2/T3 可并行；T4 依赖 T1+T3；T5 依赖 T2+T3+T4；T6 依赖 T5；T7 依赖 T6。
- 一个 swarm run 承载全部任务；同 run 内并行的写域互不重叠。

## 四、任务表（swarm）

| id | role | 内容 | 主要 writes | 验收 |
|---|---|---|---|---|
| `t1-source-pack` | builder | 输入行带时刻；时段收尾打包成区块 v8（level/mergedFrom）；哈希链追加；`memory-index` 可变索引（挂桩/情绪/标记/次数/链引用）；旧 records 格式作废 | `core/memory/{record,pack,index-store,topic-store,blockchain}.ts`、`adapters/{memory-record-file,pack-wire,memory-index-file,topic-store-file}.ts`、`app/data/{topic-store-schema,topic-store-file,memory-index}.json`、`scripts/check-memory-pack.mjs`、`scripts/check-memory-record*.mjs` | 自检 + `tsc --noEmit` |
| `t2-forget-merge` | builder | 5天/30天阶段遗忘；Like 只影响展示/遗忘；周期收尾合并（时段→天→周→月→年，新区块、内容拼接、原块保留） | `core/memory/{forget-stages,merge}.ts`、`adapters/merge-wire.ts`、`app/data/forget-stages.json`、`scripts/check-memory-forget-merge.mjs` | 自检 + `tsc --noEmit` |
| `t3-belief-expectation` | builder | 信念门（代码）→模型汇总（输入：内容/情绪/标记/次数/期待链）；替换留痕；期待段点=事件、整理者判、30天整链废弃、闭合=信念请求条件+完整挂桩 | `core/memory/{belief,expectation-chain}.ts`、`adapters/{belief-wire,expectation-chain-wire,expectation-wire}.ts`、`app/data/belief-params.json`、`scripts/check-memory-belief-expectation.mjs` | 自检 + `tsc --noEmit` |
| `t4-recall` | builder | 主动检索保留；涌现三定位（条目/链式/段点）；被回忆只追加原文并带 `originRef`；串链；回忆只连线（加分废止，次数保留） | `core/memory/{recall-emergence,recall-window}.ts`、`adapters/recall-hits-file.ts`、`app/data/recall-emergence.json`、`scripts/check-memory-emergence.mjs` | 自检 + `tsc --noEmit` |
| `t5-integration` | builder | `ui-api`/tidy/serve 接线；gate 步骤改造（S9/S10/S11/S13/S14/S15/S16/S18/S20/S21；S22 旧数据升级退役或改 v8）；新增 S23 pack／S24 forget-merge／S25 belief-expectation／S26 emergence／S27 全链 E2E；负控同步 | `adapters/{ui-api,ui-api-wired}.ts`、`core/memory/{daypart-close-tidy,tidy-run}.ts`、`cli/serve.ts`、`scripts/gate.mjs`、`scripts/check-memory-*.mjs`、`scripts/h311-topic-store-check.mjs`（S18 断言在这里）、`scripts/check-memory-v2-e2e.mjs` | `tsc` 全量 0 ＋ `gate` 末行 `GATE PASS` |
| `t6-review` | reviewer | 独立复核：自己跑 tsc/gate/自检；读 diff；对设计逐条；失败退回 | `_tmp/review-memory-v2/` | 通过或退回 |
| `t7-debugger` | debugger | 只在 T5/T6 红或任务卡住时介入：取证→根因→最小修复→复跑；**不许放宽断言**；修不了就写 BLOCKED | 修在出错任务的写域内 | tsc + gate + 对应自检 |

## 五、并行约定（写进每个任务）

- Node：`./product/desktop/runtime/node.exe`（node 不在 PATH）。
- 并行任务只跑 `tsc --noEmit`（`tsc.js -p app/tsconfig.build.json --noEmit`），**不要 emit**，避免并发写 `app/dist`；T5 才跑完整 tsc + gate。
- T1–T4 **不跑 gate**（S4 会调云端模型且与 `_tmp` 冲突）；只跑各自 `check-memory-*`。
- **不 `git commit` / 不 `git push`**；改完留工作区，由我统一提交。
- **不跑 `build-product`、不起产品/浏览器、不读真实档案**；真机是我这边的事。
- 不碰 `product/**`、`product/archives/**`、`app/runtime/**`。
- 卡住：写 `_tmp/<task>/BLOCKED.md`（现象/已试/判据/需要什么），在报告里点名；不假装完成。
- 判据必须能红（负控制）；**不许为变绿放宽断言**。

## 六、门禁改造要点（T5）

- S9 链：块形状 v8（level/mergedFrom）；断链/篡改仍必红。
- S10 剧本：新记录格式；S16 E2E 同步。
- S11 读法：展示层不在本单，但块头读取要兼容 v8；不新增展示口径。
- S13/S15 开窗：条目字段走索引；块键/预算断言保留。
- S14 评分：删「被想起加分」；保留情绪/词元/挂桩权重；E2E 断言同步。
- S18 话题库：v8；**S18 的断言在 `app/scripts/h311-topic-store-check.mjs`（不在 `check-memory-*` 命名下）⇒ 归 T5 写域**；S22 旧 v6→v7 升级**退役或改 v8**（旧数据作废）。
- S20/S21：整理链形状同步。
- 新增：S23 pack／S24 forget-merge／S25 belief-expectation／S26 emergence／S27 全链。
- 负控 NC 对应新增/删除，`--neg-control` 必须全 ok。

**必接清单（不是只做纯函数，S24/S26 直调不算接上）**

- **R9–R11 遗忘**：必须接进**产品读路径**（`buildPromptLogBlock`／`recall-window` 的条目投影），
  按索引的 `peg`／`like`／`fullPeg` 与 5/30 天判档；不能只在 `check-memory-forget-merge.mjs` 里调 `applyForget`。
- **R16 合并**：必须在**周期收尾**被调用（`daypart-close-tidy`／`turn.post` 或等价钩子），不能只有 `merge-wire.ts` 没人 import。
- **S27 全链**：必须走**产品路径**（`ui-api`／tidy 钩子）或至少断言产品调用点存在；不能只直调纯函数。
- **自查**：`grep -rn "applyForget\\|mergeBlocks" app/src` 必须出现**产品调用点**（非自身模块、非自检脚本）。

## 七、真机核验（我本人，T6 通过后）

1. `build-product`（新档案；旧档案不动）。
2. 启动，聊几轮：`records` 带时刻、`topic-store` 出 v8 块、索引有挂桩。
3. 读：块头/链、挂桩、5天/30天（用 dev clock 前推）、合并块（周期收尾）、信念/期待、主动回忆+涌现+再记忆。
4. 全程只认读数（文件/接口），不靠“我觉得”。

## 八、风险

- 并行写冲突：靠 write scopes + 顺序依赖。
- 旧断言多：S9/S10/S11/S13/S14/S15/S16/S18/S20/S21/S22 都要改；T5 是最重的一批。
- 旧数据作废：不迁移，任何“读旧库”的断言要么改夹具、要么退役。
- gate S4 会调云端模型（成本/网络）；T5 跑一次即可，失败重跑要说明。
