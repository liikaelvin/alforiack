判据（冻结原文，逐字）：先播其判据清单**逐条跑**（不采信自报）→ 再评完整性；锚回主表；未新增写入口；三态。核验对象＝`_tmp/partial-8/criteria-frozen.md`（21 行 sha16 `d54cd9ccaf0e50e8`）J1–J9＋清单外 P9。

# verify-partial-8 —— C 类「部分实现」第 8 条（`功能模块.md` §8.3 挂载点四值）

- 被验件：`app/reports/impl-partial-8.md`（11886 字节 sha16 `62c7173333ce4937`）；实测时刻 2026-10-17 14:2x。
- 另写仪器（未 import 被验脚本、未读其断言逻辑）：`_tmp/verify-partial-8/verify.mjs` 37 行 sha16 `abca477c0dae474c`，20 条断言；资产侧读数直接取 `功能模块.md`（sha16 `2a246bee54499248`），被测侧直接 import 已构建件 `app/dist/core/plugin/mount-points.js`（`cc2315272e9c2649`）。
- 我未改 `app/src/**`、`app/selfcheck/**`、`app/dist/**`、账本、主表。

## 一、播对方清单（逐条实跑；命令＝其清单原命令，$n＝捆绑 node）

| # | 判据 | 实跑命令 | exit | 尾部读数（实跑，非转述） |
|---|---|---|---|---|
| J1 | 恰 4 值、名称逐字同序 | `$n app/selfcheck/check-partial-8.mjs` | 0 | `PASS P1 恰 4 挂载点 —— len=4`；`PASS P1 名称逐字同序` |
| J2 | 四行 quote 整行全等 L269–L272；source 互异有序 | 同上（P2） | 0 | 四行 `row=…|asset=…` 逐字相等；`PASS P2 资产行号互异有序 —— L269,L270,L271,L272` |
| J3 | L263 标题／L265「三个」／count=3 | 同上（P3） | 0 | `PASS P3 时基个数＝3 —— count=3`；`PASS P3 L265 逐字含…`；`PASS P3 主表行可检索` |
| J4 | 时机四次机逐字；on_step.fit 含「不推荐」 | 同上（P4/NC5） | 0 | 四行 P4 PASS；`PASS NC5 … msg=mount-points: on_step 的 fit 必须含「不推荐」(L269)` |
| J5 | byPoint 四值命中／表外抛／重复抛 | 同上（P5/NC6/NC7） | 0 | `PASS P5 四值各命中`；`没有挂载点「on_round」`；`挂载点「on_turn」重复登记` |
| J6 | L274 整行全等；带状态挂 on_step 抛；空表 0 违例 | 同上（P6/NC8/NC9） | 0 | `PASS P6 L274 引文整行全等`；`PASS P6 空表不抛`；`PASS NC9 … violations=0` |
| J7 | 写入口仍恰 5 条 | 同上（P8） | 0 | `PASS P8 写入口仍恰 5 条 —— 写入口=5` |
| J8 | 负控制 8 条全真抛且文本互异 | 同上（NC1–NC8） | 0 | `[check-partial-8] 负控制报错文本种类=8/8`；`33/33 通过` |
| J9 | 构建 exit 0；dist↔源一一对应 | `$n '…/typescript/lib/tsc.js' -p app/tsconfig.build.json`；`$n app/selfcheck/check-dist-sync.mjs` | 0／0 | tsc 无输出；`源 .ts=373;dist .js=373;.d.ts=373;.js.map=373`／`一一对应=true` |
| P9（清单外） | 插件桶可达 | 同上（P9） | 0 | `PASS P9 插件桶导出 7 值（8 符号含 1 类型）` |

⇒ 对方清单 **J1–J9＋P9 全绿**，与我实跑一致；其「33/33 exit 0」自报成立。另跑 `check-code-health.mjs` exit 0（`文件=373；函数=853；写入口=5`）。

## 二、我的仪器（不采信其断言，独立重算）

正样本：`$n _tmp/verify-partial-8/verify.mjs` → `[verify-instrument] 20/20 通过`，**exit 0**。
覆盖：V1 恰4＋名称同序／V2 四行 quote 与资产 L269–272 整行全等／V3 L263 标题＋L265「三个」＋count=3／V4 source 序列／V5 on_step.fit 含「不推荐」／V6 L274 整行／V7 四值命中／V7b 表外与重复抛／V8 不变式抛与空表不抛／V9 写入口 5（我自己解析 `export const WRITE_ACTIONS`）＋V9b 全文件 `POST /…` 串恰 5（无旁路）／V10 插件桶 7 值符号。
负控制（真报错才算数）：把构建件复制改坏后经 `MOD=` 指向——`bad-name`（`on_tock`）18/20 **exit 1**（V1/V7 FAIL）；`bad-fit`（去「不推荐」）18/20 **exit 1**（V5/P0 FAIL）；`bad-quote`（引文加一字）19/20 **exit 1**（V2 FAIL）。正样本 0 违例（P0）证明不是「一律报错」。

## 三、锚回主表／写入口／完整性

- **锚回主表**：`design-code-pending-master.md` 行内逐字 `L263~L274︱N｜§8.3 挂载点四值“跟着核心三个时基”｜/` 命中（我 grep 原文，非引其断言）。**该行仍为态 `N`、落点空**——记账属 `reg-runZ`，我未动，不写成已销账。
- **未新增写入口**：写入口＝5（双路独立读：其 P8、我 V9/V9b）；`app/src/adapters/ui-api.ts` 今日未改；`mount-points.ts` 内 `node:fs|writeFile|fetch|http` 命中 0；`index.ts` 只在其文件尾追加 10 行导出（现 30 行）。
- **改前/改后时序（mtime 硬证据）**：`criteria-frozen.md` 14:21:13 → `mount-points.ts` 14:21:47 → `index.ts` 14:21:49 → `check-partial-8.mjs` 14:22:08 → 报告 14:22:42。「先冻结清单再写码」成立。
- **写域外改动**：今日 14:21 批仅 `core/plugin/{index,mount-points}.ts` 属本单（`core/world/time-perception-*.ts` 属并行单）；`shell-template.ts`（10-16）未动。
- **完整性（不阻断的 3 条缺项，如实记）**：
  1. 资产 **L267 表头行**（`| 挂载点 | 时机 | 适合干什么 |`）无任何检查（其脚本 `267` 字符串未出现）。
  2. 非 `on_step` 三行的 **fit 列未做列级比对**：我把 `on_turn.fit` 改乱码后 `mountPointViolations` 返回 **0 违例**（探针实测），其 P4 也只比 when；不过 quote 整行全等已覆盖原文，属内部自洽缺口而非取文失真。
  3. 新值只在 **plugin 桶**可达，不在 `core/index.js` 桶（该目录自述「不进 core 桶」，设计如此，非缺陷，登记以免误读）。

## 四、三态

**通过**（J1–J9 逐条实跑全绿＋P9 绿＋我的独立仪器 20/20 且三组坏样本全红）。附 3 条非阻断缺项（L267 表头未覆盖／fit 列未列级比对／core 桶不可达），交所有者决定是否落债；主表销账仍待 `reg-runZ`。
