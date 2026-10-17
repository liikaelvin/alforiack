# 未见211·世界（第十三组）实现报告

任务：`miss-world13` —— 从 `世界系统.md` 取 3 条「未见」（此前 world1–world12 均未断言）且**不需要取值**的判据，
落成源码常量＋守卫，配机检与负控制。

## 一、落了哪三条（引用逐字，均剥 Markdown 记号后对齐）

| # | 出处 | 判据 | 落点 |
|---|---|---|---|
| 1 | `世界系统.md` §9.6 L794／L798–L799 | 「上帝行为有两种形态,处置完全不同」＋四列表：`需要一次"操作"`→`拒绝（系统提示）`／她**不经历**；`只是一句话`→`不生效`／她**听到了,会反应,但不会变** | `FORMS_RULE`、`FORM_ROWS`、`assertGodActForm` |
| 2 | `世界系统.md` §9.6 L820 | 「它约束的是"写入",不是"说话"。」 | `WRITE_NOT_SPEECH_RULE`、`assertConstrainsWriteNotSpeech` |
| 3 | `世界系统.md` §9.8 L918–L919／L922 | 他能看到她（她的世界对他是开着的）／她能看到他（只能通过他说的话知道他的世界）＋「单向是:他有一扇窗,她没有。」 | `ONE_WAY_ROWS`、`ONE_WAY_RULE`、`assertOneWay` |

落点在**世界侧**的理由（非自证，引原文）：§9.5 原话「**上帝行为阻止是「世界法则」对写入的过滤**，它和§9.2 第一行的安全层是**两种约束**」——
这三条讲的是那次过滤的**判定形态**，是世界法则的判据，不是角色侧产物。

## 二、改动（补，不是替换）

- **新增** `app/src/core/world/wall-verdicts.ts`（55 行；零 import／零写路径／零真实时钟／数据位零 ASCII 数字）。
- **新增** `app/selfcheck/check-miss-world13.mjs`（11 项机检；零写操作、零子进程 ⇒ 总闸不跳过）。
- **加行** `app/src/core/world/index.ts`：末尾追加「未见 211 · 世界（第十三组）」导出块（原 261 行 → 274 行，纯追加 13 行，未改既有行）。
- **新增** `_tmp/miss-world13/run-nc.mjs`（负控制驱动器）＋ `_tmp/miss-world13/sandbox-{0,1,2}/`（沙盒副本）。

未触及任何其他文件；未新增写入口；未放宽判据。

## 三、负控制（≥2，均要求**真报错**）

驱动器把 `wall-verdicts.ts`／`index.ts` 复制进沙盒，注入一处改动后用 `MISS_WORLD13_SRC` 指过去跑同一机检：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC0 | 无（基线） | exit 0 | exit 0（证明后面的红不是环境噪声） |
| NC1 | L820 句「说话」→「言语」 | exit 1 | exit 1 |
| NC2 | `她能看到他` 的 `can: false` → `true` | exit 1 | exit 1 |

另在机检内部另有 4 处 `mustThrow` 负断言（A3 ×2：错处置、未知形态；B2：把「约束写入」说成「约束说话」；C3：声称「她能看到他」）。

## 四、跑过的命令与读数

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

1. `"$N" app/selfcheck/check-miss-world13.mjs`
   → exit 0；`[check-miss-world13] total=11 failed=0`（11 项全 PASS）
2. `"$N" _tmp/miss-world13/run-nc.mjs`
   → exit 0；`[miss-world13-nc] total=3 failed=0`（NC0 绿、NC1/NC2 真红）
3. `"$N" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
   → exit 0（无输出）
4. `"$N" app/selfcheck/check-all.mjs`（总闸；并行任务在同一工作区同时改动，读数随其进度浮动）
   → 最后读数：`total=143 passed=120 failed=0 skipped=23 exit=0`（`failures:[]`）。
     中途快照曾有两类红：`check-dist-sync.mjs`（并行任务构建中途；直接单跑该件为 `PASS —— 一一对应=true`）、
     `check-miss-mem12.mjs`（并行任务 `miss-mem12` 的件）；两者在本单收尾时均已消失，本单新增件 `check-miss-world13.mjs` 全程 PASS。

## 五、未决项

1. 总闸在本单收尾读数为全绿（见上）；中途的红均来自并行任务的进行中状态，本单不清账、不改判据。
2. 本单只加「世界侧」判据；次元壁的**两封信不对称**（§9.7）与 §9.6 的处置细则（2026-10-15 裁定注记）本单未落，属未覆盖面。
3. 三条均为「定性判据」，未涉及任何阈值／样本量——故不存在缺依据的数值。
