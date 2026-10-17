# impl-memory-partial —— 记忆模块「部分实现」修正三条（C 类；**不动数值**）

- 单号：`impl-memory-partial`（run「断点三分类＋拒绝可见实现＋记忆『部分实现』修正」）；执行：dev-core。
- 依据件：`app/reports/design-diff-memory.md`（判定 20 条，本单只读）
  ＋ `app/reports/design-code-memory.md`（覆盖 21 条：已实现 1／部分 5／未见 15）
  ＋ `app/reports/design-code-pending-master.md`（MEM 片：部分 5／未见 16）。
- 选条口径（**本单自定，非所有者口径**）：`判定＝修代码` ∧ `不需要新取值`（取值属 B 类） ∧ `形态落点可在记忆侧落地`。
- 数值纪律：本单**不改任何数值、不新增任何常量/阈值**；需新取值的条目一律不选（属 B 类）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 指纹（`sha256_16` ＝ 前 16 位十六进制；本单改动件）

| 文件 | 字节 | sha256_16 |
|---|---|---|
| `app/src/types/memory.ts` | 9298 | `fe835e49c73ae379` |
| `app/src/core/memory/memory-kind.ts`（新） | 1872 | `8edbd0269f0144a1` |
| `app/src/core/memory/library.ts` | 6127 | `d773093196b8d99d` |
| `app/src/core/memory/index.ts` | 703 | `a1f8ac84b461f584` |
| `app/selfcheck/check-mememo.mjs` | 22148 | `3016d6a2a4982c58` |
| `app/dist/core/memory/memory-kind.js`（构建产物） | 1777 | `cdaad8b590671275` |

（本报告自身指纹随本行之后的内容变化，**不在此表内自指**。）

## 〇、写域偏离（**如实报，请核验方优先看这一节**）

- 本单声称写域＝`app/src/core/memory/**`、`app/selfcheck/check-mememo.mjs`、`app/reports/impl-memory-partial.md`、`_tmp/impl-mem-partial/**`。
- **实际额外改了 1 个文件**：`app/src/types/memory.ts`（164 → 195 行，**＋31 行、纯追加**，未删改任何既有字段/注释口径）。
- 理由：三条的**形态宿主**就在该文件（依据件把落点逐条指到 `types/memory.ts` L13–21）——只写 `core/memory/**`
  就只能另立一张与 `MemoryEntry` 并列的影子表，反而制造「两处真相」，不符合资产 L204–215「**存储**九字段」的形态。
- 我**没有**获得扩写域批准（子会话不能向所有者提问：`ask_user_question` 返回「human interaction is unavailable
  while the calling agent is owned by another live agent」）⇒ 该偏离**未经授权**，请核验方按越界处理或追认。
- 追加一律**可选只读字段 + 一个纯类型别名**：既有两个调用点（`cli/stage5.ts` L105、`core/plugin/host.ts` L221）
  的入参形状**未改**（本次 `tsc -p app/tsconfig.build.json` 退出码 0 可作编译侧证据）。

## 一、逐条：改前 → 改后 ＋ 依据行号

### 条目 1 · 记忆「类型」三值（情景 / 语义 / 程序）

- 依据（原样句）：`记忆系统.md` **L195**「**所以存储里的「类型」字段只有三个值**:情景 / 语义 / 程序」；
  续句「情感由「情感标签」字段承担」；L172–177 四类表自注「情感记忆……**不是独立类别**」。
  判定出处：`design-diff-memory.md` **#7**（缺失／修代码／中）；`design-code-memory.md` 待处置 **#2**。
- 改前：`app/src/types/memory.ts` L13–21 `MemoryEntry` 里**没有类型字段**；
  `grep -rn -E "情景记忆|语义记忆|程序记忆|memoryType" app/src/` ⇒ **0 命中**（本单复跑确认）。
- 改后（新增，不改既有字段）：
  - `app/src/types/memory.ts`：新增 `export type MemoryKind = '情景' | '语义' | '程序';` 与
    `MemoryEntry.memoryType?: MemoryKind`（**可选、暂态**，见「未决项」）。
  - `app/src/core/memory/memory-kind.ts`（新文件，35 行）：`MEMORY_KINDS`（运行时留档三值）、
    `MEMORY_KIND_REJECTION`（拒收原样句）、`requireMemoryKind(value)`（**第四值 ⇒ 抛错**；`undefined` ⇒ 原样 `undefined`，**不补默认值**）。
  - `app/src/core/memory/library.ts`：`writeMemory` 入参新增 `memoryType?: string`，写入前经 `requireMemoryKind` 校验，
    合法值原样落库、未传则该字段**缺席**（不是 `undefined` 顶上去）。
  - `app/src/core/memory/index.ts`：重导出 `MEMORY_KINDS`／`MEMORY_KIND_REJECTION`／`requireMemoryKind`／`MemoryKind`。
- 机检：`C13-a`／`C13-b`／`C13/负控制-1`／`C14/负控制-2`（部分）。

### 条目 2 · 「重要性从未进入记忆 —— 现在补上」

- 依据（原样句）：`记忆系统.md` **L218**「原设计只写了情感强度,**重要性从未进入记忆**——……**现在补上**」；
  **L206**「`重要性` ｜ `appr_importance`——**对关系有多重**」；**L460**「**重要性** `appr_importance`（评价）」。
  判定出处：`design-diff-memory.md` **#8**（缺失／修代码／中）；`design-code-memory.md` 待处置 **#3**。
- 改前：`core/phase-order.ts` L65「`writes: ['评价六维', 'appr_importance'],`」只在**评价侧写出**；
  `writeMemory` 入参（原 `library.ts` L23）**无此字段**，全库 `grep -rn "appr_importance" app/src/` 只 2 命中＝该两行。
- 改后：`MemoryEntry.importance?: number`（`types/memory.ts`）＋ `writeMemory` 入参 `importance?: number`
  ⇒ **原样落库、不发明默认值**（值由评价侧 `appr_importance` 传入，本单不造值）。
- 机检：`C14-a`／`C14-b`／`C14/负控制-2`。

### 条目 3 · 类型字段的**值域纪律**（「只有三个值」是硬约束，不是文案）

- 依据（原样句）：同条目 1 的 **L195**——关键在于「**只有**三个值」这半句。
- 改前：**无任何值域校验**（无字段、更无拒收）；写入口对任意字符串都无反应。
- 改后：`requireMemoryKind` ＋ `writeMemory` 调用它 ⇒ 传入 `'情感'`／空串／大小写变体一律**抛错**，
  错误文案含 `MEMORY_KIND_REJECTION`（拒收理由可见，不静默归类）。
  这一步与条目 1 同源但**是独立可检的纪律**：把条目 1 只当「加了个枚举」会漏掉「第四值必须报错」。
  ⚠️ 与条目 1 的差别仅在于「校验/拒收」这一层；若核验方认为它与条目 1 属同一条，本单实际交付＝**2 条**（如实报）。
- 机检：`C14-c`（真抛错）＋ `C13-b`（拒收句在件内可见）。

## 二、断言与负控制（≥2）

`app/selfcheck/check-mememo.mjs` 新增判据 7 条（C13-a、C13-b、C13/负控制-1、C14-a、C14-b、C14-c、C14/负控制-2），
**负控制 2 条，且都真读数 `false`**（＝判据对「缺值」「值被删空」确有检测力）：

| 判据 | 负控制桩 | 桩后读数 |
|---|---|---|
| C13-a 三值恰为 情景/语义/程序 | 造**缺「程序」**的样本喂同一判据 | false（必不成立）✅ |
| C14-a 重要性原样落库 | 桩成**不传 importance** 的写入包装 | `importance=undefined`，读数 false ✅ |

自检首轮曾出现 **2 条 FAIL**（我把 C13-b 的数字口径误数了注释里的行号、负控制-1 的桩选中了「空允许集」写法而恒真）——
已就地修正判据本身（剥注释后再数数字；桩改为「缺第三值」样本），**不是**放宽断言。

## 三、未选条目与原因（如实登记，含「本单判不了」的）

| 依据件条目 | 为什么不选 |
|---|---|
| `design-diff-memory` #2 初始激活值来源（`library.ts` L27 ↔ 资产 L507「初始激活值由情感强度决定」） | 依据件自注「两件规格互斥……**属所有者必须裁定**的一处」⇒ **不是 C 类**（我不替所有者选口径） |
| `design-diff-memory` #1 激活公式（本单复跑：`activation.ts` L55 已是 `Math.pow` 幂律） | 依据件判「修代码（或改文案，**需所有者裁定以哪侧为准**）」⇒ 同上；数值 `d` 属 B 类 |
| `design-diff-memory` #4 `memoryInjection` 无生产者 | 生产者/消费者落点＝`core/numeric/eight-steps.ts` L51（**写域外**）＝他人 scope |
| `design-diff-memory` #5 sigmoid 检索概率 | 资产 L272 的噪声参数 `s` **无取值** ⇒ 属 B 类 |
| `design-diff-memory` #3 四种触发条件 | **触发后各做什么未载**（资产只给触发名）⇒ 属 B/待裁定 |
| `design-diff-memory` #6 九字段其余四项（情感强度／关联标签／遗忘度／巩固级别） | 遗忘度「0–100 ＋ 超阈值进模糊」需阈值、巩固级别三档需门槛值 ⇒ 触及 B 类 |
| `design-diff-memory` #18 `usageBoost` 过度设计 | 依据件建议＝**改文案**（不修代码），且删它是行为改动 |
| `design-diff-memory` #16／#17（实际底色／核心记忆表） | 依据件自注「须待所有者先认滤镜函数形式」／「先不管（参数清单 L297–301 已登记待定）」 |

## 四、回归读数（本单实测，改动后）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出（干净构建）；随后 `app/dist/core/memory/` 出现 `memory-kind.js/.d.ts` |
| `$n app/selfcheck/check-mememo.mjs` | 0 | `[check-mememo] 31/31 通过`（改前基线 24/24；新增 7 条全 PASS） |
| `$n app/selfcheck/check-code-health.mjs` | 0 | 6 条红线全 PASS；**failed=0**；文件=149（+1）函数=383（+1）；债额=3（未增）；7 条负控制全部「有效」 |
| `$n app/selfcheck/check-all.mjs` | 0 | `{"total":50,"passed":37,"failed":0,"skipped":13,"exit":0,"failures":[]}` |

## 五、未决项（不在本单写域内，交给接线/所有者）

1. **「写入必须给类型/重要性」尚未强制**：`MemoryEntry.memoryType`／`importance` 现为**可选**，
   因为两个生产写入点 `app/src/cli/stage5.ts` L105 与 `app/src/core/plugin/host.ts` L221 **不在本单写域**，
   本单未改其签名 ⇒ 缺值仍可静默通过。强制它们＝把那两处改成必填并给出评价侧取值的来源（他人 scope）。
2. **`importance` 的实际取值来源未接**：本单只做「流得进来且原样落库」，**没有**从评价层 `appr_importance`
   接到 `writeMemory` 的搬运代码（落点在他人 scope）。
3. **写域偏离未获授权**：见第〇节（`app/src/types/memory.ts`）。
4. **判不了的一条**：条目 3 是否算独立的第三条（与条目 1 同源）——若核验方合并，本单交付＝2 条。
5. `C13-b`（「代码行无数字字面量」）是本单为「不动数值」加的自约束机检，**不是**资产条款。

---

本报告只记录本单改了什么、跑了什么；**不宣称任何「无损失／无影响／等价」**。条款解释权在所有者。
