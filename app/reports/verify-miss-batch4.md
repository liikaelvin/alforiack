# 核验报告 —— 未见211 第四批（safety2／init2／diary2／params2）

**判据原文（动手前冻结，逐字照抄任务简报）**：① 抽 **≥6 条**回查 ② 核**未动数值** ③ **未新增写入口**（仍恰 5 条）④ **断言真报错**（负控制 **≥2**）⑤ **不重复**（与历批不重复）⑥ 交付物 `app/reports/verify-miss-batch4.md` 存在且非空；⑦ 自己跑 `check-all`。

**口径**：不采用被验方自检结论；仪器自写（`_tmp/verify-miss4/instr-*.mjs`），**不引用被验方脚本**；读数与当时文件指纹同引；推读与实跑分开标注。

## 0 · 总判：**部分通过**
① **不通过**（56 条声明：在位 42／**行号错位 11**／位置映射存疑 2／**引文改字 1**，见 §2）｜② 通过｜③ 通过｜④ 通过｜⑤ 通过｜⑥ 通过｜⑦ **check-all 实跑 exit 1**（全批遗留红件，见 §5-1）。

## 1 · 读数（实跑；退出码＋尾部；指纹＝verifier 自算，Python3.10 hashlib）
| 读什么 | 命令（绝对路径 $n＝捆绑 node） | 退出码 | 读数／指纹 |
|---|---|---|---|
| 总闸（自跑） | `"$n" app/selfcheck/check-all.mjs` | **1** | `{"total":81,"passed":64,"failed":1,"skipped":16,"exit":1,"failures":[{"file":"check-dist-sync.mjs","code":1}]}` |
| dist 同步（自跑） | `"$n" app/selfcheck/check-dist-sync.mjs` | **1** | `源 .ts=193;dist .js=190;.d.ts=190;.js.map=190`；**缺 9 件**＝`core/authority/bypass-attribution.*`／`core/protection/forbidden-paths.*`／`core/protection/refusal-detail-seal.*`（各 `.js/.d.ts/.js.map`） |
| 四件机检（原仓库自跑） | `"$n" app/selfcheck/check-miss-{safety2,init2,diary2,params2}.mjs` | 0/0/0/0 | 尾部各见 `_tmp/verify-miss4/real-*.out`（`被检文件=195;写入口=5`／`failed=0`／`failed=0`／`A+B+C 三条零违例`） |
| 交付物存在 | `test -s app/reports/verify-miss-batch4.md` | 0 | 本件 |
- 被验方报告指纹（**verifier 自算**）：`impl-miss-safety2.md` `3cca3c0dacc6a2ef`／13800 B；`impl-miss-init2.md` `87d1fda88872014d`；`impl-miss-diary2.md` `906dbcc395dd3bbf`；`impl-miss-params2.md` `b76e295a6a2a2516`（后三件与自陈**逐字相符**）。
- 源件指纹（**verifier 自算，与自陈相符**）：`world-seed.ts` `875cf52bcefcc449`｜`core-memory-empty.ts` `8b8fc6a103a1da5b`｜`first-utterance.ts` `8aaa8d9f37d0da60`｜`library.ts` `ca864c2151f96024`｜`check-miss-init2.mjs` `26823119fa1001d3`｜`check-miss-diary2.mjs` `1e77e80f8ea33ac5`｜`check-miss-params2.mjs` `1f85f38e98578e98`。**safety2 三件（自陈未给指纹）**：`forbidden-paths.ts` `8a93a0c4584b9c0a`｜`refusal-detail-seal.ts` `3bee989536259155`｜`bypass-attribution.ts` `efed2c681a7e4681`｜`check-miss-safety2.mjs` `45f1adbcf823ca00`。
- 资产指纹（本次行号判定的基准，mtime 均早于本批 16:05）：`team/spec-stage8.md` `3a06e723788d0daa`｜`team/spec-datum-discipline.md` `8d81a887a9467628`｜`初始化清单.md` `4fa167a70cc8fe93`｜`日记系统.md` `ca755f953d041fcc`｜`app/data/parameters.json` `4c1cacb9c29a67ce`｜`app/data/approved-values-stage3.json` `298645444583e2cc`｜`app/src/adapters/ui-api.ts` `a1fe2f1ff525a6af`。

## 2 · 抽条回查（56 条 > 6；`instr-A-claims.mjs`，正样本 exit 1）
判法：报告里的原样句在该文件中的**全部**出现行 ⇒ 声明行是否在其中（仅归一化 markdown `**`）。
| 单 | 声明 | 资产实际 | 判 |
|---|---|---|---|
| safety2 | `cli/stage8.ts:288`「待回查…三闸门定义未载…不硬塞」 | **289** | 错位 1 |
| init2 | `初始化清单.md:73` 链句 | **70**（73＝`└── 同一个种子…`） | 错位 3 |
| init2 | `:196`「所以她一出生就是字面上的「未被过去塑造过」」 | **197** | 错位 1 |
| init2 | `:198`「核心记忆表为空 ⇒ 成长值机制…不产出任何东西」 | **201** | 错位 3 |
| init2 | `:188`「\| **五** \| **她的第一句话** \| ⚠️ **仍待定**(产品级) \|」 | **186**（188＝`---`） | 错位 2 |
| init2 | `:76`「设计者原话…」 | **65** | 错位 11 |
| diary2 | `日记系统.md:33`「…不由**"她什么时候写"**决定」 | 资产为「**"她什么时候醒来"**」 | **引文改字**（行号对） |
| diary2 | `library.ts:233` 转发 `dayKey(...)` | **232** | 错位 1 |
| init2 | `world-seed.ts:15/18/29/44`（四个构造） | **17/21/32/49** | **四错位** |
| init2 | `first-utterance.ts:31/38` | **28/36**（位置映射，存疑） | 错位 2 |
| params2 | 5 条（`spec-datum-discipline.md:17/18/20/60`＋`param-ranges.ts:34`） | 全在位 | **在位 5/5** |
| 在位（不再逐条列） | safety2 资产 4 ＋实现 6｜init2 资产 5 ＋对账格 6 ＋实现 4｜diary2 资产 6 ＋实现 6｜params2 资产 5 | **42/56 在位** |
> 分单在位率：safety2 **10/11**｜init2 **15/26**｜diary2 **12/14**｜params2 **5/5**。关键词本身都在资产里查得到（属**引用错位／引文改写**，非编造）；但判据①要「文件＋行号＋**原样句**」三要素齐 ⇒ **判据① 不通过**。

## 3 · 三条硬口径的核法（仪器＋负控制；负控制全部真报错）
- **写入口＝5（通过）**：`instr-B-writes.mjs` 独立正则解析 `ui-api.ts` 的 `WRITE_ACTIONS` ⇒ `["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`，与冻结五条**逐字相同=true**；`buildWriteRoutes` 内 `method:'POST'` 路由注册＝5。批内 13 个新／改件 grep `writeFile|createServer|app.post|spawn` **零命中**（唯一命中是一句注释「零 spawn」）。**NC**：喂 6 条假源码 ⇒ 报 `6 条 ⇒ FAIL`，`exit 1`。
- **数值（通过）**：`instr-C-scope.mjs` 以 mtime 划出本批窗口（≥16:00）被写的全部 26 件；**规格数值面 0 件被改**（`parameters.json` 10-14／`approved-values-stage3.json` 10-15／`参数清单.md` 13:52／`param-ranges.ts` 10-14 21:53／`core/numeric/**` 最新 15:54）。批内新件的数值字面量全部为**结构数／引用号**（`G-025`、`§2.2`、7 槽、5 形态、下标 0/1/2、`slice(0,16)`）。
- **不重复（通过）**：`instr-D-dupes.mjs` ① 批内 **32 个新导出名**在 `app/src/**/*.ts` 里**除声明件外零第二处定义**（重名 0）；② 19 件历批报告（`impl-miss-*` 除本批四件／`verify-miss-batch*`／`task-reg-miss*`）对 16 个本批模块名与判据 id **命中 0 处**。**NC**：拿历批已有的 `compileChain` 冒充新导出 ⇒ 报 `**重复** diary2 compileChain ⇒ app/src/core/compile/chain.ts`（exit 1）。

## 4 · 断言致死性（负控制 ≥2；**镜像沙箱，原件一字未动**）
`instr-E-lethality.mjs` 把四件机检器连同依赖面镜像到 `_tmp/verify-miss4/mirror/`，① 镜像基线 **4/4 exit 0**；② 逐条变异：**M1** `world-seed.ts` 空值守卫挖空 ⇒ `check-miss-init2` **exit 1**｜**M2** `forbidden-paths.ts` `'未载'→'已载'` ⇒ `check-miss-safety2` **exit 1**｜**M3** `library.ts` 同日二次追加守卫删 ⇒ `check-miss-diary2` **exit 1**（`failed=2`）｜**M4** `param-ranges.ts` 指针指向不存在文件 ⇒ `check-miss-params2` **exit 1**（`FAIL 26：C1 指针指不到文件`）。**4/4 真变红**；③ 每条变异后从 pristine 还原，复跑 **4/4 回到 exit 0**。
另：safety2 的 `SEAL` 独立复核（`_tmp/verify-miss4/seal.py`）＝**MATCH=True**，但口径是「SEAL 行**置空**保留行结构」；报告正文写的是「**删掉** SEAL 行」，按整行删除重算＝`8e448c5b…` ≠ 自陈 ⇒ **口径表述与实算不符**（相符判定不受影响）。

## 5 · 未决／无法判定（不隐去；不自裁归属）
1. **全批遗留红件（无法判定归属）**：`check-dist-sync.mjs` 缺 **9 件** `app/dist` 产物＝safety2 三个新 `.ts` 的三类产物；`app/dist/**` 在 miss-safety2 自陈写域之外（其报告 §五-1 已如实记为未决）。收尾读数 **81／64／1／16**，与任务书写明的现状 **73／57／0／16** **不符**（只报不改）。
2. **1 例写域外生成物被重写**：`app/data/code-health.json` mtime **16:07:01**（窗口内）；有据可查的成因＝miss-init2 §四-6 自陈跑了 `check-code-health.mjs`（该件写此文件）。其内数值是**代码计数快照**（文件=191 等）**非规格数值**；**是否算「动数值」我不判**，交人工。
3. **位置映射存疑 2 条**：`first-utterance.ts:31/38` 的构造映射由报告列举顺序推定，属**推读**，未采信为硬错位。
4. **本仪器自身两处缺陷（如实记，已修正后采纳读数）**：① `instr-B` 第一版按 `app.post(` 数路由 ⇒ 误报 0，改正为 `method:'POST'` 后为 5；② `instr-E` 的 M4 第一版用单处替换，锚点落在注释里 ⇒ 变异打空、假绿，改为全局替换后才真红。
**本报告指纹**：由核验方在回答中给出终值（sha256 写进自身会再次改变自身）。
