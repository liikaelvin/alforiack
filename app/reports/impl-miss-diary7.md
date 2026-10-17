# impl-miss-diary7 —— 未见 211 · 日记（第七组）：落三条结构实现

> 单号 `miss-diary7`｜写域：`app/src/core/diary/**`、`app/selfcheck/check-miss-diary7.mjs`、本件、`_tmp/miss-diary7/**`
> 口径：只落**结构**，**不动数值**；未载处**真抛**，不发明默认值；**不新增写入口**（纯函数，无路由、无写盘、零 `Date.now()`）。
> 本件自陈：**只报「改了什么／跑了什么／未决项」**；不下「无损失／无影响／等价」一类断言（那属核验方）。

## 1 · 选取（3 条）

依据源：`app/reports/design-code-diary.md`（19 条：已实现 3／部分 5／未见 11）与主表 `design-code-pending-master.md` DY 片
「P 5／N 12」（N 格 L84–L105）。**事实交代**：DY 的 12 个 N 格，其**顶层条款**已被历批分别落过——
第一组＝划掉／重开（L199~203）、批注（L244·L488~508）；第二组＝日切／备份只追加／查阅权（L30·L510~519、L248·L260~273）；
第三组＝封存／销毁／Step 7（L280~286、L281·L690~698、L246·L352~377）；第五组＝重读边／§5／§9.5（L288~305·L311~325·L521~529）；
第六组＝§10.2／§10.3（L625~638、L640~698）。**同一条目 `#8`（隐藏备份，L248·L260~273·L589~623）内仍有三处否定分句无落点**——
即 N 格 L248 行里「只追加」与「查阅权」两面之外的**其余三处**，本组落这三处。

| # | 资产条款（行号＋原样句） | 本轮动什么 |
|---|---|---|
| D16 | `日记系统.md:619`「> 备份**不进注入、不进检索、不影响任何状态**。」／`:620`「> 从她的角度看,**这份东西不存在。**」 | **补**：`assertNoPushPath()` —— 备份落入 注入／检索／状态 任一者即**真报错**（三个否定分句逐条对应，三种坏输入各一变体） |
| D17 | `日记系统.md:610`「\| **作者** \| **她** \| **系统** \|」／`:612`「\| **她可见吗** \| 是 \| **否** \|」／`:613`「\| **参与推演吗** \| 是 \| **绝不** \|」 | **补**：`assertHiddenBackupRow()` —— 作者≠系统／她可见＝是／参与推演＝是 三种都**真报错** |
| D18 | `日记系统.md:264`「**日记独立存储,不进入记忆系统的检索库。它有自己的存储域。**」／`:271`「\| 存储域 \| 日记库 \| **独立的加密存储** \|」 | **补**：`assertSeparateStorageDomain()` —— 空域名／日记库落进记忆检索库／备份与日记同域 三种都**真报错** |

**与历批不重复（逐条说明）**：D5 落的是「每篇落盘同步追加一份、只追加不可改」（`library.ts` `appendBackupEntry`，L266–267）；
D6 落的是「管理员只能看、不能写」（同件 `backupReadVerdict`／`backupWriteVerdict`，L693·L707）。
本组三处分别落在**另一组分句**上：注入/检索/状态三否定（L619）、§10.1 表的隐藏备份一列（L610/612/613）、两个存储域（L264/271）。
未改 `appendBackupEntry`／`backupReadVerdict`／`backupWriteVerdict` 任何一行；未改 `library.ts`（375 行）任何一行。

**为什么另起新文件**：`library.ts` 现 375 行，接 `check-code-health.mjs` 的**单文件 ≤400 行**红线（该件按 400 判，`registry.ts:408` 现挂红）⇒ 本组落在新源件 `backup-invisibility.ts`。

## 2 · 改前 → 改后

- **新增** `app/src/core/diary/backup-invisibility.ts` ＝ **54 行**（含逐条引文注释）：
  - `assertNoPushPath(landing)`：`injection`／`retrieval`／`state` 任一为真 ⇒ 抛（L619），否则返回 `'invisible-to-her'`（L620）。
  - `assertHiddenBackupRow(row)`：`author !== '系统'`／`visibleToHer`／`participatesInInference` 各抛（L610／L612／L613），并回报是哪几列不合。
  - `assertSeparateStorageDomain(domains)`：空域名抛（L264／L271）；`diaryStore === memoryRetrieval` 抛（L264）；`diaryStore === backupStore` 抛（L271「**独立的**加密存储」）。
- **改** `app/src/core/diary/index.ts`：`47 行 → 50 行`，**追加 3 行**（一条三函数名的桶导出），既有 47 行一字未改。
- **没做的事**：`library.ts`／`dialogue-signals.ts`／`backup-vault.ts`／`long-sleep.ts`／`emotion-backdrop.ts` **逐字未动**；
  `app/src/types/memory.ts`（写域外）**未动**；`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` **未碰**（机读仍恰 5 条）；
  **未新增任何写盘／路由／定时器**；`app/selfcheck/` 下除本单新件外无改动。

### 增行数（如实记）
- 新增源件 **＋54 行**；`index.ts` **＋3 行** ⇒ **合计 ＋57 行**（简报上限 ≤60 行，**不超**）。

## 3 · 自检与负控制（`app/selfcheck/check-miss-diary7.mjs`，163 行）

- **被测对象＝源文件**：`import()` 直接读 `app/src/core/diary/backup-invisibility.ts`（Node type stripping，口径抄 `check-miss-diary6.mjs`）⇒ **不读 `dist`**。
- **变异体走 data: URL**（`typescript` 去类型后 base64；取不到 `typescript` 即退 2，不静默退化）⇒ 本件**零 spawn、零写盘**，`check-all` 不把它当写者跳过。
- **判据 7 条**：D16 正控＋注入／检索／状态三种坏输入；D17 正控＋作者／可见／推演三种坏输入；D18 正控＋空域名／进记忆检索／同域三种坏输入；
  **＋1 组「引文与行号对齐」**：本件标注的 7 处「行号＋引文」逐字比对 `日记系统.md`。
- **负控制 3 条**（都在变异体上**真变了结果**）：①删 D16 守卫 ⇒ 备份落进注入变**静默通过**；②删 D17 守卫 ⇒ 作者＝她变**静默通过**；③删 D18 守卫 ⇒ 备份与日记同域变**静默通过**。

## 4 · 证据（命令 · 退出码 · 尾巴）

`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；cwd ＝ 工作区根。**读数均为最终改动之后**。

1. **本单主检**：`"$n" app/selfcheck/check-miss-diary7.mjs` ⇒ **exit 0**
   ```
   PASS D16 … 三种坏输入=报错/报错/报错
   PASS 负控制① … 变异体 ⇒ 静默通过（真守卫）
   PASS D17 … 三种坏输入=报错/报错/报错
   PASS 负控制② … 变异体 ⇒ 静默通过（真守卫）
   PASS D18 … 三种坏输入=报错/报错/报错
   PASS 负控制③ … 变异体 ⇒ 静默通过（真守卫）
   PASS 引文对齐 全部对齐（L264／L271／L610／L612／L613／L619／L620）
   [check-miss-diary7] 源码指纹 sha256_16=e0c2250f0923372f（app/src/core/diary/backup-invisibility.ts）
   [check-miss-diary7] failed=0
   ```
2. **构建（简报指定命令）**：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ **exit 0**（无输出）。
   如实交代：该命令**写出了 `app/dist/**`**（`app/dist/core/diary/backup-invisibility.{js,d.ts,js.map}` 与 `index.*`，mtime 13:03）——这是简报第 3 条强制项的直接产物，`app/dist/**` 不在本单写域，**只报不改**。
3. **单件类型闸**：`"$n" …/tsc.js --noEmit --strict --target ES2022 --module NodeNext app/src/core/diary/backup-invisibility.ts` ⇒ **exit 0**（无输出）。
4. **总闸（全量）**：`"$n" app/selfcheck/check-all.mjs` ⇒ **exit 0**
   ```
   [check-all] {"total":152,"passed":129,"failed":0,"skipped":23,"exit":0,"failures":[],"skipList":[…23 条…]}
   ```
   `check-miss-diary7.mjs` **不在 failures、也不在 skipList** ⇒ 它在总闸内跑了并且过了。
5. **本单在总闸内的过滤读数**：`"$n" app/selfcheck/check-all.mjs --filter diary` ⇒ **exit 0**，`{"total":152,"passed":5,"failed":0,"skipped":147,…}`
   （5 件＝`check-miss-diary2／3／5／6／7.mjs`；`check-miss-diary.mjs` 与 `check-diary-ui-partial.mjs` 仍因「含写操作」被总闸跳过。）
6. **写入口未增（机读原文）**：`grep -n "export const WRITE_ACTIONS" app/src/adapters/ui-api.ts` ⇒
   `112:export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];` ⇒ **5 条**。
7. **指纹（sha256 全值 · 交付时值，核对方可复算）**：
   - `app/src/core/diary/backup-invisibility.ts` ＝ `e0c2250f0923372f63b95cbe4330ad1010686b4b50fc571233abe0a23391099a`（3161 B／54 行）
   - `app/src/core/diary/index.ts` ＝ `e23574a920d811b693365a3e484d19dc8131c87c7bca4407f2703cd855c150e2`（1637 B／50 行）
   - `app/selfcheck/check-miss-diary7.mjs` ＝ `1624224c0cb28ed46367241b415e5dfc8e5d859bd7f114e518ad2347446e1037`（8997 B／163 行）

## 5 · 未决项（只报不改）

1. **D16 只落「三否定的判定面」**：备份究竟落在哪个运行时通道（注入管线／检索索引／状态量）资产未载具体接点 ⇒ 本件只给三个布尔位，接线属各通路属主。
2. **D17 的「系统」不是一个受检主体**：资产只给表里那一列（L610「**系统**」），未载「系统」在权限模型里如何标识 ⇒ 本件只判 `author !== '系统'`，不发明主体枚举。
3. **D18 的域名取值未载**：L264／L271 只说「有自己的存储域」「独立的加密存储」，**没有**域名的形状或命名规则 ⇒ 本件只判「非空＋三处不相等」，不设默认域名。
4. **与 D5／D6 的接线未做**：`appendBackupEntry`（落盘追加）与 `assertNoPushPath`（不进注入/检索/状态）现分处两件，两者**是否同一入口**资产未载 ⇒ 未合并、未改 D5／D6。
5. **本单未改「只追加·不可改·加密」三面**：这些由 D5（只追加）／D13（密文落盘）已落，本单不重复落、不替换。
