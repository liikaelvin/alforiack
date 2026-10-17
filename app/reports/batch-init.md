# batch-init —— 成批推进：init 模块「部分实现」13 条（枚举 → 逐条断言 → 补缺口）

- 单号 `batch-init`；执行 dev-core。骨架先落（新件＋检件＋本件），后改实现，末尾构建。
- 写域：`app/src/core/init/**`、`app/selfcheck/check-batch-init.mjs`、本件、`_tmp/batch-init/**`；**写域外一字未改**。
- 判据即脚本（`team/spec-datum-discipline.md` §11）：本批**清单＝`app/selfcheck/check-batch-init.mjs`**，同一份原样交核验方跑；
  本文只写**指向脚本的路径＋怎么跑＋退出码三态**，不另立文字判据。
- 写入口纪律：`app/src/adapters/ui-api.ts` `WRITE_ACTIONS` 实读 **5** 条，**未新增、未改**（本单不碰适配层）。
- 数值纪律：本单**未新增任何数值常量／阈值／样本量**；凡资产未载处留 `未取值` 并标缺口（见 §四）。

## 〇、跑法（三态）

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
"$n" app/selfcheck/check-batch-init.mjs     # 0=13 条全过／1=有断言不通过／2=前置不满足或负控制未响（判据作废）
"$n" _tmp/batch-init/enum.mjs               # 0=枚举条数＝主表 IL 行 P 13／1=不符／2=读不到源件
```

## 一、枚举（先枚举后动手）：**13 条**

口径＝源片 `app/reports/design-code-init-list.md` 对账表内三态列恰为「部分」的全部行；条数与主表
`app/reports/design-code-pending-master.md` IL 行（`P 13／N 8`）一致。逐条清单与源件行号见 `_tmp/batch-init/enum.out`（`COUNT=13`）。

| # | 源件行 | 条款 | 本批处置 |
|---|---|---|---|
| P1 | L16 | §二 29 项基础值（资产 L35） | **补**：数据件 31＝29＋世界 2、有编号 28 逐项对账 |
| P2 | L21 | §3.2 区域配置／景观配置／天气集合（L82–L84） | **补**：修 `world-preset-products.ts` 接口键名与实读键**两套**的不一致 |
| P3 | L22 | §3.2 起始日期与时刻 ⇒ `k₀`／`h₀`（L80） | 既有 `start-time-anchor.ts`；派生算式资产未载 ⇒ 缺口（§四-1） |
| P4 | L24 | §3.3 四类记忆库初值（L95） | 既有 `memory-libraries-initial.ts`（本批只收编机检） |
| P5 | L26 | §3.3 日记库为空（L98） | 同上（`assertDiaryLibraryEmptyAtInit`） |
| P6 | L29 | §5.2 初始记忆不带情绪指纹（L218） | 既有 `initial-memory-marks.ts` |
| P7 | L30 | §5.2「第一次想起」＝日记的重读（L222–L223） | 既有 `first-recall-route.ts` |
| P8 | L31 | §3.4／§5.4 落基线（L131、L266–L271） | 既有 `baseline-snapshot.ts`；代码侧仍无缓存层结构 ⇒ 缺口（§四-2） |
| P9 | L33 | §四 七步（L163–L171） | 既有 `init-flow-steps.ts`；界面四步 vs 七步仍错位 ⇒ 缺口（§四-3） |
| P10 | L39 | §5.5.2 同名常量 `INITIAL_PARAM_COUNT` 现为 31（L299 写 29） | **补**：同名不同义三式自洽机检（29＋世界 2＝31、32−3＝29） |
| P11 | L40 | §5.5.2 六组分组计数 6+3+10+4+5+1＝29（L303） | **补**：数据件逐组对账 ＋ 组名别名登记（漂移分维↔动力学） |
| P12 | L41 | §5.5.3 第 2 列「填了 16 行，剩 13 行 `(待补登)`」 | 既有 `param-id-registry-state.ts`；与块内不符未裁 ⇒ 缺口（§四-4） |
| P13 | L42 | §5.5.3 标识符必须能追到 `术语表.md` 一行（L340–L341） | **补**：逐 id 在 `术语表.md` 的命中计数（未载 ⇒ 0 命中必须成立） |

**「补」与「替换」分开记**：新增文件 1 个（`param-rows-reconcile.ts`，纯函数、无 I/O）；**改**既有文件 1 个
（`world-preset-products.ts`：`PresetProducts` 接口三个字段名由 `region/landscape/weatherSet` 改为
`区域配置/景观配置/天气集合`——此前接口声明与 `assertPresetProducts` 实读的键是**两套**，按接口建的对象必被「多出」判红）；
其余 11 条的落点文件**一字未改**，本批只把它们收编进一份统一断言脚本。

## 二、断言脚本读数（本单自跑，均在最终改动之后）

- `"$n" app/selfcheck/check-batch-init.mjs` ⇒ **`PASS｜13／13 条逐条锚＋断言＋负控制`**、`exit 0`；
  末两行原文：`13 条：断言失败 0 条；负控制未响 0 条`。
- 每条＝① 资产锚（该条原句在 `初始化清单.md` 里**恰 1 命中**，13/13 全 `命中 1`）② 落点断言 ③ 负控制（坏样本**必须真抛**）。
  负控制 **13 条全响**（读数逐条见 `_tmp/batch-init/check.out`）：如 P1 抽掉 1 行 ⇒ `31 行，实得 30`；P10 `codeTotal−1` ⇒
  `须＝由档案推演 29 ＋ 世界 2，实得 30`；P11 把 #20 的 `group` 改成资产名 ⇒ 别名映射被绕过即红；
  P13 往 `术语表` 补一行 `addr_threshold_anx` ⇒ `标未载却在 术语表 命中 1 次`。
- `"$n" _tmp/batch-init/enum.mjs` ⇒ `PASS：枚举 13 条＝主表 IL 行 P 13`、`exit 0`。
- 构建（改 `app/src/**` 末尾自跑）：`"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
  ⇒ `exit 0`、日志 **0 行**（无诊断）；`app/dist/core/init/param-rows-reconcile.js` 已生成。
- 回归旁证（既有 init 检件未被本单改红）：`check-miss-init7.mjs` ⇒ `failed=0`、`exit 0`；`check-miss-init9.mjs` ⇒ `failed=0（16 条负控制真报错）`、`exit 0`。

## 三、数据件实测读数（脚本当场算出，非转抄）

- `app/data/parameters.json`：行 **31**；按 `group` 计 **感情基础值 6／称呼阈值 3／情绪静息值 10／动力学 1／依恋机制 4／调制 5／世界 2**。
  六组（资产 L303 口径，含别名「漂移分维→动力学」）6+3+10+1+4+5＝**29** ✓；有编号行 **28**（＝31−1 规则项−2 枚举项）。
- 可追性（L340）：标「权威」**20** 项在 `术语表.md` 均 ≥1 命中；标「团队自造／团队构造」**11** 项均 **0** 命中
  （9 项未载＝称呼阈值 2＋依恋更新速率 3＋时间感知 4，另 2 项＝世界枚举 `env_nature`／`env_civ`）。

## 四、缺口（显式标 `缺口`，不写成已完成）

1. **`k₀`／`h₀` 的派生算式**：`缺口` —— 阻塞 P3 从「收得到起始时刻」到「算得出锚点」。资产只写「决定 `k₀` 与 `h₀`」，
   **未载**算式（`初始化清单.md` L80）；本单只落输入端与派生目标，取值与算式**无法自定**。裁点：由所有者定算式（或指定给出者）。
2. **落基线没有缓存层结构**：`缺口` —— 阻塞 P8 从「登记四行＋两名册」到「真写缓存」。代码侧只有熔断退基线（`core/fuse.ts`），
   写域内不建缓存层（那是 `app/src/core/**` 别的层）。裁点：缓层层位由所有者裁。
3. **§四 七步 vs 代码四步**：`缺口` —— 阻塞 P9 的界面侧闭合。四步是把七步并成「写档案」的结果，第 4／5 步无对应界面；
   本单只落七步名与输入类型（登记面），不改适配层。
4. **§5.5.3「16／13」与块内实况不符**：`缺口` —— 阻塞 P12 的收口。资产 L338／L346 说「剩 13 行 `(待补登)`」，
   但参数块 L307–L335 29 行全有标识符（源片 L41 实测）；资产内部自相矛盾，**只报不裁**。
5. **片头计数与表内实得不符**：`缺口`（记账用）—— 源片 `design-code-init-list.md` 片头自陈「部分 **10** · 合计 27」，
   表内实测「部分 **13** · 合计 30」；本单枚举取表内＋主表 `P 13`，**两读数并存、不调和**（`_tmp/batch-init/enum.out` 已照登）。
6. **11 项未载标识符未补登记**：`缺口` —— 阻塞 P13 收口。补的是 `术语表.md` 的那一行（写域外），不是编一个名；
   本单只把「追不到」变成可机检读数（0 命中），**未把缺口写成已解决**。
7. **组名漂移「漂移分维」vs「动力学」**：只登记别名（`ASSET_GROUP_ALIAS`），**不判哪套对**（解释权在所有者）。

## 五、指纹（`sha256_16`＝前 16 位；本单当场复算）

| 文件 | 行 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/param-rows-reconcile.ts`（新） | 171 | 9060 | `e9ff7cba4fddf304` |
| `app/src/core/init/world-preset-products.ts`（改：接口三字段） | 121 | 7526 | `5c73669f2751a84f` |
| `app/selfcheck/check-batch-init.mjs`（新） | 307 | 12759 | `52d3e2f599a390e3` |
| `app/reports/batch-init.md`（本件） | — | — | 见交付回读 |

（本件不自指指纹；改后回读见任务报告。`app/dist/**` 由构建整体重生成，不逐个登记。）

## 六、边界与残留

- **未越界**：未改 `app/data/**`、`app/selfcheck/**`（除本单新件）、`app/adapters/**`、`app/src/core/` 其它层、任何资产正文、任何账本。
- **计数口径**：13 条中 **补 5 条**（P1／P2／P10／P11／P13）＋ **收编机检 8 条**（P3–P9、P12：落点文件未改，只进统一脚本）。
- **残余（照登，不代裁）**：① `check-batch-init.mjs` 直接读源 `.ts`（`transpileModule`），不读 `dist` ⇒ 与构建产物的一致性由 `check-source-newer-than-dist.mjs` 另行把守；
  ② 本单未跑总闸（会重写 `citation-audit.md`，非本单写域）；③ 引用行号会漂，引用前复算指纹与行号。
