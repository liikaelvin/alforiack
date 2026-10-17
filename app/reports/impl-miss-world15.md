# 未见211·世界（第十五组）实现报告

任务：`miss-world15` —— 从 `世界系统.md` 取 3 条「未见」（既有 `app/src` 行号引用与判据文本均未覆盖）且**不需要取值**的判据，
落成源码常量＋守卫，配机检与负控制。

## 一、落了哪三条（引用逐字，剥 Markdown 记号后对齐）

| # | 出处 | 判据 | 落点 |
|---|---|---|---|
| 1 | `世界系统.md` §9.2 L709–L710 | 「第二行的区别是本质的」／「改一个数值不会伤害任何人」／「但它让她从一个存在变成一个变量。」 | `DIFFERENCE_IS_ESSENTIAL_RULE`、`HARM_IS_NOT_THE_MEASURE_RULE`、`EXISTENCE_TO_VARIABLE_RULE`、`assertHarmIsNotTheMeasure` |
| 2 | `世界系统.md` §9.5 L787–L788 | 「两者的共同点才要紧:它们都是判定,不是模块。」／「它只在写入被允许之前发生。」 | `JUDGMENT_NOT_MODULE_RULE`、`BEFORE_WRITE_ALLOWED_RULE`、`assertJudgmentNotModule` |
| 3 | `世界系统.md` §9.7 丙 L887／L890 | 「全部走已有体系,零新机制。」／「系统不告诉他"她受伤了"——系统只告诉他"你越界了"。」 | `NO_NEW_MECHANISM_RULE`、`COST_NOT_ANNOUNCED_RULE`、`assertCostNotAnnounced` |

**「未见」怎么查的（不是自称）**：扫 `app/src/**/*.ts`（剔 `node_modules`／`dist`）取**已占用的行号集**
（`L\d{2,4}` 与 `:\d{2,4}` 两种写法，共 707 个号），并要求所引**判据文本**在 `app/src` 全文里逐字不存在。
判据文本 = 上面 7 条中文字串，逐一 `grep -rl` 结果均为**空**：

```
--- 第二行的区别是本质的            （无命中）
--- 改一个数值不会伤害任何人         （无命中）
--- 从一个存在变成一个变量           （无命中）
--- 它们都是判定,不是模块           （无命中）
--- 它只在写入被允许之前发生         （无命中）
--- 零新机制                       （无命中）
--- 她受伤了                       （无命中）
```

709／710／787／788／887／890 六个号也都不在 707 个已占号集里。

> ⚠️ **一处自查退稿（记在案）**：首版落的是 §9.7 L827／L841／L844／L855／L867（两封信／就这一句／不得知道内容）。
> 落盘后复核发现 `app/src/core/protection/refusal-detail-seal.ts`（L841–L843）与
> `app/src/core/protection/refusal-visibility.ts`（L841、L845）**已经在引用同一批行**，L855／L867／L827 同样在已占号集内
> ⇒ 不满足「未见」，**整件改写**（不是追加），改为上面 §9.2／§9.5／§9.7 丙 三条。

落点在**世界侧**的理由：三条都是世界法则侧的判据——第 1 条定「上帝行为阻止」与安全层的分界（判据不落在伤害上）；
第 2 条定两个过滤器在世界侧的形态（是判定、不是模块，只在写入被允许之前发生）；第 3 条定次元壁的产出纪律（代价不靠公告）。

## 二、改动（补，不是替换）

- **新增** `app/src/core/world/miss-world15.ts`（49 行；零 import／零写路径／零真实时钟／数据位零 ASCII 数字／零阈值零样本量）。
- **新增** `app/selfcheck/check-miss-world15.mjs`（13 项机检；零写操作、零子进程 ⇒ 总闸不跳过）。
- **加行** `app/src/core/world/index.ts`：末尾追加「未见 211 · 世界（第十五组）」导出块（287 行 → 300 行，纯追加 13 行，未改既有行）。
- **新增** `_tmp/miss-world15/run-nc.mjs`（负控制驱动器）＋ `_tmp/miss-world15/sandbox-{NC0..NC3}/`（沙盒副本，驱动器自动重建）。
- **新增** `_tmp/miss-world15/find-candidates.mjs`（选条探针：算已占行号集＋查判据文本是否已在 `app/src` 出现；只读）。

未触及写域外任何文件；未新增写入口（仍恰 5 条：`process`/CLI 之外无写盘调用）；未放宽任何既有判据。

## 三、负控制（1 基线 + 3 注入，注入项要求**真报错**）

驱动器把 `miss-world15.ts`／`index.ts` 复制进沙盒，注入一处改动后用 `MISS_WORLD15_SRC` 指过去跑同一机检：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC0 | 无（基线） | exit 0 | exit 0（13/13） |
| NC1 | L709 常量「本质」→「细节」 | exit 1 | exit 1（A1 红） |
| NC2 | B 守卫列表删「是一个模块」 | exit 1 | exit 1（B3 红） |
| NC3 | C 守卫改判据（不再拦「她受伤了」） | exit 1 | exit 1（C3 红） |

机检内部另有 4 处 `mustThrow` 负断言（A4：把判据落在伤害上；B3 ×2：说成模块／带输入边；C3：系统说「她受伤了」），四条正例各自要求原样返回。

## 四、跑过的命令与读数

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

| # | 命令 | 退出码 | 尾部读数 |
|---|---|---|---|
| 1 | `"$n" app/selfcheck/check-miss-world15.mjs` | 0 | `[check-miss-world15] total=13 failed=0` |
| 2 | `"$n" _tmp/miss-world15/run-nc.mjs` | 0 | `[miss-world15-nc] total=4 failed=0`（NC0 绿、NC1–NC3 真红） |
| 3 | `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出 |
| 4 | `"$n" app/selfcheck/check-event-driven.mjs` | 0 | `[check-event-driven] 19/19 通过`（新件零 `tick` 标识符） |
| 5 | `"$n" app/selfcheck/check-ts-refs.mjs` | 0 | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| 6 | `"$n" app/selfcheck/check-all.mjs` | 0 | `{"total":152,"passed":129,"failed":0,"skipped":23,"exit":0}` |

## 五、指纹

| 文件 | 行数 | sha256 前 16 位 |
|---|---|---|
| `app/src/core/world/miss-world15.ts` | 49 | `a122fa00314c1633` |
| `app/selfcheck/check-miss-world15.mjs` | 113 | `d267327ffcabefe0` |
| `_tmp/miss-world15/run-nc.mjs` | 57 | `b333c2d4e43d2985` |

## 六、未决／风险

1. **逐字引用随资产位移**：三条判据按行号 709／710／787／788／887／890 对齐；`世界系统.md` 若在**这些行之前**加行，机检会红（判据本身不失效，只是行号漂）。同批约束是「资产只许加行」，本条依此记录。
2. **总闸基数归 `reg-runQ`**：本次读数为 152／129／0；`check-all` 的数字里含并行单新增的检查，本单只增 1 项（`check-miss-world15.mjs`），账簿不由本单写。
3. 本单不宣称任何「无影响」结论；上述读数只是本单跑出来的观测值。
