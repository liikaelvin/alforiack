# impl-partial-2 —— C 类「部分实现」第 2 条：后果四 焦虑调衰减／回避调表达（两条独立通路）

- 单号：`partial-2`；执行：dev-core。骨架先落（源件＋本件），后补判据，末尾跑构建与回归。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-2.mjs`、本件、`_tmp/partial-2/**`。**动了 3 个文件**：新件 `app/src/core/numeric/attachment-modulation.ts`、行尾追加 `app/src/core/numeric/index.ts`、新件 `app/selfcheck/check-partial-2.mjs`。写域外一字未改。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（锚回主表）

- 主表锚：`app/reports/design-code-pending-master.md` **L39**（DL 片）逐字 `L515~L522︱P｜后果四：焦虑高→调衰减速度／回避高→调表达通道｜/`（落点栏为 `/`＝**app/src 内无代码落点**）。
- 源片锚：`app/reports/design-code-definition-layer.md` 同条（落点栏同 `/`）⇒ 三态「部分」。
- 资产锚：`定义层.md` **L515**「### 后果四:焦虑与回避走两条不同的通路(已确认)」／**L517**「焦虑与回避对**情绪衰减**的作用路径不是同一条:」／**L521**「| **焦虑高** | **衰减速度** | 负面情绪**赖着不走**(反复思虑) |」／**L522**「| **回避高** | **表达通道** | 负面情绪**被压下不说**,但内部强度未必衰减 |」／**L527**「**焦虑调衰减,回避调表达。**」／**L529**「两条**独立的通路**,而且可以分别观测:」／**L537–L540**「**跨的是**」两列＋「**不要用同一个名字把它们当成一条。**」
- 选条口径（**本单自定，非所有者口径**）：三态＝部分实现 ∧ 判定＝修代码 ∧ **不需要新取值** ∧ 落点在写域内 ∧ 不与 `partial-1`（DD L60~L62 用途三选）同条。**本单未新增任何数值常量／阈值／样本量**（两个通路终点是**类别**，不是量值）。

## 一、它原来缺什么（改前实测，不是推定）

1. **两个通路终点的字面在源件里根本没有**：`grep -rn "衰减速度" --include=*.ts app/src` ⇒ **0 命中**；`grep -rn "表达通道" --include=*.ts app/src` ⇒ **0 命中**（改前）。
2. **唯一相邻痕迹是一处展示字符串，不是登记也不是判据**：`grep -rn "调衰减\|调表达" --include=*.ts app/src` ⇒ **仅 1 条**，`app/src/core/observable-dependency.ts:23` 的拼接串 `'负面持续时长|obs_negative_duration|可计时|↑ 焦虑(调衰减);负面说出比例|obs_negative_disclosure|可计数|↑ 回避(调表达);'` —— 它把两条通路**并在一句展示语里**，既没有「起点 → 终点」的结构登记，也没有任何断言能拦「写反」或「少一条」。
3. **原来没有任何可判形态**：`grep -rn "assertAttachmentModulation\|ATTACHMENT_MODULATION_ROWS" --include=*.ts app/src` 在**改前（排除本单新件）** ⇒ 0 命中。⇒ 把「焦虑调表达」或「只登一条通路」写进代码，**无人拦**。

## 二、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/numeric/attachment-modulation.ts`（93 行）：
   - `AttachmentVariable`（`aff_attach_anx`／`aff_attach_avo`）／`ModulatedFace`（`衰减速度`／`表达通道`，**逐字取自 L521／L522 第二列**）；
   - `ATTACHMENT_MODULATION_ROWS`：恰两行，**每行带源句逐字「表现为」＋资产行号 L521／L522**（⇒ 可锚回主表、可对位原句）；
   - `MODULATION_CHANNEL_READING`：L527「焦虑调衰减,回避调表达。」／L529 独立性／L530 两条可分别观测／L537「跨的是」两列（`两个变量` vs `同一个变量的两层`）／L540「不要用同一个名字把它们当成一条。」——**只登记口径，不落数值**；
   - `modulationViolation(rows)`／`assertAttachmentModulation(rows)`：合法 ⇒ `null`／不抛；未知起点、终点不在合法集、**方向写反**（含对应 L521／L522 引文）、缺行号、缺一条通路、多登通路，各自**具名报错**（沿用同目录 `input-routing.ts` 的 `Error` 子类＋`assert` 写法）。
2. **`app/src/core/numeric/index.ts` 只在文件尾追加 9 行**导出块，既有 277 行一字未改。
3. **新件** `app/selfcheck/check-partial-2.mjs`（判据件）。

**写入口纪律**：新件内 `node:fs` 命中 0、`writeFileSync|mkdirSync|appendFileSync` 命中 0；总闸 ⑥ 实跑仍 `条数=5;期望=5`。

## 三、断言与负控制（`app/selfcheck/check-partial-2.mjs`，单进程、零 spawn、只读；被测＝`app/dist/core/numeric/attachment-modulation.js`）

| 判据 | 正样本断言（实跑 PASS） | 负控制（**必须真抛错**，实跑 PASS） |
|---|---|---|
| M1 通路两端 | 恰两条；`aff_attach_anx → 衰减速度`、`aff_attach_avo → 表达通道`；起点恰两个变量（非同一变量两层） | — |
| M2 可锚回 | 行号逐行落 L521／L522；「表现为」引文非空；读法含独立性与「不许当成一条」 | NC4 有通路无资产行号 ⇒ 抛「trace 断开」 |
| M3 真表过校验 | `modulationViolation` 返 `null`；`assert` 不抛 | NC1 焦虑写「表达通道」⇒ 抛且点 **L521**；NC2 回避写「衰减速度」⇒ 抛且点 **L522**；NC3 少一条通路 ⇒ 抛且点「独立的通路」（L529） |
| 反空跑 | NC5 合法两行 ⇒ `null`（负控制的负控制，防「一律报错」假阳性） | — |

- 四条负控制**各自抓到自己的坏样本**（报错文本分别含 `L521`／`L522`／`独立的通路`／`trace 断开`），不是被同一句兜住。

## 四、命令与读数（全部本单末尾当场跑）

| # | 命令 | 退出码 | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（= 无错） |
| 2 | `$n app/selfcheck/check-partial-2.mjs` | **0** | `[check-partial-2] 14/14 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=353；函数=809；写入口=5`；①–⑥ 全 PASS，负控制 7 条全有效 |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=353;dist .js=353`；`一一对应=true` |
| 5 | `$n app/selfcheck/check-all.mjs`（总闸） | **0** | `total=162, passed=139, failed=0, skipped=23` |

- 总闸读数比本批基线（`157／134／0／23`）多出 5 项／5 过，系并行同伴新增判据件所致；本单只新增 `check-partial-2.mjs` 一件（+1 项），`failed=0`。

## 五、指纹（`sha256_16`＝前 16 位）

| 文件 | 行 | `sha256_16` |
|---|---|---|
| `app/src/core/numeric/attachment-modulation.ts`（新） | 93 | `4f4eaf84590a5a69` |
| `app/src/core/numeric/index.ts` | 286（原 277，**+9**） | `5e300e8a4155e6b6` |
| `app/selfcheck/check-partial-2.mjs`（新） | 74 | `1145960325e0f607` |
| `app/reports/impl-partial-2.md`（本件） | 68 | `0c3d023b721ed5c0`（＝把该格换成占位符后自算；含该格无法自指） |

## 六、未决项（交所有者裁，本单不替定）

1. **两端只是结构，未接消费方**：本单只登记「谁调制哪一面」，**没有**把 `衰减速度` 接到 `decay.ts` 的速率、也没把 `表达通道` 接到表达层——接线需要「调多少」的依据，本批未取得 ⇒ **不自行换算、不填数**。
2. **与后果二「双通道」的并存**：L537 明确两条口径不同（本后果＝两个变量／后果二＝同一变量的两层），本单只落登记，**不判断**后果二那一侧是否已在别件完整落地（属另一条，未扩面）。
3. `observable-dependency.ts:23` 那处展示字符串**未改**（写域外，且改它属另一条），是否需要与新登记对位，属所有者裁。
