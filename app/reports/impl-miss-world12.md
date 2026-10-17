# impl-miss-world12 —— 未见 211 · 世界（第十二组）：三条未见的边界条款＋机检

> 单号：`miss-world12`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world12.mjs`、本件、`_tmp/miss-world12/**`｜**只改 world 侧**。
> 口径：只落**结构**（规则句／边界表／写入路径表／守卫），**不落任何数值或频次**；资产未载处一律不落。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 件内指纹（`sha256`，末次落盘后复算，命令见 §4 末）：
> - `app/src/core/world/world-boundary.ts` ＝ `dc4f96e493f1d4d3abeab394b4b16ead31d3c57a73a2cac47065776e55fb14d1`（54 行，≤60）
> - `app/src/core/world/index.ts` ＝ `4eb9f1dd48d712989f46cfd0a1d1e3c8e962c529bc081438dbe22a7e5a3d02e1`（245 → 261 行，**只追加**）
> - `app/selfcheck/check-miss-world12.mjs` ＝ `6117a1046289de9ea386bb682ad3b80cae7f0b939e21b46c225ea4815226f332`（14 条判据）
> - `_tmp/miss-world12/run-nc.mjs` ＝ `73f11538823449bef68d085167d255cde408b448ae2654ffe037ebb7ac10f560`（6 例负控制）
> 本件**自身**的 sha256 **不内嵌**（自指必然变动）。

## 0 · 未见性核对（动手前检索，且先质疑一轮）

被否掉的候选（有落点／口径已过期，故不选）：

| 先被质疑的候选 | 检索 | 质疑结论 |
|---|---|---|
| §8 L642「每小时 tick 只做一件事：把当前结果写进缓存」 | 读 L940–L948 时间口径标注块 | **不得作依据**：2026-10-16 裁定把该行列入「与『所有时间严格与现实同步』冲突」清单（同块还点名 L323／L327／L425／L443／L571／L572／L574／L606）⇒ §8 整节回避，**不选** |
| §9.6「拒绝 vs 不生效」表 | `grep -n "不生效\|听到了" app/src/core/protection/*.ts` | **已有落点**：`refusal-visibility.ts:60–62` 逐字引 L798 与第二行「听到了,会反应,但不会变」⇒ 不选 |
| §2.3.1「它读角色状态的只有两项」 | `grep -rln "只有两项" app/src` | **已有落点**：`core/perceive/character-reads.ts` ⇒ 不选 |
| §3.2 交互更新表（摸摸不改变环境） | `grep -rln "触碰事件" app/src` | **已有落点**：`world/interaction-updates.ts`（第六组）⇒ 不选 |
| §5.4「调制不在世界层产生」 | 承 `impl-miss-world11.md` §0 | 已被 `env-description.ts:10` 引用为据 ⇒ 不算未见 ⇒ 不选 |

本单三条的未见性（检索在动手前；范围＝`app/src`，排除本单新件 `world-boundary.ts`）：

| 条 | 检索（剥记号后的逐字串） | 动手前命中（排除本单新件） |
|---|---|---|
| A §1.1 L11／L12／L18–L22 | `grep -rln "不读情绪"` | **0** ⇒ 未见 |
| B §1.2 L27–L29／L40 | `grep -rln "没有一条路径通向角色"`／`"两头都不直连"` | **0／0** ⇒ 未见 |
| C §1.2 L45–L52 | `grep -rln "两条写入路径"`／`"可查的一条断言"`／`"两条都不经她"` | **0／0／0** ⇒ 未见 |

**如实申报（两处近似）**：
1. `grep -rln "不读记忆"` 动手前有 **1** 处命中 `app/src/cli/stage107.ts:89`，内容是留档注记 `'stage107：不读记忆库（只为鉴权/白名单读数）'`——讲的是该 CLI 不为鉴权去读记忆库，**与本条（世界系统左列第 3 行）不是同一件事**；本单不断言两者关系。
2. 「管理员动作」一词在 `app/src/core/authority/admin-action-closure.ts` 已有落点，但其依据是 `刺激与接口.md` L30／L192／L273（权限入口面）。本单落的是 `世界系统.md` §1.2 L50 那张表里**世界自身的写入来源**那一格，判据只断言两行与 L49／L50 逐字一致，**不断言**它与权限面那份的关系。

## 1 · 三条（资产条款＋行号 → 落点）

**A · `世界系统.md` §1.1：世界与角色完全分开，世界只提供大环境**
L11「世界系统与角色应该完全分开。」／L12「它能做的只有一件事:提供大环境。」／L16 表头「世界系统不做 ｜ 世界系统只做」／L18–L22 左列五行（不读情绪／不读感情／不读记忆／不知道角色是谁／没有一条路径通向角色）。
落点 `world-boundary.ts`：`SEPARATION_RULE`／`ONLY_JOB_RULE`／`NO_READ_LIST`（五行同序）／`assertNoCharacterStateRead`（读侧被禁项 ⇒ 真抛「世界不读…」）。**未落**：右列「只做」四行中带外链与 `§` 编号的那一格、任何频次或阈值（资产未载）。

**B · §1.2：两个方向都不直连，耦合只发生在感知层**
L27「出——世界没有一条边通向角色。」／L28「入——角色也没有一条边通向世界。」／L29「所以"世界与角色完全分开"是可查的一条断言,不是一句定位。」／L40「两头都不直连。耦合只发生在感知层。」／L22「没有一条路径通向角色」。
落点：`DIRECTION_RULES`（两句同序）／`CHECKABLE_ASSERTION`／`COUPLING_RULE`／`assertNoDirectEdge`（世界↔角色且 `via ≠ 感知层` ⇒ 真抛）。**未落**：L33–L38 那张 ASCII 通路图本身（图形非文本条款，且图中 `✕` 记号在逐字比较下不稳定）。

**C · §1.2：世界自身的写入来自墙外，只有两条，且不经她**
L45「而世界自身有**两条写入路径**,它们都从**墙外**进来,先于感知层的读取」／L49–L50 表两行（次元壁交互／管理员动作）／L52「两条都不经她,也不被她经历」。
落点：`WRITE_PATHS`（两行三列，同序）／`writePathOf`（表外来源 ⇒ 真抛）／`WRITE_BYPASS_RULE`／`assertWriteBypassesHer`（陈述自称经过角色 ⇒ 真抛）。**未落**：§3.2／§九／`刺激与接口.md` §5.1 的具体处置（属各自的单）。
> **命名说明**：`writePathOf` 不叫 `pathOf` —— 后者已被 `modulation-paths.ts`（第十一组）占用于「通路表」，同名会在桶 `index.ts` 撞车（首跑 `tsc` 报 `TS2300 Duplicate identifier 'pathOf'`，故改名；判据未因此放宽，仅换名）。

## 2 · 断言 ＋ 负控制

机检件＝`app/selfcheck/check-miss-world12.mjs`（**零写操作／零子进程** ⇒ 总闸不跳过它；实测它**不在** skipList 里，已被总闸跑到并通过）。被测对象＝`world-boundary.ts`（node 类型擦除直读源件）。14 条：A1–A4、B1–B3、C1–C4、D1–D3（D1 零 import／零写路径／零真实时钟；D2 桶导出；D3 数据位零 ASCII 数字）。

负控制（6 例，驱动器 `_tmp/miss-world12/run-nc.mjs`：拷 `app/src/core/world/` 整目录进 `_tmp/miss-world12/sandbox-<N>/src/core/world/`，注入一处改动，用 `MISS_WORLD12_SRC` 重跑同一机检）：

| 例 | 注入 | 期望退出码 | 实测退出码／失败判据 |
|---|---|---|---|
| NC-0 | 不注入（正控制） | 0 | **0**／无 |
| NC-1 | 定位句「完全分开」→「部分分开」 | 1 | **1**／A1 |
| NC-2 | 出向句「没有一条边」→「有一条边」 | 1 | **1**／B1 |
| NC-3 | 第二条写入路径名「管理员动作」→「管理员操作」 | 1 | **1**／C1,C2 |
| NC-4 | 读侧守卫放宽：`if (banned.includes(kind))` → `if (false)` | 1 | **1**／A4 |
| NC-5 | 边守卫放宽：`via !== '感知层'` → `true` | 1 | **1**／B3 |

**如实申报三点**：① NC-3 连带 C2 —— C2 按行逐字比较，改名字必然同时命中两行判据，这是同一条改动的两个面，不算两条独立负控制；② `assertWriteBypassesHer` 的正例只给短句「…不经她」，因为含「也不被她经历」的整句会命中守卫自身（判据文案与守卫输入同形），故正例与反例分列两条判据（C3 校句、C4 校守卫）；③ 负控制只覆盖 A1／A4／B1／B3／C1／C2 六条判据，**A2／A3／B2／C3 的逐字面未做注入式负控制**（它们与 A1／B1 同属 `onLine` 一族，机制相同但未逐条注入），此处如实留痕。

## 3 · 改了／追加了什么

- **补**（新件 1）：`app/src/core/world/world-boundary.ts`（54 行，零 import、零数值、零写路径、零子进程）。
- **追加**（1）：`app/src/core/world/index.ts` 尾部导出块（245 → 261 行；`diff` 只有 `245a246,261` 一处纯追加，原有导出一字未改、未删）。
- **构建产物**：按全批约束「凡改 `app/src/**` 的单，末尾自己跑构建」，跑了**落盘构建**（`tsc.js -p app/tsconfig.build.json`，非 `--noEmit`），`app/dist/**` 由该命令整树重生（含新件对应产物 `app/dist/core/world/world-boundary.js`，3604 B）。**如实申报**：该命令的写面**大于**本单写域清单（`app/dist/**` 未列入），依据是批次约束三与运行目标里给出的那条构建命令；跑完 `check-source-newer-than-dist` 读数 `源 .ts=301；stale=0；missing=0`。
- **未改**：`app/src/core/world/**` 下既有任何件的字面／判据；**未新增写入口**（本单零 I/O；系统写入口仍恰 5 条，本单不触碰 `core/protection/**`）；**未放宽任何既有判据**。

## 4 · 跑了什么（命令＋退出码＋尾部）

$n ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；均在工作区根执行。

| 命令 | 退出码 | 尾部 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-world12.mjs` | **0** | `[check-miss-world12] total=14 failed=0`（14 条全 PASS） |
| `"$n" _tmp/miss-world12/run-nc.mjs` | **0** | `OK NC-5 exit=1 失败判据=[B3] 期望=[B3]` / `[run-nc] cases=6 bad=0` |
| `"$n" .../tsc.js --noEmit -p app/tsconfig.build.json` | **0** | 无输出（首跑曾报 `index.ts(243,3)/(259,3) TS2300 Duplicate identifier 'pathOf'`，改名为 `writePathOf` 后清零） |
| `"$n" .../tsc.js -p app/tsconfig.build.json` | **0** | 无输出（落盘构建） |
| `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=301；stale=0；missing=0` / `PASS` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":139,"passed":115,"failed":0,"skipped":24,"exit":0,"failures":[]}` |
| `test -s app/reports/impl-miss-world12.md` | **0** | 本件非空 |

指纹复算（末次落盘后执行，输出即 §首四值）：
```
"$n" -e "const{createHash}=require('crypto'),fs=require('fs');for(const f of ['app/src/core/world/world-boundary.ts','app/src/core/world/index.ts','app/selfcheck/check-miss-world12.mjs','_tmp/miss-world12/run-nc.mjs']){const b=fs.readFileSync(f);console.log(createHash('sha256').update(b).digest('hex'),b.toString().split('\n').length-1,f)}"
```

## 5 · 未决项（不裁）

1. **A 的右列「只做」四行未落**：L18–L21 右列含外链 `[刺激与接口](…)` 与 `§5.13` 编号，逐字比较会被链接目标干扰；本件只落左列五行。要不要连右列一起锚，**交核验方裁**。
2. **表行数＝2 的依据**：取自 L45「有**两条**写入路径」，非我方定的样本量；但「两条」是散文，资产未给枚举判据 ⇒ 本件只做「恰两条＋同序」这一条最弱形状，更宽的判读不做。
3. **`assertNoDirectEdge` 的端点集合＝`{世界系统, 角色}`**＝**我方收窄口径**：资产只说两个方向不直连、耦合在感知层，未给完整端点表（如 `情绪系统`）；本件对非这两端的入参一律放行（`世界系统→情绪系统` 即放行），**这是判据未覆盖处**，不是「无影响」。
4. **`assertWriteBypassesHer` 的实测面**是字符串匹配（判「陈述自称经过角色」），不是写入路径的真实追踪；它不证明任何真实写入是否经过角色。
5. **B 未落 ASCII 通路图**（L33–L38）：图形条款无「逐字行」可锚，本件只锚图下两句结论；图的语义覆盖**此处留缺**。
6. **总闸读数变动不可归因**：简报记批次起点为 135 项／112 过，本单实测 `total=139／passed=115／skipped=24`；差额含并行单新增的机检件，非 git 仓 ⇒ 本单**无法判定**其中哪几项由谁引入，只认领 `check-miss-world12.mjs` 一条。
