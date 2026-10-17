# 未见211·世界（第十六组）实现报告

任务：`miss-world16` —— 从 `世界系统.md` 取 3 条「未见」（既有 `app/src` 行号引用与判据文本均未覆盖）且**不需要取值**的判据，
落成源码常量＋守卫，配机检与负控制。只改 world 侧。

## 一、落了哪三条（引用逐字，剥 Markdown 记号后对齐）

| # | 出处 | 判据 | 落点 |
|---|---|---|---|
| 1 | `世界系统.md` §3.1 L329 | 「所以世界是一个纯函数」 | `WORLD_IS_PURE_FUNCTION_RULE`、`assertWorldIsPureFunction` |
| 2 | `世界系统.md` §5.1.2 L443 | 「随机事件每小时独立由种子抽取。池子从预设池里取。」 | `RANDOM_EVENT_FROM_SEED_RULE`、`assertRandomEventFromSeed` |
| 3 | `世界系统.md` §9.7 甲 L835 | 「不是"我禁止你",是"你越过了这条线"」 | `STANCE_NOT_PROHIBITION_RULE`、`assertStanceNotProhibition` |

### 条一 §3.1 L329：世界是一个纯函数（不记调用）

主表 `app/reports/design-code-pending-master.md` L74（WS 片）内 `L327~L335︱P｜§3.1 tick 是缓存刷新`：本单取该段内的 **L329**，
落在 `WORLD_IS_PURE_FUNCTION_RULE`，守卫拒斥「按调用顺序」「记住上次的结果」两种把世界写成有记忆的说法。
该条**不需取值**：判据是形态（纯函数），不涉及任何阈值／样本量。

### 条二 §5.1.2 L443：随机事件独立由种子抽取

同一主表行 `app/reports/design-code-pending-master.md` L74 内 `L442~L446` 段（`§5.1.2 随机事件每小时独立抽取`）：本单取 **L443**，
落在 `RANDOM_EVENT_FROM_SEED_RULE`，守卫拒斥「按调用顺序」「每次调用重新抽」。
该条**不需取值**：`约 5%/小时` 那句在 L446 代码块内，本单**未引用、未落成常量**（不取概率值）。

### 条三 §9.7 甲 L835：给用户那封的立场不是「我禁止你」

同一主表行 `app/reports/design-code-pending-master.md` L74 内 `L835~L851` 段（`§9.7 乙` 相邻的「甲·给用户的」行）：本单取 **L835**，
落在 `STANCE_NOT_PROHIBITION_RULE`，守卫拒斥让系统对用户说「我禁止你」。
该条**不需取值**：判据是措辞立场，无数字。

**「未见」怎么查的（不是自称）**：`_tmp/miss-world16/find-candidates.mjs` 扫 `app/src/**/*.ts`（剔 `node_modules`／`dist`）取**已占用的行号集**
（`L\d{2,4}` 与 `:\d{2,4}` 两种写法，共 **709** 个号），并要求所引判据文本在 `app/src` 全文里逐字不存在：

```
$n _tmp/miss-world16/find-candidates.mjs
usedCount=709 candidates=64

grep -rl --include=*.ts '所以世界是一个纯函数' app/src                       （无命中）
grep -rl --include=*.ts '随机事件每小时独立由种子抽取。池子从预设池里取。' app/src   （无命中）
grep -rl --include=*.ts '我禁止你' app/src                                  （无命中）
grep -rl --include=*.ts '你越过了这条线' app/src                            （无命中）
```

329／443／835 三个号也都不在 709 个已占号集内（`grep -rE "L329([^0-9]|$)" app/src` 等三条各 **0** 命中）。
机检 D4 另把这三条判据文本对 `app/src`（342 件、剔本件）重扫一次，要求**零出现**。

**另有一处锚，不是我自封的**：`check-master-anchor.mjs` 会把本报告每个 `### ` 小节拿去核主表，上面三条各自带主表行锚（L74）＋片锚（WS L…段）。

## 二、改动（补，不是替换）

- **新增** `app/src/core/world/miss-world16.ts`（**45 行**；零 import／零写路径／零真实时钟／数据位零 ASCII 数字／零阈值零样本量）。
- **新增** `app/selfcheck/check-miss-world16.mjs`（**124 行**；10 项机检；零写操作、零子进程 ⇒ 总闸不跳过）。
- **加行** `app/src/core/world/index.ts`：末尾追加「未见 211 · 世界（第十六组）」导出块（文件现 **309 行**；追加 **13 行**，纯加行、未改既有行）。
- **新增** `_tmp/miss-world16/run-nc.mjs`（负控制驱动器，57 行）＋ `_tmp/miss-world16/sandbox-{NC0..NC3}/`（沙盒副本，驱动器自动重建）。
- **新增** `_tmp/miss-world16/find-candidates.mjs`／`_tmp/miss-world16/anchor-probe.mjs`／`_tmp/miss-world16/quotes.mjs`（选条探针，只读）。

未触及写域外任何文件；未新增写入口；未放宽任何既有判据；资产 `世界系统.md` 一字未动（只读引用）。

## 三、负控制（1 基线 + 3 注入，注入项要求**真报错**）

驱动器把 `miss-world16.ts`／`index.ts` 复制进沙盒，注入一处改动后用 `MISS_WORLD16_SRC` 指过去跑同一机检：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC0 | 无（基线） | exit 0 | exit 0（10/10） |
| NC1 | L329 常量「纯函数」→「状态机」 | exit 1 | exit 1（A1 红） |
| NC2 | A 守卫列表删「按调用顺序」 | exit 1 | exit 1（A2 红） |
| NC3 | C 守卫改判据（不再拦「我禁止你」） | exit 1 | exit 1（C2 红） |

机检内部另有 5 处 `mustThrow` 负断言（A2 ×2：按调用顺序／记住上次结果；B2 ×2：按调用顺序／每次调用重新抽；C2 ×1：系统说「我禁止你」），
三条正例各自要求原样返回。

## 四、跑过的命令与读数

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

| # | 命令 | 退出码 | 尾部读数 |
|---|---|---|---|
| 1 | `"$n" app/selfcheck/check-miss-world16.mjs` | 0 | `[check-miss-world16] total=10 failed=0` |
| 2 | `"$n" _tmp/miss-world16/run-nc.mjs` | 0 | `[miss-world16-nc] total=4 failed=0`（NC0 绿、NC1–NC3 真红） |
| 3 | `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出 |

## 五、指纹

| 文件 | 行数 | sha256 前 16 位 |
|---|---|---|
| `app/src/core/world/miss-world16.ts` | 45 | `58e5e2ad714a7374` |
| `app/selfcheck/check-miss-world16.mjs` | 124 | `579e0a97ab9ed534` |
| `_tmp/miss-world16/run-nc.mjs` | 57 | `552330051ef1c846` |
| `app/src/core/world/index.ts` | 309 | `6a43ba9ff66a9b03` |

## 六、未决／风险

1. **逐字引用随资产位移**：三条判据按行号 329／443／835 对齐；`世界系统.md` 若在**这些行之前**加行，机检 A1／B1／C1 会红（判据本身不失效，只是行号漂）。同批约束是「资产只许加行」，本条依此记录。
2. **主表行号同样会漂**：本报告三处主表锚写的是 `design-code-pending-master.md` L74；主表若增删行，`check-master-anchor` 的读数会变。
3. 本单**不宣称**任何「无影响／无损失」结论；上面读数是本单当场跑出来的观测值，跨单影响由核验方判定。
