# 预设库 + 一页 + UI 契约：独立核验报告

判据原文（任务简报逐字，动手前冻结，未加试／未换词表／未改样本量）：
1. 核 `preset-library.json`：**字段完整**（无空值、无自创字段）、数值区间**带依据**、与 `init-redesign.md` 三入口一致。
2. 核一页件：**内部符号未泄漏**（主表无内部名）、待拍项已列。
3. 核 UI 契约：**写入口恰 5 条**、禁展示项有依据、动效建议不越界（不推荐新增写路）。
4. 跑 `check-citations.mjs`；负控制 ≥2。

角色：verifier。**不采用被验方自检结论**；全部读数为本单自写仪器另跑。
数值口径＝乙：本件给**区间＋依据**，不给点值。

---

## 一 · 被检件与仪器指纹（读数即此指纹下所得）

| 被检件 | sha256[0:16] | 字节 | 行 |
|---|---|---|---|
| `app/data/preset-library.json` | `dfba8c16b65a0069` | 29875 | 84 |
| `app/reports/preset-lib-design.md` | `43b07d785dd9e640` | 10504 | 84 |
| `app/reports/preset-lib-onepage.md` | `0b510721034160b3` | 4969 | 77 |
| `team/spec-ui-handoff.md` | `3dcdd45aaaa6f2f9` | 10037 | 76 |
| `app/reports/init-redesign.md` | `fefa906db76fd831` | 13955 | 80 |
| `app/data/init-s3-prototypes.json` | `4e8134ee49586c5c` | 2491 | 35 |
| `app/src/adapters/ui-api.ts` | `a1fe2f1ff525a6af` | 24885 | 373 |
| `app/dist/adapters/ui-api-all.js`（实跑用） | `4ee5b447b6882647` | 2435 | 44 |
| `app/selfcheck/check-citations.mjs` | `adf51cac070e2f3e` | 16779 | 229 |

自写仪器（指纹见 `_tmp/preset-verify/readings.txt`）：`chk1-preset-lib.mjs` `09585d3e564053b2`／`chk1b-paramids.mjs` `1d98dcf8f596d0ad`／`chk2-onepage.mjs` `697ddb44f2340ecc`／`chk3-ui-contract.mjs` `cc2f9e23b069fe97`／`chk3b-routes-live.mjs` `668a543107ef8757`／`chk4-citations.mjs` `d0c396ac8965f5e1`／`chk4b-audit-carryover.mjs` `b1a3b715fd024840`／`chk5-report-claims.mjs` `cb4d1b22e241333a`（核本报告自身断言）。
**推读与实跑分开**：凡标「实跑」＝本次真执行并取 exit＋输出；凡标「推读」＝由静态结构推得（本件未用推读下结论）。

---

## 二 · 四核对账

| 核 | 判据 | 我跑的（实跑） | exit | 结论 |
|---|---|---|---|---|
| 1 | 字段完整・无空值 | `chk1` A1 | 0 | **通过** |
| 1 | 无自创字段 | `chk1` A2 | 0 | **通过**（白名单＝设计件 §二 15 字段表名＋`paramId(s)`＋§二#14 三键） |
| 1 | 数值区间带依据 | `chk1` A3 ／ `chk1b` | 0 | **通过**（96 个 band 项皆有已定义 basis 代号；19 个参数 id 全部在 `param-ranges.ts` 有名，余 2 个＝待裁 P6 的第二套命名） |
| 1 | 与三入口一致 | `chk1` A4/A5/A6 | 0 | **通过**（`init-redesign.md`:17–19 三入口；四象限＝low/low・high/low・low/high・high/high；块 10／必需 4；固选项 A1–C2 齐；无点值） |
| 2 | 主表无内部名 | `chk2` B1 | 0 | **通过**（泄漏词表 41 个内部符号，主表 73 行命中 0；内部名只在「附」节） |
| 2 | 待拍项已列 | `chk2` B2 | 0 | **通过**（库 `_meta.ownerPending` 8 条 ↔ 一页表 8 行，编号 1–8 ↔ P1–P8 逐条对上） |
| 3 | 写入口恰 5 条 | `chk3` C1/C2/C3 ／ `chk3b` | 0 | **通过**（`WRITE_ACTIONS` 实读恰 5 且全 `POST`；`buildWriteRoutes` 注册 5；全 adapter 扫描无第 6 条；执行 dist 实产非 GET 恰 5） |
| 3 | 禁展示项有依据 | `chk3` C4 | 0 | **通过**（§3 七行逐行带文件/章节引用） |
| 3 | 动效不越界 | `chk3` C6 | 0 | **通过**（§4 无「新增写入口／写路」类建议；红线行明写「不得泄露 §3 全部七项」） |
| 3 | 只读面（附加） | `chk3b` | 0 | **通过**（执行 `buildAllRoutes` 实产 GET 恰 **14**、方法只有 GET/POST；免鉴权恰 2＝`/pair/qr`・`/mobile`） |
| 4 | `check-citations.mjs` | 被验方器实跑 | 0 | **通过**（`total=1187 exact=416 lineoff=476 textmismatch=0 undecided=295`；**本四件在问题清单里 0 条**） |
| 4 | 自查引文逐字 | `chk4`（另一把尺） | 0 | **通过**（design 6＋ui-handoff 3＝9 条带行号引用，**9/9 逐字命中**） |
| 4 | 负控制 ≥2 | 见 §四 | — | **通过**（13 条注入，13 条真报错） |

---

## 三 · 缺项／偏差（5 例，逐条给现象与依据）

1. **交接件的字段计数与库内自述三处不自洽**（数值缺陷，非判据缺口）。
   - 交接件称「字段 **15** 个×4＝60（**40 已定**）；待定共 **20** 个（每只 5 个）」；库内 `completeness` 自述每只 `fieldsSet:10 / fieldsPending:5`（＝已定 40 ✓）。
   - 但 `completeness.pendingFields` 自己只列 **5** 个叶子（`inputs.world`・`inputs.seed`・`initialValues.expressBaseline`・`memorySeeds.count`・`memorySeeds.items`），⇒ 15−5＝**10** 个已定叶子，与它自报「已定 10」冲突；而按设计件 §二 的 15 行表数，每只顶层块只有 **13** 个（`inputs` 4 ＋ `initialValues` 4 ＋ `archiveTemplate` 1 ＋ `memorySeeds` **2** ＋ `voice` 3 ＋ `doc` 1）。
   - 实测被赋值的格子（实跑计数）：每只 `options` 8 ＋ `emotion` 10 ＋ `affect` 6 ＋ `blocks` 10 ＋ `addressBands` 3 ＝ **37**。
   - ⇒ 「15／60／40／20」这套数**不能由自身字段列表复算出来**；被赋值的 band 项实为 8＋10＋6＝**24**，C1 一行盖两项 ⇒ 松散口径 25、逐项口径 24。**建议所有者以「叶子明确列名」重述（本件不代改）。**

2. **交接件行数口径差 1**：交接件称设计件「85 行」，实读 **84 行**（`readings.txt` 指纹行同源）。指纹 `43b07d785dd9e640` 一致，故只是行数记法差。

3. **待拍条数在两件间不同口径**：设计件 §四 ＝ **7** 条；库 `_meta.ownerPending` ＝ **8** 条（新增 `P8`＝`archiveTemplate` 第 8 块 admin 存废）；一页件表 ＝ **8** 行。一页与库一致 ⇒ 判据 2 通过；但设计件未同步 `P8`，三件之间数不一致。

4. **`_meta` 对 RNG 的引用范围说多半格**：`_meta.basisCodes.RNG` 写 `app/src/core/compile/param-ranges.ts:53-94（26 项区间与方向）`；实读该区段在本件 `de68ba2daaaf1641` 版本下含 `PARAM_RANGE_BANDS` 的 **27** 个条目（#1–#19、#22–#26 等），26 是 `PARAM_RANGE_BANDS.length` 的**别的口径**（该文件 `PARAM_RANGE_TOTAL` 自述「区间 26」）。引用行段与被引数量口径不同源。

5. **服务级 `GET /health` 未在只读面清单内**：`app/src/adapters/local-service.ts`:148 `table.set('GET /health', …)` 由服务自身挂载，不在 `buildAllRoutes` 组合集内。⇒ 交接件「只读 14 条」对**组合集**成立（实跑 14 ✓）；若按「服务实际能应答的 GET」数则为 **15**。**属范围口径差，非写入口越界**（非 GET 实产仍恰 5 ✓）。

**未见缺陷的两项**（明确写出以免被读成「未核」）：禁展示项 7 条依据齐；§4 动效 5 条无一条推荐新增写路。

---

## 四 · 负控制（13 条，全部真报错；另 7 条正样本）

| 注入的已知缺陷 | 仪器 | exit |
|---|---|---|
| `value` 非 null（点值） | `chk1 --nc=value` | 1 |
| basis 代号未定义 | `chk1 --nc=basis` | 1 |
| 必需块被改为非必选 | `chk1 --nc=quadrant` | 1 |
| 固选项少一条 | `chk1 --nc=option` | 1 |
| 主表注入 `aff_attach_anx` | `chk2 --nc=leak` | 1 |
| 删掉一页第 8 项待拍 | `chk2 --nc=missing` | 1 |
| `WRITE_ACTIONS` 加第 6 条 | `chk3 --nc=count` | 1 |
| §4 注入「建议新增写入口」 | `chk3 --nc=anim` | 1 |
| 自述 GET 数改 15 | `chk3 --nc=get` | 1 |
| 引文改一字 | `chk4 --nc=texterr` | 1 |
| 行号改错 | `chk4 --nc=lineerr` | 1 |
| 本报告自身断言：伪造 fieldsSet=99 | `chk5 nc1` | 1 |
| 本报告自身断言：伪造不存在指纹 | `chk5 nc2` | 1 |

正样本（同一把尺，须绿）：`chk1`/`chk1b`/`chk2`/`chk3`/`chk3b`/`chk4`/`chk5` 七件 **exit=0**（`chk5` ＝核本报告 §三 的 11 条实读断言：11/11 通过）。
**过程中自曝的仪器缺陷 3 处已修**（`WRITE_ACTIONS` 正则吞到 `READ_ACTIONS`；引文正则把反引号内文件名误当引文；GET 计数把服务级 `/health` 算进组合集），修前有 4 条负控制未触发（exit=2），**修后才全部真报错**——这也是「不采用被验方自检、另配负控制」的用处。

---

## 五 · 无法判定（核不到就写核不到）

1. **「档位→点值」能否落地**：依赖象限边界 `B`／`δ`（`init-s3-prototypes.json`:30 记 `B.value=null`）⇒ 任何点值判定**本件核不到**，只能核到「库件确实没落点值」（`chk1` A6 ✓）。
2. **`_meta` 对 `param-ranges.ts:53-94` 的引用是否含 #20/#21/#29 的缺口项**：该区段边界随文件演进，我按本件指纹实读为 27 条；「26」的确切口径**未在库件内写明** ⇒ 记为偏差 4，不判其错。
3. **`doc.explain` 的散文与 `archiveTemplate` 散文的语义质量**：机检只能核「无参数 id／无数值」，**文风与人格一致性本件不判**（不属冻结判据）。

---

## 六 · 复算命令（幂等，只读）

```
bash _tmp/preset-verify/readings.sh          # 一次跑齐：指纹＋6 正样本＋11 负控制＋审计器
"$n" app/selfcheck/check-citations.mjs .     # 判据4 指定命令（$n＝捆绑 node）
```
被检件本单**一字未改**（只读核验）；写域仅 `app/reports/preset-ui-verify.md` 与 `_tmp/preset-verify/**`。
