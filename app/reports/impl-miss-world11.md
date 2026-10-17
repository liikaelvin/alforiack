# impl-miss-world11 —— 未见 211 · 世界（第十一组）：三条未见的落点＋机检

> 单号：`miss-world11`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world11.mjs`、本件、`_tmp/miss-world11/**`｜**只改 world 侧**。
> 口径：只落**结构**（规则句／通路表／守卫），**不动任何数值**；资产未载处一律不落。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 件内指纹（`sha256`，末次落盘后复算，命令见 §4 末）：
> - `app/src/core/world/modulation-paths.ts` ＝ `cbde9de29745d4b87dc44ae46774a565b1cf24a94908ab8b4d201a5e5770fa30`（55 行，≤60）
> - `app/src/core/world/index.ts` ＝ `c8817e5fe387c61a95a2fa9287ded6df636d02ac64670eec561b9fd03b318b43`（230 → 245 行，**只追加**）
> - `app/selfcheck/check-miss-world11.mjs` ＝ `fef385945dbd21133cacdff55afbf4e6988d375bb721a8982bd0395aee1f069c`（15 条判据）
> - `_tmp/miss-world11/run-nc.mjs` ＝ `729afee28a7c10cfc7b24d003ff6269e607153437b1cf20989d61d536bf946ec`（5 例负控制）
> 本件**自身**的 sha256 **不内嵌**（自指必然变动）。

## 0 · 未见性核对（动手前检索，且先质疑一轮）

被否掉的候选（有落点／口径已过期，故不选）：

| 先被质疑的候选 | 检索 | 质疑结论 |
|---|---|---|
| `世界系统.md` §1.3 L70「世界更新挂在 tick 上,世界的读取挂在轮上」 | 读 §时间口径标注块 L936 | **不得作依据**：2026-10-16 裁定把它列入「与『所有时间严格与现实同步』冲突」清单（同块还点名 L63／L65／L77／L313／L327／L425／L443／L571–L574／L606／L642）⇒ **不选** |
| §4.1／§4.2 生活空间与外景 | `grep -rl 不细分位置 app/src` | **已有落点**：`living-space.ts`（第六组）／`outdoors.ts` ⇒ 不选 |
| §5.4 L503–L504「调制不在世界层产生,在感知层产生」 | `grep -n 调制不在世界层 app/src/core/world` | **已被引用**：`env-description.ts:10` 作为依据行 ⇒ 不算未见（尽管未成守卫）⇒ 不选 |
| §9.8「单向」精确含义 | `grep -rln 单向 app/src` | **已有落点**：`core/protection/user-write-channel.ts` ⇒ 不选 |
| `世界标签库.md` §三 十六格内容 | 承 `impl-miss-world10.md` §5 第 4 条 | 属**库正文**（内容），本批口径不落 ⇒ 不选 |

本单三条的未见性（检索在动手前；范围＝`app/src` ＋ `app/selfcheck`，排除本单新件）：

| 条 | 检索 | 动手前命中 |
|---|---|---|
| A §2.5「调倾向,不调值」 | `grep -rln "不是「值」"`／`"不产生情绪"` | **0／0** ⇒ 未见 |
| B §2.7 三条通路表 | `grep -rln "影响这次评价什么"` | **0** ⇒ 世界侧未见 |
| C §2.8「世界是中性的,意义由她赋予」＋§7.1.1「两样都要」 | `grep -rln "世界是中性的"`／`"两样都要"` | **0／0** ⇒ 未见 |

**如实申报（B 的一处近似）**：字段名 `percept_notice`／「记忆候选」在**记忆侧**已有落点（`app/src/core/memory/write-pipeline.ts:44`、`interface-edges.ts:24`，依据是 `记忆系统.md` L431／L503）。本单落的是**`世界系统.md` §2.7 那张「来源→通路→落点」三行表**，判据只断言三行与 L285–L287 逐字一致，**不断言**它与记忆侧那份的关系。

## 1 · 三条（资产条款＋行号 → 落点）

**A · `世界系统.md` §2.5 L230「天气调制的是「倾向」,不是「值」。」＋ L232–L233「它让某种情绪更容易发生,但不产生情绪。」／「改变的是敏感度和速率,不是结果。」**
落点 `modulation-paths.ts`：`TENDENCY_RULE`／`TENDENCY_DETAILS`（两句同序）／`assertTendencyNotValue`（落点≠「倾向」⇒ 真抛）／`assertNoEmotionProduced`（产出名含「情绪」⇒ 真抛）。**未落**：任何调制幅度、权重、敏感度数值（资产未载）。
**B · §2.7 L278–L287 三条通路（L280 通路图第二行；L285–L287 表三行；L297「没被注意到的事件不会进入记忆」）**
落点：`WORLD_PATHS`（三行：天气／时段→调制信号；事件→`percept_notice`→评价的输入＋记忆候选；潮汐／月相→环境描述→只进内容,不调制）／`EVENT_PATH_LINE`／`ATTENTION_MEMORY_RULE`／`pathOf`（表外来源 ⇒ 真抛）。**未落**：调制信号的具体量、评价算法。
**C · §2.8 L302「世界是中性的,意义由她赋予。」＋§7.1.1 L601–L602「一个只有调制的世界…两样都要。」**
落点：`NEUTRAL_RULE`／`BOTH_NEEDED`（两句同序）／`assertBothNeeded`（只写一侧 ⇒ 真抛）。
**一处「追加」而非「替换」**：`index.ts` 尾部**追加** 15 行导出（230 → 245），原有导出一字未改、未删。

## 2 · 断言 ＋ 负控制

机检件＝`app/selfcheck/check-miss-world11.mjs`（**零写操作／零子进程** ⇒ 总闸不跳过它；实测它**不在** skipList 里）。被测对象＝`modulation-paths.ts`（node 类型擦除直读源件）。15 条：A1–A4、B1–B5、C1–C3、D1–D3（D1 零 import／零写路径／零真实时钟；D2 桶导出；D3 数据位零 ASCII 数字）。

负控制（5 例，驱动器 `_tmp/miss-world11/run-nc.mjs`：拷源件进 `_tmp/miss-world11/sandbox-<N>/src/core/world/`，注入一处改动，用 `MISS_WORLD11_SRC` 重跑同一机检）：

| 例 | 注入 | 期望退出码 | 实测退出码／失败判据 |
|---|---|---|---|
| NC-0 | 不注入（正控制） | 0 | **0**／无 |
| NC-1 | 原则句「倾向／值」对调（只命中常量） | 1 | **1**／A1 |
| NC-2 | 事件行通路 `percept_notice` → `调制信号` | 1 | **1**／B2,B3 |
| NC-3 | 末句「两样都要」→「有一边就够了」 | 1 | **1**／C2 |
| NC-4 | 守卫放宽：`!a \|\| !b` → `!a && !b` | 1 | **1**／C3 |

**如实申报两点**：① NC-1 **不连带 A3** —— A3 的守卫按字面比较 `'倾向'`，改常量不改守卫；② NC-3 **不连带 C3** —— C3 的抛出文案是硬字面「只有一侧」，不读 `BOTH_NEEDED`，故另立 NC-4 专测守卫放宽（否则「改字面」与「放宽判据」两件事会被混成一件事）。

## 3 · 改了／追加了什么

- **补**（新件 1）：`app/src/core/world/modulation-paths.ts`（55 行，零 import、零数值、零写路径）。
- **追加**（1）：`app/src/core/world/index.ts` 导出块（§1 末）。
- **构建产物**：按全批约束「凡改 `app/src/**` 的单，末尾自己跑构建（不留窗口期）」，跑了**落盘构建**（`tsc.js -p app/tsconfig.build.json`，非 `--noEmit`），`app/dist/**` 由该命令整树重生（含 `core/world/modulation-paths.js` 等 293 源对应产物）。**如实申报**：该命令的写面**大于**本单写域清单（`app/dist/**` 未列入），依据是批次约束三与运行目标里给出的那条构建命令；若不落盘构建，新闸 `check-source-newer-than-dist` 会因本单新源件判 stale／missing（实测：构建前该闸 `stale=2；missing=1`，构建后 `stale=0；missing=0`）。
- **未改**：`app/src/core/world/**` 下既有任何件的字面／判据；**未新增写入口**（仍恰 5 条）；**未放宽任何既有判据**。

## 4 · 跑了什么（命令＋退出码＋尾部）

$n ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；均在工作区根执行。

| 命令 | 退出码 | 尾部 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-world11.mjs` | **0** | `[check-miss-world11] total=15 failed=0` |
| `"$n" _tmp/miss-world11/run-nc.mjs` | **0** | `OK NC-4 exit=1 失败判据=[C3]` / `[run-nc] cases=5 bad=0` |
| `"$n" .../tsc.js --noEmit -p app/tsconfig.build.json` | **0** | 无输出（先跑；首跑曾报 `modulation-paths.ts(49,3) TS2322`，已把 `fail()` 换成 `throw` 修掉） |
| `"$n" .../tsc.js -p app/tsconfig.build.json` | **0** | 无输出（落盘构建） |
| `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `源 .ts=293；stale=0；missing=0` / `PASS` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":134,"passed":111,"failed":0,"skipped":23,"exit":0,"failures":[]}`；本件不在 skipList ⇒ 已被总闸跑到并通过 |
| `test -s app/reports/impl-miss-world11.md` | **0** | 本件非空 |

指纹复算（末次落盘后执行，输出即 §首四值）：
```
"$n" -e "const{createHash}=require('crypto'),fs=require('fs');for(const f of ['app/src/core/world/modulation-paths.ts','app/src/core/world/index.ts','app/selfcheck/check-miss-world11.mjs','_tmp/miss-world11/run-nc.mjs']){const b=fs.readFileSync(f);console.log(createHash('sha256').update(b).digest('hex'),b.toString().split('\n').length-1,f)}"
```

## 5 · 未决项（不裁）

1. **A 的「敏感度和速率」不落数值**：资产只给「改变的是什么」，没给幅度／单位 ⇒ 本件只有形状与两个守卫，具体调制量**此处缺依据**。
2. **B 的落点列 L285「评价 / 基线 / 衰减 / 阈值 / 表达(A–E)」** 原样作字符串落；那一串里各件的口径归 A–E 各自的单，本件不裁。
3. **B 与记忆侧 `percept_notice`（`记忆系统.md` L503）的关系**：本单不断言两者是同一物、也不断言不同，交核验方。
4. **C 的「只有一侧」判定面＝布尔入参**＝**我方收窄口径**：资产是散文结论，未给判定表 ⇒ 只做「两侧都写了才算成立」这一条最弱形状，更宽的判读不做。
5. **落盘构建的写面**：见 §3 第三条，`app/dist/**` 由批次给定的构建命令重生；本单不裁「dist 与源此刻是否等价」，只报 `check-source-newer-than-dist` 的读数。
6. **总闸 total 由 131 → 134**：其中含并行单新增的机检件，本单只认领 `check-miss-world11.mjs` 一条。
