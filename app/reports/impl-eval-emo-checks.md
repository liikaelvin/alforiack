# 落地报告：评价→情绪生产式与 P/N 算子**检查件**

- 检查件：`app/selfcheck/check-eval-emo.mjs`（自包含，单进程，无依赖）
- 被检规格：`app/reports/spec-eval-emo-derivation.md`（**不是**产品代码：本批只查形式，不改 `vad.ts`）
- 被检文件指纹：`sha256_16=e8daf91e9e66dfd7`（`app/selfcheck/check-eval-emo.mjs`；142 行）
- 规格指纹（脚本运行时自报）：`sha256_16=4c033161830d15ea`

## 1. 覆盖了几条（机检项）

**PASS 20 / FAIL 0 / SKIP 4**（`exit 0`）。按判据分组：

| 组 | 判据 | 机检内容 |
|---|---|---|
| ① | 特征闭包／不得跨轴混用 | 输入恰 9 特征、**无 `emo_` 量与记忆量**；`appr_` 六量齐备 |
| ② | 必要条件在场 | 8 维 `G_d` 非空且 ⊆ 特征集；**「低」列独立成组**；惊讶 F1「任意」不进 `G`；`a_other+a_self≡1`；归因一分二 |
| ③ | 门控恒等式 | **全 `G` 逐格击穿**（每维每个「高」列置 0、每个「低」列置 1）⇒ `gate=0` 且输出 `≤1e-9` |
| ④ | 值域＋钳制 | 网格 `128` 点 × 8 维 ∈ `[0,1]`；且**每维可达 >0**（防空真空样本） |
| ⑤ | 单调性 | 「高」列门控**单调不减**（8 维 × 各高列 × 网格）；「低」列是反号门控（置 1 ⇒ gate=0）；`clamp` 两边界 |
| ⑥ | 归一（P/N 权重和为 1） | `D₊(3)/D₋(4)/中性(1)` **互斥且并集＝八维**；`nrm` 在 `eᵢ≡1` 时恰 **1**；**分母为 0 ⇒ `undetermined`（不得返回数）**；`P,N∈[0,1]`、`|valence|≤1`、`ambivalence∈[0,1]`；`v≡P−N` |
| ⑦ | 不得跨轴混用 | P/N 分组只含价性分组维度（不接衰减分档）；`σ_k` 自变量是 `appr_controllability` 而非 `emo_` 量；规格六个判据锚点（J1–J6）与 §2.1 凸组合原文**在场** |

**单调性口径说明**：只断言「高」列（正门控）单调不减。「低」列按规格 §1.2 是 `(1−f)`，**必然随该分量下降**，把它塞进同一条单调断言会自相矛盾 —— 故拆成两条独立断言，非放宽。

## 2. 未实现几项（**系数未取值 ⇒ 只测形状**；一律**不填数**）

**4 项**（每条在运行时以 `SKIP` 行打印，**不记通过**）：

1. `cᵢ`(7 数) 未载 ⇒ **J4 锚点** `ambivalence>|valence|` **空跑为 SKIP**（`参数清单.md:121` `#11`）。
2. `W`(72 数)：只有**形状**（9×8）与符号约束已检，取值未载（`参数清单.md:101` `#3`）。
3. `b`(8 数) ＋ `τ_base/κ_τ/w_τ`(3 数)：未载（`#3`／`参数清单.md:103` `#5`）。
4. 情绪段**硬约束清单**（`量化层设计.md:429`）：`A2`＝必须所有者，**本单无权补**。

⇒ 本检查件**只测形状**：所有 `W`/`b`/`cᵢ` 均以**内存形状参数**注入（`evalDim(dim, f, W, b)`／`nrm(set, e, c)`），**没有写进任何数据文件**，也不新增写入口。

## 3. 负控制（≥2；**实跑，真报错**）

负控制**不写在注释里**：由被检文件自身的 `CHECK_EVAL_EMO_MUTANT` 钩子注入，`_tmp/chk-eval/nc.mjs` 起子进程跑**同一份脚本**并同时断言「exit=1」与「**该 NC 名下的那条 FAIL 原文出现**」（不只看退出码，避免碰巧非零）。

| NC | 突变 | 期望 | 实测 |
|---|---|---|---|
| NC1 | 某「高」列置 0 后门控不生效 | exit 1 ＋ `FAIL ③ gate=0 ⇒ 输出 ≤1e-9` | PASS |
| NC2 | 某维 `G_d` 清空 | exit 1 ＋ `FAIL ② 每维 G_d 非空且 ⊆ F` | PASS |
| NC3 | 输入混入 `emo_joy` | exit 1 ＋ `FAIL ① 输入恰 appr_ 六量、无跨轴` | PASS |

基线（不注入）：`exit=0`。⇒ `bad=0`，**3/3 负控制真的会报错**。

## 4. 复现命令（单进程、绝对 node）

```bash
N="C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe"
"$N" app/selfcheck/check-eval-emo.mjs      # exit 0，PASS=20 FAIL=0 SKIP=4
"$N" _tmp/chk-eval/nc.mjs                  # exit 0，3 对 NC 全 PASS
"$N" app/selfcheck/check-all.mjs --filter check-eval-emo   # exit 0，passed=1 failed=0
```

**总闸实测（本单原样读数，不修饰）**：`node app/selfcheck/check-all.mjs` ⇒ `exit 1`，
`total=55 passed=41 failed=1 skipped=13`，`failures=[{"file":"check-mem-three-quantities.mjs", ...}]`。
该失败**不在本单写域**（第 3 单的检件，抽样时其 `code` 在 `0/1/2/90` 之间变动 ⇒ 仍在写入中）。
本件对总闸的贡献已单独锁定：`--filter check-eval-emo` ⇒ `exit 0, passed=1, failed=0`（**本件被总闸真执行，未进 skipList**）。

## 5. 边界与未决

- **只写本检件**：写域＝`app/selfcheck/check-eval-emo.mjs`、`app/reports/impl-eval-emo-checks.md`、`_tmp/chk-eval/**`。**未改** `vad.ts`／规格文件／参数表；**未新增写入口**。
- **`check-all` 计数**：`total 53→55`（并行单也在加件）；本件不含 `child_process`／写操作，**被总闸纳入执行**（`--filter` 实测 `passed=1`）。`nc.mjs` 在 `_tmp/` 下**不进总闸**，故其 `spawnSync` 不触发跳过规则。
- **未决（须所有者/后续单）**：① `W`/`b`/`cᵢ`/`τ` 四组取值到位后，本件应把 J4 由 `SKIP` 升为**实检**（当前空跑**不得记通过**）；② 硬约束清单（`量化层设计.md:429`）到齐后应加第八组判据；③ 本件**只检规格形式**，`vad.ts` 的 `mass()` 是否落地 §2.1 凸组合**不在本单范围**。
