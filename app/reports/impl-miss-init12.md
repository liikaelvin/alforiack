# impl-miss-init12 —— 未见211 · 初始化/人格（第十二组）：落三条结构实现

> 单号 `miss-init12`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init12.mjs`、本件、`_tmp/miss-init12/**`｜**只改初始化侧**。
> 口径：只落**名／形状／必填**，**不动数值**（唯一出现的 `0` 是资产 L41／L50 自己写死的字面）；凡文字逐字取自资产行；
> 资产未裁处一律**真抛**。本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价」一类断言。
> 绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（sha256 前 16 位；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/world-anchor-triple.ts`（新） | 3884 | 60 | `e0f79aa1fbef3004` |
| `app/src/core/init/initial-weather-w0.ts`（新） | 3311 | 55 | `21416ea812855995` |
| `app/src/core/init/constant-zero-inits.ts`（新） | 2917 | 47 | `4b0d2c7e9e6a2db5` |
| `app/selfcheck/check-miss-init12.mjs`（新） | 11100 | 182 | `77388ec4c537eaee` |

计法原样：`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' lines='+b.toString('utf8').split('\n').length+' sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+process.argv[1])" <文件>`

- **只新增、未改既有件**：`core/init/` 由 22 件变 25 件（本单多出 3 件）；22 件既有件一字未动；未触 `core/persona/**`、`core/memory/**`、`core/world/**`、`core/compile/**`、`core/numeric/**`、`adapters/**`、`app/data/**`、根 `*.md`。
- **未新增写入口**：机检件自打 W1「写入口= 5 条」（读 `adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
- **三件皆无 import、无 I/O、不落盘**（`core/world/**` 只作注释引用，不导入）。

## 1 · 落了哪三条（改前 → 改后 ＋ 依据原样句）

### 条目 1｜§二 表行「世界锚点 `(k₀, h₀, w₀)`」：三字段名 ＋「从哪来」列 ＋ 链终点（新 `world-anchor-triple.ts`）

- **依据**：`初始化清单.md` L37／L70／L19／L21（逐字见源件头注释）。
- **改前**：IL 行 `design-code-pending-master.md` 仍写「`L37·L70`︱N｜§二／§3.2 世界锚点 (k₀,h₀,w₀)｜src/」；`init-checklist-layers.ts` 只登记了行名
  「世界锚点 (k₀, h₀, w₀)」；`start-time-anchor.ts` 明写「`w₀` 属 L81 那一格，**不在本格**」⇒ 三元组本身 init 侧无落点。
- **改后**：`ANCHOR_FIELDS`（k₀／h₀／w₀）＋`ANCHOR_FIELD_LABELS`（L19 的段序号／起始小时／天气）＋`ANCHOR_PROVENANCE`（L37 的 `种子 + 预设库`）
  ＋`ANCHOR_IS_CHAIN_END`（L70 原话）＋`assertAnchorShape()`（缺字段／多字段／改名各自真抛）＋`assertAnchorProvenance()`（少一项／掺第三项真抛；**顺序不作判据**）。
- **未落**：任何字段取值与派生式（L80 只写「决定」）；锚点持久化／重建（`core/world/anchor.ts`，他单写域）。

### 条目 2｜§3.2 表行「初始天气 `w₀`」＝**由种子与预设推**（新 `initial-weather-w0.ts`）

- **依据**：`初始化清单.md` L81／L76／L37（逐字见源件头注释）。
- **改前**：IL 行「`L81`︱N｜§3.2 初始天气 w₀｜/」；波4 切片记「未见：天气只由权重抽取…**无初值入口、无 `w₀` 常量**」；
  `app/src/core/init` 内 `初始天气`／`w0` **0 命中**。
- **改后**：`INITIAL_WEATHER_LABEL`（L81 格名逐字）＋`INITIAL_WEATHER_INPUTS`（种子／预设两样）＋`INITIAL_WEATHER_RULE`（L81「由种子与预设推」逐字）
  ＋`assertInitialWeatherSource()`（缺种子／种子空白／缺预设／预设非字符串／多带第三样输入，各自真抛）。
- **未落**：**推法与天气名、权重一概不落**（L81 未给式子；天气集合与权重归 `core/world/**`）。

### 条目 3｜§二／§四 取值被资产写死的两格：`world_seq` 初值 与 `cache_world_cursor` 初值（新 `constant-zero-inits.ts`）

- **依据**：`初始化清单.md` L41「| | **`world_seq` 初值** | 常数 0 | ❌ |」／L50「| | `cache_world_cursor` 初值 | 0 | ❌ |」／L48（两格所在层的层名）。
- **改前**：这两格在 IL 表里**无独立行**（IL 行只列 L37·L70／L78／L81／L190~L202／L151／L284~L295／L294~L295／L386~L392）；
  `init-checklist-layers.ts` 只登记了这两行**行名**；`app/src/core/init` 内无取值断言。
- **改后**：`ZERO_INIT_FIELDS`（两格名逐字）＋`ZERO_INIT_VALUE=0`（照抄 L41／L50 的字面 0，**不是本件定的数**）＋`ZERO_INIT_SOURCES`（出处行号）
  ＋`assertZeroInit()`（格名不在两格内／值≠0／值非数字，各自真抛）。如实标为**补格**。
- **未落**：两格的更新动作（`core/world/world-seq.ts`／`core/world/stateless-read.ts`，他单写域，只读、不导入）。

## 2 · 跑了什么（命令 ＋ 退出码 ＋ 尾部读数）

1. 自验（正样本＋负控制真报错＋引用逐字面＋写入口）：

```
$n app/selfcheck/check-miss-init12.mjs
→ A1 三字段=k₀／h₀／w₀；读法=段序号／起始小时／天气；从哪来=种子 + 预设库
  B1 格名=初始天气 `w₀`；规则=由种子与预设推；两样输入=种子／预设
  C1 两格=world_seq 初值／cache_world_cursor 初值；初值=0
  Q1 引用逐字面命中 10/10
  PASS Q-nc 改字引文（L81 由种子与预设推→由装备与预设推）⇒ 不命中（比对器会红）
  W1 写入口= 5 条
  [check-miss-init12] failed=0（断言 15 条负控制真报错）
退出码 0
```

2. 负控制模式（挖空判据 ⇒ 应静默通过，证明判据承重）：

```
$n app/selfcheck/check-miss-init12.mjs --nc
→ 8 条挖空点全部「静默通过」
  [check-miss-init12 --nc] 挖空后静默数=8（期望 8）
退出码 0
```

3. 构建（改了 `app/src/**`，末尾自跑）：

```
$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
BUILD_EXIT=0（无输出）
→ dist 新出 world-anchor-triple／initial-weather-w0／constant-zero-inits 的 .js／.d.ts／.js.map（各 3 件，共 9 件）
```

4. 总闸（只读件串行）：

```
$n app/selfcheck/check-all.mjs
→ {"total":147,"passed":124,"failed":0,"skipped":23,"exit":0,"failures":[]}
退出码 0
$n app/selfcheck/check-all.mjs --filter miss-init12
→ {"total":147,"passed":1,"failed":0,"skipped":146,"exit":0}
退出码 0
```

5. 侧栏读数（本单关心的三处）：

```
$n app/selfcheck/check-ts-refs.mjs      → 读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0   退出码 0
$n app/selfcheck/check-master-anchor.mjs → [master-anchor] nc=6 failed=0 script_sha16=8a56b1eb3f2348c0  退出码 0
$n app/selfcheck/check-source-newer-than-dist.mjs → [src-newer] PASS —— 源比 dist 新件数=0   退出码 0
$n app/selfcheck/check-dist-sync.mjs     → [dist-sync] PASS —— 一一对应=true                  退出码 0
```

- 中间读数如实登记：本单**第一次**跑全量总闸时读到 `failed=1`，唯一失败件＝`check-event-driven.mjs`（**不在本单写域**）；
  随后单独直跑该件 `DIRECT_EXIT=0`（`19/19 通过`），再次全量跑即 `failed=0`。两次读数都记在此，不据此下任何归因结论。

## 3 · 未决项（不自裁，只挂账）

1. **§二「世界锚点」表行的「现状」列仍是 ❌ 无人管**：本件只落形状与来源两项；锚点由种子与预设**怎么算出来**（L80「决定」只说方向）资产未载 ⇒ 派生式留空。
2. **L81「由种子与预设推」的「推」无算法**：天气名、权重、抽取次序一概未落；与 `core/world/weather.ts`（他单写域）是否同一口径**未核**（属核验方）。
3. **L41／L50 两格只是初值＝常数**：`world_seq` 的单调递增判定与 `cache_world_cursor` 的写回动作都在 `core/world/**`，本件不导入、不对齐。
4. **`design-code-pending-master.md` 的 IL 行未更新**（不在本单写域）：`L37·L70`／`L81` 仍标 N；`L41`／`L50` 在该表仍无独立行 ⇒ 需有写域的单补对账。
5. **行数口径**：本批约束写「≤80 行」，任务约束写「≤60 行」——按**更严的 60 行**执行（三件分别 60／55／47 行，含末尾换行）。
