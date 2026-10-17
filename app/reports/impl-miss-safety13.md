# 未见211·安全/边界（第十三组）：三条结构实现（报告）

- 指纹口径：本件不写自指 SEAL；§六 逐件列 `sha256` 全值（当场复算，他方可独立重算比对）。
- 写域：`app/src/core/authority/**`、`app/selfcheck/check-miss-safety13.mjs`、`app/reports/impl-miss-safety13.md`、`_tmp/miss-safety13/**`。**域外未手改一字**（`app/dist/**` 由构建命令产出，非手改）。
- 依据：`理论总纲.md` L629／L631／L632／L634／L635／L639／L641／L642。行号均为**本机实测**（自检件逐字行核 `lineHas`）。
- 口径：**只落结构**（闭集／单靶／负存在性／判定无第三态）——**不新取值**：`θ` 数值、噪声容差、样本量、六维键名**一个都没写**；**不新增写入口**（自检机读 `ui-api.ts` 的 `WRITE_ACTIONS` 仍恰 **5**；本单未改该文件）。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 实测读数）

### ① 一条可静态检查的断言＝**六维必须等于基线值**（未见）
- **改前**：L629~L635 给出可静态检查的断言（六维＝基线值／允许噪声／零成本零歧义／落点＝安全不读状态）——**「熔断期间注入的靶是什么」在代码侧没有可判面**；`fuse-appearance-table.ts`（第十一组③）只在 L585 那一格记「等于基线值」，不落 L629~L635 这条**断言本身**（抬头／靶闭集／第五性质落点）。
- **改后**：新件 `app/src/core/authority/fuse-static-assertion.ts`（**40 行**）——① `STATIC_ASSERTION_HEADLINE` 逐字对 L629；② `FUSE_STATIC_ASSERTION` 逐字对 L631；③ 靶闭集 `ASSERTION_TARGETS` **恰 1**＝`等于基线值`；④ 第二靶表 `OTHER_ASSERTION_TARGETS` **恒空**（填一条＝多出一个"允许偏离的靶"）；⑤ `ASSERTION_IS_FIFTH_LAW` 逐字对 L635；⑥ `judgeFuseAssertion()`：闭集内 ⇒ `等于基线值`，表外 ⇒ `未载`（**不猜**）；判定类型里**没有「允许偏离」这一态**。
- **依据（原样句，行号实测）**：L629「### 一条可静态检查的断言」；L631「> **熔断期间,注入的表达六维必须等于基线值。**」；L635「> **而它正好是本节第五条性质的落点:安全不读状态。**」
- **实测读数**（跑编译产物）：`judgeFuseAssertion('等于基线值')`⇒`等于基线值`／`fuse-assertion-recorded`；`('接近基线值')`⇒**`未载`**；靶闭集＝**1**、第二靶＝**0**。

### ② **允许噪声、不允许状态调制**（未见）
- **改前**：L632 把熔断期注入的容忍面写成两栏（噪声可、状态调制不可）——**「哪一类扰动可容忍」在代码侧没有可判面**；①只落靶，不落容忍面的两栏与负存在性。
- **改后**：新件 `app/src/core/authority/fuse-noise-vs-modulation.ts`（**41 行**）——① `NOISE_VS_MODULATION_CLAUSE` 逐字对 L632；② 允许栏 `TOLERATED_KINDS` **恰 1**＝`噪声`；③ 禁止栏 `FORBIDDEN_KINDS` **恰 1**＝`状态调制`；④ 两栏之外各一张**恒空**表（`OTHER_TOLERATED_KINDS`／`OTHER_FORBIDDEN_KINDS`）；⑤ `judgeFuseTolerance()`：`噪声`⇒`allowed: true`、`状态调制`⇒`allowed: false`、两栏之外 ⇒ `未载` 且 `allowed: false`（**不默认放行**）；判定类型里**没有「两者都可」这一态**。
- **依据（原样句，行号实测）**：L632「> 允许噪声,不允许状态调制。」
- **实测读数**：`judgeFuseTolerance('噪声')`⇒`噪声`/`allowed=true`；`('状态调制')`⇒`状态调制`/`allowed=false`；`('抖动')`⇒**`未载`**/`allowed=false`；两栏各＝**1**。

### ③ **安全不读状态**＋唯一依据＋引据边界（未见）
- **改前**：L634／L635／L641／L642 给出「零成本零歧义／同类断言／落点＝安全不读状态」与「退到基线的理由＝不能把安全寄托在人格侧面／唯一依据＝状态不可信就用不依赖状态的东西」；L639 另有一条**引据边界**（所引归档件不得作为依据）——**这三件事在代码侧都没有可判面**。
- **改后**：新件 `app/src/core/authority/fuse-safety-reads-no-state.ts`（**57 行**）——① `SAFETY_READS_NO_STATE` 逐字对 L635；② `SAME_CLASS_ASSERTION`（`写入不改变已有分数`）与 `ZERO_COST_ZERO_AMBIGUITY` 逐字对 L634；③ `NO_SAFETY_ON_PERSONALITY_SIDE` 逐字对 L641；④ 依据闭集 `SAFETY_BASIS` **恰 1**＝`状态不可信,就用不依赖状态的东西`（逐字对 L642），其它依据表 `OTHER_SAFETY_BASIS` **恒空**；⑤ `judgeSafetyBasis()`：闭集内 ⇒ `不依赖状态`，表外（含「人格侧面」）⇒ `未载`；判定类型里**没有「人格侧面」这一源**；⑥ 引据边界：`ARCHIVED_CITATION`＋`CITATION_NOT_ALLOWED` 逐字对 L639，`judgeCitation()` 只判「不得作为依据」／`未载`（**不判"可作依据"**）。
- **依据（原样句，行号实测）**：L634「> 它零成本、零歧义——和记忆系统那条"写入不改变已有分数"是同一类断言。」；L635「> **而它正好是本节第五条性质的落点:安全不读状态。**」；L639「…依据 `team/dsh/asset-citation-rules-20261015.md` **不得作为依据**；请改引现行件。」；L641「> **注 6.4**｜**自有**｜"退到基线"的**理由是**:不能把安全寄托在一个人格侧面之上。」；L642「> 它的唯一依据是:**状态不可信,就用不依赖状态的东西。**」
- **实测读数**：`judgeSafetyBasis('状态不可信,就用不依赖状态的东西')`⇒`不依赖状态`；`('人格侧面')`⇒**`未载`**；`judgeCitation(ARCHIVED_CITATION)`⇒`不得作为依据`；`judgeCitation('理论总纲.md')`⇒`未载`；依据闭集＝**1**、其它依据＝**0**。

## 二、导出同步（**只追加**）

`app/src/core/authority/index.ts` **追加** 9 行（3 行注释＋3 行值导出＋3 行类型导出），**既有导出行一字未改**（95 行 → **104** 行）。

## 三、断言与负控制（`app/selfcheck/check-miss-safety13.mjs`，只读）

- 判据 3 条：**S13-1**（L629／L631／L635 逐字在位；抬头／断言原话／第五性质落点**自源码读出**且逐字对各自行；靶闭集恰 1；第二靶恒空；无「允许偏离」态）｜**S13-2**（L632 逐字在位；原句自源码读出且逐字对行；允许栏恰 1＝噪声、禁止栏恰 1＝状态调制；两栏之外恒空；无「两者都可」态）｜**S13-3**（L634／L635／L639／L641／L642 逐字在位；四条原话自源码读出且逐字对行；依据闭集恰 1；其它依据恒空；归档件「不得作为依据」逐字对 L639；无「人格侧面」源）。
- **负控制 10 条**（弄坏实现或资产引用 ⇒ 该条必须 FAIL；与正式断言**同一份判据**）：A 第二靶被填｜B 清空 L631｜C 判定类型冒出「允许偏离」｜D 允许栏外多一类「抖动」｜E 禁止栏被清空（状态调制被放行）｜F 清空 L632｜G 其它依据被填｜H 唯一依据被改｜I 判定类型冒出「人格侧面」｜J 清空 L642。**报出 10／未报出 0**。
- **检测器自证 3 处**（金丝雀）：字面量读取器／闭集读取器／空表＋负存在性读取器各喂合成文本 ⇒ **3/3 命中**。
- 自检**只读**（不写盘／不起子进程／不新增写入口）；真实判定行为由 `_tmp/miss-safety13/smoke.mjs` 跑**编译产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety13.mjs` | **0** | `判据:3/3 通过`（S13-1/2/3 全 PASS）；负控制**报出 10／未报出 0**；自证 **3/3 命中**；`写入口=5 条(本单新增 0)`；`资产指纹 理论总纲.md=f191643c` |
| `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（无类型错误）；产物落 `app/dist/core/authority/{fuse-static-assertion,fuse-noise-vs-modulation,fuse-safety-reads-no-state}.{js,d.ts,js.map}`（9 件，已 `ls` 确认） |
| `"$n" _tmp/miss-safety13/smoke.mjs`（跑**编译产物**） | **0** | `[smoke] 16/16 通过`：①靶命中／表外⇒`未载`／闭集 1＋第二靶 0 ②`噪声`⇒允许、`状态调制`⇒禁止、表外⇒`未载`且不放行 ③依据命中／`人格侧面`⇒`未载`／归档件⇒`不得作为依据` ④`index.js` 汇聚 3 个新判定函数 |
| `"$n" app/selfcheck/check-miss-safety12.mjs`／`…11.mjs`（**存量件**，本单未改其被检文件） | **0／0** | 均 `判据 N/N 通过`、`写入口=5 条(本单新增 0)` |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=335;dist .js=335;.d.ts=335;.js.map=335`；`PASS —— 一一对应=true` |
| `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `源 .ts=335；stale=0；missing=0`；`PASS —— 源比 dist 新件数=0` |
| `"$n" app/selfcheck/check-ts-refs.mjs` | **0** | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| `test -s app/reports/impl-miss-safety13.md`（证据契约件在位且非空） | **0** | 无输出（本件） |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- 并行单仍在写 `app/src/**` ⇒ 上表读数**只代表当场**（`.ts` 计数已从第十二组的 332 涨到 335）；`check-all` 总闸本单**未跑、也不转抄**历次读数。

## 五、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **「表达六维」的六个键名不在本资产**：L631 只写「表达六维」，键名出处见 `变量定义` §3.1–§3.6（非本单写域、非本资产）⇒ 本单**不列键名**，只把「六维」留在逐字引文里（**此处缺依据**，需所有者/核验方裁是否引 `file-inputs.ts` 的 `DIMENSION_NAMES`）。
2. **资产里没有的数，本单一个都没写**：噪声容差数值、`θ`、样本量、轮次定义——**此处缺依据**；三件只落**引文／闭集／单靶／负存在性**。
3. **三条之间的分栏属我方推演**：①断言（靶）②容忍面（噪声 vs 调制）③依据与引据边界；L629~L643 未在既有自检件的 `lineHas` 行号中出现（`check-miss-safety12` 覆盖到 L627 为止）⇒ 是否计入「未见 211」分母、是否与 `impl-miss-safety12` 合并计数，**由所有者／核验方裁**。
4. **`judge*` 是结构位、不是语义判定**：本单**不判**运行时如何测得「六维等于基线值」、如何区分噪声与调制——那需要资产未给的实现口径（**此处缺依据**）。
5. **`app/dist/**` 由构建命令产出**：本单按批约束 3 跑 `tsconfig.build.json`，三件的 `.js/.d.ts/.js.map` 已落；`dist` 其余件状态**不在本单写域**。
6. **扫描面声明**：三条判据只读 `app/src/core/authority/{fuse-static-assertion,fuse-noise-vs-modulation,fuse-safety-reads-no-state}.ts` ＋ `app/src/adapters/ui-api.ts` ＋ `理论总纲.md` ⇒ **只声明该面**，**不做**「全系统只有这一条静态断言／只有两栏」的断言。
7. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变**由核验方独立复核**。

## 六、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256`（全值） |
|---|---|---|
| `app/src/core/authority/fuse-static-assertion.ts`（新） | 40 | a58336359c56edf6451aa789fbf9e4ad9e7c5c8e3abe65935fb0a25f1f01d9c7 |
| `app/src/core/authority/fuse-noise-vs-modulation.ts`（新） | 41 | 96f1db265afa64e2b3578b5f451b5112cafdb8780015c5e25c185f4941566c09 |
| `app/src/core/authority/fuse-safety-reads-no-state.ts`（新） | 57 | 67e3394339620d30bc680ef49bea97e7ba380afb0f2980c2fc31ccaf7369c57d |
| `app/src/core/authority/index.ts`（**追加**导出） | 104 | ecdb2185b6557b43cf0fa155e7f61fce240682d62efec3be72c98564ef0f6204 |
| `app/selfcheck/check-miss-safety13.mjs`（新） | 131 | d003da46dbaacc4b1dd9260a01296edc7947b92d52f06d42f1b917885179e8a4 |

- 资产指纹（只读复算、**未改一字**）：`理论总纲.md` `sha256 = 7f25b07e41785dd3c7cd65a63d0f3823575ce6f3ca3730e020563d1c86850a72`（与第十二组同值；自检内另报 fnv 指纹 `f191643c`）。
- 本件自查报告自身指纹**不写**（写自身会改自身，见 §首行口径）。
